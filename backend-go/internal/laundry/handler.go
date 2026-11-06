package laundry

import (
	"encoding/json"
	"github.com/Chuksbrownj/Savi/backend-go/internal/auth"
	"github.com/Chuksbrownj/Savi/backend-go/internal/httpx"
	sm "github.com/Chuksbrownj/Savi/backend-go/internal/orders"
	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"net/http"
)

type Handler struct{ db *pgxpool.Pool }

func New(db *pgxpool.Pool) *Handler { return &Handler{db: db} }

var stages = map[string]bool{"LaundryReceived": true, "Sorting": true, "Washing": true, "Drying": true, "Ironing": true, "Packaging": true, "ReadyForDelivery": true}

type advanceIn struct {
	To    string `json:"to"`
	Notes string `json:"notes"`
}
type noteIn struct {
	Notes string `json:"notes"`
}

func businessIDs(tx pgx.Tx, r *http.Request, role, uid string) ([]string, bool) {
	if role == auth.RoleAdmin {
		return nil, true
	}
	var rows pgx.Rows
	var err error
	if role == auth.RoleBusinessOwner {
		rows, err = tx.Query(r.Context(), `SELECT "id" FROM "Business" WHERE "ownerUserId"=$1 AND "isActive"=true AND "deletedAt" IS NULL`, uid)
	} else if role == auth.RoleStaff {
		rows, err = tx.Query(r.Context(), `SELECT "businessId" FROM "StaffProfile" WHERE "userId"=$1 AND "isActive"=true`, uid)
	} else {
		return nil, false
	}
	if err != nil {
		return nil, false
	}
	defer rows.Close()
	ids := []string{}
	for rows.Next() {
		var id string
		if rows.Scan(&id) == nil {
			ids = append(ids, id)
		}
	}
	return ids, len(ids) > 0
}
func hasID(ids []string, id string) bool {
	for _, x := range ids {
		if x == id {
			return true
		}
	}
	return false
}

func (h *Handler) Queue(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	requested := r.URL.Query().Get("status")
	if requested != "" && !stages[requested] {
		httpx.Error(w, 400, "Invalid laundry stage")
		return
	}
	tx, err := h.db.Begin(r.Context())
	if err != nil {
		httpx.Error(w, 500, "Could not load laundry queue")
		return
	}
	defer tx.Rollback(r.Context())
	ids, ok := businessIDs(tx, r, c.UserType, c.Subject)
	if !ok {
		httpx.Error(w, 403, "Business access required")
		return
	}
	args := []any{}
	where := `o."deletedAt" IS NULL AND o."status"::text IN ('LaundryReceived','Sorting','Washing','Drying','Ironing','Packaging','ReadyForDelivery')`
	if requested != "" {
		args = append(args, requested)
		where += ` AND o."status"::text=$1`
	}
	if c.UserType != auth.RoleAdmin {
		args = append(args, ids)
		where += ` AND o."businessId"=ANY($` + itoa(len(args)) + `::text[])`
	}
	rows, err := tx.Query(r.Context(), `SELECT o."id",o."orderNumber",o."status"::text,o."businessId",o."branchId",o."isExpress",o."notes",o."updatedAt",COALESCE(u."fullName",''),COALESCE(u."phone",'') FROM "Order" o JOIN "CustomerProfile" cp ON cp."id"=o."customerId" JOIN "User" u ON u."id"=cp."userId" WHERE `+where+` ORDER BY o."updatedAt" ASC`, args...)
	if err != nil {
		httpx.Error(w, 500, "Could not load laundry queue")
		return
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var id, no, status, bid, branch, name, phone string
		var express bool
		var notes *string
		var updated any
		if rows.Scan(&id, &no, &status, &bid, &branch, &express, &notes, &updated, &name, &phone) != nil {
			continue
		}
		itemRows, _ := tx.Query(r.Context(), `SELECT oi."id",oi."description",oi."quantity",oi."unit",oi."garmentNotes",ls."id",ls."name" FROM "OrderItem" oi JOIN "LaundryService" ls ON ls."id"=oi."laundryServiceId" WHERE oi."orderId"=$1 ORDER BY oi."createdAt"`, id)
		items := []map[string]any{}
		if itemRows != nil {
			for itemRows.Next() {
				var iid, unit, sid, sname string
				var desc, gn *string
				var qty int
				if itemRows.Scan(&iid, &desc, &qty, &unit, &gn, &sid, &sname) == nil {
					items = append(items, map[string]any{"id": iid, "description": desc, "quantity": qty, "unit": unit, "garmentNotes": gn, "service": map[string]any{"id": sid, "name": sname}})
				}
			}
			itemRows.Close()
		}
		logRows, _ := tx.Query(r.Context(), `SELECT l."id",l."stage"::text,l."notes",l."startedAt",l."completedAt",l."createdAt",u."id",COALESCE(u."fullName",''),u."userType"::text FROM "LaundryOperationLog" l JOIN "User" u ON u."id"=l."actorUserId" WHERE l."orderId"=$1 ORDER BY l."createdAt" DESC LIMIT 20`, id)
		logs := []map[string]any{}
		if logRows != nil {
			for logRows.Next() {
				var lid, stage, uid, uname, urole string
				var n *string
				var started, created any
				var completed any
				if logRows.Scan(&lid, &stage, &n, &started, &completed, &created, &uid, &uname, &urole) == nil {
					logs = append(logs, map[string]any{"id": lid, "stage": stage, "notes": n, "startedAt": started, "completedAt": completed, "createdAt": created, "actor": map[string]any{"id": uid, "fullName": uname, "userType": urole}})
				}
			}
			logRows.Close()
		}
		out = append(out, map[string]any{"id": id, "orderNumber": no, "status": status, "businessId": bid, "branchId": branch, "isExpress": express, "notes": notes, "updatedAt": updated, "customer": map[string]any{"fullName": name, "phone": phone}, "items": items, "operationLogs": logs})
	}
	httpx.JSON(w, 200, map[string]any{"orders": out})
}

func (h *Handler) Advance(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	oid := chi.URLParam(r, "id")
	var in advanceIn
	if json.NewDecoder(r.Body).Decode(&in) != nil || !stages[in.To] {
		httpx.Error(w, 400, "Invalid laundry transition")
		return
	}
	tx, err := h.db.Begin(r.Context())
	if err != nil {
		httpx.Error(w, 500, "Could not advance laundry stage")
		return
	}
	defer tx.Rollback(r.Context())
	var from, bid string
	if tx.QueryRow(r.Context(), `SELECT "status"::text,"businessId" FROM "Order" WHERE "id"=$1 AND "deletedAt" IS NULL FOR UPDATE`, oid).Scan(&from, &bid) != nil {
		httpx.Error(w, 404, "Order not found")
		return
	}
	if !stages[from] {
		httpx.Error(w, 409, "Order is not in laundry processing")
		return
	}
	ids, ok := businessIDs(tx, r, c.UserType, c.Subject)
	if !ok || (c.UserType != auth.RoleAdmin && !hasID(ids, bid)) {
		httpx.Error(w, 403, "Forbidden")
		return
	}
	if !sm.CanTransition(sm.Status(from), sm.Status(in.To), sm.Actor(c.UserType)) {
		httpx.JSON(w, 409, map[string]any{"error": "Invalid laundry stage transition", "from": from, "to": in.To, "allowed": sm.AllowedTransitions(sm.Status(from), sm.Actor(c.UserType))})
		return
	}
	tag, err := tx.Exec(r.Context(), `UPDATE "Order" SET "status"=$2::"OrderStatus","updatedAt"=NOW() WHERE "id"=$1 AND "status"=$3::"OrderStatus"`, oid, in.To, from)
	if err != nil || tag.RowsAffected() != 1 {
		httpx.Error(w, 409, "Order changed; reload and retry")
		return
	}
	_, err = tx.Exec(r.Context(), `UPDATE "LaundryOperationLog" SET "completedAt"=COALESCE("completedAt",NOW()) WHERE "orderId"=$1 AND "stage"=$2::"OrderStatus" AND "completedAt" IS NULL`, oid, from)
	if err == nil {
		_, err = tx.Exec(r.Context(), `INSERT INTO "LaundryOperationLog" ("id","orderId","stage","actorUserId","notes","startedAt","createdAt") VALUES(gen_random_uuid(),$1,$2::"OrderStatus",$3,NULLIF($4,''),NOW(),NOW())`, oid, in.To, c.Subject, in.Notes)
	}
	if err == nil {
		_, err = tx.Exec(r.Context(), `INSERT INTO "OrderStatusHistory" ("id","orderId","fromStatus","toStatus","actorUserId","actorType","notes","createdAt") VALUES(gen_random_uuid(),$1,$2::"OrderStatus",$3::"OrderStatus",$4,$5,NULLIF($6,''),NOW())`, oid, from, in.To, c.Subject, c.UserType, in.Notes)
	}
	if err == nil {
		_, err = tx.Exec(r.Context(), `INSERT INTO "OrderTimeline" ("id","orderId","status","notes","createdAt") VALUES(gen_random_uuid(),$1,$2::"OrderStatus",NULLIF($3,''),NOW())`, oid, in.To, in.Notes)
	}
	if err != nil || tx.Commit(r.Context()) != nil {
		httpx.Error(w, 500, "Could not record laundry transition")
		return
	}
	httpx.JSON(w, 200, map[string]any{"id": oid, "from": from, "status": in.To})
}

func (h *Handler) Note(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	oid := chi.URLParam(r, "id")
	var in noteIn
	if json.NewDecoder(r.Body).Decode(&in) != nil || len(in.Notes) < 1 || len(in.Notes) > 2000 {
		httpx.Error(w, 400, "A note between 1 and 2000 characters is required")
		return
	}
	tx, err := h.db.Begin(r.Context())
	if err != nil {
		httpx.Error(w, 500, "Could not add note")
		return
	}
	defer tx.Rollback(r.Context())
	var stage, bid string
	if tx.QueryRow(r.Context(), `SELECT "status"::text,"businessId" FROM "Order" WHERE "id"=$1 AND "deletedAt" IS NULL FOR UPDATE`, oid).Scan(&stage, &bid) != nil {
		httpx.Error(w, 404, "Order not found")
		return
	}
	if !stages[stage] {
		httpx.Error(w, 409, "Operational notes are only available during laundry processing")
		return
	}
	ids, ok := businessIDs(tx, r, c.UserType, c.Subject)
	if !ok || (c.UserType != auth.RoleAdmin && !hasID(ids, bid)) {
		httpx.Error(w, 403, "Forbidden")
		return
	}
	var id string
	err = tx.QueryRow(r.Context(), `INSERT INTO "LaundryOperationLog" ("id","orderId","stage","actorUserId","notes","startedAt","completedAt","createdAt") VALUES(gen_random_uuid(),$1,$2::"OrderStatus",$3,$4,NOW(),NOW(),NOW()) RETURNING "id"`, oid, stage, c.Subject, in.Notes).Scan(&id)
	if err != nil || tx.Commit(r.Context()) != nil {
		httpx.Error(w, 500, "Could not add operational note")
		return
	}
	httpx.JSON(w, 201, map[string]any{"id": id, "orderId": oid, "stage": stage, "notes": in.Notes, "actorUserId": c.Subject})
}

func itoa(n int) string {
	if n < 10 {
		return string(rune('0' + n))
	}
	return "10"
}
