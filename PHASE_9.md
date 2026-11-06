# Phase 9 — Customer Experience

Phase 9 turns the approved customer UI into an API-ready customer experience and completes the missing customer-facing backend operations.

## Added backend capabilities
- `GET/PATCH /customer/profile` — authenticated profile retrieval/update.
- `GET/POST /customer/addresses` — saved address book (from Phase 2).
- `GET /services?businessId=...` — live services/pricing catalogue (from Phase 2).
- `GET/POST /orders` — live order history and checkout/order creation (from Phase 2).
- `GET /orders/:id` — customer-owned order detail with items, timeline, payments, dispatch and proof data.
- `POST /orders/:id/cancel` — safe self-service cancellation before payment confirmation only.
- `POST /orders/:id/complete` — customer confirms receipt of a Delivered order.
- `POST /customer/ratings` — 1–5 star rating for completed orders; repeat submission updates the existing rating.
- `GET/POST /customer/support` — customer support tickets, optionally tied to an owned order.
- Existing `/payments/initialize`, `/payments/verify`, `/notifications`, and notification-preference endpoints complete the customer payment and activity flows.

## Customer UI integration foundation
`apps/customer/src/lib/api.ts` is now the single authenticated API client used by the customer frontend. It reads the access token from `savi_access_token`, sends Bearer authentication, normalizes API errors and formats NGN amounts consistently.

## Business rules
- Customer cancellation is intentionally limited to Draft/AwaitingPayment. Once payment is confirmed or operations begin, cancellation/refund requires business/support review.
- Only the owner of an order can view it, complete it, open order-specific support, or rate it.
- Only Completed orders can be rated.
- Only Delivered orders can be customer-confirmed as Completed.
- Server-side service prices remain authoritative; the customer frontend cannot set its own prices.

## Remaining frontend wiring
The visual prototype remains the approved baseline. The next frontend pass should replace its demo arrays with `api()` calls, add login/session persistence, checkout forms using live business/branch/service/address IDs, Flutterwave redirect handling, loading/error/empty states, and route-based screens. Those changes are deliberately separated from backend domain logic so the UI can evolve without weakening server rules.
