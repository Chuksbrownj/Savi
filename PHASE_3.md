# Phase 3 — Order Engine / State Machine

Phase 3 moves Savi's order lifecycle out of UI assumptions and into enforceable backend rules.

## Added

- Central order state machine in `apps/api/src/lib/orders/state-machine.ts`.
- Authenticated transition endpoint: `POST /orders/:id/transition`.
- Role-aware transitions for Customer, Business Owner, Staff, Dispatch Rider and Admin.
- Ownership/business/rider access checks before a status can change.
- Immutable status-history entries and customer-visible timeline entries for every successful transition.
- Optimistic state check inside a database transaction to reduce double-transition/race-condition problems.
- Terminal states (`Completed`, `Cancelled`) cannot be advanced.
- Pickup/Delivery assignment states require a real assigned dispatch task; the UI cannot simply claim a rider was assigned.

## Important business rules now enforced

- Customers may cancel only before payment is confirmed.
- Customers cannot advance laundry-processing states.
- Business/Staff control laundry-processing stages.
- Riders can only advance rider-specific movement states for orders assigned to them.
- An order cannot jump from Washing directly to Delivered.
- `PickupAssigned` requires an assigned pickup rider.
- `DeliveryAssigned` requires an assigned delivery rider.

## Endpoint

`POST /orders/{orderId}/transition`

Body:

```json
{
  "to": "Washing",
  "notes": "Sorting complete; moved to washer 2."
}
```

The bearer token determines the actor. The server does not accept a role or user ID from the client.

## Payment note

Phase 3 permits authorized Business/Admin users to manually confirm an `AwaitingPayment` order. Phase 4 will implement payment-provider verification, webhooks, amount reconciliation, part payments and idempotency before automated confirmation.

## Dispatch note

The state machine already requires real dispatch assignments, but the complete task-assignment API, rider acceptance/rejection and proof workflow belong to the later Dispatch phase.
