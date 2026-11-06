# Notifications

Savi uses PostgreSQL-backed in-app notifications as the source of truth.

For the current Cloudflare-first web MVP, clients use authenticated incremental polling (`GET /notifications?after=<ISO_TIMESTAMP>`) to receive new events. Cloudflare can sit in front of the web/API deployment for DNS, TLS, CDN and WAF. Authenticated notification responses must not be edge-cached.

Optional external adapters:
- Brevo transactional email
- Twilio SMS

Native/mobile push is intentionally deferred and remains pluggable for a later provider. Firebase is not used.
