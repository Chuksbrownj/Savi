# Phase 7 Revision — Cloudflare-first notifications

Firebase/FCM has been removed from the current Savi MVP.

## Current notification architecture

- **In-app notifications:** PostgreSQL is the source of truth.
- **Near-real-time web updates:** authenticated clients poll `GET /notifications?after=<ISO_TIMESTAMP>` at a short interval. This works cleanly behind Cloudflare without a Firebase dependency.
- **Cloudflare:** use Cloudflare DNS/CDN/WAF in front of the deployed web/API services. A future Cloudflare Worker or Durable Object can fan out events over WebSockets without changing the notification domain model.
- **Email:** optional Brevo adapter remains modular.
- **SMS:** optional Twilio adapter remains modular.
- **Native mobile push:** intentionally deferred. The `Push` enum is reserved so APNs/another push provider can be added later without a schema redesign.

## API

- `GET /notifications?unread=true&limit=50`
- `GET /notifications?after=2026-10-16T12:00:00.000Z&limit=50` — incremental web refresh
- `PATCH /notifications` — mark all read
- `PATCH /notifications/:id` — mark one read
- `GET /notifications/preferences`
- `PUT /notifications/preferences`

The old `/notifications/device-tokens` endpoints were removed because Savi no longer registers Firebase tokens.

## Cloudflare deployment direction

For the current web MVP, keep the application runtime and PostgreSQL where they are supported, then place Cloudflare in front for DNS, TLS, CDN and WAF. Do not move Prisma/PostgreSQL code into Workers merely for branding consistency. If Savi later needs high-frequency live dispatch updates, introduce a small Worker/Durable Object realtime gateway while keeping PostgreSQL as the durable source of truth.

## Security

- Do not cache authenticated `/notifications` responses at the edge.
- Keep email/SMS provider secrets server-side.
- Apply API rate limits to notification polling.
- Use HTTPS only in production.
