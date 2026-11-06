# Savi Go Migration — Auth & RBAC

## Status
The first production feature slice has been ported from the legacy TypeScript API to `backend-go`.

## Implemented
- Customer registration with automatic `CustomerProfile` creation
- Email or phone login
- Argon2id password hashing compatible with the existing Node Argon2 format
- HS256 JWT access tokens (15 minutes by default)
- Cryptographically random refresh tokens stored only as SHA-256 hashes
- 30-day refresh expiry by default
- Refresh-token rotation with row locking and revocation of the previous token
- Logout/revocation
- `GET /api/v1/auth/me`
- Active-account checks
- Role middleware for Customer, BusinessOwner, Staff, DispatchRider and Admin
- Business, Dispatch and Admin protected proof routes
- Existing Prisma/PostgreSQL tables are reused; no destructive database rewrite is required

## Endpoints
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`
- `GET /api/v1/business/secure`
- `GET /api/v1/dispatch/secure`
- `GET /api/v1/admin/secure`

## Security choices
Refresh tokens are opaque random values. Only hashes are stored in PostgreSQL. Rotation is performed transactionally and locks the current token row to reduce refresh-token replay/race issues. Password comparison uses Argon2id and constant-time hash comparison. Protected requests reload the user from PostgreSQL so a disabled account loses access even if its access JWT has not yet expired.

## Test status
Unit tests were added for Argon2id password verification, JWT claim round-tripping, refresh-token randomness/hash behavior, plus the existing order state-machine tests. The execution environment cannot reach `proxy.golang.org`, so third-party Go modules cannot currently be downloaded and the full Go test suite cannot be executed here. Run `go mod tidy && go test ./...` in a network-enabled development/CI environment before merging/deployment.

## Next migration slice
Port Customer/Business/Service/Order persistence and APIs into Go, then connect them to the already-ported order state machine. After that: Flutterwave, Dispatch, Laundry, Notifications, Tracking and Admin.
