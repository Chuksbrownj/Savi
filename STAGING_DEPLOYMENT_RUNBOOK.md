# Savi Staging Deployment Runbook

This runbook turns the production architecture into a controlled staging release. Do not point production traffic or live Flutterwave webhooks at staging.

## 0. Release gate

Required locally/CI before deployment:

```bash
cd backend-go
go mod tidy
go test ./...
go vet ./...
go build -o /tmp/savi-api ./cmd/api
```

Then from repository root:

```bash
pnpm install --frozen-lockfile
pnpm nx build customer
pnpm nx build business_web
pnpm nx build dispatch
pnpm nx build superadmin
```

If any command fails, stop the release.

## 1. Managed PostgreSQL staging

Create a separate staging PostgreSQL database; never reuse production. Require TLS. Save its connection string only in the Go host secret store as `DATABASE_URL`.

Before applying schema changes:

```bash
pg_dump "$DATABASE_URL" --format=custom --file=savi-staging-before-migration.dump
```

Apply the repository's existing Prisma migration history from one controlled runner only:

```bash
pnpm prisma migrate deploy
```

Verify migration state:

```bash
pnpm prisma migrate status
```

Do not run migrations concurrently from multiple API replicas.

## 2. Deploy the Go API

Create a staging service with root directory `backend-go`.

Build:

```bash
go build -tags netgo -ldflags '-s -w' -o app ./cmd/api
```

Start:

```bash
./app
```

Required staging secrets:

```text
DATABASE_URL=<managed staging PostgreSQL TLS URL>
JWT_SECRET=<random staging-only secret>
PAYMENT_CONFIG_ENCRYPTION_KEY=<64 hex chars>
PAYMENT_REDIRECT_URL=https://staging-app.example.com/payment/callback
FLUTTERWAVE_SECRET_HASH=<Flutterwave test-mode webhook hash>
SAVI_CRON_SECRET=<random staging-only secret>
ALLOWED_ORIGINS=https://staging-app.example.com,https://staging-business.example.com,https://staging-dispatch.example.com,https://staging-admin.example.com
GEMINI_API_KEY=<optional>
```

Verify:

```bash
curl -fsS https://staging-api.example.com/health
```

Do not continue until health is green and logs show successful PostgreSQL connectivity.

## 3. Deploy the four Vercel staging projects

Use the same repository with these root directories:

- `apps/customer`
- `apps/business_web`
- `apps/dispatch`
- `apps/superadmin`

Set this separately on every staging project:

```text
NEXT_PUBLIC_API_URL=https://staging-api.example.com
```

Deploy all four and verify they do not reference the legacy TypeScript API.

## 4. Cloudflare staging DNS

Recommended staging hostnames:

```text
staging-app.example.com
staging-business.example.com
staging-dispatch.example.com
staging-admin.example.com
staging-api.example.com
```

Create the DNS records required by Vercel and the Go host. Keep authenticated API responses uncached. Validate TLS and custom domains before adding restrictive WAF/rate-limit rules.

## 5. Flutterwave test-mode verification

Configure only Flutterwave test credentials in staging. Point the test webhook to:

```text
https://staging-api.example.com/api/v1/webhooks/flutterwave
```

Test all supported payment modes: full, part, pay-on-delivery where applicable, and dispatch-fee upfront. Verify duplicate webhook delivery does not duplicate payment reconciliation.

## 6. Cloudflare scheduled job

Configure a staging Cron Worker to call:

```text
POST https://staging-api.example.com/api/v1/system/orders/auto-complete
```

Send the configured `SAVI_CRON_SECRET` using the authentication mechanism expected by the Go endpoint. Confirm an invalid secret is rejected and a valid request succeeds.

## 7. End-to-end acceptance flow

Run one complete order through staging:

1. Customer registers and logs in.
2. Customer creates an order with valid address/services.
3. Customer completes a Flutterwave test payment.
4. Business sees the order/payment.
5. Business assigns a pickup rider.
6. Rider accepts, starts pickup, updates location, and completes pickup with proof.
7. Business advances LaundryReceived → Sorting → Washing → Drying → Ironing → Packaging → ReadyForDelivery.
8. Business assigns the return rider.
9. Rider accepts, starts delivery, updates location, and completes delivery with proof.
10. Customer confirms delivery, making the order Completed.
11. Customer submits a rating.
12. Verify notifications, timeline, status history, payment history, dispatch proof, and business metrics.

Also test rejection/reassignment, invalid state transitions, unauthorized access, stale GPS visibility, duplicate payment webhook, cancellation before payment, and forbidden cancellation after processing.

## 8. Security checks

Confirm:

- exact CORS allow-list only;
- production secrets are absent from frontend bundles;
- no Firebase credentials/dependencies are required;
- JWT/refresh rotation works;
- disabled users are denied;
- customer cannot access another customer's order/tracking;
- rider cannot access another rider's job;
- staff/business tenant isolation holds;
- payment webhook signature and server verification are enforced;
- scheduler endpoint rejects missing/invalid secret;
- authenticated API responses are not cached by Cloudflare.

## 9. Observability and rollback

Enable host logs, database monitoring, uptime check for `/health`, and alerting before production cutover. Keep `apps/api` deployable during the first Go release cycle.

Rollback order:

1. Stop new Go production traffic.
2. Restore frontend API URL/routing to the last known-good API.
3. Do not blindly roll back database migrations; use the documented backup/forward-fix plan.
4. Reconcile any payments received during the incident before reopening order processing.

## 10. Production promotion gate

Promote only when all are true:

- full Go tests/vet/build green in CI;
- four frontend production builds green;
- migrations tested from a clean staging database;
- complete E2E flow passes;
- Flutterwave test-mode webhook/idempotency passes;
- role/tenant/privacy checks pass;
- backup and restore procedure has been exercised;
- logs/alerts are operational;
- rollback has been rehearsed.

The legacy TypeScript source may then be disabled from deployment, but keep it in source control for at least one release cycle.
