package systemjobs

import (
	"crypto/subtle"
	"github.com/Chuksbrownj/Savi/backend-go/internal/httpx"
	"github.com/jackc/pgx/v5/pgxpool"
	"net/http"
	"time"
)

type Handler struct {
	db     *pgxpool.Pool
	secret string
}

func New(db *pgxpool.Pool, secret string) *Handler { return &Handler{db: db, secret: secret} }

// AutoComplete closes Delivered orders that have waited 48 hours for customer confirmation.
// It is intended for Cloudflare Cron/Workers or another scheduler and requires a shared secret.
func (h *Handler) AutoComplete(w http.ResponseWriter, r *http.Request) {
	got := r.Header.Get("X-Savi-Cron-Secret")
	if h.secret == "" || len(got) != len(h.secret) || subtle.ConstantTimeCompare([]byte(got), []byte(h.secret)) != 1 {
		httpx.Error(w, http.StatusUnauthorized, "Invalid scheduler credentials")
		return
	}
	cutoff := time.Now().UTC().Add(-48 * time.Hour)
	rows, err := h.db.Query(r.Context(), `SELECT "id" FROM "Order" WHERE "status"='Delivered' AND "updatedAt" <= $1 AND "deletedAt" IS NULL`, cutoff)
	if err != nil {
		httpx.Error(w, 500, "Could not load stale delivered orders")
		return
	}
	ids := []string{}
	for rows.Next() {
		var id string
		if rows.Scan(&id) == nil {
			ids = append(ids, id)
		}
	}
	rows.Close()
	results := []map[string]any{}
	for _, id := range ids {
		tx, err := h.db.Begin(r.Context())
		if err != nil {
			results = append(results, map[string]any{"orderId": id, "success": false})
			continue
		}
		tag, err := tx.Exec(r.Context(), `UPDATE "Order" SET "status"='Completed',"updatedAt"=NOW() WHERE "id"=$1 AND "status"='Delivered'`, id)
		if err == nil && tag.RowsAffected() == 1 {
			_, err = tx.Exec(r.Context(), `INSERT INTO "OrderStatusHistory" ("id","orderId","fromStatus","toStatus","actorType","notes","createdAt") VALUES (gen_random_uuid(),$1,'Delivered','Completed','System','Auto-completed after 48 hours without customer confirmation',NOW())`, id)
		}
		if err == nil {
			_, err = tx.Exec(r.Context(), `INSERT INTO "OrderTimeline" ("id","orderId","status","notes","createdAt") VALUES (gen_random_uuid(),$1,'Completed','Auto-completed after 48 hours without customer confirmation',NOW())`, id)
		}
		if err != nil {
			_ = tx.Rollback(r.Context())
			results = append(results, map[string]any{"orderId": id, "success": false})
			continue
		}
		if err = tx.Commit(r.Context()); err != nil {
			results = append(results, map[string]any{"orderId": id, "success": false})
			continue
		}
		results = append(results, map[string]any{"orderId": id, "success": true})
	}
	httpx.JSON(w, 200, map[string]any{"success": true, "processedCount": len(ids), "results": results})
}
