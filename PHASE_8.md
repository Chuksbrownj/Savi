# Phase 8 — Business Management & Super Admin

Phase 8 turns the operations UI into a management layer backed by the Savi API.

## Added business management APIs
- `GET /business/management/dashboard` — orders, customers, riders, staff, verified revenue and pending rider settlements.
- `GET|POST /business/management/services` — service catalogue and NGN pricing. Creation is restricted to business owners/admins.
- `GET /business/management/customers` — customers who have ordered from the authenticated business, with business-scoped order history.
- `GET|POST /business/management/staff` — list staff and create staff accounts tied to a branch and RBAC role.
- `GET|POST /business/management/branches` — branch and branch-address management.
- `GET|POST /business/management/settlements` — rider settlement ledger and settlement creation from completed-job periods.
- `GET /business/management/reports?from=&to=` — revenue, order status mix and top services.

## Added Super Admin APIs
- `GET /admin/businesses` — platform business directory and operational counts.
- `GET /admin/users?type=` — platform user directory with role/status filters.
- Existing `/admin/payment-providers` remains the payment-provider control plane, including **ADD NEW PAYMENT PROVIDER** in the Super Admin UI.

## Access control
Business data is scoped server-side. Business owners and staff only receive records for businesses they belong to. Super Admin can inspect platform-wide data. Mutating service, branch, staff and settlement configuration is limited to Business Owners or Super Admin.

## Still intentionally deferred
- Business self-service onboarding/KYC and approval workflow.
- Fine-grained permission-code enforcement on every Staff action (role-level foundation exists; endpoint-by-endpoint permission codes are a later hardening pass).
- Settlement payout transfer automation. Phase 8 records the settlement ledger; provider-driven transfers should be added only after payout credentials and reconciliation rules are finalized.
- CSV/PDF report exports.

## Validation note
The phase was implemented against the repository's Prisma schema. Full dependency/build validation still requires the project's pnpm dependencies and database migration environment.
