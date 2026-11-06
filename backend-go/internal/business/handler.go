package business

import (
	"github.com/Chuksbrownj/Savi/backend-go/internal/auth"
	"github.com/Chuksbrownj/Savi/backend-go/internal/httpx"
	"github.com/jackc/pgx/v5/pgxpool"
	"net/http"
)

type Handler struct{ db *pgxpool.Pool }

func New(db *pgxpool.Pool) *Handler { return &Handler{db: db} }
func businessID(db *pgxpool.Pool, r *http.Request) (string, error) {
	c, _ := auth.CurrentClaims(r)
	var id string
	if c.UserType == auth.RoleBusinessOwner {
		err := db.QueryRow(r.Context(), `SELECT "id" FROM "Business" WHERE "ownerUserId"=$1 AND "isActive"=true AND "deletedAt" IS NULL LIMIT 1`, c.Subject).Scan(&id)
		return id, err
	}
	if c.UserType == auth.RoleStaff {
		err := db.QueryRow(r.Context(), `SELECT "businessId" FROM "StaffProfile" WHERE "userId"=$1 AND "isActive"=true`, c.Subject).Scan(&id)
		return id, err
	}
	return "", nil
}
func (h *Handler) Me(w http.ResponseWriter, r *http.Request) {
	id, err := businessID(h.db, r)
	if err != nil || id == "" {
		httpx.Error(w, 404, "Business not found")
		return
	}
	var name, email, phone string
	err = h.db.QueryRow(r.Context(), `SELECT "name",COALESCE("supportEmail",''),COALESCE("supportPhone",'') FROM "Business" WHERE "id"=$1`, id).Scan(&name, &email, &phone)
	if err != nil {
		httpx.Error(w, 404, "Business not found")
		return
	}
	httpx.JSON(w, 200, map[string]any{"id": id, "name": name, "supportEmail": email, "supportPhone": phone})
}
func (h *Handler) Branches(w http.ResponseWriter, r *http.Request) {
	id, err := businessID(h.db, r)
	if err != nil || id == "" {
		httpx.Error(w, 403, "Business access required")
		return
	}
	rows, err := h.db.Query(r.Context(), `SELECT b."id",b."name",COALESCE(b."phone",''),b."isActive",a."line1",a."city",a."state",a."country",a."lat",a."lng" FROM "Branch" b JOIN "Address" a ON a."id"=b."addressId" WHERE b."businessId"=$1 AND b."deletedAt" IS NULL ORDER BY b."name"`, id)
	if err != nil {
		httpx.Error(w, 500, "Could not load branches")
		return
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var bid, name, phone, l1, city, state, country string
		var active bool
		var lat, lng *float64
		if rows.Scan(&bid, &name, &phone, &active, &l1, &city, &state, &country, &lat, &lng) == nil {
			out = append(out, map[string]any{"id": bid, "name": name, "phone": phone, "isActive": active, "address": map[string]any{"line1": l1, "city": city, "state": state, "country": country, "lat": lat, "lng": lng}})
		}
	}
	httpx.JSON(w, 200, map[string]any{"branches": out})
}
