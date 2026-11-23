export interface Coordinates {
  latitude: number;
  longitude: number;
}

/** Never wait longer than this for a position: a slow GPS must not hold up an urgent alert. */
const LOCATION_TIMEOUT_MS = 8_000;

/**
 * The phone's current position, or null when it is unavailable, refused or too slow.
 * Location is always optional for the person scanning, so this never throws.
 */
export function getCoordinates(): Promise<Coordinates | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: LOCATION_TIMEOUT_MS, maximumAge: 60_000 },
    );
  });
}
