/**
 * OpenMapX Valhalla Routing Client for Savi Dispatch
 *
 * Provides turn-by-turn routing, road distance (km), and ETA estimation
 * for dispatch riders (motorcycle/auto) using the self-hosted Valhalla service.
 */

export interface RouteLocation {
  lat: number;
  lng: number;
  name?: string;
}

export interface RouteResult {
  distanceKm: number;
  durationMinutes: number;
  summary: string;
  source: "openmapx-valhalla" | "haversine-estimate";
  geometry?: string; // Encoded polyline or coordinate array
}

const OPENMAPX_URL =
  process.env.NEXT_PUBLIC_OPENMAPX_URL ||
  process.env.NEXT_PUBLIC_MAP_SERVICE_URL ||
  "";

/**
 * Calculates road routing distance & travel duration between origin and destination.
 */
export async function calculateRoute(
  origin: RouteLocation,
  destination: RouteLocation,
  costing: "motorcycle" | "auto" | "bicycle" = "motorcycle"
): Promise<RouteResult> {
  // 1. Query Self-Hosted OpenMapX Valhalla Routing Engine if configured
  if (OPENMAPX_URL) {
    try {
      const valhallaPayload = {
        locations: [
          { lat: origin.lat, lon: origin.lng },
          { lat: destination.lat, lon: destination.lng },
        ],
        costing,
        costing_options: {
          motorcycle: {
            use_highways: 0.8,
            use_trails: 0.1,
          },
        },
        directions_options: {
          units: "kilometers",
        },
      };

      const routeUrl = `${OPENMAPX_URL.replace(/\/+$/, "")}/v1/route`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);

      const res = await fetch(routeUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(valhallaPayload),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (res.ok) {
        const data = await res.json();
        const trip = data?.trip;
        if (trip?.summary) {
          return {
            distanceKm: Math.round(trip.summary.length * 10) / 10,
            durationMinutes: Math.round(trip.summary.time / 60),
            summary: `${Math.round(trip.summary.length * 10) / 10} km (~${Math.round(
              trip.summary.time / 60
            )} mins via ${costing})`,
            source: "openmapx-valhalla",
            geometry: trip.legs?.[0]?.shape,
          };
        }
      }
    } catch (e) {
      // fallback to haversine estimation
    }
  }

  // 2. Haversine Straight-line Distance Fallback (multiplied by Lagos urban road factor ~1.35)
  const straightLineKm = haversineDistanceKm(origin.lat, origin.lng, destination.lat, destination.lng);
  const roadEstimateKm = Math.round(straightLineKm * 1.35 * 10) / 10;
  // Average Lagos motorcycle delivery speed ~25 km/h
  const durationEstMinutes = Math.max(5, Math.round((roadEstimateKm / 25) * 60));

  return {
    distanceKm: roadEstimateKm,
    durationMinutes: durationEstMinutes,
    summary: `${roadEstimateKm} km (~${durationEstMinutes} mins estimated)`,
    source: "haversine-estimate",
  };
}

/**
 * Standard Haversine formula for great-circle distance between two GPS coordinates.
 */
function haversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

