export type Coordinate = { lat: number; lng: number };

export function validCoordinate(value: Coordinate) {
  return Number.isFinite(value.lat) && Number.isFinite(value.lng) && value.lat >= -90 && value.lat <= 90 && value.lng >= -180 && value.lng <= 180;
}

export function distanceKm(a: Coordinate, b: Coordinate) {
  const r = 6371;
  const rad = (v: number) => (v * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

export function approximateEtaMinutes(km: number, averageKph = 22) {
  if (!Number.isFinite(km) || km < 0) return null;
  return Math.max(1, Math.ceil((km / averageKph) * 60));
}
