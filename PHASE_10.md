# Phase 10 — Maps, Location & Tracking

Phase 10 adds provider-neutral location and dispatch tracking without introducing Firebase or locking Savi to a map vendor.

## Implemented

- Latitude/longitude already supported on customer and branch addresses are now used for routing context.
- `RiderLocationPing` stores controlled rider location samples with task association, accuracy, heading, speed and timestamps.
- Riders can update location only while authenticated. A task-specific update can only target their own Accepted/InProgress job.
- Customer tracking is ownership-protected and exposes live rider coordinates only while the order is actually `PickupInProgress` or `OutForDelivery`.
- Stale rider locations older than 10 minutes are not presented as live.
- Business/Staff/Admin can see active accepted/in-progress dispatch jobs for businesses they are authorized to manage.
- Haversine straight-line distance and an approximate ETA are available when destination coordinates exist.
- No continuous GPS history is exposed to customers.
- No Firebase dependency was introduced.

## APIs

- `POST /dispatch/location` — authenticated rider location sample.
- `GET /orders/:id/tracking` — customer-safe tracking view for an owned order.
- `GET /business/dispatch/tracking` — active dispatch map feed for authorized business users.

## Map provider strategy

The domain layer is intentionally map-provider neutral. Cloudflare can remain the deployment/security edge. A visual map/geocoding/routing provider can be plugged into the frontend later without changing the Savi order and dispatch models.

The current ETA is an approximation based on straight-line distance, not traffic-aware turn-by-turn routing. It must not be presented as a guaranteed arrival time.

## Privacy and battery rules

The MVP should send location periodically only during an accepted/active job, with a slower interval when stationary. Stop foreground tracking after completion/cancellation. Retention of detailed pings should be bounded in production; operational history can retain dispatch completion proof without retaining indefinite GPS trails.

## Production follow-up

Before launch: select a map/geocoding provider, configure coordinate capture during address creation, define location retention, add rate limiting to rider location updates, and test mobile browser background-location behavior. Native mobile background tracking can be added later if required.
