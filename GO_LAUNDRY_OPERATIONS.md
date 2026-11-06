# Savi Go Migration — Laundry Operations

This migration slice ports the laundry-processing workflow from the TypeScript API to the Go backend.

## Go endpoints

- `GET /api/v1/business/laundry/orders`
- `GET /api/v1/business/laundry/orders?status=Washing`
- `POST /api/v1/business/laundry/orders/{id}/advance`
- `POST /api/v1/business/laundry/orders/{id}/notes`

All endpoints require BusinessOwner, active Staff, or Admin authentication.

## Processing sequence

`LaundryReceived -> Sorting -> Washing -> Drying -> Ironing -> Packaging -> ReadyForDelivery`

The Go order state machine is the authority for legal transitions, so processing stages cannot be skipped.

## Operational audit trail

Each stage transition records the actor, notes, stage start/completion timestamps, order status history, and customer-visible timeline in the same PostgreSQL transaction. This improves on the earlier TypeScript implementation, where the order transition and laundry-operation log were separate transactions.

The queue returns customer context, garments/services, branch/business identifiers, and the latest 20 operation records.

Operational notes do not change the order state. They are stored as completed point-in-time `LaundryOperationLog` entries for the current processing stage.

## Validation status

`go test ./internal/money ./internal/orders` passes.

A full compile/test of the HTTP/database packages is still blocked in this packaging environment because external module checksums are absent from `go.sum`. Run `go mod tidy` and `go test ./...` on a network-enabled development/CI machine before deployment.
