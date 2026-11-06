# Go Notifications Migration

Savi notifications are now exposed from the Go API with a Cloudflare-first, Firebase-free design.

## Source of truth
PostgreSQL `Notification` and `NotificationPreference` records remain authoritative. Cloudflare may sit in front of the API and later provide WebSocket/Durable Object fan-out, but notification persistence does not depend on Cloudflare or a push vendor.

## Endpoints
- `GET /api/v1/notifications?unread=true&limit=50&after=<RFC3339>`
- `PATCH /api/v1/notifications` — mark all read
- `PATCH /api/v1/notifications/{id}` — mark one read
- `GET /api/v1/notifications/preferences`
- `PUT /api/v1/notifications/preferences`

## Channels
`InApp` is operational in the Go MVP. `Email`, `SMS`, and `Push` remain preference-compatible extension points. Firebase is not required and no Firebase SDK is present in `backend-go`.

## Delivery behavior
Notification delivery must never be allowed to roll back payments, dispatch, laundry, or order transitions. Event producers should commit their business transaction first, then emit notification work. The helper uses a bounded background database write for that reason.

## Next integration work
As the remaining modules are ported, call the notification emitter for payment confirmation, rider assignment/rejection, pickup completion, laundry stage changes, ready-for-delivery, out-for-delivery, delivered, and completed events.
