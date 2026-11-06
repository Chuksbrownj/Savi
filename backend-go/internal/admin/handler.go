package admin


import (
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/Chuksbrownj/Savi/backend-go/internal/auth"
	"github.com/Chuksbrownj/Savi/backend-go/internal/httpx"
	"github.com/Chuksbrownj/Savi/backend-go/internal/payments"
	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Handler struct {
	db            *pgxpool.Pool
	encryptionKey string
}

func New(db *pgxpool.Pool, key string) *Handler { return &Handler{db: db, encryptionKey: key} }
func (h *Handler) Businesses(w http.ResponseWriter, r *http.Request) {
	rows, e := h.db.Query(r.Context(), `SELECT b."id",b."name",b."isActive",b."createdAt",u."id",COALESCE(u."fullName",''),COALESCE(u."email",''),COALESCE(u."phone",''),(SELECT count(*) FROM "Branch" x WHERE x."businessId"=b."id" AND x."deletedAt" IS NULL),(SELECT count(*) FROM "StaffProfile" x WHERE x."businessId"=b."id"),(SELECT count(*) FROM "DispatchRiderProfile" x WHERE x."businessId"=b."id"),(SELECT count(*) FROM "Order" x WHERE x."businessId"=b."id" AND x."deletedAt" IS NULL) FROM "Business" b JOIN "User" u ON u."id"=b."ownerUserId" WHERE b."deletedAt" IS NULL ORDER BY b."createdAt" DESC`)
	if e != nil {
		httpx.Error(w, 500, "Could not load businesses")
		return
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var id, n, uid, fn, em, p string
		var active bool
		var created time.Time
		var branches, staff, riders, orders int64
		if rows.Scan(&id, &n, &active, &created, &uid, &fn, &em, &p, &branches, &staff, &riders, &orders) == nil {
			out = append(out, map[string]any{"id": id, "name": n, "isActive": active, "createdAt": created, "owner": map[string]any{"id": uid, "fullName": fn, "email": em, "phone": p}, "counts": map[string]any{"branches": branches, "staff": staff, "riders": riders, "orders": orders}})
		}
	}
	httpx.JSON(w, 200, map[string]any{"businesses": out})
}
func (h *Handler) Users(w http.ResponseWriter, r *http.Request) {
	typ := strings.TrimSpace(r.URL.Query().Get("type"))
	q := `SELECT "id",COALESCE("fullName",''),COALESCE("email",''),COALESCE("phone",''),"userType","isActive","isEmailVerified","isPhoneVerified","lastLoginAt","createdAt" FROM "User"`
	args := []any{}
	if typ != "" {
		q += ` WHERE "userType"=$1`
		args = append(args, typ)
	}
	q += ` ORDER BY "createdAt" DESC LIMIT 500`
	rows, e := h.db.Query(r.Context(), q, args...)
	if e != nil {
		httpx.Error(w, 500, "Could not load users")
		return
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var id, n, em, p, t string
		var active, ev, pv bool
		var last *time.Time
		var created time.Time
		if rows.Scan(&id, &n, &em, &p, &t, &active, &ev, &pv, &last, &created) == nil {
			out = append(out, map[string]any{"id": id, "fullName": n, "email": em, "phone": p, "userType": t, "isActive": active, "isEmailVerified": ev, "isPhoneVerified": pv, "lastLoginAt": last, "createdAt": created})
		}
	}
	httpx.JSON(w, 200, map[string]any{"users": out})
}

type providerBody struct {
	Name, Type, Environment string
	SupportedCurrencies     []string
	IsEnabled, IsDefault    bool
	Credentials             map[string]string
}

func (h *Handler) Providers(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodGet {
		rows, e := h.db.Query(r.Context(), `SELECT "id","name","type","environment","supportedCurrencies","isEnabled","isDefault","createdAt","updatedAt" FROM "PaymentProvider" ORDER BY "createdAt" DESC`)
		if e != nil {
			httpx.Error(w, 500, "Could not load payment providers")
			return
		}
		defer rows.Close()
		out := []map[string]any{}
		for rows.Next() {
			var id, n, t, env string
			var currencies []string
			var enabled, def bool
			var c, u time.Time
			if rows.Scan(&id, &n, &t, &env, &currencies, &enabled, &def, &c, &u) == nil {
				out = append(out, map[string]any{"id": id, "name": n, "type": t, "environment": env, "supportedCurrencies": currencies, "isEnabled": enabled, "isDefault": def, "createdAt": c, "updatedAt": u})
			}
		}
		httpx.JSON(w, 200, map[string]any{"providers": out})
		return
	}
	var b providerBody
	if json.NewDecoder(r.Body).Decode(&b) != nil || len(strings.TrimSpace(b.Name)) < 2 || len(b.Credentials) == 0 {
		httpx.Error(w, 400, "Invalid provider")
		return
	}
	if b.Environment == "" {
		b.Environment = "Test"
	}
	if len(b.SupportedCurrencies) == 0 {
		b.SupportedCurrencies = []string{"NGN"}
	}
	if b.IsEnabled && b.Type != "Flutterwave" {
		httpx.Error(w, 400, b.Type+" adapter is not implemented yet. Save it disabled until an adapter is added.")
		return
	}
	enc, e := payments.EncryptProviderConfig(b.Credentials, h.encryptionKey)
	if e != nil {
		httpx.Error(w, 500, "Could not encrypt provider credentials")
		return
	}
	claims, _ := auth.CurrentClaims(r)
	tx, e := h.db.Begin(r.Context())
	if e != nil {
		httpx.Error(w, 500, "Could not create provider")
		return
	}
	defer tx.Rollback(r.Context())
	if b.IsDefault {
		_, e = tx.Exec(r.Context(), `UPDATE "PaymentProvider" SET "isDefault"=false,"updatedAt"=now()`)
	}
	var id string
	if e == nil {
		e = tx.QueryRow(r.Context(), `INSERT INTO "PaymentProvider" ("id","name","type","environment","encryptedConfig","supportedCurrencies","isEnabled","isDefault","createdByUserId","createdAt","updatedAt") VALUES(gen_random_uuid(),$1,$2,$3,$4,$5,$6,$7,$8,now(),now()) RETURNING "id"`, b.Name, b.Type, b.Environment, enc, b.SupportedCurrencies, b.IsEnabled, b.IsDefault, claims.Subject).Scan(&id)
	}
	if e != nil {
		httpx.Error(w, 500, "Could not create provider")
		return
	}
	_ = tx.Commit(r.Context())
	httpx.JSON(w, 201, map[string]any{"provider": map[string]any{"id": id, "name": b.Name, "type": b.Type, "environment": b.Environment, "supportedCurrencies": b.SupportedCurrencies, "isEnabled": b.IsEnabled, "isDefault": b.IsDefault}})
}
func (h *Handler) UpdateProvider(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	var b struct {
		Name                *string
		Environment         *string
		SupportedCurrencies []string
		IsEnabled           *bool
		IsDefault           *bool
		Credentials         map[string]string
	}
	if json.NewDecoder(r.Body).Decode(&b) != nil {
		httpx.Error(w, 400, "Invalid provider update")
		return
	}
	var typ string
	if h.db.QueryRow(r.Context(), `SELECT "type" FROM "PaymentProvider" WHERE "id"=$1`, id).Scan(&typ) != nil {
		httpx.Error(w, 404, "Provider not found")
		return
	}
	if b.IsEnabled != nil && *b.IsEnabled && typ != "Flutterwave" {
		httpx.Error(w, 400, typ+" adapter is not implemented yet")
		return
	}
	tx, e := h.db.Begin(r.Context())
	if e != nil {
		httpx.Error(w, 500, "Could not update provider")
		return
	}
	defer tx.Rollback(r.Context())
	if b.IsDefault != nil && *b.IsDefault {
		_, e = tx.Exec(r.Context(), `UPDATE "PaymentProvider" SET "isDefault"=false,"updatedAt"=now()`)
	}
	if e == nil && b.Name != nil {
		_, e = tx.Exec(r.Context(), `UPDATE "PaymentProvider" SET "name"=$2,"updatedAt"=now() WHERE "id"=$1`, id, *b.Name)
	}
	if e == nil && b.Environment != nil {
		_, e = tx.Exec(r.Context(), `UPDATE "PaymentProvider" SET "environment"=$2,"updatedAt"=now() WHERE "id"=$1`, id, *b.Environment)
	}
	if e == nil && b.SupportedCurrencies != nil {
		_, e = tx.Exec(r.Context(), `UPDATE "PaymentProvider" SET "supportedCurrencies"=$2,"updatedAt"=now() WHERE "id"=$1`, id, b.SupportedCurrencies)
	}
	if e == nil && b.IsEnabled != nil {
		_, e = tx.Exec(r.Context(), `UPDATE "PaymentProvider" SET "isEnabled"=$2,"updatedAt"=now() WHERE "id"=$1`, id, *b.IsEnabled)
	}
	if e == nil && b.IsDefault != nil {
		_, e = tx.Exec(r.Context(), `UPDATE "PaymentProvider" SET "isDefault"=$2,"updatedAt"=now() WHERE "id"=$1`, id, *b.IsDefault)
	}
	if e == nil && len(b.Credentials) > 0 {
		var enc string
		enc, e = payments.EncryptProviderConfig(b.Credentials, h.encryptionKey)
		if e == nil {
			_, e = tx.Exec(r.Context(), `UPDATE "PaymentProvider" SET "encryptedConfig"=$2,"updatedAt"=now() WHERE "id"=$1`, id, enc)
		}
	}
	if e != nil {
		httpx.Error(w, 500, "Could not update provider")
		return
	}
	_ = tx.Commit(r.Context())
	httpx.JSON(w, 200, map[string]any{"provider": map[string]any{"id": id, "type": typ, "updated": true}})
}
