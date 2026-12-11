import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, Navigation, Search, AlertTriangle } from 'lucide-react';
import { useReServe } from '../../context/ReServeContext';
import { buildGoogleMapsDirectionsUrl, buildGoogleMapsSearchUrl } from '../../lib/location';

export type MapPinCategory = 'donor' | 'ngo' | 'delivery' | 'restaurant' | 'buyer' | 'user';

export interface ReServeMapMarker {
  id: string;
  title: string;
  subtitle?: string;
  address: string;
  lat: number;
  lng: number;
  category: MapPinCategory;
  badge?: string;
  meta?: string;
}

export interface ComputedRouteSummary {
  distanceMeters: number;
  durationMillis: number;
}

interface ReServeGoogleMapProps {
  markers: ReServeMapMarker[];
  heightClass?: string;
  defaultCenter?: { lat: number; lng: number };
  defaultZoom?: number;
  routeOrigin?: { lat: number; lng: number } | null;
  routeDestination?: { lat: number; lng: number } | null;
  onRouteSummary?: (summary: ComputedRouteSummary | null) => void;
  showPlaceSearch?: boolean;
  onPlacePicked?: (picked: { address: string; lat: number; lng: number }) => void;
  emptyNotice?: string;
}

const DEFAULT_BENGALURU = { lat: 12.948, lng: 77.624 };

const PIN_STYLES: Record<
  MapPinCategory,
  { background: string; borderColor: string; glyphColor: string; label: string }
> = {
  donor: {
    background: '#087F5B',
    borderColor: '#145A43',
    glyphColor: '#FFFFFF',
    label: 'Donor',
  },
  ngo: {
    background: '#145A43',
    borderColor: '#0B3D2C',
    glyphColor: '#E8F5EE',
    label: 'NGO',
  },
  delivery: {
    background: '#0284C7',
    borderColor: '#0369A1',
    glyphColor: '#FFFFFF',
    label: 'Runner',
  },
  restaurant: {
    background: '#087F5B',
    borderColor: '#145A43',
    glyphColor: '#FFFFFF',
    label: 'Restaurant',
  },
  buyer: {
    background: '#0F766E',
    borderColor: '#115E59',
    glyphColor: '#FFFFFF',
    label: 'Buyer',
  },
  user: {
    background: '#D97706',
    borderColor: '#B45309',
    glyphColor: '#FFFFFF',
    label: 'You',
  },
};

function MarkerPinItem({
  marker,
  isOpen,
  onSelect,
  onClose,
}: {
  marker: ReServeMapMarker;
  isOpen: boolean;
  onSelect: () => void;
  onClose: () => void;
}) {
  const [markerRef, markerInstance] = useAdvancedMarkerRef();
  const palette = PIN_STYLES[marker.category];

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: marker.lat, lng: marker.lng }}
        title={marker.title}
        onClick={onSelect}
      >
        <Pin
          background={palette.background}
          borderColor={palette.borderColor}
          glyphColor={palette.glyphColor}
          scale={isOpen ? 1.18 : 1}
        />
      </AdvancedMarker>
      {isOpen && markerInstance && (
        <InfoWindow anchor={markerInstance} maxWidth={260} onCloseClick={onClose}>
          <div className="p-1 text-slate-800">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#E8F5EE] text-[#145A43]">
                {marker.badge || palette.label}
              </span>
              {marker.meta && (
                <span className="text-[11px] font-mono text-slate-500">{marker.meta}</span>
              )}
            </div>
            <p className="font-semibold text-sm text-slate-900 leading-snug">{marker.title}</p>
            {marker.subtitle && (
              <p className="text-xs text-slate-600 mt-0.5 leading-snug">{marker.subtitle}</p>
            )}
            <p className="text-[11px] text-slate-500 mt-1">{marker.address}</p>
            <div className="mt-2 pt-2 border-t border-slate-100 flex items-center gap-2">
              <a
                href={buildGoogleMapsDirectionsUrl(marker.address, marker.lat, marker.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F5B] hover:underline"
              >
                <Navigation className="w-3 h-3" />
                Navigate
              </a>
              <span className="text-slate-300">·</span>
              <a
                href={buildGoogleMapsSearchUrl(marker.address, marker.lat, marker.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:underline"
              >
                <ExternalLink className="w-3 h-3" />
                Open in Google Maps
              </a>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function FitMarkersViewport({ markersKey, markers }: { markersKey: string; markers: ReServeMapMarker[] }) {
  const map = useMap();
  const markersRef = useRef(markers);
  useEffect(() => {
    markersRef.current = markers;
  });

  useEffect(() => {
    if (!map || !markersKey) return;
    const pts = markersRef.current;
    if (pts.length === 0) return;

    if (pts.length === 1) {
      map.panTo({ lat: pts[0].lat, lng: pts[0].lng });
      map.setZoom(14);
      return;
    }

    const bounds = new google.maps.LatLngBounds();
    pts.forEach((m) => bounds.extend({ lat: m.lat, lng: m.lng }));
    map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
  }, [map, markersKey]);

  return null;
}

/**
 * Modern Routes API polyline renderer using useMapsLibrary('routes') + Route.computeRoutes().
 * Strictly avoids legacy DirectionsService/DirectionsRenderer and follows primitive dependency
 * and request-latching guardrails so failed calls never auto-retry.
 */
function ModernRouteOverlay({
  origin,
  destination,
  onRouteSummary,
  onRouteError,
}: {
  origin: { lat: number; lng: number } | null;
  destination: { lat: number; lng: number } | null;
  onRouteSummary?: (summary: ComputedRouteSummary | null) => void;
  onRouteError: (msg: string | null) => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: Promise<{ routes: google.maps.routes.Route[] }>;
  } | null>(null);

  const originRef = useRef(origin);
  const destinationRef = useRef(destination);
  const onSummaryRef = useRef(onRouteSummary);
  const onErrorRef = useRef(onRouteError);

  useEffect(() => {
    originRef.current = origin;
    destinationRef.current = destination;
    onSummaryRef.current = onRouteSummary;
    onErrorRef.current = onRouteError;
  });

  const originKey = origin ? `${origin.lat.toFixed(5)},${origin.lng.toFixed(5)}` : '';
  const destKey = destination ? `${destination.lat.toFixed(5)},${destination.lng.toFixed(5)}` : '';

  useEffect(() => {
    if (!originKey || !destKey) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      onSummaryRef.current?.(null);
      onErrorRef.current(null);
      return;
    }

    if (!map || !routesLib || !originRef.current || !destinationRef.current) return;

    const requestKey = `${originKey}->${destKey}:DRIVING`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    let activePromise: Promise<{ routes: google.maps.routes.Route[] }>;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      // Doc reference: https://developers.google.com/maps/documentation/javascript/routes?utm_campaign=gmp_mcp_codeassist_v1_aistudio
      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: originRef.current,
        destination: destinationRef.current,
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };

      activePromise = (
        routesLib as unknown as {
          Route: {
            computeRoutes: (
              req: google.maps.routes.ComputeRoutesRequest,
            ) => Promise<{ routes: google.maps.routes.Route[] }>;
          };
        }
      ).Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then(({ routes }: { routes: google.maps.routes.Route[] }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) inFlightRef.current = null;
        lastFetchedKeyRef.current = requestKey;

        if (!routes || routes.length === 0) {
          onSummaryRef.current?.(null);
          onErrorRef.current('No road route returned between pickup and destination.');
          return;
        }

        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#087F5B',
            strokeWeight: 5,
            strokeOpacity: 0.92,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, { top: 44, right: 44, bottom: 44, left: 44 });
        }

        onErrorRef.current(null);
        onSummaryRef.current?.({
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) inFlightRef.current = null;
        // Latch key so failed Routes API calls never auto-retry
        lastFetchedKeyRef.current = requestKey;
        onSummaryRef.current?.(null);
        console.error('Routes API computeRoutes unavailable:', err);
        onErrorRef.current(
          'Live road polyline requires the Routes API enabled on your Google Cloud key. Use the Navigate buttons below for turn-by-turn Google Maps directions.',
        );
      });

    return () => {
      cancelled = true;
    };
  }, [map, routesLib, originKey, destKey]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

/**
 * Modern Places API (New) autocomplete search using AutocompleteSuggestion + AutocompleteSessionToken.
 * Never uses legacy PlacesService or google.maps.places.Autocomplete.
 */
function PlacesSearchControl({
  onSelect,
}: {
  onSelect: (picked: { address: string; lat: number; lng: number }) => void;
}) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [placesError, setPlacesError] = useState<string | null>(null);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedRef = useRef<string | null>(null);

  const trimmed = query.trim();

  useEffect(() => {
    if (!placesLib) return;
    if (trimmed.length < 3) {
      setSuggestions([]);
      setPlacesError(null);
      lastFetchedRef.current = null;
      return;
    }
    if (lastFetchedRef.current === trimmed) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedRef.current = trimmed;
      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }
      AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        sessionToken: sessionTokenRef.current,
        includedRegionCodes: ['in'],
      })
        .then((res: { suggestions?: google.maps.places.AutocompleteSuggestion[] }) => {
          if (cancelled) return;
          setSuggestions(res.suggestions || []);
          setPlacesError(null);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setSuggestions([]);
          console.error('Places Autocomplete (New) error:', err);
          setPlacesError('Places search requires Places API (New) enabled on your Google Cloud key.');
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placesLib, trimmed]);

  const handleChoose = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!suggestion.placePrediction) return;
      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        const loc = place.location;
        if (loc) {
          const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
          const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
          const address = place.formattedAddress || place.displayName || trimmed;
          map?.panTo({ lat, lng });
          map?.setZoom(14);
          onSelect({ address, lat, lng });
          setQuery(address);
        }
        setSuggestions([]);
        sessionTokenRef.current = null;
        lastFetchedRef.current = null;
      } catch (err: unknown) {
        console.error('Place fetchFields error:', err);
        setPlacesError('Unable to load place details. Enter an address manually instead.');
      }
    },
    [map, onSelect, trimmed],
  );

  return (
    <div className="relative mb-2.5">
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search street, area, or landmark via Google Places..."
          className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-white border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#087F5B]"
        />
      </div>
      {placesError && (
        <p className="mt-1 text-[11px] text-amber-700">{placesError}</p>
      )}
      {suggestions.length > 0 && (
        <ul className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto divide-y divide-slate-100">
          {suggestions.map((s) => {
            const pred = s.placePrediction;
            if (!pred) return null;
            return (
              <li key={pred.placeId || pred.text.text}>
                <button
                  type="button"
                  onClick={() => void handleChoose(s)}
                  className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-[#E8F5EE] hover:text-[#145A43] flex items-center gap-2 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#087F5B] shrink-0" />
                  <span className="truncate">{pred.text.text}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function ReServeGoogleMap({
  markers,
  heightClass = 'h-[360px]',
  defaultCenter,
  defaultZoom = 12,
  routeOrigin = null,
  routeDestination = null,
  onRouteSummary,
  showPlaceSearch = false,
  onPlacePicked,
  emptyNotice,
}: ReServeGoogleMapProps) {
  const { googleMapsApiKey, mapsConfigured } = useReServe();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  const validMarkers = useMemo(
    () =>
      markers.filter(
        (m) =>
          typeof m.lat === 'number' &&
          typeof m.lng === 'number' &&
          Number.isFinite(m.lat) &&
          Number.isFinite(m.lng),
      ),
    [markers],
  );

  const markersKey = useMemo(
    () => validMarkers.map((m) => `${m.id}:${m.lat.toFixed(4)},${m.lng.toFixed(4)}`).join('|'),
    [validMarkers],
  );

  const center = useMemo(() => {
    if (defaultCenter) return defaultCenter;
    if (validMarkers.length > 0) {
      return { lat: validMarkers[0].lat, lng: validMarkers[0].lng };
    }
    return DEFAULT_BENGALURU;
  }, [defaultCenter, validMarkers]);

  const handleRouteError = useCallback((msg: string | null) => {
    setRouteError(msg);
  }, []);

  if (!mapsConfigured || !googleMapsApiKey) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900">
            <p className="font-semibold">Google Maps API key not configured</p>
            <p className="mt-0.5 text-amber-800">
              {emptyNotice ||
                'Add GOOGLE_MAPS_API_KEY in Settings → Secrets to display interactive Google Maps inside ReServe. External Google Maps navigation links remain active below.'}
            </p>
          </div>
        </div>
        {validMarkers.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {validMarkers.slice(0, 4).map((m) => (
              <a
                key={m.id}
                href={buildGoogleMapsDirectionsUrl(m.address, m.lat, m.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-amber-200/80 text-xs text-slate-800 hover:border-[#087F5B]"
              >
                <span className="truncate font-medium">{m.title}</span>
                <span className="inline-flex items-center gap-1 text-[#087F5B] font-semibold shrink-0">
                  Open
                  <ExternalLink className="w-3 h-3" />
                </span>
              </a>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full">
      <APIProvider
        apiKey={googleMapsApiKey}
        libraries={['marker', 'routes', 'places']}
        language="en"
        region="IN"
      >
        {showPlaceSearch && onPlacePicked && <PlacesSearchControl onSelect={onPlacePicked} />}

        <div
          className={`w-full ${heightClass} rounded-xl overflow-hidden border border-slate-200 bg-[#F6F8F7] relative`}
        >
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={center}
            defaultZoom={defaultZoom}
            gestureHandling="cooperative"
            mapTypeControl={false}
            streetViewControl={false}
            fullscreenControl={true}
            zoomControl={true}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            <FitMarkersViewport markersKey={markersKey} markers={validMarkers} />

            {validMarkers.map((marker) => (
              <MarkerPinItem
                key={marker.id}
                marker={marker}
                isOpen={selectedId === marker.id}
                onSelect={() => setSelectedId(marker.id)}
                onClose={() => setSelectedId(null)}
              />
            ))}

            {routeOrigin && routeDestination && (
              <ModernRouteOverlay
                origin={routeOrigin}
                destination={routeDestination}
                onRouteSummary={onRouteSummary}
                onRouteError={handleRouteError}
              />
            )}
          </GoogleMap>
        </div>
      </APIProvider>

      {routeError && (
        <p className="mt-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
          {routeError}
        </p>
      )}
    </div>
  );
}
