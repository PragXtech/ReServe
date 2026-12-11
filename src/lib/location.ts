import type { DonationRecord, NgoRequirement } from '../types/reserve';

export interface GeoCaptureResult {
  ok: boolean;
  latitude?: number;
  longitude?: number;
  label?: string;
  error?: string;
}

/**
 * Real browser geolocation capture requiring explicit user permission.
 * Never fabricates or simulates GPS coordinates.
 */
export function requestBrowserLocation(): Promise<GeoCaptureResult> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      resolve({
        ok: false,
        error: 'Browser geolocation is unavailable. Enter your street address or coordinates manually.',
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const latitude = Number(pos.coords.latitude.toFixed(5));
        const longitude = Number(pos.coords.longitude.toFixed(5));
        resolve({
          ok: true,
          latitude,
          longitude,
          label: `${latitude}, ${longitude}`,
        });
      },
      (err) => {
        const message =
          err.code === err.PERMISSION_DENIED
            ? 'Location permission denied. You can continue using manual address entry.'
            : 'Unable to obtain GPS fix. Please enter your address manually.';
        resolve({ ok: false, error: message });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  });
}

/**
 * Haversine distance in kilometers when both coordinate pairs exist.
 */
export function calculateDistanceKm(
  lat1?: number | null,
  lng1?: number | null,
  lat2?: number | null,
  lng2?: number | null,
): number | null {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number'
  ) {
    return null;
  }
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}

/**
 * Fallback address proximity similarity when exact GPS coordinates are not provided.
 */
export function estimateAddressProximityScore(addrA: string, addrB: string): number {
  const tokensA = new Set(
    addrA
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 2),
  );
  const tokensB = addrB
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2);

  if (tokensA.size === 0 || tokensB.length === 0) return 45;
  let shared = 0;
  tokensB.forEach((tok) => {
    if (tokensA.has(tok)) shared += 1;
  });
  return Math.min(95, 35 + shared * 25);
}

export interface DonationMatchScore {
  donationId: string;
  score: number;
  distanceKm: number | null;
  proximityLabel: string;
  categoryMatch: boolean;
  quantityFitPct: number;
  deadlineSafe: boolean;
  reasons: string[];
}

/**
 * Scores a Donation against an NGO Requirement using:
 * 1. Location proximity (Haversine km or address fallback)
 * 2. Food category overlap
 * 3. Available quantity vs remaining NGO requirement
 * 4. Edibility deadline & delivery window safety
 */
export function scoreDonationForRequirement(
  donation: DonationRecord,
  requirement?: NgoRequirement,
): DonationMatchScore {
  const reasons: string[] = [];
  let score = 0;

  // 1. Proximity (35 pts)
  const distanceKm = calculateDistanceKm(
    donation.pickupLat,
    donation.pickupLng,
    requirement?.latitude,
    requirement?.longitude,
  );
  let proximityLabel = 'Address match';
  if (distanceKm !== null) {
    proximityLabel = `${distanceKm} km away`;
    const proxPts = distanceKm <= 2 ? 35 : distanceKm <= 5 ? 28 : distanceKm <= 10 ? 20 : 10;
    score += proxPts;
    reasons.push(`${distanceKm} km distance`);
  } else if (requirement) {
    const addrScore = estimateAddressProximityScore(donation.pickupLocation, requirement.location);
    score += Math.round((addrScore / 100) * 35);
    proximityLabel = addrScore >= 60 ? 'Same neighbourhood' : 'Same city fallback';
    reasons.push(proximityLabel);
  } else {
    score += 22;
  }

  // 2. Category overlap (25 pts)
  const reqCats = requirement?.foodCategories || [];
  const donCats = donation.items.map((i) => i.category);
  const categoryMatch =
    reqCats.length === 0 || donCats.some((cat) => reqCats.includes(cat));
  if (categoryMatch) {
    score += 25;
    reasons.push('Matches food category');
  } else {
    score += 8;
  }

  // 3. Quantity fit against remaining requirement plates (25 pts)
  const remainingNeed = requirement
    ? Math.max(1, requirement.requiredPlates - requirement.fulfilledPlates)
    : donation.estimatedPlates;
  const availablePlates = donation.remainingPlates ?? donation.estimatedPlates;
  const quantityFitPct = Math.min(100, Math.round((availablePlates / remainingNeed) * 100));
  score += Math.max(8, Math.round((quantityFitPct / 100) * 25));
  reasons.push(`Covers ${quantityFitPct}% of remaining plates`);

  // 4. Edibility deadline safety (15 pts)
  const deadlineSafe = donation.edibilityHoursLeft >= 2;
  score += deadlineSafe ? 15 : 6;
  reasons.push(
    deadlineSafe
      ? `${donation.edibilityHoursLeft}h edibility window`
      : `Urgent (${donation.edibilityHoursLeft}h left)`,
  );

  return {
    donationId: donation.id,
    score: Math.min(100, score),
    distanceKm,
    proximityLabel,
    categoryMatch,
    quantityFitPct,
    deadlineSafe,
    reasons,
  };
}

export function formatCoords(lat?: number | null, lng?: number | null): string {
  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return 'GPS not set';
  }
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

export interface DirectionsUrlParams {
  originAddress?: string;
  originLat?: number | null;
  originLng?: number | null;
  destinationAddress: string;
  destinationLat?: number | null;
  destinationLng?: number | null;
}

/**
 * Builds a safe external Google Maps directions URL (uses coordinates when available,
 * otherwise cleanly falls back to address strings).
 */
export function buildGoogleMapsDirectionsUrl(params: DirectionsUrlParams): string;
export function buildGoogleMapsDirectionsUrl(
  destinationAddress: string,
  destinationLat?: number | null,
  destinationLng?: number | null,
): string;
export function buildGoogleMapsDirectionsUrl(
  paramsOrAddress: DirectionsUrlParams | string,
  destinationLat?: number | null,
  destinationLng?: number | null,
): string {
  const qs = new URLSearchParams({
    api: '1',
    travelmode: 'driving',
  });

  if (typeof paramsOrAddress === 'string') {
    const destination =
      typeof destinationLat === 'number' && typeof destinationLng === 'number'
        ? `${destinationLat},${destinationLng}`
        : paramsOrAddress;
    qs.set('destination', destination);
    return `https://www.google.com/maps/dir/?${qs.toString()}`;
  }

  const origin =
    typeof paramsOrAddress.originLat === 'number' && typeof paramsOrAddress.originLng === 'number'
      ? `${paramsOrAddress.originLat},${paramsOrAddress.originLng}`
      : paramsOrAddress.originAddress;
  if (origin) {
    qs.set('origin', origin);
  }
  const destination =
    typeof paramsOrAddress.destinationLat === 'number' &&
    typeof paramsOrAddress.destinationLng === 'number'
      ? `${paramsOrAddress.destinationLat},${paramsOrAddress.destinationLng}`
      : paramsOrAddress.destinationAddress;
  qs.set('destination', destination);
  return `https://www.google.com/maps/dir/?${qs.toString()}`;
}

export function buildGoogleMapsSearchUrl(
  address: string,
  lat?: number | null,
  lng?: number | null,
): string {
  const query =
    typeof lat === 'number' && typeof lng === 'number' ? `${lat},${lng}` : address;
  const qs = new URLSearchParams({
    api: '1',
    query,
  });
  return `https://www.google.com/maps/search/?${qs.toString()}`;
}

export function buildGoogleMapsEmbedUrl(params: {
  apiKey: string;
  originAddress: string;
  destinationAddress: string;
}): string {
  const qs = new URLSearchParams({
    key: params.apiKey,
    origin: params.originAddress,
    destination: params.destinationAddress,
    mode: 'driving',
  });
  return `https://www.google.com/maps/embed/v1/directions?${qs.toString()}`;
}
