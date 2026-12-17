package management

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/Chuksbrownj/Savi/backend-go/internal/auth"
	"github.com/Chuksbrownj/Savi/backend-go/internal/httpx"
	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Handler struct{ db *pgxpool.Pool }

func New(db *pgxpool.Pool) *Handler { return &Handler{db: db} }

func (h *Handler) scope(r *http.Request) (string, bool, error) {
	c, _ := auth.CurrentClaims(r)
	if c.UserType == auth.RoleAdmin {
		return "", true, nil
	}
	var id string
	var err error
	if c.UserType == auth.RoleBusinessOwner {
		err = h.db.QueryRow(r.Context(), `SELECT "id" FROM "Business" WHERE "ownerUserId"=$1 AND "isActive"=true AND "deletedAt" IS NULL LIMIT 1`, c.Subject).Scan(&id)
	} else {
		err = h.db.QueryRow(r.Context(), `SELECT "businessId" FROM "StaffProfile" WHERE "userId"=$1 AND "isActive"=true`, c.Subject).Scan(&id)
	}
	return id, false, err
}
func requestedBusiness(r *http.Request) string {
	return strings.TrimSpace(r.URL.Query().Get("businessId"))
}
func (h *Handler) businessForWrite(r *http.Request, bodyID string) (string, error) {
	id, admin, err := h.scope(r)
	if err != nil {
		return "", err
	}
	if admin {
		if bodyID == "" {
			return "", fmt.Errorf("businessId required")
		}
		return bodyID, nil
	}
	if bodyID != "" && bodyID != id {
		return "", fmt.Errorf("forbidden")
	}
	return id, nil
}
func decimal(s string) any { f, _ := strconv.ParseFloat(s, 64); return f }

func (h *Handler) Dashboard(w http.ResponseWriter, r *http.Request) {
	id, admin, err := h.scope(r)
	if err != nil {
		httpx.Error(w, 403, "Business access required")
		return
	}
	if admin {
		id = requestedBusiness(r)
	}
	if id == "" {
		httpx.Error(w, 400, "businessId is required for admin dashboard")
		return
	}
	var orders, customers, riders, staff int64
	var revenue, pending string
	_ = h.db.QueryRow(r.Context(), `SELECT count(*) FROM "Order" WHERE "businessId"=$1 AND "deletedAt" IS NULL`, id).Scan(&orders)
	_ = h.db.QueryRow(r.Context(), `SELECT count(DISTINCT "customerId") FROM "Order" WHERE "businessId"=$1 AND "deletedAt" IS NULL`, id).Scan(&customers)
	_ = h.db.QueryRow(r.Context(), `SELECT count(*) FROM "DispatchRiderProfile" WHERE "businessId"=$1 AND "isActive"=true`, id).Scan(&riders)
	_ = h.db.QueryRow(r.Context(), `SELECT count(*) FROM "StaffProfile" WHERE "businessId"=$1 AND "isActive"=true`, id).Scan(&staff)
	_ = h.db.QueryRow(r.Context(), `SELECT COALESCE(sum(p."amount"),0)::text FROM "Payment" p JOIN "Order" o ON o."id"=p."orderId" WHERE o."businessId"=$1 AND p."status"='Paid'`, id).Scan(&revenue)
	_ = h.db.QueryRow(r.Context(), `SELECT COALESCE(sum("totalAmount"),0)::text FROM "Settlement" WHERE "businessId"=$1 AND "status"='Pending'`, id).Scan(&pending)
	httpx.JSON(w, 200, map[string]any{"orders": orders, "customers": customers, "riders": riders, "staff": staff, "revenue": decimal(revenue), "pendingSettlements": decimal(pending), "currency": "NGN"})
}

func (h *Handler) Services(w http.ResponseWriter, r *http.Request) {
	id, admin, err := h.scope(r)
	if err != nil {
		httpx.Error(w, 403, "Business access required")
		return
	}
	if r.Method == http.MethodGet {
		q := `SELECT s."id",s."businessId",s."name",COALESCE(s."description",''),s."isActive",COALESCE(p."id",''),COALESCE(p."unit",'PerItem'),COALESCE(p."basePrice"::text,'0'),COALESCE(p."expressSurchargePercent"::text,'0'),COALESCE(p."currency",'NGN') FROM "LaundryService" s LEFT JOIN "Pricing" p ON p."laundryServiceId"=s."id" AND p."deletedAt" IS NULL WHERE s."deletedAt" IS NULL`
		args := []any{}
		if !admin {
			q += ` AND s."businessId"=$1`
			args = append(args, id)
		} else if bid := requestedBusiness(r); bid != "" {
			q += ` AND s."businessId"=$1`
			args = append(args, bid)
		}
		q += ` ORDER BY s."name"`
		rows, e := h.db.Query(r.Context(), q, args...)
		if e != nil {
			httpx.Error(w, 500, "Could not load services")
			return
		}
		defer rows.Close()
		out := []map[string]any{}
		for rows.Next() {
			var sid, bid, name, desc, pid, unit, bp, sp, currency string
			var active bool
			if rows.Scan(&sid, &bid, &name, &desc, &active, &pid, &unit, &bp, &sp, &currency) == nil {
				out = append(out, map[string]any{"id": sid, "businessId": bid, "name": name, "description": desc, "isActive": active, "pricing": map[string]any{"id": pid, "unit": unit, "basePrice": decimal(bp), "expressSurchargePercent": decimal(sp), "currency": currency}})
			}
		}
		httpx.JSON(w, 200, map[string]any{"services": out})
		return
	}
	var b struct {
		BusinessID, Name, Description, Unit, Currency string
		BasePrice, ExpressSurchargePercent            float64
	}
	if json.NewDecoder(r.Body).Decode(&b) != nil || len(strings.TrimSpace(b.Name)) < 2 || len(strings.TrimSpace(b.Unit)) < 2 || b.BasePrice < 0 {
		httpx.Error(w, 400, "Invalid service")
		return
	}
	bid, e := h.businessForWrite(r, b.BusinessID)
	if e != nil {
		httpx.Error(w, 403, e.Error())
		return
	}
	if b.Currency == "" {
		b.Currency = "NGN"
	}
	tx, e := h.db.Begin(r.Context())
	if e != nil {
		httpx.Error(w, 500, "Could not create service")
		return
	}
	defer tx.Rollback(r.Context())
	var sid string
	e = tx.QueryRow(r.Context(), `INSERT INTO "LaundryService" ("id","businessId","name","description","createdAt","updatedAt") VALUES (gen_random_uuid(),$1,$2,NULLIF($3,''),now(),now()) RETURNING "id"`, bid, b.Name, b.Description).Scan(&sid)
	if e == nil {
		_, e = tx.Exec(r.Context(), `INSERT INTO "Pricing" ("id","businessId","laundryServiceId","unit","basePrice","expressSurchargePercent","currency","createdAt","updatedAt") VALUES (gen_random_uuid(),$1,$2,$3,$4,$5,$6,now(),now())`, bid, sid, b.Unit, b.BasePrice, b.ExpressSurchargePercent, strings.ToUpper(b.Currency))
	}
	if e != nil {
		httpx.Error(w, 500, "Could not create service")
		return
	}
	_ = tx.Commit(r.Context())
	httpx.JSON(w, 201, map[string]any{"service": map[string]any{"id": sid, "businessId": bid, "name": b.Name, "currency": strings.ToUpper(b.Currency)}})
}

func (h *Handler) UpdateService(w http.ResponseWriter, r *http.Request) {
	id, admin, err := h.scope(r)
	if err != nil {
		httpx.Error(w, 403, "Business access required")
		return
	}
	sid := chi.URLParam(r, "id")
	if sid == "" {
		httpx.Error(w, 400, "Service ID is required")
		return
	}
	var b struct {
		Name, Description, Unit, Currency string
		BasePrice, ExpressSurchargePercent float64
		IsActive                           *bool
	}
	if json.NewDecoder(r.Body).Decode(&b) != nil || len(strings.TrimSpace(b.Name)) < 2 {
		httpx.Error(w, 400, "Invalid service data")
		return
	}
	tx, e := h.db.Begin(r.Context())
	if e != nil {
		httpx.Error(w, 500, "Could not update service")
		return
	}
	defer tx.Rollback(r.Context())

	var bid string
	e = tx.QueryRow(r.Context(), `SELECT "businessId" FROM "LaundryService" WHERE "id"=$1 AND "deletedAt" IS NULL`, sid).Scan(&bid)
	if e != nil {
		httpx.Error(w, 404, "Service not found")
		return
	}
	if !admin && bid != id {
		httpx.Error(w, 403, "Forbidden")
		return
	}

	isActive := true
	if b.IsActive != nil {
		isActive = *b.IsActive
	}

	_, e = tx.Exec(r.Context(), `UPDATE "LaundryService" SET "name"=$1, "description"=NULLIF($2,''), "isActive"=$3, "updatedAt"=now() WHERE "id"=$4`, b.Name, b.Description, isActive, sid)
	if e != nil {
		httpx.Error(w, 500, "Could not update service")
		return
	}

	if b.Unit != "" && b.BasePrice >= 0 {
		currency := strings.ToUpper(b.Currency)
		if currency == "" {
			currency = "NGN"
		}
		res, pe := tx.Exec(r.Context(), `UPDATE "Pricing" SET "unit"=$1, "basePrice"=$2, "expressSurchargePercent"=$3, "currency"=$4, "updatedAt"=now() WHERE "laundryServiceId"=$5 AND "deletedAt" IS NULL`, b.Unit, b.BasePrice, b.ExpressSurchargePercent, currency, sid)
		if pe == nil && res.RowsAffected() == 0 {
			_, pe = tx.Exec(r.Context(), `INSERT INTO "Pricing" ("id","businessId","laundryServiceId","unit","basePrice","expressSurchargePercent","currency","createdAt","updatedAt") VALUES (gen_random_uuid(),$1,$2,$3,$4,$5,$6,now(),now())`, bid, sid, b.Unit, b.BasePrice, b.ExpressSurchargePercent, currency)
		}
		if pe != nil {
			httpx.Error(w, 500, "Could not update pricing")
			return
		}
	}

	_ = tx.Commit(r.Context())
	httpx.JSON(w, 200, map[string]any{"ok": true, "service": map[string]any{"id": sid, "name": b.Name}})
}

func (h *Handler) Branches(w http.ResponseWriter, r *http.Request) {
	id, admin, err := h.scope(r)
	if err != nil {
		httpx.Error(w, 403, "Business access required")
		return
	}
	if r.Method == http.MethodGet {
		q := `SELECT b."id",b."businessId",b."name",COALESCE(b."phone",''),b."isActive",a."line1",a."city",a."state",a."country",(SELECT count(*) FROM "StaffProfile" s WHERE s."branchId"=b."id"),(SELECT count(*) FROM "Order" o WHERE o."branchId"=b."id" AND o."deletedAt" IS NULL) FROM "Branch" b JOIN "Address" a ON a."id"=b."addressId" WHERE b."deletedAt" IS NULL`
		args := []any{}
		if !admin {
			q += ` AND b."businessId"=$1`
			args = append(args, id)
		} else if bid := requestedBusiness(r); bid != "" {
			q += ` AND b."businessId"=$1`
			args = append(args, bid)
		}
		rows, e := h.db.Query(r.Context(), q, args...)
		if e != nil {
			httpx.Error(w, 500, "Could not load branches")
			return
		}
		defer rows.Close()
		out := []map[string]any{}
		for rows.Next() {
			var x, bid, n, p, l1, c, s, co string
			var active bool
			var staff, orders int64
			if rows.Scan(&x, &bid, &n, &p, &active, &l1, &c, &s, &co, &staff, &orders) == nil {
				out = append(out, map[string]any{"id": x, "businessId": bid, "name": n, "phone": p, "isActive": active, "address": map[string]any{"line1": l1, "city": c, "state": s, "country": co}, "staffCount": staff, "orderCount": orders})
			}
		}
		httpx.JSON(w, 200, map[string]any{"branches": out})
		return
	}
	var b struct {
		BusinessID, Name, Phone string
		Address                 struct {
			Label, Line1, City, State, Country string
			Lat, Lng                           *float64
		}
	}
	if json.NewDecoder(r.Body).Decode(&b) != nil || len(b.Name) < 2 || len(b.Address.Line1) < 2 {
		httpx.Error(w, 400, "Invalid branch")
		return
	}
	bid, e := h.businessForWrite(r, b.BusinessID)
	if e != nil {
		httpx.Error(w, 403, e.Error())
		return
	}
	if b.Address.Country == "" {
		b.Address.Country = "Nigeria"
	}
	tx, e := h.db.Begin(r.Context())
	if e != nil {
		httpx.Error(w, 500, "Could not create branch")
		return
	}
	defer tx.Rollback(r.Context())
	var aid, bidOut string
	e = tx.QueryRow(r.Context(), `INSERT INTO "Address" ("id","label","line1","city","state","country","lat","lng","createdAt","updatedAt") VALUES(gen_random_uuid(),NULLIF($1,''),$2,$3,$4,$5,$6,$7,now(),now()) RETURNING "id"`, b.Address.Label, b.Address.Line1, b.Address.City, b.Address.State, b.Address.Country, b.Address.Lat, b.Address.Lng).Scan(&aid)
	if e == nil {
		e = tx.QueryRow(r.Context(), `INSERT INTO "Branch" ("id","businessId","name","addressId","phone","createdAt","updatedAt") VALUES(gen_random_uuid(),$1,$2,$3,NULLIF($4,''),now(),now()) RETURNING "id"`, bid, b.Name, aid, b.Phone).Scan(&bidOut)
	}
	if e != nil {
		httpx.Error(w, 500, "Could not create branch")
		return
	}
	_ = tx.Commit(r.Context())
	httpx.JSON(w, 201, map[string]any{"branch": map[string]any{"id": bidOut, "businessId": bid, "name": b.Name}})
}

func (h *Handler) Staff(w http.ResponseWriter, r *http.Request) {
	id, admin, err := h.scope(r)
	if err != nil {
		httpx.Error(w, 403, "Business access required")
		return
	}
	if r.Method == http.MethodGet {
		q := `SELECT sp."id",sp."businessId",sp."branchId",sp."roleId",COALESCE(sp."employeeCode",''),sp."isActive",u."id",COALESCE(u."fullName",''),COALESCE(u."email",''),COALESCE(u."phone",''),u."isActive",COALESCE(r."name",'Staff'),COALESCE(br."name",'') FROM "StaffProfile" sp JOIN "User" u ON u."id"=sp."userId" LEFT JOIN "Role" r ON r."id"=sp."roleId" LEFT JOIN "Branch" br ON br."id"=sp."branchId"`
		args := []any{}
		if !admin {
			q += ` WHERE sp."businessId"=$1`
			args = append(args, id)
		} else if bid := requestedBusiness(r); bid != "" {
			q += ` WHERE sp."businessId"=$1`
			args = append(args, bid)
		}
		rows, e := h.db.Query(r.Context(), q, args...)
		if e != nil {
			httpx.Error(w, 500, "Could not load staff")
			return
		}
		defer rows.Close()
		out := []map[string]any{}
		for rows.Next() {
			var sid, bid, branch, role, code, uid, n, e1, p, roleName, branchName string
			var active, ua bool
			if rows.Scan(&sid, &bid, &branch, &role, &code, &active, &uid, &n, &e1, &p, &ua, &roleName, &branchName) == nil {
				out = append(out, map[string]any{"id": sid, "businessId": bid, "branchId": branch, "branchName": branchName, "roleId": role, "roleName": roleName, "employeeCode": code, "isActive": active, "user": map[string]any{"id": uid, "fullName": n, "email": e1, "phone": p, "isActive": ua}})
			}
		}
		httpx.JSON(w, 200, map[string]any{"staff": out})
		return
	}
	var b struct{ BusinessID, BranchID, RoleID, FullName, Email, Phone, Password, EmployeeCode string }
	if json.NewDecoder(r.Body).Decode(&b) != nil || len(b.FullName) < 2 || !strings.Contains(b.Email, "@") || len(b.Password) < 8 {
		httpx.Error(w, 400, "Invalid staff")
		return
	}
	bid, e := h.businessForWrite(r, b.BusinessID)
	if e != nil {
		httpx.Error(w, 403, e.Error())
		return
	}
	var exists bool
	e = h.db.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM "Branch" WHERE "id"=$1 AND "businessId"=$2 AND "deletedAt" IS NULL)`, b.BranchID, bid).Scan(&exists)
	if e != nil || !exists {
		httpx.Error(w, 400, "Branch does not belong to business")
		return
	}
	hash, e := auth.HashPassword(b.Password)
	if e != nil {
		httpx.Error(w, 400, e.Error())
		return
	}
	tx, e := h.db.Begin(r.Context())
	if e != nil {
		httpx.Error(w, 500, "Could not create staff")
		return
	}
	defer tx.Rollback(r.Context())
	roleID := strings.TrimSpace(b.RoleID)
	if roleID == "" {
		_ = tx.QueryRow(r.Context(), `SELECT "id" FROM "Role" WHERE "name"='Staff' LIMIT 1`).Scan(&roleID)
		if roleID == "" {
			e = tx.QueryRow(r.Context(), `INSERT INTO "Role" ("id","name","description","isSystemRole","createdAt","updatedAt") VALUES(gen_random_uuid(),'Staff','Laundry operations staff',true,now(),now()) RETURNING "id"`).Scan(&roleID)
			if e != nil {
				httpx.Error(w, 500, "Could not resolve staff role")
				return
			}
		}
	}
	var uid, sid string
	e = tx.QueryRow(r.Context(), `INSERT INTO "User" ("id","fullName","email","phone","passwordHash","userType","createdAt","updatedAt") VALUES(gen_random_uuid(),$1,lower($2),NULLIF($3,''),$4,'Staff',now(),now()) RETURNING "id"`, b.FullName, b.Email, b.Phone, hash).Scan(&uid)
	if e == nil {
		e = tx.QueryRow(r.Context(), `INSERT INTO "StaffProfile" ("id","userId","businessId","branchId","roleId","employeeCode","createdAt","updatedAt") VALUES(gen_random_uuid(),$1,$2,$3,$4,NULLIF($5,''),now(),now()) RETURNING "id"`, uid, bid, b.BranchID, roleID, b.EmployeeCode).Scan(&sid)
	}
	if e != nil {
		if strings.Contains(e.Error(), "unique") {
			httpx.Error(w, 409, "Email or phone already exists")
		} else {
			httpx.Error(w, 500, "Could not create staff")
		}
		return
	}
	_ = tx.Commit(r.Context())
	httpx.JSON(w, 201, map[string]any{"staff": map[string]any{"id": sid, "user": map[string]any{"id": uid, "fullName": b.FullName, "email": strings.ToLower(b.Email)}}})
}

func (h *Handler) Customers(w http.ResponseWriter, r *http.Request) {
	id, admin, err := h.scope(r)
	if err != nil {
		httpx.Error(w, 403, "Business access required")
		return
	}
	q := `SELECT cp."id",u."id",COALESCE(u."fullName",''),COALESCE(u."email",''),COALESCE(u."phone",''),u."isActive",count(o."id"),COALESCE(sum(o."total"),0)::text,max(o."createdAt") FROM "CustomerProfile" cp JOIN "User" u ON u."id"=cp."userId" JOIN "Order" o ON o."customerId"=cp."id" AND o."deletedAt" IS NULL`
	args := []any{}
	if !admin {
		q += ` AND o."businessId"=$1`
		args = append(args, id)
	} else if bid := requestedBusiness(r); bid != "" {
		q += ` AND o."businessId"=$1`
		args = append(args, bid)
	}
	q += ` GROUP BY cp."id",u."id" ORDER BY max(o."createdAt") DESC`
	rows, e := h.db.Query(r.Context(), q, args...)
	if e != nil {
		httpx.Error(w, 500, "Could not load customers")
		return
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var cid, uid, n, em, p, total string
		var active bool
		var count int64
		var last time.Time
		if rows.Scan(&cid, &uid, &n, &em, &p, &active, &count, &total, &last) == nil {
			out = append(out, map[string]any{"id": cid, "user": map[string]any{"id": uid, "fullName": n, "email": em, "phone": p, "isActive": active}, "orderCount": count, "lifetimeValue": decimal(total), "lastOrderAt": last})
		}
	}
	httpx.JSON(w, 200, map[string]any{"customers": out})
}

func (h *Handler) Settlements(w http.ResponseWriter, r *http.Request) {
	id, admin, err := h.scope(r)
	if err != nil {
		httpx.Error(w, 403, "Business access required")
		return
	}
	if r.Method == http.MethodGet {
		q := `SELECT s."id",s."businessId",s."riderId",s."periodStart",s."periodEnd",s."totalJobs",s."totalAmount"::text,s."status",s."paidAt",s."reference",COALESCE(u."fullName",'') FROM "Settlement" s JOIN "DispatchRiderProfile" rp ON rp."id"=s."riderId" JOIN "User" u ON u."id"=rp."userId"`
		args := []any{}
		if !admin {
			q += ` WHERE s."businessId"=$1`
			args = append(args, id)
		} else if bid := requestedBusiness(r); bid != "" {
			q += ` WHERE s."businessId"=$1`
			args = append(args, bid)
		}
		q += ` ORDER BY s."createdAt" DESC`
		rows, e := h.db.Query(r.Context(), q, args...)
		if e != nil {
			httpx.Error(w, 500, "Could not load settlements")
			return
		}
		defer rows.Close()
		out := []map[string]any{}
		for rows.Next() {
			var sid, bid, rid, amt, status, name string
			var start, end time.Time
			var jobs int
			var paid *time.Time
			var ref *string
			if rows.Scan(&sid, &bid, &rid, &start, &end, &jobs, &amt, &status, &paid, &ref, &name) == nil {
				out = append(out, map[string]any{"id": sid, "businessId": bid, "riderId": rid, "riderName": name, "periodStart": start, "periodEnd": end, "totalJobs": jobs, "totalAmount": decimal(amt), "status": status, "paidAt": paid, "reference": ref})
			}
		}
		httpx.JSON(w, 200, map[string]any{"settlements": out})
		return
	}
	var b struct {
		BusinessID, RiderID    string
		PeriodStart, PeriodEnd time.Time
		TotalAmount            float64
	}
	if json.NewDecoder(r.Body).Decode(&b) != nil || b.RiderID == "" || b.TotalAmount < 0 || b.PeriodEnd.Before(b.PeriodStart) {
		httpx.Error(w, 400, "Invalid settlement")
		return
	}
	bid, e := h.businessForWrite(r, b.BusinessID)
	if e != nil {
		httpx.Error(w, 403, e.Error())
		return
	}
	var active bool
	_ = h.db.QueryRow(r.Context(), `SELECT EXISTS(SELECT 1 FROM "DispatchRiderProfile" WHERE "id"=$1 AND "businessId"=$2 AND "isActive"=true)`, b.RiderID, bid).Scan(&active)
	if !active {
		httpx.Error(w, 404, "Rider not found")
		return
	}
	var jobs int
	_ = h.db.QueryRow(r.Context(), `SELECT count(*) FROM "DispatchTask" WHERE "riderId"=$1 AND "businessId"=$2 AND "status"='Completed' AND "completedAt" BETWEEN $3 AND $4`, b.RiderID, bid, b.PeriodStart, b.PeriodEnd).Scan(&jobs)
	var sid string
	e = h.db.QueryRow(r.Context(), `INSERT INTO "Settlement" ("id","riderId","businessId","periodStart","periodEnd","totalJobs","totalAmount","status","createdAt","updatedAt") VALUES(gen_random_uuid(),$1,$2,$3,$4,$5,$6,'Pending',now(),now()) RETURNING "id"`, b.RiderID, bid, b.PeriodStart, b.PeriodEnd, jobs, b.TotalAmount).Scan(&sid)
	if e != nil {
		httpx.Error(w, 500, "Could not create settlement")
		return
	}
	httpx.JSON(w, 201, map[string]any{"settlement": map[string]any{"id": sid, "businessId": bid, "riderId": b.RiderID, "totalJobs": jobs, "totalAmount": b.TotalAmount, "status": "Pending"}})
}

func (h *Handler) Reports(w http.ResponseWriter, r *http.Request) {
	id, admin, err := h.scope(r)
	if err != nil {
		httpx.Error(w, 403, "Business access required")
		return
	}
	if admin {
		id = requestedBusiness(r)
	}
	if id == "" {
		httpx.Error(w, 400, "businessId is required for admin reports")
		return
	}
	to := time.Now()
	from := to.Add(-30 * 24 * time.Hour)
	if x := r.URL.Query().Get("from"); x != "" {
		if t, e := time.Parse(time.RFC3339, x); e == nil {
			from = t
		}
	}
	if x := r.URL.Query().Get("to"); x != "" {
		if t, e := time.Parse(time.RFC3339, x); e == nil {
			to = t
		}
	}
	rows, e := h.db.Query(r.Context(), `SELECT "status",count(*) FROM "Order" WHERE "businessId"=$1 AND "createdAt" BETWEEN $2 AND $3 AND "deletedAt" IS NULL GROUP BY "status"`, id, from, to)
	if e != nil {
		httpx.Error(w, 500, "Could not build report")
		return
	}
	by := []map[string]any{}
	for rows.Next() {
		var s string
		var c int64
		if rows.Scan(&s, &c) == nil {
			by = append(by, map[string]any{"status": s, "count": c})
		}
	}
	rows.Close()
	var rev string
	var txs int64
	_ = h.db.QueryRow(r.Context(), `SELECT COALESCE(sum(p."amount"),0)::text,count(*) FROM "Payment" p JOIN "Order" o ON o."id"=p."orderId" WHERE o."businessId"=$1 AND p."status"='Paid' AND p."paidAt" BETWEEN $2 AND $3`, id, from, to).Scan(&rev, &txs)
	topRows, _ := h.db.Query(r.Context(), `SELECT oi."laundryServiceId",ls."name",COALESCE(sum(oi."quantity"),0),COALESCE(sum(oi."lineTotal"),0)::text FROM "OrderItem" oi JOIN "Order" o ON o."id"=oi."orderId" JOIN "LaundryService" ls ON ls."id"=oi."laundryServiceId" WHERE o."businessId"=$1 AND o."createdAt" BETWEEN $2 AND $3 AND o."deletedAt" IS NULL GROUP BY oi."laundryServiceId",ls."name" ORDER BY sum(oi."quantity") DESC LIMIT 10`, id, from, to)
	top := []map[string]any{}
	if topRows != nil {
		defer topRows.Close()
		for topRows.Next() {
			var sid, n, total string
			var qty float64
			if topRows.Scan(&sid, &n, &qty, &total) == nil {
				top = append(top, map[string]any{"laundryServiceId": sid, "name": n, "quantity": qty, "lineTotal": decimal(total)})
			}
		}
	}
	httpx.JSON(w, 200, map[string]any{"period": map[string]any{"from": from, "to": to}, "ordersByStatus": by, "revenue": map[string]any{"amount": decimal(rev), "transactions": txs, "currency": "NGN"}, "topServices": top})
}

var _ pgx.Tx
