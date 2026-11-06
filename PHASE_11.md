# Phase 11 — Testing & Quality Assurance

Phase 11 adds a repeatable QA foundation around Savi's core business rules before production infrastructure work.

## Added automated coverage

### Order state machine
Unit tests cover:
- customer Draft → AwaitingPayment
- customer prevention from internal laundry processing
- sequential business laundry stages
- rider-only dispatch transitions
- terminal Completed/Cancelled states
- customer Delivered → Completed confirmation

### Location helpers
Unit tests cover:
- coordinate validation
- same-point distance
- plausible distance calculation
- invalid ETA inputs
- minimum ETA behavior

### Static project checks
`pnpm qa:static` verifies:
- critical API/domain files exist
- Customer, Business, Dispatch, Super Admin and API dev ports do not collide
- critical Prisma models remain present

A QA review found a real development configuration issue: Dispatch and Super Admin both used port 3003. Dispatch now uses port 3004.

## QA commands

```bash
pnpm install
pnpm prisma generate
pnpm qa:static
pnpm test:unit
pnpm type-check
pnpm lint
pnpm build
```

Or after dependencies are installed:

```bash
pnpm qa
```

The full build remains a separate command because it can depend on runtime/build-time environment variables.

## Manual end-to-end acceptance path

1. Register a Customer and sign in.
2. Create/select an address and load active laundry services.
3. Create an order and verify server-calculated pricing.
4. Initialize payment; verify only a verified provider response advances payment state.
5. Business assigns an eligible online rider.
6. Rider accepts, starts pickup, and completes pickup with handoff proof.
7. Business processes LaundryReceived → Sorting → Washing → Drying → Ironing → Packaging → ReadyForDelivery without skipping stages.
8. Business assigns return delivery rider.
9. Rider accepts, starts delivery, posts permitted location updates, and completes with proof.
10. Customer sees tracking only for their order and confirms receipt.
11. Order becomes Completed and can be rated.
12. Verify notifications, payment history, timeline, audit/status history, and business reports.

## Security regression checklist

- Customer cannot read another customer's order, tracking, address, payment, rating, or support data.
- Business/Staff cannot access another business's operational data.
- Dispatch rider cannot self-assign or operate another rider's task.
- Rider location is not exposed outside an active pickup/delivery leg.
- Client-supplied totals cannot override server pricing.
- Payment callback/webhook data cannot mark an order paid without server-to-server verification.
- Replayed payment events remain idempotent.
- Completed/Cancelled orders cannot be reopened through the state machine.
- Provider secrets are never returned by management APIs.
- External notification failures do not roll back core order/payment operations.

## Known limitations before production

This packaged environment does not contain the workspace's installed pnpm dependencies, so Jest, TypeScript, lint, Prisma generation, database integration tests, and production builds could not be truthfully executed here. The dependency-backed commands above must run in CI or a prepared development machine before release.

Phase 12 should add production/CI infrastructure so these checks become mandatory deployment gates.
