# Phase 2 — Database-backed API integration

Implemented:
- Customer address list/create API with ownership and default-address handling.
- Public active laundry service/pricing catalogue API.
- Customer order list/create API.
- Server-authoritative price calculation; the browser cannot submit trusted prices/totals.
- Server-authoritative dispatch fee calculation from `DispatchFeeConfig`.
- Customer address ownership checks.
- Business/branch/service/pricing consistency validation.
- Customer order creation persists `Order`, `OrderItem`, and initial timeline in PostgreSQL via Prisma.
- Business order feed is scoped to the authenticated owner/staff business.

Endpoints:
- `GET/POST /customer/addresses`
- `GET /services?businessId=<uuid>`
- `GET/POST /orders`
- `GET /business/orders?status=<OrderStatus>`

Important: Phase 3 will add the order state machine and mutation endpoints. Phase 2 intentionally does not allow arbitrary order status updates.
