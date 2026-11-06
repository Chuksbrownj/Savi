# Go Customer Experience Migration

This slice ports the remaining Phase 9 customer operations from the TypeScript reference API into `backend-go`.

## Implemented

- Detailed authenticated order view with items, timeline, payments, and dispatch assignment context.
- Customer cancellation before payment confirmation only (`Draft` or `AwaitingPayment`).
- Customer delivery confirmation (`Delivered` -> `Completed`).
- 1–5 star rating/upsert for completed orders, with completed delivery rider attribution where available.
- Customer support ticket list and creation, including ownership validation for order-linked tickets.
- All order state changes use row locking, optimistic status guards, status history, and timeline entries.

## Routes

- `GET /api/v1/orders/{id}`
- `POST /api/v1/orders/{id}/cancel`
- `POST /api/v1/orders/{id}/complete`
- `POST /api/v1/customer/ratings`
- `GET /api/v1/customer/support`
- `POST /api/v1/customer/support`

All routes are authenticated. Customer-specific mutation routes require the Customer role and validate ownership server-side.

## Validation status

The dependency-free money/order packages pass locally. A full `go test ./...` remains blocked in this packaging environment by missing external module checksums/cache; no full-suite pass is claimed.
