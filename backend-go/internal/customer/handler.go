package customer

import (
	"encoding/json"
	"github.com/Chuksbrownj/Savi/backend-go/internal/auth"
	"github.com/Chuksbrownj/Savi/backend-go/internal/httpx"
	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"net/http"
	"strings"
)

type Handler struct{ db *pgxpool.Pool }

func New(db *pgxpool.Pool) *Handler { return &Handler{db: db} }
func (h *Handler) Profile(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	var id, name, email, phone, profile string
	err := h.db.QueryRow(r.Context(), `SELECT u."id",COALESCE(u."fullName",''),COALESCE(u."email",''),COALESCE(u."phone",''),cp."id" FROM "User" u JOIN "CustomerProfile" cp ON cp."userId"=u."id" WHERE u."id"=$1`, c.Subject).Scan(&id, &name, &email, &phone, &profile)
	if err != nil {
		httpx.Error(w, 404, "Customer profile not found")
		return
	}
	httpx.JSON(w, 200, map[string]any{"id": id, "customerProfileId": profile, "fullName": name, "email": email, "phone": phone})
}
func (h *Handler) UpdateProfile(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	var in struct {
		FullName string `json:"fullName"`
		Phone    string `json:"phone"`
	}
	if json.NewDecoder(r.Body).Decode(&in) != nil {
		httpx.Error(w, 400, "Invalid request")
		return
	}
	in.FullName = strings.TrimSpace(in.FullName)
	in.Phone = strings.TrimSpace(in.Phone)
	if in.FullName == "" {
		httpx.Error(w, 400, "Full name is required")
		return
	}
	_, err := h.db.Exec(r.Context(), `UPDATE "User" SET "fullName"=$2,"phone"=NULLIF($3,''),"updatedAt"=NOW() WHERE "id"=$1`, c.Subject, in.FullName, in.Phone)
	if err != nil {
		httpx.Error(w, 409, "Phone may already be in use")
		return
	}
	h.Profile(w, r)
}

type addressInput struct {
	Label, Line1, Line2, City, State, Country string
	Lat, Lng                                  *float64
	IsDefault                                 bool
}

func (h *Handler) Addresses(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	rows, err := h.db.Query(r.Context(), `SELECT "id",COALESCE("label",''),"line1",COALESCE("line2",''),"city","state","country","lat","lng","isDefault" FROM "Address" WHERE "userId"=$1 ORDER BY "isDefault" DESC,"createdAt" DESC`, c.Subject)
	if err != nil {
		httpx.Error(w, 500, "Could not load addresses")
		return
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var id, label, l1, l2, city, state, country string
		var lat, lng *float64
		var def bool
		if rows.Scan(&id, &label, &l1, &l2, &city, &state, &country, &lat, &lng, &def) == nil {
			out = append(out, map[string]any{"id": id, "label": label, "line1": l1, "line2": l2, "city": city, "state": state, "country": country, "lat": lat, "lng": lng, "isDefault": def})
		}
	}
	httpx.JSON(w, 200, map[string]any{"addresses": out})
}
func (h *Handler) CreateAddress(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	var in addressInput
	if json.NewDecoder(r.Body).Decode(&in) != nil {
		httpx.Error(w, 400, "Invalid address")
		return
	}
	if strings.TrimSpace(in.Line1) == "" || strings.TrimSpace(in.City) == "" || strings.TrimSpace(in.State) == "" {
		httpx.Error(w, 400, "line1, city and state are required")
		return
	}
	if in.Country == "" {
		in.Country = "Nigeria"
	}
	tx, err := h.db.Begin(r.Context())
	if err != nil {
		httpx.Error(w, 500, "Could not create address")
		return
	}
	defer tx.Rollback(r.Context())
	if in.IsDefault {
		_, _ = tx.Exec(r.Context(), `UPDATE "Address" SET "isDefault"=false,"updatedAt"=NOW() WHERE "userId"=$1`, c.Subject)
	}
	var id string
	err = tx.QueryRow(r.Context(), `INSERT INTO "Address" ("id","userId","label","line1","line2","city","state","country","lat","lng","isDefault","createdAt","updatedAt") VALUES(gen_random_uuid(),$1,NULLIF($2,''),$3,NULLIF($4,''),$5,$6,$7,$8,$9,$10,NOW(),NOW()) RETURNING "id"`, c.Subject, in.Label, in.Line1, in.Line2, in.City, in.State, in.Country, in.Lat, in.Lng, in.IsDefault).Scan(&id)
	if err != nil {
		httpx.Error(w, 500, "Could not create address")
		return
	}
	if in.IsDefault {
		_, _ = tx.Exec(r.Context(), `UPDATE "CustomerProfile" SET "defaultAddressId"=$2,"updatedAt"=NOW() WHERE "userId"=$1`, c.Subject, id)
	}
	if tx.Commit(r.Context()) != nil {
		httpx.Error(w, 500, "Could not create address")
		return
	}
	httpx.JSON(w, 201, map[string]string{"id": id})
}

func (h *Handler) DeleteAddress(w http.ResponseWriter, r *http.Request) {
	c, _ := auth.CurrentClaims(r)
	id := chi.URLParam(r, "id")
	_, err := h.db.Exec(r.Context(), `DELETE FROM "Address" WHERE "id"=$1 AND "userId"=$2`, id, c.Subject)
	if err != nil {
		_, _ = h.db.Exec(r.Context(), `UPDATE "Address" SET "userId"=NULL WHERE "id"=$1 AND "userId"=$2`, id, c.Subject)
	}
	httpx.JSON(w, 200, map[string]any{"ok": true})
}
