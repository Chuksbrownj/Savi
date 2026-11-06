package catalog

import (
	"github.com/Chuksbrownj/Savi/backend-go/internal/httpx"
	"github.com/jackc/pgx/v5/pgxpool"
	"net/http"
)

type Handler struct{ db *pgxpool.Pool }

func New(db *pgxpool.Pool) *Handler { return &Handler{db: db} }
func (h *Handler) Services(w http.ResponseWriter, r *http.Request) {
	bid := r.URL.Query().Get("businessId")
	rows, err := h.db.Query(r.Context(), `SELECT s."id",s."businessId",s."name",COALESCE(s."description",''),b."name",p."id",p."unit",p."basePrice"::text,p."expressSurchargePercent"::text,p."currency" FROM "LaundryService" s JOIN "Business" b ON b."id"=s."businessId" LEFT JOIN "Pricing" p ON p."laundryServiceId"=s."id" AND p."deletedAt" IS NULL WHERE s."isActive"=true AND s."deletedAt" IS NULL AND b."isActive"=true AND ($1='' OR s."businessId"=$1) ORDER BY s."name",p."basePrice"`, bid)
	if err != nil {
		httpx.Error(w, 500, "Could not load services")
		return
	}
	defer rows.Close()
	services := map[string]map[string]any{}
	order := []string{}
	for rows.Next() {
		var sid, bid, name, desc, bname string
		var pid, unit, price, surcharge, currency *string
		if rows.Scan(&sid, &bid, &name, &desc, &bname, &pid, &unit, &price, &surcharge, &currency) != nil {
			continue
		}
		s := services[sid]
		if s == nil {
			s = map[string]any{"id": sid, "businessId": bid, "businessName": bname, "name": name, "description": desc, "pricing": []map[string]any{}}
			services[sid] = s
			order = append(order, sid)
		}
		if pid != nil {
			s["pricing"] = append(s["pricing"].([]map[string]any), map[string]any{"id": *pid, "unit": *unit, "basePrice": *price, "expressSurchargePercent": *surcharge, "currency": *currency})
		}
	}
	out := []map[string]any{}
	for _, id := range order {
		out = append(out, services[id])
	}
	httpx.JSON(w, 200, map[string]any{"services": out})
}
func (h *Handler) Branches(w http.ResponseWriter, r *http.Request) {
	bid := r.URL.Query().Get("businessId")
	if bid == "" {
		httpx.Error(w, 400, "businessId is required")
		return
	}
	rows, err := h.db.Query(r.Context(), `SELECT b."id",b."name",COALESCE(b."phone",''),a."line1",a."city",a."state",a."country",a."lat",a."lng" FROM "Branch" b JOIN "Address" a ON a."id"=b."addressId" JOIN "Business" x ON x."id"=b."businessId" WHERE b."businessId"=$1 AND b."isActive"=true AND b."deletedAt" IS NULL AND x."isActive"=true ORDER BY b."name"`, bid)
	if err != nil {
		httpx.Error(w, 500, "Could not load branches")
		return
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var id, name, phone, l1, city, state, country string
		var lat, lng *float64
		if rows.Scan(&id, &name, &phone, &l1, &city, &state, &country, &lat, &lng) == nil {
			out = append(out, map[string]any{"id": id, "name": name, "phone": phone, "address": map[string]any{"line1": l1, "city": city, "state": state, "country": country, "lat": lat, "lng": lng}})
		}
	}
	httpx.JSON(w, 200, map[string]any{"branches": out})
}
