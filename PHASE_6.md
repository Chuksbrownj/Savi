# Phase 6 — Laundry Operations

This phase turns the business dashboard's laundry stages into an auditable backend workflow.

## Implemented

- Database-backed processing queue for `LaundryReceived`, `Sorting`, `Washing`, `Drying`, `Ironing`, `Packaging`, and `ReadyForDelivery`.
- Business Owner, active Staff, and Super Admin access rules.
- Processing stage changes continue to use the Phase 3 state machine, so stages cannot be skipped.
- Every operational stage records the staff/user responsible, notes, start time, and completion time.
- Internal operational notes can be added without changing the customer-facing order state.
- Customer garment/service items are returned with the processing queue so operators can verify what they are handling.
- Branch and customer context is included for business operations.

## API

- `GET /business/laundry/orders` — processing queue.
- `GET /business/laundry/orders?status=Washing` — filter by processing stage.
- `POST /business/laundry/orders/:id/advance` — advance exactly one valid laundry stage.
- `POST /business/laundry/orders/:id/notes` — add an internal operational note.

Example advance body:

```json
{ "to": "Drying", "notes": "Wash cycle completed; whites separated." }
```

## Important rule

The UI does not decide arbitrary statuses. The API delegates to the central order state machine. For example, `Washing -> Ironing` is rejected because `Drying` must occur first.

## Database

Adds `LaundryOperationLog`, linked to both `Order` and the staff/user who performed the action. Apply the included Prisma migration before running the updated API.

## Still to wire into the visual frontend

The approved Business Operator UI should call these endpoints for its processing board and order detail controls. The backend workflow is now ready for that wiring.
