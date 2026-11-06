# Go Dispatch Engine Migration

The Savi dispatch engine has been ported into `backend-go/internal/dispatch` while preserving the Phase 5 operating rule: the Business Operator controls assignment and a rider never self-assigns work.

## Implemented
- Business-scoped active rider list
- Pickup and return-delivery assignment
- Delivery-mode and order-state preconditions
- Online/active rider enforcement
- Duplicate active-leg prevention
- Rider accept/reject
- Business reassignment and cancellation
- Rider start/complete lifecycle
- Proof of handoff/delivery (photo/signature/recipient + optional notes/GPS)
- Rider availability (`Online` / `OnJob`)
- Completed delivery counters
- Atomic order-state history/timeline writes inside dispatch transactions

## Go routes
- `GET /api/v1/business/dispatch/riders`
- `POST /api/v1/business/dispatch/assign`
- `POST /api/v1/business/dispatch/tasks/{id}/reassign`
- `POST /api/v1/business/dispatch/tasks/{id}/cancel`
- `GET /api/v1/dispatch/jobs`
- `POST /api/v1/dispatch/jobs/{id}/action`

## Security
Business access is checked against ownership/staff membership on the server. Riders can only see and mutate tasks assigned to their own active rider profile. Proof is mandatory before task completion.

## Remaining dispatch work
Phase 10 live location/tracking will be ported in the later tracking slice. Notification emission will be attached after the Go notification module is ported so dispatch transactions do not depend on the legacy TypeScript notification service.
