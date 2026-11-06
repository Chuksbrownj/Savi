package auth

import (
	"encoding/json"
	"errors"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"net/http"
	"strings"
)

type Handler struct {
	repo   *Repository
	tokens *TokenManager
}

func NewHandler(repo *Repository, tokens *TokenManager) *Handler { return &Handler{repo, tokens} }
func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}
func decode(w http.ResponseWriter, r *http.Request, v any) bool {
	d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20))
	d.DisallowUnknownFields()
	if err := d.Decode(v); err != nil {
		writeError(w, 400, "Invalid request body")
		return false
	}
	return true
}
func publicUser(u User) User                   { u.PasswordHash = ""; return u }
func issue(h *Handler, u User) (string, error) { return h.tokens.AccessToken(u) }

func (h *Handler) Register(w http.ResponseWriter, r *http.Request) {
	var in struct{ FullName, Email, Phone, Password string }
	if !decode(w, r, &in) {
		return
	}
	in.FullName = strings.TrimSpace(in.FullName)
	in.Email = strings.ToLower(strings.TrimSpace(in.Email))
	in.Phone = strings.TrimSpace(in.Phone)
	if len(in.FullName) < 2 || len(in.FullName) > 100 || !strings.Contains(in.Email, "@") || len(in.Password) < 8 || len(in.Password) > 128 {
		writeError(w, 400, "Invalid registration data")
		return
	}
	hash, err := HashPassword(in.Password)
	if err != nil {
		writeError(w, 400, err.Error())
		return
	}
	raw, rh, exp, err := h.tokens.NewRefresh()
	if err != nil {
		writeError(w, 500, "Could not create session")
		return
	}
	u, err := h.repo.CreateCustomer(r.Context(), in.FullName, in.Email, in.Phone, hash, rh, exp)
	if err != nil {
		var pe *pgconn.PgError
		if errors.As(err, &pe) && pe.Code == "23505" {
			writeError(w, 409, "Account already exists")
			return
		}
		writeError(w, 500, "Could not create account")
		return
	}
	access, err := issue(h, u)
	if err != nil {
		writeError(w, 500, "Could not create session")
		return
	}
	writeJSON(w, 201, map[string]any{"user": publicUser(u), "accessToken": access, "refreshToken": raw})
}
func (h *Handler) Login(w http.ResponseWriter, r *http.Request) {
	var in struct{ Identifier, Password string }
	if !decode(w, r, &in) {
		return
	}
	id := strings.TrimSpace(in.Identifier)
	if len(id) < 3 || in.Password == "" {
		writeError(w, 400, "Invalid credentials")
		return
	}
	u, err := h.repo.FindByIdentifier(r.Context(), id)
	if err != nil || !u.IsActive || !VerifyPassword(u.PasswordHash, in.Password) {
		writeError(w, 401, "Invalid credentials")
		return
	}
	raw, rh, exp, err := h.tokens.NewRefresh()
	if err != nil {
		writeError(w, 500, "Could not create session")
		return
	}
	if err = h.repo.RecordLoginAndRefresh(r.Context(), u.ID, rh, exp); err != nil {
		writeError(w, 500, "Could not create session")
		return
	}
	access, err := issue(h, u)
	if err != nil {
		writeError(w, 500, "Could not create session")
		return
	}
	writeJSON(w, 200, map[string]any{"user": publicUser(u), "accessToken": access, "refreshToken": raw})
}
func (h *Handler) Refresh(w http.ResponseWriter, r *http.Request) {
	var in struct {
		RefreshToken string `json:"refreshToken"`
	}
	if !decode(w, r, &in) {
		return
	}
	if len(in.RefreshToken) < 20 {
		writeError(w, 400, "Invalid refresh token")
		return
	}
	next, nextHash, exp, err := h.tokens.NewRefresh()
	if err != nil {
		writeError(w, 500, "Could not refresh session")
		return
	}
	u, err := h.repo.Refresh(r.Context(), HashRefresh(in.RefreshToken), nextHash, exp)
	if err != nil {
		writeError(w, 401, "Invalid refresh token")
		return
	}
	access, err := issue(h, u)
	if err != nil {
		writeError(w, 500, "Could not refresh session")
		return
	}
	writeJSON(w, 200, map[string]string{"accessToken": access, "refreshToken": next})
}
func (h *Handler) Logout(w http.ResponseWriter, r *http.Request) {
	var in struct {
		RefreshToken string `json:"refreshToken"`
	}
	if !decode(w, r, &in) {
		return
	}
	if in.RefreshToken != "" {
		_ = h.repo.Revoke(r.Context(), HashRefresh(in.RefreshToken))
	}
	writeJSON(w, 200, map[string]bool{"ok": true})
}
func (h *Handler) Me(w http.ResponseWriter, r *http.Request) {
	c, ok := CurrentClaims(r)
	if !ok {
		writeError(w, 401, "Unauthorized")
		return
	}
	u, err := h.repo.FindByID(r.Context(), c.Subject)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, 401, "Unauthorized")
			return
		}
		writeError(w, 500, "Could not load profile")
		return
	}
	writeJSON(w, 200, map[string]any{"user": publicUser(u)})
}
