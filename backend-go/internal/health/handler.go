package health

import (
	"context"
	"github.com/Chuksbrownj/Savi/backend-go/internal/httpx"
	"github.com/jackc/pgx/v5/pgxpool"
	"net/http"
	"time"
)

func Handler(db *pgxpool.Pool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if err := db.Ping(ctx); err != nil {
			httpx.JSON(w, 503, map[string]string{"status": "degraded", "database": "unavailable"})
			return
		}
		httpx.JSON(w, 200, map[string]string{"status": "ok", "database": "ok", "service": "savi-go-api"})
	}
}
