# Savi Go Backend Parity Review

## Result
The feature-level parity review between the legacy TypeScript API (`apps/api`) and the Go API (`backend-go`) is complete for the application routes built through Phase 11.

## Gaps closed in this pass

### Business order feed
Added `GET /api/v1/business/orders` with business/staff scoping, Admin visibility, optional status filtering, and customer/order summary data.

### Delivered-order auto completion
The legacy QStash prototype was not production-safe because signature verification was only a comment. It has been replaced in Go by:

`POST /api/v1/system/orders/auto-complete`

The endpoint completes orders left in `Delivered` for 48 hours and writes both status history and timeline records transactionally. It requires `X-Savi-Cron-Secret`, configured by `SAVI_CRON_SECRET`. Cloudflare Cron/Workers can invoke this endpoint; the implementation is not tied to QStash.

### Optional AI chat
Added `POST /api/v1/ai/chat`, preserving the existing optional Gemini 2.5 Flash chat capability. The Go implementation uses the provider REST API directly, keeps the key server-side, limits request/response sizes, and has an HTTP timeout. `GEMINI_API_KEY` is optional.

## Intentionally not ported
The TypeScript demo routes `/` ("Hello world") and `/[slug]` ("Hello <slug>") are scaffolding, not Savi product APIs, and are intentionally omitted.

## Cutover status
`apps/api` is now a legacy reference implementation, but it should NOT be deleted yet. Before deletion/cutover, a network-enabled CI runner must pass:

1. `go mod tidy`
2. `go test ./...`
3. `go vet ./...`
4. PostgreSQL integration tests against a migrated test database
5. End-to-end tests for auth, order lifecycle, Flutterwave verification/webhook idempotency, dispatch, laundry, notifications, tracking, business management, customer completion, and scheduler authentication
6. Frontend smoke tests against the Go API

Only after these gates pass should production traffic and webhooks move exclusively to Go and `apps/api` be removed.

## Production direction
- Frontends: Vercel
- API: Go service
- Edge/DNS/WAF: Cloudflare
- Database: managed PostgreSQL
- Cache: managed Redis only where justified
- Scheduled jobs: Cloudflare Cron/Worker -> protected Go system endpoint
- Payments: Flutterwave -> Go webhook only after cutover
