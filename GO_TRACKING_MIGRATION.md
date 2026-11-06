# Savi Go Location & Tracking Migration

## Implemented
- Rider GPS pings are accepted only for the authenticated rider's assigned Accepted/InProgress dispatch task.
- Coordinate, accuracy and future-timestamp validation.
- Latest rider coordinates are persisted on the rider profile and immutable pings are retained in RiderLocationPing.
- Customer order tracking is ownership-scoped and exposes live rider coordinates only during PickupInProgress or OutForDelivery.
- Location older than 15 minutes is treated as stale and is not exposed as live.
- Business tracking is scoped to the owner/active staff business (Admin may inspect) and lists active dispatch work.
- Haversine distance and a clearly labelled MVP ETA estimate are provided when destination coordinates exist.
- No Firebase dependency and no map-provider lock-in.

## Endpoints
- POST /api/v1/dispatch/location
- GET /api/v1/orders/{id}/tracking
- GET /api/v1/business/dispatch/tracking

## Production note
The ETA is not traffic-aware routing. A map/routing provider can be plugged in later without changing the location persistence model.
