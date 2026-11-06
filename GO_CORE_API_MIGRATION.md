# Savi Go Migration — Core APIs

This migration slice ports the customer/catalog/business/order core from the legacy TypeScript API into `backend-go` while preserving the existing PostgreSQL schema and business rules.

## Implemented

- Customer profile read/update
- Customer saved-address list/create/default handling
- Public laundry service + authoritative pricing catalogue
- Public active branch catalogue
- Business owner/staff business profile and branch reads
- Customer order history
- Customer order creation with server-side price calculation
- NGN money arithmetic in integer minor units (no float64 price calculations)
- Express surcharge calculation from stored pricing
- Dispatch fee calculation from business fee configuration
- Delivery modes: RoundTrip, PickupOnly, DeliveryOnly, CustomerArranged
- Payment modes: Full, Part, PayOnDelivery
- Database-backed order state transitions
- Row locking + compare-and-update concurrency protection
- Order status history + timeline records
- Ownership/business/staff/rider assignment authorization for order reads/transitions

## Go API routes

Public:
- `GET /api/v1/services?businessId=...`
- `GET /api/v1/branches?businessId=...`

Customer:
- `GET /api/v1/customer/profile`
- `PATCH /api/v1/customer/profile`
- `GET /api/v1/customer/addresses`
- `POST /api/v1/customer/addresses`
- `GET /api/v1/orders`
- `POST /api/v1/orders`

Authenticated order operations:
- `GET /api/v1/orders/{id}`
- `POST /api/v1/orders/{id}/transition`

Business:
- `GET /api/v1/business/me`
- `GET /api/v1/business/branches`

## Security invariants

The frontend never supplies authoritative monetary totals. The Go API resolves pricing from PostgreSQL, applies express surcharge and dispatch fee rules server-side, and writes the resulting totals itself.

Customers may only use addresses belonging to their account. Branches must belong to the selected business. Pricing must belong to the selected business and service. Order transition authorization is checked server-side against the customer owner, business owner/staff membership, or assigned rider.

## Migration status

The legacy `apps/api` remains in the repository as a parity reference. It should not be deleted until Go feature parity and end-to-end tests are complete.

The next migration slice is payments (Flutterwave), then dispatch, laundry operations, notifications, tracking, business management and remaining customer APIs.
