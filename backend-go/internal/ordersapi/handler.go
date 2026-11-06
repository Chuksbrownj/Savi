package ordersapi

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"github.com/Chuksbrownj/Savi/backend-go/internal/auth"
	"github.com/Chuksbrownj/Savi/backend-go/internal/httpx"
	"github.com/Chuksbrownj/Savi/backend-go/internal/money"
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

type itemIn struct {
	LaundryServiceID string `json:"laundryServiceId"`
	PricingID        string `json:"pricingId"`
	Quantity         int    `json:"quantity"`
	Description      string `json:"description"`
	GarmentNotes     string `json:"garmentNotes"`
}
type addressIn struct {
	Label         string   `json:"label"`
	Line1         string   `json:"line1"`
	Line2         string   `json:"line2"`
	City          string   `json:"city"`
	State         string   `json:"state"`
	Country       string   `json:"country"`
	Lat           *float64 `json:"lat"`
	Lng           *float64 `json:"lng"`
	SaveToProfile bool     `json:"saveToProfile"`
}

type createIn struct {
	BusinessID          string      `json:"businessId"`
	BranchID            string      `json:"branchId"`
	PickupAddressID     string      `json:"pickupAddressId"`
	DeliveryAddressID   string      `json:"deliveryAddressId"`
	PickupAddress       *addressIn  `json:"pickupAddress"`
	DeliveryAddress     *addressIn  `json:"deliveryAddress"`
	PaymentMethod       string      `json:"paymentMethod"`
	DeliveryMode        string      `json:"deliveryMode"`
	ScheduledPickupAt   time.Time   `json:"scheduledPickupAt"`
	ScheduledDeliveryAt time.Time   `json:"scheduledDeliveryAt"`
	Notes               string      `json:"notes"`
	IsExpress           bool        `json:"isExpress"`
	Items               []itemIn    `json:"items"`
}

func orderNo() string {
	b := make([]byte, 3)
	_, _ = rand.Read(b)
	return fmt.Sprintf("SAV-%d-%s", time.Now().Unix(), strings.ToUpper(hex.EncodeToString(b)))
}
func (h *Handler) List(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	rows, err := h.db.Query(r.Context(), `SELECT o."id",o."orderNumber",o."status"::text,o."paymentStatus"::text,o."paymentMethod"::text,o."total"::text,o."currency",o."scheduledPickupAt",o."scheduledDeliveryAt",o."createdAt" FROM "Order" o JOIN "CustomerProfile" cp ON cp."id"=o."customerId" WHERE cp."userId"=$1 AND o."deletedAt" IS NULL ORDER BY o."createdAt" DESC`, c.Subject)
	if err != nil {
		httpx.Error(w, 500, "Could not load orders")
		return
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var id, no, status, pstatus, pmethod, total, currency string
		var pu, de, created time.Time
		if rows.Scan(&id, &no, &status, &pstatus, &pmethod, &total, &currency, &pu, &de, &created) == nil {
			out = append(out, map[string]any{"id": id, "orderNumber": no, "status": status, "paymentStatus": pstatus, "paymentMethod": pmethod, "total": total, "currency": currency, "scheduledPickupAt": pu, "scheduledDeliveryAt": de, "createdAt": created})
		}
	}
	httpx.JSON(w, 200, map[string]any{"orders": out})
}
func (h *Handler) Create(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	var in createIn
	if json.NewDecoder(r.Body).Decode(&in) != nil {
		httpx.Error(w, 400, "Invalid order")
		return
	}
	if len(in.Items) == 0 || len(in.Items) > 100 || !in.ScheduledDeliveryAt.After(in.ScheduledPickupAt) {
		httpx.Error(w, 400, "Invalid items or schedule")
		return
	}
	if !oneOf(in.PaymentMethod, "Full", "Part", "PayOnDelivery") || !oneOf(in.DeliveryMode, "RoundTrip", "PickupOnly", "DeliveryOnly", "CustomerArranged") {
		httpx.Error(w, 400, "Invalid payment method or delivery mode")
		return
	}
	tx, err := h.db.Begin(r.Context())
	if err != nil {
		httpx.Error(w, 500, "Could not create order")
		return
	}
	defer tx.Rollback(r.Context())
	var cp string
	if tx.QueryRow(r.Context(), `SELECT "id" FROM "CustomerProfile" WHERE "userId"=$1`, c.Subject).Scan(&cp) != nil {
		httpx.Error(w, 404, "Customer profile not found")
		return
	}
	var exists bool
	if tx.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM "Branch" WHERE "id"=$1 AND "businessId"=$2 AND "isActive"=true AND "deletedAt" IS NULL)`, in.BranchID, in.BusinessID).Scan(&exists) != nil || !exists {
		httpx.Error(w, 400, "Invalid branch for business")
		return
	}
	// Handle inline pickup address if provided
	if in.PickupAddress != nil {
		pLine1 := strings.TrimSpace(in.PickupAddress.Line1)
		if pLine1 == "" {
			httpx.Error(w, 400, "Pickup address street is required")
			return
		}
		pCity := strings.TrimSpace(in.PickupAddress.City)
		if pCity == "" {
			pCity = "Lagos"
		}
		pState := strings.TrimSpace(in.PickupAddress.State)
		if pState == "" {
			pState = "Lagos"
		}
		pCountry := strings.TrimSpace(in.PickupAddress.Country)
		if pCountry == "" {
			pCountry = "Nigeria"
		}
		var pUserId *string
		if in.PickupAddress.SaveToProfile {
			pUserId = &c.Subject
		}
		var newPickupID string
		err = tx.QueryRow(r.Context(), `INSERT INTO "Address" ("id","userId","label","line1","line2","city","state","country","lat","lng","isDefault","createdAt","updatedAt") VALUES(gen_random_uuid(),$1,NULLIF($2,''),$3,NULLIF($4,''),$5,$6,$7,$8,$9,false,NOW(),NOW()) RETURNING "id"`, pUserId, in.PickupAddress.Label, pLine1, in.PickupAddress.Line2, pCity, pState, pCountry, in.PickupAddress.Lat, in.PickupAddress.Lng).Scan(&newPickupID)
		if err != nil {
			httpx.Error(w, 500, "Could not save pickup address")
			return
		}
		in.PickupAddressID = newPickupID
	}

	// Handle inline delivery address if provided
	if in.DeliveryAddress != nil {
		dLine1 := strings.TrimSpace(in.DeliveryAddress.Line1)
		if dLine1 == "" && in.PickupAddress != nil {
			dLine1 = in.PickupAddress.Line1
		}
		if dLine1 == "" {
			httpx.Error(w, 400, "Delivery address street is required")
			return
		}
		dCity := strings.TrimSpace(in.DeliveryAddress.City)
		if dCity == "" {
			dCity = "Lagos"
		}
		dState := strings.TrimSpace(in.DeliveryAddress.State)
		if dState == "" {
			dState = "Lagos"
		}
		dCountry := strings.TrimSpace(in.DeliveryAddress.Country)
		if dCountry == "" {
			dCountry = "Nigeria"
		}
		var dUserId *string
		if in.DeliveryAddress.SaveToProfile {
			dUserId = &c.Subject
		}
		var newDeliveryID string
		err = tx.QueryRow(r.Context(), `INSERT INTO "Address" ("id","userId","label","line1","line2","city","state","country","lat","lng","isDefault","createdAt","updatedAt") VALUES(gen_random_uuid(),$1,NULLIF($2,''),$3,NULLIF($4,''),$5,$6,$7,$8,$9,false,NOW(),NOW()) RETURNING "id"`, dUserId, in.DeliveryAddress.Label, dLine1, in.DeliveryAddress.Line2, dCity, dState, dCountry, in.DeliveryAddress.Lat, in.DeliveryAddress.Lng).Scan(&newDeliveryID)
		if err != nil {
			httpx.Error(w, 500, "Could not save delivery address")
			return
		}
		in.DeliveryAddressID = newDeliveryID
	} else if in.DeliveryAddressID == "" && in.PickupAddressID != "" {
		in.DeliveryAddressID = in.PickupAddressID
	}

	if in.PickupAddressID == "" || in.DeliveryAddressID == "" {
		httpx.Error(w, 400, "Pickup and delivery addresses are required")
		return
	}

	for _, aid := range []string{in.PickupAddressID, in.DeliveryAddressID} {
		var addrValid bool
		if tx.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM "Address" WHERE "id"=$1 AND ("userId"=$2 OR "userId" IS NULL))`, aid, c.Subject).Scan(&addrValid) != nil || !addrValid {
			httpx.Error(w, 400, "Address not valid for this order")
			return
		}
	}
	type priced struct {
		in                   itemIn
		unit                 string
		unitCents, lineCents int64
	}
	ps := []priced{}
	var subtotal int64
	for _, it := range in.Items {
		if it.Quantity < 1 || it.Quantity > 100 {
			httpx.Error(w, 400, "Invalid item quantity")
			return
		}
		var sid, unit, base, surcharge string
		var active bool
		err = tx.QueryRow(r.Context(), `SELECT p."laundryServiceId",p."unit",p."basePrice"::text,p."expressSurchargePercent"::text,s."isActive" FROM "Pricing" p JOIN "LaundryService" s ON s."id"=p."laundryServiceId" WHERE p."id"=$1 AND p."businessId"=$2 AND p."deletedAt" IS NULL`, it.PricingID, in.BusinessID).Scan(&sid, &unit, &base, &surcharge, &active)
		if err != nil || sid != it.LaundryServiceID || !active {
			httpx.Error(w, 400, "Invalid service pricing")
			return
		}
		uc, e := money.ParseCents(base)
		if e != nil {
			httpx.Error(w, 500, "Invalid stored price")
			return
		}
		if in.IsExpress {
			uc, e = money.ApplyPercent(uc, surcharge)
			if e != nil {
				httpx.Error(w, 500, "Invalid stored surcharge")
				return
			}
		}
		line := uc * int64(it.Quantity)
		subtotal += line
		ps = append(ps, priced{it, unit, uc, line})
	}
	var feeText string
	err = tx.QueryRow(r.Context(), `SELECT COALESCE((SELECT "flatFeePerJob"::text FROM "DispatchFeeConfig" WHERE "businessId"=$1),'0.00')`, in.BusinessID).Scan(&feeText)
	if err != nil {
		httpx.Error(w, 500, "Could not calculate dispatch fee")
		return
	}
	fee, _ := money.ParseCents(feeText)
	var pickupFee, returnFee int64
	if in.DeliveryMode == "RoundTrip" || in.DeliveryMode == "PickupOnly" {
		pickupFee = fee
	}
	if in.DeliveryMode == "RoundTrip" || in.DeliveryMode == "DeliveryOnly" {
		returnFee = fee
	}
	deliveryFee := pickupFee + returnFee
	total := subtotal + deliveryFee
	status := "AwaitingPayment"
	if in.PaymentMethod == "PayOnDelivery" {
		status = "AwaitingPickupAssignment"
	}
	no := orderNo()
	var oid string
	err = tx.QueryRow(r.Context(), `INSERT INTO "Order" ("id","orderNumber","customerId","businessId","branchId","pickupAddressId","deliveryAddressId","status","paymentMethod","paymentStatus","subtotal","deliveryFee","pickupDispatchFee","returnDispatchFee","deliveryMode","discount","total","currency","scheduledPickupAt","scheduledDeliveryAt","isExpress","notes","createdAt","updatedAt") VALUES(gen_random_uuid(),$1,$2,$3,$4,$5,$6,$7::"OrderStatus",$8::"PaymentMethod",'Pending',$9::numeric,$10::numeric,$11::numeric,$12::numeric,$13::"DeliveryMode",0,$14::numeric,'NGN',$15,$16,$17,NULLIF($18,''),NOW(),NOW()) RETURNING "id"`, no, cp, in.BusinessID, in.BranchID, in.PickupAddressID, in.DeliveryAddressID, status, in.PaymentMethod, money.Decimal(subtotal), money.Decimal(deliveryFee), money.Decimal(pickupFee), money.Decimal(returnFee), in.DeliveryMode, money.Decimal(total), in.ScheduledPickupAt, in.ScheduledDeliveryAt, in.IsExpress, in.Notes).Scan(&oid)
	if err != nil {
		httpx.Error(w, 500, "Could not create order")
		return
	}
	for _, p := range ps {
		_, err = tx.Exec(r.Context(), `INSERT INTO "OrderItem" ("id","orderId","laundryServiceId","description","quantity","unit","unitPrice","lineTotal","garmentNotes","createdAt","updatedAt") VALUES(gen_random_uuid(),$1,$2,NULLIF($3,''),$4,$5,$6::numeric,$7::numeric,NULLIF($8,''),NOW(),NOW())`, oid, p.in.LaundryServiceID, p.in.Description, p.in.Quantity, p.unit, money.Decimal(p.unitCents), money.Decimal(p.lineCents), p.in.GarmentNotes)
		if err != nil {
			httpx.Error(w, 500, "Could not create order items")
			return
		}
	}
	note := "Order created; awaiting required upfront payment."
	if in.PaymentMethod == "PayOnDelivery" {
		note = "Order placed with Pay After Service. Laundry pickup scheduled."
	}
	_, err = tx.Exec(r.Context(), `INSERT INTO "OrderTimeline" ("id","orderId","status","notes","createdAt") VALUES(gen_random_uuid(),$1,$2::"OrderStatus",$3,NOW())`, oid, status, note)
	if err != nil || tx.Commit(r.Context()) != nil {
		httpx.Error(w, 500, "Could not create order")
		return
	}
	httpx.JSON(w, 201, map[string]any{"order": map[string]any{"id": oid, "orderNumber": no, "status": status, "subtotal": money.Decimal(subtotal), "deliveryFee": money.Decimal(deliveryFee), "total": money.Decimal(total), "currency": "NGN"}})
}
func oneOf(v string, x ...string) bool {
	for _, a := range x {
		if v == a {
			return true
		}
	}
	return false
}

type transitionIn struct {
	To    string `json:"to"`
	Notes string `json:"notes"`
}

func (h *Handler) Transition(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	oid := chi.URLParam(r, "id")
	var in transitionIn
	if json.NewDecoder(r.Body).Decode(&in) != nil {
		httpx.Error(w, 400, "Invalid transition")
		return
	}
	tx, err := h.db.Begin(r.Context())
	if err != nil {
		httpx.Error(w, 500, "Could not transition order")
		return
	}
	defer tx.Rollback(r.Context())
	var from, bid, cuid string
	err = tx.QueryRow(r.Context(), `SELECT o."status"::text,o."businessId",cp."userId" FROM "Order" o JOIN "CustomerProfile" cp ON cp."id"=o."customerId" WHERE o."id"=$1 AND o."deletedAt" IS NULL FOR UPDATE OF o`, oid).Scan(&from, &bid, &cuid)
	if err != nil {
		httpx.Error(w, 404, "Order not found")
		return
	}
	if !authorized(tx, r, c.UserType, c.Subject, bid, cuid, oid) {
		httpx.Error(w, 403, "Forbidden")
		return
	}
	actor := sm.Actor(c.UserType)
	if !sm.CanTransition(sm.Status(from), sm.Status(in.To), actor) {
		httpx.JSON(w, 409, map[string]any{"error": "Invalid order transition", "from": from, "to": in.To, "allowed": sm.AllowedTransitions(sm.Status(from), actor)})
		return
	}
	tag, err := tx.Exec(r.Context(), `UPDATE "Order" SET "status"=$2::"OrderStatus","updatedAt"=NOW() WHERE "id"=$1 AND "status"=$3::"OrderStatus"`, oid, in.To, from)
	if err != nil || tag.RowsAffected() != 1 {
		httpx.Error(w, 409, "Order changed; reload and retry")
		return
	}
	_, err = tx.Exec(r.Context(), `INSERT INTO "OrderStatusHistory" ("id","orderId","fromStatus","toStatus","actorUserId","actorType","notes","createdAt") VALUES(gen_random_uuid(),$1,$2::"OrderStatus",$3::"OrderStatus",$4,$5,NULLIF($6,''),NOW())`, oid, from, in.To, c.Subject, c.UserType, in.Notes)
	if err == nil {
		_, err = tx.Exec(r.Context(), `INSERT INTO "OrderTimeline" ("id","orderId","status","notes","createdAt") VALUES(gen_random_uuid(),$1,$2::"OrderStatus",NULLIF($3,''),NOW())`, oid, in.To, in.Notes)
	}
	if err != nil || tx.Commit(r.Context()) != nil {
		httpx.Error(w, 500, "Could not record transition")
		return
	}
	httpx.JSON(w, 200, map[string]any{"id": oid, "from": from, "status": in.To})
}
func authorized(tx pgx.Tx, r *http.Request, role, userID, businessID, customerUserID, orderID string) bool {
	switch role {
	case auth.RoleAdmin:
		return true
	case auth.RoleCustomer:
		return userID == customerUserID
	case auth.RoleBusinessOwner:
		var ok bool
		_ = tx.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM "Business" WHERE "id"=$1 AND "ownerUserId"=$2 AND "isActive"=true)`, businessID, userID).Scan(&ok)
		return ok
	case auth.RoleStaff:
		var ok bool
		_ = tx.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM "StaffProfile" WHERE "businessId"=$1 AND "userId"=$2 AND "isActive"=true)`, businessID, userID).Scan(&ok)
		return ok
	case auth.RoleDispatchRider:
		var ok bool
		_ = tx.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM "DispatchTask" dt JOIN "DispatchRiderProfile" dr ON dr."id"=dt."riderId" WHERE dt."orderId"=$1 AND dr."userId"=$2 AND dr."isActive"=true AND dt."status" IN ('Assigned','Accepted','InProgress'))`, orderID, userID).Scan(&ok)
		return ok
	}
	return false
}
func (h *Handler) Get(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	oid := chi.URLParam(r, "id")
	var id, no, status, pstatus, total, currency, bid, cuid, paymentMethod, deliveryMode, subtotal, deliveryFee string
	var created, updated, pickupAt, deliveryAt time.Time
	err := h.db.QueryRow(r.Context(), `SELECT o."id",o."orderNumber",o."status"::text,o."paymentStatus"::text,o."total"::text,o."currency",o."businessId",cp."userId",o."paymentMethod"::text,o."deliveryMode"::text,o."subtotal"::text,o."deliveryFee"::text,o."scheduledPickupAt",o."scheduledDeliveryAt",o."createdAt",o."updatedAt" FROM "Order" o JOIN "CustomerProfile" cp ON cp."id"=o."customerId" WHERE o."id"=$1 AND o."deletedAt" IS NULL`, oid).Scan(&id, &no, &status, &pstatus, &total, &currency, &bid, &cuid, &paymentMethod, &deliveryMode, &subtotal, &deliveryFee, &pickupAt, &deliveryAt, &created, &updated)
	if err != nil {
		httpx.Error(w, 404, "Order not found")
		return
	}
	tx, e := h.db.Begin(r.Context())
	if e != nil {
		httpx.Error(w, 500, "Could not load order")
		return
	}
	defer tx.Rollback(r.Context())
	if !authorized(tx, r, c.UserType, c.Subject, bid, cuid, oid) {
		httpx.Error(w, 403, "Forbidden")
		return
	}
	_ = tx.Commit(r.Context())

	items := []map[string]any{}
	rows, _ := h.db.Query(r.Context(), `SELECT oi."id",oi."laundryServiceId",ls."name",COALESCE(oi."description",''),oi."quantity",oi."unit",oi."unitPrice"::text,oi."lineTotal"::text,COALESCE(oi."garmentNotes",'') FROM "OrderItem" oi JOIN "LaundryService" ls ON ls."id"=oi."laundryServiceId" WHERE oi."orderId"=$1 ORDER BY oi."createdAt"`, oid)
	if rows != nil {
		defer rows.Close()
		for rows.Next() {
			var iid, sid, name, desc, unit, unitPrice, lineTotal, notes string
			var qty int
			if rows.Scan(&iid, &sid, &name, &desc, &qty, &unit, &unitPrice, &lineTotal, &notes) == nil {
				items = append(items, map[string]any{"id": iid, "laundryServiceId": sid, "serviceName": name, "description": desc, "quantity": qty, "unit": unit, "unitPrice": unitPrice, "lineTotal": lineTotal, "garmentNotes": notes})
			}
		}
	}
	timeline := []map[string]any{}
	tr, _ := h.db.Query(r.Context(), `SELECT "status"::text,COALESCE("notes",''),"createdAt" FROM "OrderTimeline" WHERE "orderId"=$1 ORDER BY "createdAt" ASC`, oid)
	if tr != nil {
		defer tr.Close()
		for tr.Next() {
			var st, n string
			var at time.Time
			if tr.Scan(&st, &n, &at) == nil {
				timeline = append(timeline, map[string]any{"status": st, "notes": n, "createdAt": at})
			}
		}
	}
	payments := []map[string]any{}
	pr, _ := h.db.Query(r.Context(), `SELECT "id","providerReference","amount"::text,"currency","status"::text,COALESCE("provider",''),"createdAt" FROM "Payment" WHERE "orderId"=$1 ORDER BY "createdAt" DESC`, oid)
	if pr != nil {
		defer pr.Close()
		for pr.Next() {
			var pid, ref, amt, cur, st, provider string
			var at time.Time
			if pr.Scan(&pid, &ref, &amt, &cur, &st, &provider, &at) == nil {
				payments = append(payments, map[string]any{"id": pid, "providerReference": ref, "amount": amt, "currency": cur, "status": st, "provider": provider, "createdAt": at})
			}
		}
	}
	dispatch := []map[string]any{}
	dr, _ := h.db.Query(r.Context(), `SELECT dt."id",dt."type"::text,dt."status"::text,COALESCE(u."fullName",''),COALESCE(u."phone",''),dt."assignedAt",dt."completedAt" FROM "DispatchTask" dt JOIN "DispatchRiderProfile" rp ON rp."id"=dt."riderId" JOIN "User" u ON u."id"=rp."userId" WHERE dt."orderId"=$1 ORDER BY dt."assignedAt"`, oid)
	if dr != nil {
		defer dr.Close()
		for dr.Next() {
			var did, typ, st, name, phone string
			var assigned time.Time
			var completed *time.Time
			if dr.Scan(&did, &typ, &st, &name, &phone, &assigned, &completed) == nil {
				dispatch = append(dispatch, map[string]any{"id": did, "type": typ, "status": st, "rider": map[string]any{"fullName": name, "phone": phone}, "assignedAt": assigned, "completedAt": completed})
			}
		}
	}
	httpx.JSON(w, 200, map[string]any{"order": map[string]any{"id": id, "orderNumber": no, "status": status, "paymentStatus": pstatus, "paymentMethod": paymentMethod, "deliveryMode": deliveryMode, "subtotal": subtotal, "deliveryFee": deliveryFee, "total": total, "currency": currency, "scheduledPickupAt": pickupAt, "scheduledDeliveryAt": deliveryAt, "createdAt": created, "updatedAt": updated, "items": items, "timeline": timeline, "payments": payments, "dispatchTasks": dispatch}})
}
