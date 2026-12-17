package dispatch

import (
	"encoding/json"
	"github.com/Chuksbrownj/Savi/backend-go/internal/auth"
	"github.com/Chuksbrownj/Savi/backend-go/internal/httpx"
	sm "github.com/Chuksbrownj/Savi/backend-go/internal/orders"
	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"net/http"
	"strings"
	"time"
)

type Handler struct{ db *pgxpool.Pool }

func New(db *pgxpool.Pool) *Handler { return &Handler{db: db} }

type assignIn struct{ OrderID, RiderID, TaskType string }
type reassignIn struct {
	RiderID string `json:"riderId"`
}
type cancelIn struct {
	Reason string `json:"reason"`
}
type proofIn struct {
	ImageURL      string   `json:"imageUrl"`
	SignatureURL  string   `json:"signatureUrl"`
	RecipientName string   `json:"recipientName"`
	Notes         string   `json:"notes"`
	Lat           *float64 `json:"lat"`
	Lng           *float64 `json:"lng"`
}
type actionIn struct {
	Action string   `json:"action"`
	Reason string   `json:"reason"`
	Proof  *proofIn `json:"proof"`
}

func businessAccess(tx pgx.Tx, r *http.Request, role, user, bid string) bool {
	if role == auth.RoleAdmin {
		return true
	}
	var ok bool
	if role == auth.RoleBusinessOwner {
		_ = tx.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM "Business" WHERE "id"=$1 AND "ownerUserId"=$2 AND "isActive"=true AND "deletedAt" IS NULL)`, bid, user).Scan(&ok)
	} else if role == auth.RoleStaff {
		_ = tx.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM "StaffProfile" WHERE "businessId"=$1 AND "userId"=$2 AND "isActive"=true)`, bid, user).Scan(&ok)
	}
	return ok
}
func transition(tx pgx.Tx, r *http.Request, oid, to, user, role, note string) error {
	var from string
	if err := tx.QueryRow(r.Context(), `SELECT "status"::text FROM "Order" WHERE "id"=$1 FOR UPDATE`, oid).Scan(&from); err != nil {
		return err
	}
	if !sm.CanTransition(sm.Status(from), sm.Status(to), sm.Actor(role)) {
		return pgx.ErrNoRows
	}
	tag, err := tx.Exec(r.Context(), `UPDATE "Order" SET "status"=$2::"OrderStatus","updatedAt"=NOW() WHERE "id"=$1 AND "status"=$3::"OrderStatus"`, oid, to, from)
	if err != nil || tag.RowsAffected() != 1 {
		return pgx.ErrNoRows
	}
	_, err = tx.Exec(r.Context(), `INSERT INTO "OrderStatusHistory" ("id","orderId","fromStatus","toStatus","actorUserId","actorType","notes","createdAt") VALUES(gen_random_uuid(),$1,$2::"OrderStatus",$3::"OrderStatus",$4,$5,NULLIF($6,''),NOW())`, oid, from, to, user, role, note)
	if err == nil {
		_, err = tx.Exec(r.Context(), `INSERT INTO "OrderTimeline" ("id","orderId","status","notes","createdAt") VALUES(gen_random_uuid(),$1,$2::"OrderStatus",NULLIF($3,''),NOW())`, oid, to, note)
	}
	return err
}

func (h *Handler) Riders(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	rows, err := h.db.Query(r.Context(), `SELECT dr."id",COALESCE(u."fullName",''),COALESCE(u."phone",''),COALESCE(u."email",''),dr."availability"::text,dr."rating",dr."totalDeliveries",dr."businessId" FROM "DispatchRiderProfile" dr JOIN "User" u ON u."id"=dr."userId" WHERE dr."isActive"=true AND ($1='Admin' OR dr."businessId" IN (SELECT "id" FROM "Business" WHERE "ownerUserId"=$2 UNION SELECT "businessId" FROM "StaffProfile" WHERE "userId"=$2 AND "isActive"=true)) ORDER BY COALESCE(u."fullName",u."email",'')`, c.UserType, c.Subject)
	if err != nil {
		httpx.Error(w, 500, "Could not load riders")
		return
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var id, full, phone, email, av, bid string
		var rating float64
		var total int
		if rows.Scan(&id, &full, &phone, &email, &av, &rating, &total, &bid) == nil {
			parts := strings.Fields(full)
			fn, ln := full, ""
			if len(parts) >= 1 {
				fn = parts[0]
			}
			if len(parts) >= 2 {
				ln = strings.Join(parts[1:], " ")
			}
			if fn == "" {
				fn = email
			}
			out = append(out, map[string]any{"id": id, "firstName": fn, "lastName": ln, "fullName": full, "phone": phone, "email": email, "availability": av, "rating": rating, "totalDeliveries": total, "businessId": bid})
		}
	}
	httpx.JSON(w, 200, map[string]any{"riders": out})
}

func (h *Handler) Assign(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	var in struct {
		OrderID  string `json:"orderId"`
		RiderID  string `json:"riderId"`
		TaskType string `json:"taskType"`
	}
	if json.NewDecoder(r.Body).Decode(&in) != nil || (in.TaskType != "Pickup" && in.TaskType != "Delivery") {
		httpx.Error(w, 400, "Invalid assignment")
		return
	}
	tx, _ := h.db.Begin(r.Context())
	defer tx.Rollback(r.Context())
	var bid, status, mode string
	if tx.QueryRow(r.Context(), `SELECT "businessId","status"::text,"deliveryMode"::text FROM "Order" WHERE "id"=$1 AND "deletedAt" IS NULL FOR UPDATE`, in.OrderID).Scan(&bid, &status, &mode) != nil {
		httpx.Error(w, 404, "Order not found")
		return
	}
	if !businessAccess(tx, r, c.UserType, c.Subject, bid) {
		httpx.Error(w, 403, "Forbidden")
		return
	}
	required := (in.TaskType == "Pickup" && (mode == "RoundTrip" || mode == "PickupOnly")) || (in.TaskType == "Delivery" && (mode == "RoundTrip" || mode == "DeliveryOnly"))
	expected := "AwaitingPickupAssignment"
	target := "PickupAssigned"
	if in.TaskType == "Delivery" {
		expected = "ReadyForDelivery"
		target = "DeliveryAssigned"
	}
	if !required || status != expected {
		httpx.Error(w, 412, "Order is not ready for this dispatch assignment")
		return
	}
	var av string
	if tx.QueryRow(r.Context(), `SELECT "availability"::text FROM "DispatchRiderProfile" WHERE "id"=$1 AND "businessId"=$2 AND "isActive"=true`, in.RiderID, bid).Scan(&av) != nil || av != "Online" {
		httpx.Error(w, 412, "Rider must be active, online, and belong to this business")
		return
	}
	var exists bool
	_ = tx.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM "DispatchTask" WHERE "orderId"=$1 AND "type"=$2::"DispatchTaskType" AND "status" IN ('Assigned','Accepted','InProgress'))`, in.OrderID, in.TaskType).Scan(&exists)
	if exists {
		httpx.Error(w, 409, "Dispatch leg already has an active assignment")
		return
	}
	var tid string
	if tx.QueryRow(r.Context(), `INSERT INTO "DispatchTask" ("id","orderId","riderId","businessId","type","status","assignedAt","createdAt","updatedAt") VALUES(gen_random_uuid(),$1,$2,$3,$4::"DispatchTaskType",'Assigned',NOW(),NOW(),NOW()) RETURNING "id"`, in.OrderID, in.RiderID, bid, in.TaskType).Scan(&tid) != nil {
		httpx.Error(w, 500, "Could not assign rider")
		return
	}
	if transition(tx, r, in.OrderID, target, c.Subject, c.UserType, in.TaskType+" rider assigned") != nil {
		httpx.Error(w, 409, "Could not transition order")
		return
	}
	if tx.Commit(r.Context()) != nil {
		httpx.Error(w, 500, "Could not commit assignment")
		return
	}
	httpx.JSON(w, 201, map[string]any{"id": tid, "status": "Assigned"})
}

func (h *Handler) Reassign(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	var in reassignIn
	if json.NewDecoder(r.Body).Decode(&in) != nil {
		httpx.Error(w, 400, "Invalid request")
		return
	}
	tx, _ := h.db.Begin(r.Context())
	defer tx.Rollback(r.Context())
	id := chi.URLParam(r, "id")
	var bid, status string
	if tx.QueryRow(r.Context(), `SELECT "businessId","status"::text FROM "DispatchTask" WHERE "id"=$1 FOR UPDATE`, id).Scan(&bid, &status) != nil {
		httpx.Error(w, 404, "Task not found")
		return
	}
	if !businessAccess(tx, r, c.UserType, c.Subject, bid) {
		httpx.Error(w, 403, "Forbidden")
		return
	}
	if status != "Assigned" && status != "Rejected" {
		httpx.Error(w, 412, "Only unstarted or rejected tasks can be reassigned")
		return
	}
	var ok bool
	_ = tx.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM "DispatchRiderProfile" WHERE "id"=$1 AND "businessId"=$2 AND "isActive"=true AND "availability"='Online')`, in.RiderID, bid).Scan(&ok)
	if !ok {
		httpx.Error(w, 412, "New rider must be active and online")
		return
	}
	_, err := tx.Exec(r.Context(), `UPDATE "DispatchTask" SET "riderId"=$2,"status"='Assigned',"assignedAt"=NOW(),"acceptedAt"=NULL,"rejectedAt"=NULL,"rejectionReason"=NULL,"updatedAt"=NOW() WHERE "id"=$1`, id, in.RiderID)
	if err != nil || tx.Commit(r.Context()) != nil {
		httpx.Error(w, 500, "Could not reassign")
		return
	}
	httpx.JSON(w, 200, map[string]any{"id": id, "status": "Assigned"})
}

func (h *Handler) Cancel(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	var in cancelIn
	_ = json.NewDecoder(r.Body).Decode(&in)
	tx, _ := h.db.Begin(r.Context())
	defer tx.Rollback(r.Context())
	id := chi.URLParam(r, "id")
	var bid, oid, typ, status, ostatus string
	var rider *string
	if tx.QueryRow(r.Context(), `SELECT dt."businessId",dt."orderId",dt."type"::text,dt."status"::text,dt."riderId",o."status"::text FROM "DispatchTask" dt JOIN "Order" o ON o."id"=dt."orderId" WHERE dt."id"=$1 FOR UPDATE OF dt,o`, id).Scan(&bid, &oid, &typ, &status, &rider, &ostatus) != nil {
		httpx.Error(w, 404, "Task not found")
		return
	}
	if !businessAccess(tx, r, c.UserType, c.Subject, bid) {
		httpx.Error(w, 403, "Forbidden")
		return
	}
	if status == "Completed" || status == "Cancelled" {
		httpx.Error(w, 409, "Task is already closed")
		return
	}
	_, _ = tx.Exec(r.Context(), `UPDATE "DispatchTask" SET "status"='Cancelled',"cancelledAt"=NOW(),"cancellationReason"=NULLIF($2,''),"updatedAt"=NOW() WHERE "id"=$1`, id, in.Reason)
	if rider != nil {
		_, _ = tx.Exec(r.Context(), `UPDATE "DispatchRiderProfile" SET "availability"='Online',"updatedAt"=NOW() WHERE "id"=$1 AND "availability"='OnJob'`, *rider)
	}
	expected, target := "PickupAssigned", "AwaitingPickupAssignment"
	if typ == "Delivery" {
		expected, target = "DeliveryAssigned", "ReadyForDelivery"
	}
	if ostatus == expected {
		if transition(tx, r, oid, target, c.Subject, c.UserType, typ+" assignment cancelled. "+in.Reason) != nil {
			httpx.Error(w, 409, "Could not rollback order assignment")
			return
		}
	}
	if tx.Commit(r.Context()) != nil {
		httpx.Error(w, 500, "Could not cancel")
		return
	}
	httpx.JSON(w, 200, map[string]any{"ok": true})
}

func (h *Handler) Jobs(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	rows, err := h.db.Query(r.Context(), `SELECT dt."id",dt."orderId",dt."type"::text,dt."status"::text,dt."assignedAt",dt."completedAt",o."orderNumber",o."status"::text,COALESCE(cu."fullName",''),COALESCE(cu."phone",''),COALESCE(pa."line1",''),COALESCE(pa."city",''),pa."lat",pa."lng",COALESCE(da."line1",''),COALESCE(da."city",''),da."lat",da."lng" FROM "DispatchTask" dt JOIN "DispatchRiderProfile" dr ON dr."id"=dt."riderId" JOIN "Order" o ON o."id"=dt."orderId" JOIN "CustomerProfile" cp ON cp."id"=o."customerId" JOIN "User" cu ON cu."id"=cp."userId" LEFT JOIN "Address" pa ON pa."id"=o."pickupAddressId" LEFT JOIN "Address" da ON da."id"=o."deliveryAddressId" WHERE dr."userId"=$1 AND dr."isActive"=true AND dt."status" NOT IN ('Cancelled','Rejected') ORDER BY dt."createdAt" DESC LIMIT 50`, c.Subject)
	if err != nil {
		httpx.Error(w, 500, "Could not load jobs")
		return
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var id, oid, typ, status, no, os, cname, cphone, pLine1, pCity, dLine1, dCity string
		var at, completed *time.Time
		var pLat, pLng, dLat, dLng *float64
		if rows.Scan(&id, &oid, &typ, &status, &at, &completed, &no, &os, &cname, &cphone, &pLine1, &pCity, &pLat, &pLng, &dLine1, &dCity, &dLat, &dLng) == nil {
			address := strings.Trim(strings.Join([]string{pLine1, pCity}, ", "), ", ")
			targetLat, targetLng := pLat, pLng
			if typ == "Delivery" && dLine1 != "" {
				address = strings.Trim(strings.Join([]string{dLine1, dCity}, ", "), ", ")
				targetLat, targetLng = dLat, dLng
			}
			out = append(out, map[string]any{
				"id": id, "orderId": oid, "type": typ, "status": status, "assignedAt": at, "completedAt": completed,
				"orderNumber": no, "orderStatus": os, "customerName": cname, "customerPhone": cphone,
				"address": address, "targetLat": targetLat, "targetLng": targetLng,
			})
		}
	}
	httpx.JSON(w, 200, map[string]any{"jobs": out})
}

func (h *Handler) Action(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	var in actionIn
	if json.NewDecoder(r.Body).Decode(&in) != nil {
		httpx.Error(w, 400, "Invalid action")
		return
	}
	tx, _ := h.db.Begin(r.Context())
	defer tx.Rollback(r.Context())
	id := chi.URLParam(r, "id")
	var rid, oid, typ, status string
	if tx.QueryRow(r.Context(), `SELECT dr."id",dt."orderId",dt."type"::text,dt."status"::text FROM "DispatchTask" dt JOIN "DispatchRiderProfile" dr ON dr."id"=dt."riderId" WHERE dt."id"=$1 AND dr."userId"=$2 AND dr."isActive"=true FOR UPDATE OF dt,dr`, id, c.Subject).Scan(&rid, &oid, &typ, &status) != nil {
		httpx.Error(w, 404, "Assigned task not found")
		return
	}
	switch in.Action {
	case "accept":
		if status != "Assigned" {
			httpx.Error(w, 409, "Only assigned tasks can be accepted")
			return
		}
		_, _ = tx.Exec(r.Context(), `UPDATE "DispatchRiderProfile" SET "availability"='OnJob',"updatedAt"=NOW() WHERE "id"=$1`, rid)
		_, _ = tx.Exec(r.Context(), `UPDATE "DispatchTask" SET "status"='Accepted',"acceptedAt"=NOW(),"updatedAt"=NOW() WHERE "id"=$1`, id)
	case "reject":
		if status != "Assigned" {
			httpx.Error(w, 409, "Only assigned tasks can be rejected")
			return
		}
		reason := in.Reason
		if reason == "" {
			reason = "Rider rejected assignment."
		}
		_, _ = tx.Exec(r.Context(), `UPDATE "DispatchTask" SET "status"='Rejected',"rejectedAt"=NOW(),"rejectionReason"=$2,"updatedAt"=NOW() WHERE "id"=$1`, id, reason)
	case "start":
		if status != "Accepted" {
			httpx.Error(w, 412, "Accept the assignment before starting it")
			return
		}
		target := "PickupInProgress"
		if typ == "Delivery" {
			target = "OutForDelivery"
		}
		if transition(tx, r, oid, target, c.Subject, auth.RoleDispatchRider, "Rider started "+typ) != nil {
			httpx.Error(w, 409, "Invalid order transition")
			return
		}
		_, _ = tx.Exec(r.Context(), `UPDATE "DispatchTask" SET "status"='InProgress',"updatedAt"=NOW() WHERE "id"=$1`, id)
	case "complete":
		if status != "InProgress" {
			httpx.Error(w, 412, "Start the task before completing it")
			return
		}
		if in.Proof == nil || (in.Proof.ImageURL == "" && in.Proof.SignatureURL == "" && in.Proof.RecipientName == "") {
			httpx.Error(w, 412, "Proof of handoff is required")
			return
		}
		target := "LaundryReceived"
		if typ == "Delivery" {
			target = "Delivered"
		}
		if transition(tx, r, oid, target, c.Subject, auth.RoleDispatchRider, typ+" completed with proof of handoff") != nil {
			httpx.Error(w, 409, "Invalid order transition")
			return
		}
		_, err := tx.Exec(r.Context(), `INSERT INTO "ProofOfDelivery" ("id","dispatchTaskId","imageUrl","signatureUrl","recipientName","notes","lat","lng","capturedAt","createdAt","updatedAt") VALUES(gen_random_uuid(),$1,NULLIF($2,''),NULLIF($3,''),NULLIF($4,''),NULLIF($5,''),$6,$7,NOW(),NOW(),NOW()) ON CONFLICT ("dispatchTaskId") DO UPDATE SET "imageUrl"=EXCLUDED."imageUrl","signatureUrl"=EXCLUDED."signatureUrl","recipientName"=EXCLUDED."recipientName","notes"=EXCLUDED."notes","lat"=EXCLUDED."lat","lng"=EXCLUDED."lng","capturedAt"=NOW(),"updatedAt"=NOW()`, id, in.Proof.ImageURL, in.Proof.SignatureURL, in.Proof.RecipientName, in.Proof.Notes, in.Proof.Lat, in.Proof.Lng)
		if err != nil {
			httpx.Error(w, 500, "Could not save proof")
			return
		}
		_, _ = tx.Exec(r.Context(), `UPDATE "DispatchTask" SET "status"='Completed',"completedAt"=NOW(),"updatedAt"=NOW() WHERE "id"=$1`, id)
		_, _ = tx.Exec(r.Context(), `UPDATE "DispatchRiderProfile" SET "availability"='Online',"totalDeliveries"="totalDeliveries"+1,"updatedAt"=NOW() WHERE "id"=$1`, rid)
	default:
		httpx.Error(w, 400, "Unknown action")
		return
	}
	if tx.Commit(r.Context()) != nil {
		httpx.Error(w, 500, "Could not complete dispatch action")
		return
	}
	httpx.JSON(w, 200, map[string]any{"id": id, "action": in.Action, "ok": true})
}

func (h *Handler) UpdateAvailability(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	var in struct {
		Availability string `json:"availability"`
	}
	if json.NewDecoder(r.Body).Decode(&in) != nil || (in.Availability != "Online" && in.Availability != "Offline") {
		httpx.Error(w, 400, "Invalid availability (must be Online or Offline)")
		return
	}
	_, err := h.db.Exec(r.Context(), `UPDATE "DispatchRiderProfile" SET "availability"=$1::"RiderAvailability","updatedAt"=NOW() WHERE "userId"=$2 AND "isActive"=true`, in.Availability, c.Subject)
	if err != nil {
		httpx.Error(w, 500, "Could not update availability")
		return
	}
	httpx.JSON(w, 200, map[string]any{"availability": in.Availability, "ok": true})
}

func (h *Handler) ToggleRiderStatus(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	var newAv string
	err := h.db.QueryRow(r.Context(), `UPDATE "DispatchRiderProfile" SET "availability"=CASE WHEN "availability"='Online' THEN 'Offline'::"RiderAvailability" ELSE 'Online'::"RiderAvailability" END,"updatedAt"=NOW() WHERE "id"=$1 RETURNING "availability"::text`, id).Scan(&newAv)
	if err != nil {
		httpx.Error(w, 500, "Could not toggle rider status")
		return
	}
	httpx.JSON(w, 200, map[string]any{"availability": newAv, "ok": true})
}
