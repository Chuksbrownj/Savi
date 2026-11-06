# Phase 5 — Dispatch Engine

## Goal
Enforce Savi's core logistics rule: **dispatch riders never initiate movement. The business assigns every pickup and delivery.**

## Implemented workflow

### Pickup
1. Order reaches `AwaitingPickupAssignment`.
2. Business selects an active, `Online` rider belonging to that business.
3. `POST /business/dispatch/assign` creates a Pickup task and moves the order to `PickupAssigned`.
4. Rider sees the task through `GET /dispatch/jobs`.
5. Rider accepts or rejects the assignment.
6. After acceptance, rider starts the task; Savi moves the order to `PickupInProgress`.
7. Rider completes the pickup/handoff to the laundry business with proof; Savi moves the order to `LaundryReceived`.

### Return delivery
1. Business completes laundry processing and order reaches `ReadyForDelivery`.
2. Business assigns an online rider.
3. Savi moves the order to `DeliveryAssigned`.
4. Rider accepts and starts; order becomes `OutForDelivery`.
5. Rider completes delivery with proof of handoff; order becomes `Delivered`.
6. Customer/business/system completion remains governed by the Phase 3 order engine.

## Business APIs

### List riders
`GET /business/dispatch/riders?businessId=<id>`

Requires BusinessOwner, Staff, or Admin.

### Assign rider
`POST /business/dispatch/assign`

```json
{
  "orderId": "...",
  "riderId": "...",
  "taskType": "Pickup"
}
```

`taskType` is `Pickup` or `Delivery`.

### Reassign rider
`POST /business/dispatch/tasks/:id/reassign`

```json
{ "riderId": "..." }
```

Only unstarted/rejected tasks can be reassigned.

### Cancel assignment
`POST /business/dispatch/tasks/:id/cancel`

```json
{ "reason": "Customer rescheduled pickup" }
```

When appropriate, the order is rolled back to `AwaitingPickupAssignment` or `ReadyForDelivery`.

## Rider APIs

### My jobs
`GET /dispatch/jobs`

Optional `?status=Assigned` filter.

### Act on a job
`POST /dispatch/jobs/:id/action`

Accept:
```json
{ "action": "accept" }
```

Reject:
```json
{ "action": "reject", "reason": "Vehicle issue" }
```

Start:
```json
{ "action": "start" }
```

Complete:
```json
{
  "action": "complete",
  "proof": {
    "imageUrl": "https://...",
    "recipientName": "Laundry desk / Customer name",
    "notes": "Handed over successfully",
    "lat": 6.5,
    "lng": 3.3
  }
}
```

At least one proof identity/artifact field (`imageUrl`, `signatureUrl`, or `recipientName`) is required for completion.

## Enforcement
- Rider must belong to the order's business.
- Rider must be active and online before assignment.
- A rider cannot self-assign.
- A rider can only operate on a task assigned to their rider profile.
- A task must be accepted before it can start.
- A task must be in progress before it can complete.
- Proof of handoff is required for completion.
- Delivery mode determines whether Savi pickup/delivery dispatch is allowed.
- Order transitions continue to be enforced by the Phase 3 state machine.

## Schema additions
`DispatchTask` now records rejection/cancellation timestamps and reasons, plus indexes for operational dispatch queries.

## Still needed later
- Real file/object storage upload endpoint for proof photos/signatures.
- Push notifications for new/reassigned jobs (Phase 7).
- Real maps/navigation and optional live GPS (later phase).
- Rider settlement calculation and payout workflow.
- Database migration generation and full integration/E2E testing in an installed environment.
