# Go Migration — Business Management & Super Admin

This slice ports the Phase 8 management surface from the legacy TypeScript API into `backend-go` while preserving the existing PostgreSQL schema and business isolation rules.

## Business management now in Go

- Dashboard: orders, unique customers, active riders/staff, paid revenue, pending rider settlements.
- Services/pricing: list and create laundry services with server-owned NGN pricing and express surcharge.
- Branches: list and create branches with address/location data.
- Staff: list and create staff accounts; Argon2id password hashing is reused from Go Auth.
- Customers: business-scoped customer directory with order count and lifetime value.
- Rider settlements: list and create pending settlement records based on completed jobs in a period.
- Reports: order status distribution, paid revenue, transaction count, and top services over a date range.

BusinessOwner and Staff reads are scoped on the server from the authenticated identity. BusinessOwner-only writes cannot target another business by supplying a foreign business ID. Admin may query a specific business explicitly.

## Super Admin now in Go

- Platform business directory with owner and operational counts.
- Platform user directory with optional user-type filter.
- Payment provider list/create/update.
- Provider credentials are AES-256-GCM encrypted and are never returned by the API.
- Flutterwave is the only provider that may be enabled until another adapter exists.
- `ADD NEW PAYMENT PROVIDER` remains supported through the provider creation endpoint.

## Routes

- `GET /api/v1/business/management/dashboard`
- `GET|POST /api/v1/business/management/services`
- `GET|POST /api/v1/business/management/branches`
- `GET|POST /api/v1/business/management/staff`
- `GET /api/v1/business/management/customers`
- `GET|POST /api/v1/business/management/settlements`
- `GET /api/v1/business/management/reports`
- `GET /api/v1/admin/businesses`
- `GET /api/v1/admin/users?type=Customer`
- `GET|POST /api/v1/admin/payment-providers`
- `PATCH /api/v1/admin/payment-providers/{id}`

## Validation status

`go test ./internal/money ./internal/orders` passes in the packaging environment. A complete `go test ./...` remains blocked because the environment does not contain the external module checksums/cache required by auth, pgx, chi, and related packages. Production CI must run `go mod download`, `go test ./...`, `go vet ./...`, and integration tests against PostgreSQL before deployment.
