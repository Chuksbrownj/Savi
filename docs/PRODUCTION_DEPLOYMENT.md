# Savi Production Deployment

## Target architecture

- Cloudflare: authoritative DNS, TLS/DNS controls, WAF/security policy, and optional Cron Worker.
- Vercel: four Next.js projects (`apps/customer`, `apps/business_web`, `apps/dispatch`, `apps/superadmin`).
- Render: `backend-go` as the public Go API. Docker is not required.
- PostgreSQL: managed production database. Use SSL and provider backups/PITR where available.
- Redis/Key Value: optional until a Go feature actually requires it.
- Flutterwave: payment checkout and signed webhook into the Go API.
- GitHub Actions: build/test gate before production changes.

## Suggested hostnames

Replace `example.com` with the real Savi domain:

- `app.example.com` -> Customer Vercel project
- `business.example.com` -> Business Vercel project
- `dispatch.example.com` -> Dispatch Vercel project
- `admin.example.com` -> Super Admin Vercel project
- `api.example.com` -> Go API host

## 1. Production secrets

Never commit production values. Configure these in the Go host's secret/environment settings:

- `DATABASE_URL`
- `JWT_SECRET` (at least 32 random characters)
- `PAYMENT_CONFIG_ENCRYPTION_KEY` (64 hex characters; preserve the existing key if encrypted provider data already exists)
- `PAYMENT_REDIRECT_URL`
- `FLUTTERWAVE_SECRET_HASH`
- `SAVI_CRON_SECRET`
- `GEMINI_API_KEY` (optional)
- `ALLOWED_ORIGINS` (comma-separated exact frontend origins)

Every Vercel project needs:

- `NEXT_PUBLIC_API_URL=https://api.example.com`

`NEXT_PUBLIC_*` is public browser configuration. Never place database, JWT, Flutterwave secret, encryption, or cron secrets there.

## 2. PostgreSQL

Provision a managed PostgreSQL database and require TLS. Before cutover:

1. Take a backup/snapshot.
2. Test all existing migrations against staging.
3. Apply migrations from a controlled CI/pre-deploy job, not concurrently from multiple API instances.
4. Run smoke tests.
5. Enable automated backups and define a restore test schedule.

The current schema/migrations remain under `prisma/` during the migration period. Do not delete them until a Go-native migration tool owns the same schema history.

## 3. Go API on Render (Docker-free)

The included `deploy/render.yaml` documents the service settings. Equivalent dashboard settings:

- Root directory: `backend-go`
- Runtime: Go
- Build: `go build -tags netgo -ldflags '-s -w' -o app ./cmd/api`
- Start: `./app`
- Health check: `/health`

The server already reads the platform-provided `PORT` variable.

After deployment, verify:

- `GET /health`
- `GET /api/v1`
- authentication register/login/refresh/logout
- a read-only service catalogue request
- database connectivity

Do not connect Flutterwave production webhooks until the API hostname and TLS are stable.

## 4. Vercel monorepo projects

Create four separate Vercel projects from the same repository and set each Root Directory:

1. `apps/customer`
2. `apps/business_web`
3. `apps/dispatch`
4. `apps/superadmin`

For each project set `NEXT_PUBLIC_API_URL` to the production Go API URL and redeploy after changing it.

## 5. Cloudflare

Use Cloudflare as authoritative DNS. Add the records required by Vercel for each frontend custom domain and the record required by the Go host for `api`.

Start conservatively: validate the provider custom domains before adding aggressive cache/proxy rules. Never cache authenticated API responses. Apply WAF/rate controls to login, refresh, payment, webhook, and scheduler endpoints with care so legitimate Flutterwave webhook traffic is not blocked.

## 6. CORS

The Go API now supports `ALLOWED_ORIGINS`. In production use only exact HTTPS frontend origins, for example:

`https://app.example.com,https://business.example.com,https://dispatch.example.com,https://admin.example.com`

Do not use `*` with authenticated browser traffic.

## 7. Scheduled auto-completion

The protected endpoint is:

`POST /api/v1/system/orders/auto-complete`

Invoke it from a Cloudflare Cron Worker using the dedicated `SAVI_CRON_SECRET`. Keep this secret separate from JWT and payment secrets.

## 8. Flutterwave cutover

Use one production webhook target only: the Go API. Validate webhook signature/secret and server-to-server verification before marking payments reconciled. Run test-mode transactions first, then a small controlled live transaction.

## 9. CI/CD gates

`.github/workflows/ci.yml` requires:

- Go module download
- `go test ./...`
- `go vet ./...`
- Go API build
- all four Next.js production builds

The scheduled security workflow runs `govulncheck`.

Do not retire the TypeScript API until CI is green and staging end-to-end tests pass against the Go API.

## 10. Cutover checklist

- Managed PostgreSQL backup verified
- Production env/secrets configured
- Go API health check green
- Four Vercel projects deployed
- `NEXT_PUBLIC_API_URL` points to Go production API
- Exact CORS origins configured
- Customer login/order/payment flow smoke-tested
- Business processing flow smoke-tested
- Dispatch pickup/delivery flow smoke-tested
- Flutterwave test webhook verified
- Cloudflare Cron protected job verified
- Logs and uptime alerts enabled
- Rollback procedure documented and tested

Only then remove/disable the legacy `apps/api` deployment. Keep its source for at least one release cycle for rollback/reference.
