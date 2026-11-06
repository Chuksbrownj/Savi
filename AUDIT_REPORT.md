# Savi Codebase Audit — 16 October 2026

## Executive summary

The repository has a strong domain-model start and three visually distinct role interfaces, but it is **not yet a production application**. Most UI data and actions are local mock state. The highest-risk gap is that critical business rules are not enforced by authenticated server-side services.

## What is already useful

- Separate Customer, Business and Dispatch experiences.
- A detailed Prisma schema covering orders, payments, dispatch tasks, settlements, notifications, RBAC entities and audit logs.
- Business-controlled rider assignment is represented in the schema (`DispatchTask.riderId`).
- Payment, proof-of-delivery and order status history entities already exist.
- Environment template separates secrets from source.

## P0 — required before real users/payments

1. **Authentication + RBAC:** implement login/session handling for all three apps. Business and Dispatch must be private. Every API route must authorize both identity and role/permission.
2. **Real order service:** replace frontend mock arrays/state with database-backed APIs. Price totals must be calculated server-side from active pricing, never trusted from the browser.
3. **Workflow state machine:** enforce legal order transitions on the server. Riders must never create or self-assign tasks. Customer submission must not automatically dispatch a rider.
4. **Payments:** implement Flutterwave/Paystack webhook signature verification, idempotency, provider-reference uniqueness, partial-payment accounting, dispatch-fee accounting, refunds and reconciliation. Never mark payment successful from a client callback alone.
5. **Dispatch fee model:** explicitly store pickup fee, delivery fee, delivery mode (round-trip/pickup-only/delivery-only/customer-arranged) and whether the required dispatch leg is paid.
6. **Database migrations:** commit reproducible Prisma migrations; do not rely only on `db push`.
7. **Tests:** add unit tests for pricing/state transitions/payment rules and e2e tests for Customer → Business → Rider → Business → Rider → Customer.
8. **Secrets/security:** production secret rotation, request validation, rate limiting, secure upload policy, audit logging and webhook replay protection.

## P1 — next build phase

- Split each single-page prototype into routes/components (auth, services, checkout, tracking, orders, order detail, riders, reports, settings).
- Add shared API client/types and consistent error/loading/empty states.
- Add business approval/payment confirmation before pickup assignment.
- Add rider accept/reject, pickup proof, laundromat handoff, delivery proof and job history backed by APIs.
- Add notifications and realtime/polling order updates.
- Add customer addresses and service/pricing catalogue.
- Add accessibility and responsive table/mobile layouts.

## Corrections applied in this rebuild

- Corrected documentation that incorrectly described the current apps as Flutter and the backend as NestJS.
- Changed default Prisma currency from USD to NGN to match the current target market/UI.
- Removed customer copy that implied a rider is dispatched immediately after booking.
- Customer prototype now moves a submitted order to `AwaitingPayment`, not directly to rider assignment.
- Business prototype now displays payment state and guards the rider-assignment handler against pending payment/non-assignable orders.
- Converted prototype monetary labels from `$` to `₦` where encountered.

## Architecture recommendation

Keep the monorepo and Next.js frontends for now. Avoid a Flutter/NestJS rewrite until the core workflow is working end-to-end. Extract domain logic into a shared package and make the API the sole authority for prices, payments, permissions, assignments and status transitions. PostgreSQL + Prisma is appropriate for the transactional core.

## Definition of MVP complete

MVP is complete when a new customer can authenticate, select priced services, create an order, pay according to configured rules, have the business approve it and assign a rider, have the rider record pickup/handoff, have the business move the order through laundry stages, assign return delivery, capture delivery proof, settle outstanding customer balance, and close the order — with every protected action authorized and audited.
