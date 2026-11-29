export interface LatLngPoint {
  lat: number;
  lng: number;
}

/**
 * Mandatory Google Maps Platform internal usage attribution ID for AI Studio apps.
 */
export const GMP_ATTRIBUTION_IDS: string[] = ['gmp_mcp_codeassist_v1_aistudio'];

/**
 * Standard demo Map ID required by Google Maps Platform whenever rendering AdvancedMarker.
 */
export const GMP_DEFAULT_MAP_ID = 'DEMO_MAP_ID';

/**
 * Default Jathigram store fallback coordinates (matches DEFAULT_DELIVERY_SETTINGS).
 */
export const JATHIGRAM_FALLBACK_COORDS: LatLngPoint = {
  lat: 23.8103,
  lng: 88.2512,
};

/**
 * Validates and sanitizes geographic coordinates, falling back safely if NaN or out of range.
 */
export function sanitizeCoordinates(
  lat: number | null | undefined,
  lng: number | null | undefined,
  fallback: LatLngPoint = JATHIGRAM_FALLBACK_COORDS
): LatLngPoint {
  const validLat = typeof lat === 'number' && Number.isFinite(lat) && lat >= -90 && lat <= 90;
  const validLng = typeof lng === 'number' && Number.isFinite(lng) && lng >= -180 && lng <= 180;
  if (!validLat || !validLng) {
    return { lat: fallback.lat, lng: fallback.lng };
  }
  return { lat, lng };
}

/**
 * Converts a delivery radius in kilometers to clamped meters suitable for google.maps.Circle.
 */
export function computeDeliveryRadiusMeters(radiusKm: number | null | undefined): number {
  if (typeof radiusKm !== 'number' || !Number.isFinite(radiusKm)) {
    return 5000;
  }
  const meters = Math.round(radiusKm * 1000);
  return Math.min(50000, Math.max(500, meters));
}

/**
 * Selects a balanced Google Maps zoom level to frame a store delivery zone radius cleanly.
 */
export function computeMapZoomForRadiusKm(radiusKm: number | null | undefined): number {
  const km = typeof radiusKm === 'number' && Number.isFinite(radiusKm) ? radiusKm : 5;
  if (km <= 1.5) return 14;
  if (km <= 3.5) return 13;
  if (km <= 7) return 12;
  if (km <= 15) return 11;
  return 10;
}

/**
 * Checks whether a Google Maps API key string is present and non-placeholder.
 */
export function hasConfiguredMapsApiKey(apiKey: string | null | undefined): boolean {
  if (typeof apiKey !== 'string') return false;
  const trimmed = apiKey.trim();
  if (trimmed.length < 10) return false;
  const upper = trimmed.toUpperCase();
  if (
    upper.includes('YOUR_API_KEY') ||
    upper.includes('MY_GOOGLE_MAPS_API_KEY') ||
    upper.includes('PLACEHOLDER')
  ) {
    return false;
  }
  return true;
}

/**
 * Builds an official Google Maps Directions deep-link URL to the destination coordinates.
 */
export function buildGoogleMapsDirectionsUrl(
  destLat: number,
  destLng: number,
  origin?: LatLngPoint | null
): string {
  const dest = sanitizeCoordinates(destLat, destLng);
  const params = new URLSearchParams({
    api: '1',
    destination: `${dest.lat.toFixed(6)},${dest.lng.toFixed(6)}`,
  });
  if (origin && Number.isFinite(origin.lat) && Number.isFinite(origin.lng)) {
    const safeOrigin = sanitizeCoordinates(origin.lat, origin.lng, dest);
    params.set('origin', `${safeOrigin.lat.toFixed(6)},${safeOrigin.lng.toFixed(6)}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/**
 * Builds an official Google Maps Pin/Search URL for a coordinate pair.
 */
export function buildGoogleMapsPinUrl(lat: number, lng: number): string {
  const safe = sanitizeCoordinates(lat, lng);
  return `https://www.google.com/maps/search/?api=1&query=${safe.lat.toFixed(6)},${safe.lng.toFixed(6)}`;
}

/**
 * Formats coordinates nicely for UI telemetry/popups.
 */
export function formatCoordinatePair(lat: number, lng: number, precision = 5): string {
  const safe = sanitizeCoordinates(lat, lng);
  return `${safe.lat.toFixed(precision)}, ${safe.lng.toFixed(precision)}`;
}
