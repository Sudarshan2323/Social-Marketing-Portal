import type { GeoCoordinates } from './types.js';

export const DEFAULT_FEED_RADIUS_KM = 50;
export const ALLOWED_BUSINESS_RADII_KM = [5, 10, 25, 50, 100, 250, 0] as const;

export const SEED_LOCATION_COORDS: Record<string, GeoCoordinates> = {
  loc_in: { lat: 20.5937, lng: 78.9629 },
  loc_mh: { lat: 19.7515, lng: 75.7139 },
  loc_ka: { lat: 15.3173, lng: 75.7139 },
  loc_dl: { lat: 28.6139, lng: 77.209 },
  loc_gj: { lat: 22.2587, lng: 71.1924 },
  loc_mh_pune: { lat: 18.5204, lng: 73.8567 },
  loc_mh_mumbai: { lat: 19.0596, lng: 72.8295 },
  loc_ka_blr: { lat: 12.9716, lng: 77.5946 },
  loc_dl_new: { lat: 28.6139, lng: 77.209 },
  loc_gj_amd: { lat: 23.0225, lng: 72.5714 },
  loc_city_pune: { lat: 18.5204, lng: 73.8567 },
  loc_city_pcmc: { lat: 18.6298, lng: 73.7997 },
  loc_city_bandra: { lat: 19.0596, lng: 72.8295 },
  loc_city_blr: { lat: 12.9716, lng: 77.5946 },
  loc_city_delhi: { lat: 28.6139, lng: 77.209 },
  loc_city_amd: { lat: 23.0225, lng: 72.5714 },
};

export function isValidLatLng(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function roundCoord(value: number): number {
  return Math.round(value * 100000) / 100000;
}

export function parseGeoPair(rawLat: unknown, rawLng: unknown, rawAccuracy?: unknown): GeoCoordinates | null {
  if (rawLat === undefined || rawLat === null || rawLat === '') return null;
  if (rawLng === undefined || rawLng === null || rawLng === '') return null;
  const lat = typeof rawLat === 'number' ? rawLat : Number(rawLat);
  const lng = typeof rawLng === 'number' ? rawLng : Number(rawLng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  const acc =
    rawAccuracy !== undefined && rawAccuracy !== null && rawAccuracy !== ''
      ? Number(rawAccuracy)
      : undefined;
  return {
    lat: roundCoord(lat),
    lng: roundCoord(lng),
    ...(acc !== undefined && Number.isFinite(acc) && acc >= 0 ? { accuracyMeters: Math.round(acc) } : {}),
  };
}

export function haversineDistanceKm(a: GeoCoordinates, b: GeoCoordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const dist = 2 * earthRadiusKm * Math.asin(Math.min(1, Math.sqrt(h)));
  return Math.round(dist * 10) / 10;
}

export function resolveFallbackCoordsForLocationIds(locationIds: string[]): GeoCoordinates | null {
  for (const id of locationIds) {
    const found = SEED_LOCATION_COORDS[id];
    if (found) return found;
  }
  return null;
}
