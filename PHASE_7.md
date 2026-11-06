# Phase 7 — Notifications

Phase 7 adds a central notification service and event hooks across Savi.

## Implemented

- Persistent in-app notifications for authenticated users.
- Unread counts, mark-one-read, and mark-all-read APIs.
- Per-user notification preferences by category and channel.
- Cloudflare-first web notification delivery; no Firebase dependency.
- Optional Brevo transactional email adapter.
- Optional Twilio SMS adapter.
- Notification failures do not roll back core order/payment/dispatch operations.
- Customer events: order created, payment confirmed/received, pickup assignment/progress, laundry processing stages, ready for delivery, delivery assignment, out for delivery, delivered, completed/cancelled.
- Business events: new order, verified customer payment, rejected dispatch assignment.
- Rider events: new pickup/delivery assignment.

## APIs

- `GET /notifications?unread=true&limit=50`
- `PATCH /notifications` — mark all as read
- `PATCH /notifications/:id` — mark one as read
- `GET /notifications?after=<ISO_TIMESTAMP>` for incremental web refresh
- `GET /notifications/preferences`
- `PUT /notifications/preferences`

## Categories

`OrderStatus`, `Dispatch`, `Payment`, `System`, and `Marketing`.

## Channels

`InApp`, `Email`, and `SMS` are active channels. `Push` is reserved for a future provider.

In-app is the reliable baseline. External delivery only activates when its credentials are configured. Users can opt out per category/channel. Transactional in-app events are retained as the source-of-truth activity feed.

## Production notes

- Never expose Brevo keys or Twilio secrets to browser bundles.
- Use verified phone/email destinations before enabling SMS/email at scale.
- For high volume, move external notification delivery to a queue/outbox worker rather than sending in the request lifecycle.
- Configure provider rate limits, bounce handling, polling limits, and retry/dead-letter policies before production launch.
