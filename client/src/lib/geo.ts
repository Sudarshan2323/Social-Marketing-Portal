export interface DeviceGeoCoords {
  lat: number;
  lng: number;
  accuracyMeters: number | null;
  capturedAt: string;
}

export const DEFAULT_FEED_RADIUS_KM = 50;

export const VIEWER_RADIUS_OPTIONS = [
  { value: 10, label: '10 km' },
  { value: 25, label: '25 km' },
  { value: 50, label: '50 km' },
  { value: 100, label: '100 km' },
  { value: 0, label: 'Global' },
] as const;

export const BUSINESS_RADIUS_OPTIONS = [
  { value: 5, label: '5 km (Hyperlocal)' },
  { value: 10, label: '10 km (Neighbourhood)' },
  { value: 25, label: '25 km (City Wide)' },
  { value: 50, label: '50 km (Default Regional)' },
  { value: 100, label: '100 km (Extended)' },
  { value: 250, label: '250 km (Multi-City)' },
  { value: 0, label: 'Global (All Users Priority)' },
] as const;

export function formatDistanceKm(distanceKm: number | null | undefined): string | null {
  if (distanceKm === null || distanceKm === undefined || !Number.isFinite(distanceKm)) {
    return null;
  }
  if (distanceKm < 1) {
    return `${Math.max(100, Math.round(distanceKm * 1000))} m away`;
  }
  if (distanceKm < 10) {
    return `${distanceKm.toFixed(1)} km away`;
  }
  return `${Math.round(distanceKm)} km away`;
}

export function requestBrowserGeolocation(timeoutMs = 12000): Promise<DeviceGeoCoords> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('GPS / Location is not supported by this browser.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: Math.round(pos.coords.latitude * 100000) / 100000,
          lng: Math.round(pos.coords.longitude * 100000) / 100000,
          accuracyMeters: Number.isFinite(pos.coords.accuracy)
            ? Math.round(pos.coords.accuracy)
            : null,
          capturedAt: new Date().toISOString(),
        });
      },
      (err) => {
        if (err.code === 1) {
          reject(
            new Error(
              'Location permission was denied. Allow GPS access in your browser site settings and tap Retry.',
            ),
          );
          return;
        }
        if (err.code === 2) {
          reject(new Error('Unable to detect device GPS signal. Turn on Location/GPS and retry.'));
          return;
        }
        reject(new Error('GPS request timed out. Ensure Location/GPS is enabled and try again.'));
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 60000,
      },
    );
  });
}
