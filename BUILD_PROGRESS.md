# Savi Build Progress

## Phase 1 — Authentication & RBAC — IMPLEMENTED

Implemented backend foundations:
- Customer registration
- Email/phone login
- Argon2id password hashing
- 15-minute signed JWT access tokens
- Opaque 30-day refresh tokens stored only as SHA-256 hashes
- Refresh-token rotation and revocation
- `/auth/me` protected identity endpoint
- Role guard helper and protected Business/Dispatch examples
- Customer profile created automatically at signup
- Active-user checks

### Endpoints
- `POST /auth/register`
- `POST /auth/login`
- `POST /auth/refresh`
- `POST /auth/logout`
- `GET /auth/me`
- `GET /business/secure`
- `GET /dispatch/secure`

### Before running
1. Set `DATABASE_URL`.
2. Set `JWT_SECRET` to a random value of at least 32 characters.
3. Run `pnpm install`.
4. Run `pnpm prisma generate`.
5. Apply Prisma migrations.

### Still required in authentication
Email/phone OTP verification and password-reset delivery are intentionally deferred until the email/SMS providers are configured.

## Next: Phase 2
Connect customer/business/dispatch frontends to real APIs and database-backed data.

## Phase 2 — Database/API integration

Status: implemented. See `PHASE_2.md`. Customer addresses, service catalogue, customer order persistence, authoritative pricing/dispatch-fee calculation, and business-scoped order feeds now use Prisma/PostgreSQL APIs.

## Phase 3 — Order Engine / State Machine

Completed:
- Central server-side order transition map.
- Role-aware state transitions.
- Order ownership/business/rider authorization checks.
- Transactional timeline + status-history logging.
- Concurrency guard on status changes.
- Dispatch-assignment preconditions for PickupAssigned and DeliveryAssigned.
- Terminal-state protection and invalid-jump prevention.

See `PHASE_3.md`.

## Phase 4 — Payments (2026-10-16)

Implemented the provider-agnostic payment engine, Flutterwave adapter, verified/idempotent webhook processing, full/part/pay-on-delivery payment rules, encrypted Super Admin provider configuration, and the Super Admin Payment Providers UI target. See `PHASE_4.md`.

## Phase 5 — Dispatch Engine
Status: Implemented (source-level; dependency/build validation still required)

- Business-controlled pickup/delivery assignment
- Rider availability and business ownership checks
- Rider accept/reject/start/complete lifecycle
- Reassignment and cancellation controls
- Proof-of-handoff requirement
- Automatic order-state integration
- Rider job feed backed by PostgreSQL/Prisma
- Rider availability returns to Online after completion
- Dispatch audit timestamps/reasons added to schema


## Phase 6 — Laundry Operations — COMPLETE

- Auditable processing queue
- Enforced Sorting → Washing → Drying → Ironing → Packaging → Ready workflow
- Staff attribution and timestamps
- Internal operational notes
- Business-scoped laundry APIs
- Prisma migration for operation logs

## Phase 7 — Notifications (2026-10-16)

Completed notification foundation: persistent in-app feed, unread state, preferences, Brevo email adapter, Twilio SMS adapter, and event hooks for order/payment/dispatch/laundry milestones. Firebase/FCM and device-token registration were subsequently removed in the Cloudflare-first revision. External channels require credentials and were not live-delivery tested in this build environment.

## Phase 7 revision — Cloudflare-first notifications
Firebase/FCM removed. In-app PostgreSQL notifications remain the source of truth; authenticated incremental polling is supported for the web MVP and is suitable behind Cloudflare. Push is deferred as a pluggable future channel. See `PHASE_7_CLOUDFLARE.md`.


## Phase 8 — Business Management & Super Admin
Completed: business dashboard metrics, service/pricing management, customer directory, staff/branch management, rider settlement ledger, reporting APIs, Super Admin business/user directories, and retained extensible payment-provider controls. See `PHASE_8.md`.

## Phase 9 — Customer Experience
Status: implemented foundation. Added customer profile, owned order detail, safe cancellation, delivery confirmation, ratings, support tickets, and a shared authenticated customer API client. See `PHASE_9.md`.

## Phase 10 — Maps, Location & Tracking
Status: implemented foundation. Added rider location samples, customer-safe active-order tracking, business active-dispatch map feed, provider-neutral distance/ETA utilities, and privacy controls. No Firebase introduced. See `PHASE_10.md`.

## Phase 11 — Testing & Quality Assurance
- Added order-state-machine regression tests.
- Added location/ETA unit tests.
- Added static QA checks for core files, app ports, and critical Prisma models.
- Fixed Dispatch/Super Admin local dev port collision (Dispatch now uses 3004).
- Added QA command scripts and end-to-end/security acceptance checklist.
- Dependency-backed test/build execution remains required in CI/development environment.

## Go backend migration — Auth & RBAC
- [x] Customer registration
- [x] Customer profile auto-creation
- [x] Argon2id password hashing/verification
- [x] Email/phone login
- [x] JWT access tokens
- [x] Refresh token hashing + rotation
- [x] Logout/revocation
- [x] /auth/me
- [x] Active-user enforcement
- [x] Role middleware (Customer, BusinessOwner, Staff, DispatchRider, Admin)
- [x] Protected Business/Dispatch/Admin proof routes
- [x] Auth unit tests added
- [ ] Full `go test ./...` validation (blocked in packaging environment by Go module network access)

## Go migration — Core API slice

- [x] Customer profile
- [x] Customer addresses
- [x] Service/pricing catalogue
- [x] Branch catalogue
- [x] Business identity/branch reads
- [x] Customer order list/create
- [x] Server-authoritative NGN pricing
- [x] Dispatch fee and delivery-mode calculation
- [x] Database-backed order transitions
- [x] Order authorization + concurrency protection
- [x] Timeline/status history persistence
- [ ] Flutterwave payment migration to Go
- [ ] Dispatch engine migration to Go
- [ ] Laundry operations migration to Go
- [ ] Remaining feature parity

## Go migration — Flutterwave payments
- [x] Payment initialization ported to Go
- [x] Flutterwave hosted checkout adapter
- [x] AES-256-GCM provider config compatibility
- [x] Customer verification endpoint
- [x] Signed/idempotent webhook ingestion
- [x] Server-to-server transaction verification
- [x] Transactional payment reconciliation
- [x] Full / Part / PayOnDelivery rules
- [x] Dispatch-fee upfront enforcement
- [x] Payment discrepancy recording
- [x] Order payment-state unlock
- [ ] Full `go test ./...` in network-enabled CI

Next Go slice: Dispatch engine.

## Go migration — Dispatch Engine
- [x] Business rider list
- [x] Pickup/delivery assignment
- [x] Accept/reject
- [x] Reassign/cancel
- [x] Start/complete
- [x] Proof of handoff/delivery
- [x] Rider availability
- [x] Order-state integration
- [ ] Go notifications integration (notification slice)
- [ ] Go live location tracking (tracking slice)

## Go migration — Laundry Operations

- [x] Business laundry processing queue
- [x] Status filtering
- [x] Customer garment/service context
- [x] LaundryReceived -> Sorting -> Washing -> Drying -> Ironing -> Packaging -> ReadyForDelivery
- [x] Central Go state-machine enforcement
- [x] Business/staff/admin authorization
- [x] Staff/actor attribution
- [x] Stage start/completion timestamps
- [x] Operational notes
- [x] Order timeline and status-history integration
- [x] Atomic processing transition + audit logging
- [x] Independent Go money/order tests passing
- [ ] Full `go test ./...` pending external Go module availability

## Go Notifications migration
- Cloudflare-first/Firebase-free notification API ported to Go.
- PostgreSQL in-app feed, unread count, incremental `after` polling, read state, and preferences implemented.
- External push remains intentionally unconfigured; Cloudflare realtime fan-out can be added later without changing persistence.

## Go migration — Location & Tracking
- [x] Rider GPS updates
- [x] Dispatch-task ownership checks
- [x] Customer privacy-gated live tracking
- [x] Business active-dispatch tracking
- [x] Stale-location protection
- [x] Distance/ETA helpers
- [ ] Traffic-aware routing provider (future)

## Go migration — Business Management & Super Admin
- [x] Business dashboard metrics
- [x] Services and server-owned pricing management
- [x] Branch management
- [x] Staff directory and staff creation
- [x] Business customer directory
- [x] Rider settlement records
- [x] Business reports and analytics
- [x] Super Admin business directory
- [x] Super Admin user directory
- [x] Super Admin payment-provider management
- [x] AES-256-GCM provider credential encryption in Go
- [x] Non-Flutterwave adapters prevented from being enabled until implemented
- [x] Independent Go money/order tests passing
- [ ] Full `go test ./...` pending external Go module availability

## Production deployment foundation

- Added Docker-free Go deployment configuration for Render.
- Added GitHub Actions CI for Go and all four Next.js apps.
- Added weekly Go vulnerability scanning.
- Added explicit CORS allow-list support to the Go API.
- Added Vercel frontend environment templates.
- Added production environment template and deployment/cutover guide.
- Cloudflare remains the DNS/security/cron layer; Firebase is not used.
- Docker remains optional.

Production is not declared live by this package. Provider accounts, secrets, domains, managed database, staging validation, and CI must be configured by the operator before cutover.

## Release hardening gate
- Production cutover status: BLOCKED pending full Go dependency resolution/build/test and staging E2E.
- `go mod tidy` was attempted; outbound access to proxy.golang.org is unavailable in the packaging environment.
- Full `go test ./...`, `go vet ./...`, and API build therefore remain unverified.
- Added `RELEASE_HARDENING.md` with staging, E2E, security, and cutover gates.
- Legacy TypeScript API remains intact as required for rollback.

## Staging deployment runbook

- Added `STAGING_DEPLOYMENT_RUNBOOK.md` with the exact database → Go host → Vercel → Cloudflare → Flutterwave staging sequence.
- Added `deploy/staging.env.example` with staging-only secret placeholders.
- Added `deploy/staging-smoke.sh` for health/API/CORS smoke verification.
- Production promotion remains blocked until full dependency resolution and staging acceptance gates pass.

## Final pre-release engineering pass
- Added `FINAL_RELEASE_READINESS.md` with explicit HOLD/GO criteria.
- Added `deploy/pre-release-check.sh` fail-closed compile/test/build gate.
- Added `backend-go/DEPENDENCY_LOCK.md`; `go.sum` remains mandatory and must be generated normally in networked CI/development.
- Corrected customer local API fallback from the legacy `:3000` endpoint to Go `:8080`.
- Legacy TypeScript API intentionally retained until staging acceptance and rollback window close.

## First staging build gate
- Added `deploy/bootstrap-go-deps.sh` to generate/verify `go.sum`, run the full Go suite/vet, and build the API on a networked machine.
- CI now fails closed if `go.sum` is missing/empty and verifies downloaded modules before tests.
- Added `FIRST_STAGING_BUILD.md` with the exact first staging sequence and promotion criteria.
- Local packaging environment still cannot reach `proxy.golang.org`; production/staging status remains HOLD until networked CI succeeds.
