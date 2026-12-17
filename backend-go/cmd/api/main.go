package main

import (
	"context"
	"github.com/Chuksbrownj/Savi/backend-go/internal/admin"
	"github.com/Chuksbrownj/Savi/backend-go/internal/ai"
	"github.com/Chuksbrownj/Savi/backend-go/internal/auth"
	"github.com/Chuksbrownj/Savi/backend-go/internal/business"
	"github.com/Chuksbrownj/Savi/backend-go/internal/catalog"
	"github.com/Chuksbrownj/Savi/backend-go/internal/config"
	"github.com/Chuksbrownj/Savi/backend-go/internal/customer"
	"github.com/Chuksbrownj/Savi/backend-go/internal/customerexperience"
	"github.com/Chuksbrownj/Savi/backend-go/internal/database"
	"github.com/Chuksbrownj/Savi/backend-go/internal/dispatch"
	"github.com/Chuksbrownj/Savi/backend-go/internal/health"
	"github.com/Chuksbrownj/Savi/backend-go/internal/httpx"
	"github.com/Chuksbrownj/Savi/backend-go/internal/laundry"
	"github.com/Chuksbrownj/Savi/backend-go/internal/management"
	"github.com/Chuksbrownj/Savi/backend-go/internal/notifications"
	"github.com/Chuksbrownj/Savi/backend-go/internal/ordersapi"
	"github.com/Chuksbrownj/Savi/backend-go/internal/payments"
	"github.com/Chuksbrownj/Savi/backend-go/internal/systemjobs"
	"github.com/Chuksbrownj/Savi/backend-go/internal/tracking"
	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatal(err)
	}
	ctx := context.Background()
	db, err := database.Open(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()
	tokens := auth.NewTokenManager(cfg.JWTSecret, cfg.AccessTokenTTL, cfg.RefreshTokenTTL)
	ah := auth.NewHandler(auth.NewRepository(db), tokens)
	ch := customer.New(db)
	ceh := customerexperience.New(db)
	cat := catalog.New(db)
	bh := business.New(db)
	oh := ordersapi.New(db)
	ph := payments.New(db, cfg.PaymentConfigEncryptionKey, cfg.PaymentRedirectURL, cfg.FlutterwaveWebhookSecret)
	dh := dispatch.New(db)
	lh := laundry.New(db)
	nh := notifications.New(db)
	th := tracking.New(db)
	jh := systemjobs.New(db, cfg.CronSecret)
	mh := management.New(db)
	adh := admin.New(db, cfg.PaymentConfigEncryptionKey)
	aih := ai.New(cfg.GeminiAPIKey)
	apiLimiter := httpx.NewRateLimiter(120, 40)
	authLimiter := httpx.NewRateLimiter(15, 10)
	aiLimiter := httpx.NewRateLimiter(10, 5)
	r := chi.NewRouter()
	r.Use(middleware.RequestID, middleware.RealIP, middleware.Recoverer, middleware.Timeout(30*time.Second))
	r.Use(httpx.CORS(cfg.AllowedOrigins))
	r.Get("/health", health.Handler(db))
	r.Group(func(r chi.Router) {
		r.Use(apiLimiter.Middleware)
		r.Get("/api/v1", func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "application/json")
			_, _ = w.Write([]byte(`{"service":"savi-go-api","version":"v1"}`))
		})
		r.Route("/api/v1/auth", func(r chi.Router) {
			r.Use(authLimiter.Middleware)
			r.Post("/register", ah.Register)
			r.Post("/login", ah.Login)
			r.Post("/refresh", ah.Refresh)
			r.Post("/logout", ah.Logout)
			r.With(ah.Authenticate).Get("/me", ah.Me)
		})
		// Optional Gemini assistant with server-side API key.
		r.With(aiLimiter.Middleware).Post("/api/v1/ai/chat", aih.Chat)

	// Public catalogue: prices are read from the server-owned database.
	r.Get("/api/v1/services", cat.Services)
	r.Get("/api/v1/branches", cat.Branches)

	// Customer account and order APIs.
	r.Group(func(r chi.Router) {
		r.Use(ah.Authenticate, auth.RequireRoles(auth.RoleCustomer))
		r.Get("/api/v1/customer/profile", ch.Profile)
		r.Patch("/api/v1/customer/profile", ch.UpdateProfile)
		r.Get("/api/v1/customer/addresses", ch.Addresses)
		r.Post("/api/v1/customer/addresses", ch.CreateAddress)
		r.Delete("/api/v1/customer/addresses/{id}", ch.DeleteAddress)
		r.Get("/api/v1/orders", oh.List)
		r.Post("/api/v1/orders", oh.Create)
		r.Post("/api/v1/orders/{id}/cancel", ceh.Cancel)
		r.Post("/api/v1/orders/{id}/complete", ceh.Complete)
		r.Post("/api/v1/customer/ratings", ceh.Rating)
		r.Get("/api/v1/customer/support", ceh.Support)
		r.Post("/api/v1/customer/support", ceh.Support)
	})
	// Payments: customer initialization/verification; webhook is public but cryptographically authenticated.
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleCustomer)).Post("/api/v1/payments/initialize", ph.Initialize)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleCustomer)).Post("/api/v1/payments/verify", ph.Verify)
	r.Post("/api/v1/webhooks/flutterwave", ph.Webhook)

	// Dispatch engine: business controls assignment; riders can only act on assigned jobs.
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleStaff, auth.RoleAdmin)).Get("/api/v1/business/dispatch/riders", dh.Riders)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleStaff, auth.RoleAdmin)).Post("/api/v1/business/dispatch/riders/{id}/toggle-status", dh.ToggleRiderStatus)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleStaff, auth.RoleAdmin)).Post("/api/v1/business/dispatch/assign", dh.Assign)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleStaff, auth.RoleAdmin)).Post("/api/v1/business/dispatch/tasks/{id}/reassign", dh.Reassign)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleStaff, auth.RoleAdmin)).Post("/api/v1/business/dispatch/tasks/{id}/cancel", dh.Cancel)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleDispatchRider)).Get("/api/v1/dispatch/jobs", dh.Jobs)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleDispatchRider)).Post("/api/v1/dispatch/jobs/{id}/action", dh.Action)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleDispatchRider)).Post("/api/v1/dispatch/availability", dh.UpdateAvailability)

	// Laundry operations: business-owned sequential processing with atomic audit logging.
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleStaff, auth.RoleAdmin)).Get("/api/v1/business/laundry/orders", lh.Queue)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleStaff, auth.RoleAdmin)).Post("/api/v1/business/laundry/orders/{id}/advance", lh.Advance)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleStaff, auth.RoleAdmin)).Post("/api/v1/business/laundry/orders/{id}/notes", lh.Note)

	// Cloudflare-first notifications: PostgreSQL is the source of truth; no Firebase dependency.
	r.With(ah.Authenticate).Get("/api/v1/notifications", nh.List)
	r.With(ah.Authenticate).Patch("/api/v1/notifications", nh.ReadAll)
	r.With(ah.Authenticate).Patch("/api/v1/notifications/{id}", nh.ReadOne)
	r.With(ah.Authenticate).Get("/api/v1/notifications/preferences", nh.Preferences)
	r.With(ah.Authenticate).Put("/api/v1/notifications/preferences", nh.SetPreference)

	// Location & tracking: riders publish only against their active job; customer coordinates are privacy-gated.
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleDispatchRider)).Post("/api/v1/dispatch/location", th.UpdateLocation)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleCustomer)).Get("/api/v1/orders/{id}/tracking", th.OrderTracking)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleStaff, auth.RoleAdmin)).Get("/api/v1/business/dispatch/tracking", th.BusinessTracking)

	// Order reads/transitions are protected again inside the handler by ownership/business/rider assignment.
	r.With(ah.Authenticate).Get("/api/v1/orders/{id}", oh.Get)
	r.With(ah.Authenticate).Post("/api/v1/orders/{id}/transition", oh.Transition)

	r.Group(func(r chi.Router) {
		r.Use(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleStaff, auth.RoleAdmin))
		r.Get("/api/v1/business/me", bh.Me)
		r.Get("/api/v1/business/branches", bh.Branches)
	})

	// Business operational order feed.
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleStaff, auth.RoleAdmin)).Get("/api/v1/business/orders", bh.Orders)

	// Business management: server-scoped operations, reporting, staff, pricing, branches and rider settlements.
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleStaff, auth.RoleAdmin)).Get("/api/v1/business/management/dashboard", mh.Dashboard)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleStaff, auth.RoleAdmin)).Get("/api/v1/business/management/services", mh.Services)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleAdmin)).Post("/api/v1/business/management/services", mh.Services)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleAdmin)).Put("/api/v1/business/management/services/{id}", mh.UpdateService)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleStaff, auth.RoleAdmin)).Get("/api/v1/business/management/branches", mh.Branches)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleAdmin)).Post("/api/v1/business/management/branches", mh.Branches)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleStaff, auth.RoleAdmin)).Get("/api/v1/business/management/staff", mh.Staff)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleAdmin)).Post("/api/v1/business/management/staff", mh.Staff)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleStaff, auth.RoleAdmin)).Get("/api/v1/business/management/customers", mh.Customers)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleStaff, auth.RoleAdmin)).Get("/api/v1/business/management/settlements", mh.Settlements)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleAdmin)).Post("/api/v1/business/management/settlements", mh.Settlements)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleStaff, auth.RoleAdmin)).Get("/api/v1/business/management/reports", mh.Reports)

	// Super Admin: platform-wide business/user visibility and extensible payment-provider controls.
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleAdmin)).Get("/api/v1/admin/businesses", adh.Businesses)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleAdmin)).Get("/api/v1/admin/users", adh.Users)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleAdmin)).Get("/api/v1/admin/payment-providers", adh.Providers)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleAdmin)).Post("/api/v1/admin/payment-providers", adh.Providers)
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleAdmin)).Patch("/api/v1/admin/payment-providers/{id}", adh.UpdateProvider)

	// Scheduler endpoint for Cloudflare Cron/Workers. Protected by a dedicated shared secret.
	r.Post("/api/v1/system/orders/auto-complete", jh.AutoComplete)

	// RBAC proof endpoints for role middleware verification.
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleBusinessOwner, auth.RoleStaff, auth.RoleAdmin)).Get("/api/v1/business/secure", func(w http.ResponseWriter, r *http.Request) { w.Write([]byte(`{"ok":true}`)) })
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleDispatchRider, auth.RoleAdmin)).Get("/api/v1/dispatch/secure", func(w http.ResponseWriter, r *http.Request) { w.Write([]byte(`{"ok":true}`)) })
	r.With(ah.Authenticate, auth.RequireRoles(auth.RoleAdmin)).Get("/api/v1/admin/secure", func(w http.ResponseWriter, r *http.Request) { w.Write([]byte(`{"ok":true}`)) })
	})
	srv := &http.Server{Addr: ":" + cfg.Port, Handler: r, ReadHeaderTimeout: 10 * time.Second}
	go func() {
		log.Printf("Savi Go API listening on :%s", cfg.Port)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatal(err)
		}
	}()
	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop
	shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutdown)
}
