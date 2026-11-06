# Go Migration — Flutterwave Payments

This slice ports Savi's payment execution path from the TypeScript reference API into `backend-go`.

## Implemented
- Customer-authenticated payment initialization.
- Server-owned amount calculation for Full, Part and PayOnDelivery orders.
- Dispatch-fee-upfront enforcement.
- Default enabled payment-provider lookup from PostgreSQL.
- AES-256-GCM compatibility with the existing encrypted `PaymentProvider.encryptedConfig` format.
- Flutterwave hosted checkout creation.
- Customer verification endpoint with server-to-server Flutterwave verification.
- Signed Flutterwave webhook endpoint with duplicate-event protection.
- Transactional payment reconciliation.
- Reference, currency, status and amount verification.
- Payment discrepancy records for mismatches.
- Idempotent already-paid handling.
- Order `paymentStatus` updates and AwaitingPayment -> PaymentConfirmed unlock when required dispatch fees are covered.
- Order timeline and status-history entries for payment unlocks.

## Routes
- `POST /api/v1/payments/initialize`
- `POST /api/v1/payments/verify`
- `POST /api/v1/webhooks/flutterwave`

## Configuration
`PAYMENT_CONFIG_ENCRYPTION_KEY` must be the same 64-hex AES key that encrypted existing provider configuration. `FLUTTERWAVE_SECRET_HASH` is used only for webhook authentication. Flutterwave secret API keys remain encrypted in the database and are never returned by these endpoints.

## Migration safety
The TypeScript payment implementation remains in `apps/api` as a reference until the Go backend reaches full parity. Do not run both webhook consumers against the same production callback URL during cutover.

## Validation status
`go test ./internal/money ./internal/orders` passes. Full payment-package compilation is currently blocked because this environment does not have the external Go module checksums/dependencies available in `go.sum`. Run `go mod tidy && go test ./...` on a network-enabled development/CI environment before deployment.
