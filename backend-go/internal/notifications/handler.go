package notifications

import (
	"context"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/Chuksbrownj/Savi/backend-go/internal/auth"
	"github.com/Chuksbrownj/Savi/backend-go/internal/httpx"
	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Handler struct{ db *pgxpool.Pool }

func New(db *pgxpool.Pool) *Handler { return &Handler{db: db} }

var categories = map[string]bool{"OrderStatus": true, "Dispatch": true, "Payment": true, "System": true, "Marketing": true}
var channels = map[string]bool{"InApp": true, "Email": true, "SMS": true, "Push": true}

func userID(r *http.Request) (string, bool) {
	c, ok := auth.CurrentClaims(r)
	if !ok {
		return "", false
	}
	return c.Subject, true
}

func (h *Handler) List(w http.ResponseWriter, r *http.Request) {
	uid, ok := userID(r)
	if !ok {
		httpx.Error(w, 401, "Unauthorized")
		return
	}
	limit := 50
	if n, e := strconv.Atoi(r.URL.Query().Get("limit")); e == nil && n > 0 {
		if n > 100 {
			n = 100
		}
		limit = n
	}
	unread := r.URL.Query().Get("unread") == "true"
	args := []any{uid}
	where := `"userId"=$1`
	if unread {
		where += ` AND "isRead"=false`
	}
	if raw := r.URL.Query().Get("after"); raw != "" {
		t, e := time.Parse(time.RFC3339, raw)
		if e != nil {
			httpx.Error(w, 400, "Invalid after timestamp")
			return
		}
		args = append(args, t)
		where += ` AND "createdAt">$2`
	}
	args = append(args, limit)
	q := `SELECT id,channel,category,title,body,data,"isRead","sentAt","createdAt" FROM "Notification" WHERE ` + where + ` ORDER BY "createdAt" DESC LIMIT $` + strconv.Itoa(len(args))
	rows, e := h.db.Query(r.Context(), q, args...)
	if e != nil {
		httpx.Error(w, 500, "Could not load notifications")
		return
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var id, ch, cat, title, body string
		var data []byte
		var read bool
		var sent *time.Time
		var created time.Time
		if rows.Scan(&id, &ch, &cat, &title, &body, &data, &read, &sent, &created) != nil {
			continue
		}
		var d any
		_ = json.Unmarshal(data, &d)
		out = append(out, map[string]any{"id": id, "channel": ch, "category": cat, "title": title, "body": body, "data": d, "isRead": read, "sentAt": sent, "createdAt": created})
	}
	var count int
	_ = h.db.QueryRow(r.Context(), `SELECT count(*) FROM "Notification" WHERE "userId"=$1 AND "isRead"=false`, uid).Scan(&count)
	httpx.JSON(w, 200, map[string]any{"notifications": out, "unreadCount": count})
}
func (h *Handler) ReadAll(w http.ResponseWriter, r *http.Request) {
	uid, ok := userID(r)
	if !ok {
		httpx.Error(w, 401, "Unauthorized")
		return
	}
	_, e := h.db.Exec(r.Context(), `UPDATE "Notification" SET "isRead"=true,"updatedAt"=now() WHERE "userId"=$1 AND "isRead"=false`, uid)
	if e != nil {
		httpx.Error(w, 500, "Could not update notifications")
		return
	}
	httpx.JSON(w, 200, map[string]bool{"ok": true})
}
func (h *Handler) ReadOne(w http.ResponseWriter, r *http.Request) {
	uid, ok := userID(r)
	if !ok {
		httpx.Error(w, 401, "Unauthorized")
		return
	}
	tag, e := h.db.Exec(r.Context(), `UPDATE "Notification" SET "isRead"=true,"updatedAt"=now() WHERE id=$1 AND "userId"=$2`, chi.URLParam(r, "id"), uid)
	if e != nil {
		httpx.Error(w, 500, "Could not update notification")
		return
	}
	if tag.RowsAffected() == 0 {
		httpx.Error(w, 404, "Notification not found")
		return
	}
	httpx.JSON(w, 200, map[string]bool{"ok": true})
}
func (h *Handler) Preferences(w http.ResponseWriter, r *http.Request) {
	uid, ok := userID(r)
	if !ok {
		httpx.Error(w, 401, "Unauthorized")
		return
	}
	rows, e := h.db.Query(r.Context(), `SELECT id,category,channel,"isOptedOut" FROM "NotificationPreference" WHERE "userId"=$1 ORDER BY category,channel`, uid)
	if e != nil {
		httpx.Error(w, 500, "Could not load preferences")
		return
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var id, c, ch string
		var o bool
		_ = rows.Scan(&id, &c, &ch, &o)
		out = append(out, map[string]any{"id": id, "category": c, "channel": ch, "isOptedOut": o})
	}
	httpx.JSON(w, 200, map[string]any{"preferences": out})
}
func (h *Handler) SetPreference(w http.ResponseWriter, r *http.Request) {
	uid, ok := userID(r)
	if !ok {
		httpx.Error(w, 401, "Unauthorized")
		return
	}
	var p struct {
		Category   string `json:"category"`
		Channel    string `json:"channel"`
		IsOptedOut bool   `json:"isOptedOut"`
	}
	if json.NewDecoder(r.Body).Decode(&p) != nil || !categories[p.Category] || !channels[p.Channel] {
		httpx.Error(w, 400, "Invalid preference")
		return
	}
	var id string
	e := h.db.QueryRow(r.Context(), `INSERT INTO "NotificationPreference" (id,"userId",category,channel,"isOptedOut","createdAt","updatedAt") VALUES (gen_random_uuid(),$1,$2,$3,$4,now(),now()) ON CONFLICT ("userId",category,channel) DO UPDATE SET "isOptedOut"=EXCLUDED."isOptedOut","updatedAt"=now() RETURNING id`, uid, p.Category, p.Channel, p.IsOptedOut).Scan(&id)
	if e != nil {
		httpx.Error(w, 500, "Could not save preference")
		return
	}
	httpx.JSON(w, 200, map[string]any{"preference": map[string]any{"id": id, "category": p.Category, "channel": p.Channel, "isOptedOut": p.IsOptedOut}})
}

// CreateInApp is deliberately database-only: Cloudflare can front/poll/stream this feed without Firebase.
func CreateInApp(db *pgxpool.Pool, userID, category, title, body string, data map[string]any) {
	if strings.TrimSpace(userID) == "" {
		return
	}
	b, _ := json.Marshal(data)
	go func() {
		ctx, _ := contextWithTimeout()
		defer ctx.cancel()
		var opted bool
		_ = db.QueryRow(ctx.ctx, `SELECT COALESCE((SELECT "isOptedOut" FROM "NotificationPreference" WHERE "userId"=$1 AND category=$2 AND channel='InApp'),false)`, userID, category).Scan(&opted)
		if opted {
			return
		}
		_, _ = db.Exec(ctx.ctx, `INSERT INTO "Notification" (id,"userId",channel,category,title,body,data,"isRead","sentAt","createdAt","updatedAt") VALUES (gen_random_uuid(),$1,'InApp',$2,$3,$4,$5,false,now(),now(),now())`, userID, category, title, body, b)
	}()
}

type timeoutCtx struct {
	ctx    context.Context
	cancel context.CancelFunc
}

func contextWithTimeout() (timeoutCtx, error) {
	c, x := context.WithTimeout(context.Background(), 5*time.Second)
	return timeoutCtx{c, x}, nil
}
