package customerexperience

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/Chuksbrownj/Savi/backend-go/internal/auth"
	"github.com/Chuksbrownj/Savi/backend-go/internal/httpx"
	sm "github.com/Chuksbrownj/Savi/backend-go/internal/orders"
	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Handler struct{ db *pgxpool.Pool }

func New(db *pgxpool.Pool) *Handler { return &Handler{db: db} }

type cancelIn struct {
	Reason string `json:"reason"`
}

func (h *Handler) Cancel(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	oid := chi.URLParam(r, "id")
	var in cancelIn
	_ = json.NewDecoder(r.Body).Decode(&in)
	in.Reason = strings.TrimSpace(in.Reason)
	if len(in.Reason) > 300 || (in.Reason != "" && len(in.Reason) < 3) {
		httpx.Error(w, 400, "Invalid cancellation reason")
		return
	}

	tx, err := h.db.Begin(r.Context())
	if err != nil {
		httpx.Error(w, 500, "Could not cancel order")
		return
	}
	defer tx.Rollback(r.Context())
	var from, customerUserID string
	err = tx.QueryRow(r.Context(), `SELECT o."status"::text,cp."userId" FROM "Order" o JOIN "CustomerProfile" cp ON cp."id"=o."customerId" WHERE o."id"=$1 AND o."deletedAt" IS NULL FOR UPDATE OF o`, oid).Scan(&from, &customerUserID)
	if err != nil || customerUserID != c.Subject {
		httpx.Error(w, 404, "Order not found")
		return
	}
	if from != string(sm.Draft) && from != string(sm.AwaitingPayment) {
		httpx.Error(w, 409, "Customer cancellation is only available before payment confirmation. Contact support for later cancellations.")
		return
	}
	if !sm.CanTransition(sm.Status(from), sm.Cancelled, sm.Customer) {
		httpx.Error(w, 409, "Order cannot be cancelled")
		return
	}
	note := in.Reason
	if note == "" {
		note = "Cancelled by customer"
	}
	tag, err := tx.Exec(r.Context(), `UPDATE "Order" SET "status"='Cancelled',"updatedAt"=NOW() WHERE "id"=$1 AND "status"=$2::"OrderStatus"`, oid, from)
	if err != nil || tag.RowsAffected() != 1 {
		httpx.Error(w, 409, "Order changed; reload and retry")
		return
	}
	_, err = tx.Exec(r.Context(), `INSERT INTO "OrderStatusHistory" ("id","orderId","fromStatus","toStatus","actorUserId","actorType","notes","createdAt") VALUES(gen_random_uuid(),$1,$2::"OrderStatus",'Cancelled',$3,'Customer',$4,NOW())`, oid, from, c.Subject, note)
	if err == nil {
		_, err = tx.Exec(r.Context(), `INSERT INTO "OrderTimeline" ("id","orderId","status","notes","createdAt") VALUES(gen_random_uuid(),$1,'Cancelled',$2,NOW())`, oid, note)
	}
	if err != nil || tx.Commit(r.Context()) != nil {
		httpx.Error(w, 500, "Could not record cancellation")
		return
	}
	httpx.JSON(w, 200, map[string]any{"order": map[string]any{"id": oid, "status": "Cancelled"}})
}

func (h *Handler) Complete(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	oid := chi.URLParam(r, "id")
	tx, err := h.db.Begin(r.Context())
	if err != nil {
		httpx.Error(w, 500, "Could not complete order")
		return
	}
	defer tx.Rollback(r.Context())
	var from, customerUserID string
	err = tx.QueryRow(r.Context(), `SELECT o."status"::text,cp."userId" FROM "Order" o JOIN "CustomerProfile" cp ON cp."id"=o."customerId" WHERE o."id"=$1 AND o."deletedAt" IS NULL FOR UPDATE OF o`, oid).Scan(&from, &customerUserID)
	if err != nil || customerUserID != c.Subject || from != "Delivered" {
		httpx.Error(w, 404, "Delivered order not found")
		return
	}
	if !sm.CanTransition(sm.Status(from), sm.Completed, sm.Customer) {
		httpx.Error(w, 409, "Order cannot be completed")
		return
	}
	tag, err := tx.Exec(r.Context(), `UPDATE "Order" SET "status"='Completed',"updatedAt"=NOW() WHERE "id"=$1 AND "status"='Delivered'`, oid)
	if err != nil || tag.RowsAffected() != 1 {
		httpx.Error(w, 409, "Order changed; reload and retry")
		return
	}
	note := "Receipt confirmed by customer"
	_, err = tx.Exec(r.Context(), `INSERT INTO "OrderStatusHistory" ("id","orderId","fromStatus","toStatus","actorUserId","actorType","notes","createdAt") VALUES(gen_random_uuid(),$1,'Delivered','Completed',$2,'Customer',$3,NOW())`, oid, c.Subject, note)
	if err == nil {
		_, err = tx.Exec(r.Context(), `INSERT INTO "OrderTimeline" ("id","orderId","status","notes","createdAt") VALUES(gen_random_uuid(),$1,'Completed',$2,NOW())`, oid, note)
	}
	if err != nil || tx.Commit(r.Context()) != nil {
		httpx.Error(w, 500, "Could not record completion")
		return
	}
	httpx.JSON(w, 200, map[string]any{"order": map[string]any{"id": oid, "status": "Completed"}})
}

type ratingIn struct {
	OrderID string `json:"orderId"`
	Score   int    `json:"score"`
	Comment string `json:"comment"`
}

func (h *Handler) Rating(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	var in ratingIn
	if json.NewDecoder(r.Body).Decode(&in) != nil || in.OrderID == "" || in.Score < 1 || in.Score > 5 || len(in.Comment) > 1000 {
		httpx.Error(w, 400, "Invalid rating")
		return
	}
	var customerID, businessID string
	var riderID *string
	err := h.db.QueryRow(r.Context(), `SELECT o."customerId",o."businessId",(SELECT dt."riderId" FROM "DispatchTask" dt WHERE dt."orderId"=o."id" AND dt."type"='Delivery' AND dt."status"='Completed' ORDER BY dt."completedAt" DESC NULLS LAST LIMIT 1) FROM "Order" o JOIN "CustomerProfile" cp ON cp."id"=o."customerId" WHERE o."id"=$1 AND cp."userId"=$2 AND o."status"='Completed' AND o."deletedAt" IS NULL`, in.OrderID, c.Subject).Scan(&customerID, &businessID, &riderID)
	if err != nil {
		httpx.Error(w, 409, "Only your completed orders can be rated")
		return
	}
	var id string
	var created, updated time.Time
	err = h.db.QueryRow(r.Context(), `INSERT INTO "Rating" ("id","orderId","customerId","riderId","businessId","score","comment","createdAt","updatedAt") VALUES(gen_random_uuid(),$1,$2,$3,$4,$5,NULLIF($6,''),NOW(),NOW()) ON CONFLICT ("orderId") DO UPDATE SET "riderId"=EXCLUDED."riderId","score"=EXCLUDED."score","comment"=EXCLUDED."comment","updatedAt"=NOW() RETURNING "id","createdAt","updatedAt"`, in.OrderID, customerID, riderID, businessID, in.Score, strings.TrimSpace(in.Comment)).Scan(&id, &created, &updated)
	if err != nil {
		httpx.Error(w, 500, "Could not save rating")
		return
	}
	httpx.JSON(w, 201, map[string]any{"rating": map[string]any{"id": id, "orderId": in.OrderID, "score": in.Score, "comment": in.Comment, "createdAt": created, "updatedAt": updated}})
}

type supportIn struct {
	OrderID     string `json:"orderId"`
	Subject     string `json:"subject"`
	Description string `json:"description"`
}

func (h *Handler) Support(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	if r.Method == http.MethodGet {
		h.listSupport(w, r, c.Subject)
		return
	}
	var in supportIn
	if json.NewDecoder(r.Body).Decode(&in) != nil {
		httpx.Error(w, 400, "Invalid support request")
		return
	}
	in.Subject = strings.TrimSpace(in.Subject)
	in.Description = strings.TrimSpace(in.Description)
	if len(in.Subject) < 3 || len(in.Subject) > 120 || len(in.Description) < 10 || len(in.Description) > 3000 {
		httpx.Error(w, 400, "Invalid support request")
		return
	}
	if in.OrderID != "" {
		var ok bool
		_ = h.db.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM "Order" o JOIN "CustomerProfile" cp ON cp."id"=o."customerId" WHERE o."id"=$1 AND cp."userId"=$2 AND o."deletedAt" IS NULL)`, in.OrderID, c.Subject).Scan(&ok)
		if !ok {
			httpx.Error(w, 404, "Order not found")
			return
		}
	}
	var id, status string
	var created time.Time
	err := h.db.QueryRow(r.Context(), `INSERT INTO "SupportTicket" ("id","userId","orderId","subject","description","status","createdAt","updatedAt") VALUES(gen_random_uuid(),$1,NULLIF($2,''),$3,$4,'Open',NOW(),NOW()) RETURNING "id","status"::text,"createdAt"`, c.Subject, in.OrderID, in.Subject, in.Description).Scan(&id, &status, &created)
	if err != nil {
		httpx.Error(w, 500, "Could not create support ticket")
		return
	}
	httpx.JSON(w, 201, map[string]any{"ticket": map[string]any{"id": id, "orderId": in.OrderID, "subject": in.Subject, "description": in.Description, "status": status, "createdAt": created}})
}
func (h *Handler) listSupport(w http.ResponseWriter, r *http.Request, userID string) {
	rows, err := h.db.Query(r.Context(), `SELECT "id",COALESCE("orderId",''),"subject","description","status"::text,"resolvedAt","createdAt","updatedAt" FROM "SupportTicket" WHERE "userId"=$1 ORDER BY "createdAt" DESC LIMIT 100`, userID)
	if err != nil {
		httpx.Error(w, 500, "Could not load support tickets")
		return
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var id, oid, sub, desc, status string
		var resolved *time.Time
		var created, updated time.Time
		if rows.Scan(&id, &oid, &sub, &desc, &status, &resolved, &created, &updated) == nil {
			out = append(out, map[string]any{"id": id, "orderId": oid, "subject": sub, "description": desc, "status": status, "resolvedAt": resolved, "createdAt": created, "updatedAt": updated})
		}
	}
	httpx.JSON(w, 200, map[string]any{"tickets": out})
}
