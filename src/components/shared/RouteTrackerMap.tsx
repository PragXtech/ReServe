import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  LocateFixed,
  MapPin,
  Navigation,
  Radio,
} from 'lucide-react';
import type { DeliveryRecord } from '../../types/reserve';
import { buildGoogleMapsDirectionsUrl, buildGoogleMapsSearchUrl } from '../../lib/location';
import {
  ReServeGoogleMap,
  type ComputedRouteSummary,
  type ReServeMapMarker,
} from '../maps/ReServeGoogleMap';

interface RouteTrackerMapProps {
  delivery: DeliveryRecord;
  compact?: boolean;
  mapHeightClass?: string;
}

const STAGE_ORDER = ['Accepted', 'Collected', 'In Transit', 'Arrived at NGO', 'Handed Over'];

export function RouteTrackerMap({
  delivery,
  compact = false,
  mapHeightClass,
}: RouteTrackerMapProps) {
  const [routeSummary, setRouteSummary] = useState<ComputedRouteSummary | null>(null);

  const stageIdx = Math.max(0, STAGE_ORDER.indexOf(delivery.status));
  const donorDirectionsUrl = buildGoogleMapsDirectionsUrl(
    delivery.pickupLocation,
    delivery.pickupLat,
    delivery.pickupLng,
  );
  const destinationDirectionsUrl = buildGoogleMapsDirectionsUrl(
    delivery.destinationLocation,
    delivery.destinationLat,
    delivery.destinationLng,
  );
  const runnerPointUrl =
    delivery.lastReportedLat != null && delivery.lastReportedLng != null
      ? buildGoogleMapsSearchUrl(
          delivery.lastReportedAddress || 'Delivery Partner Location',
          delivery.lastReportedLat,
          delivery.lastReportedLng,
        )
      : null;

  const markers = useMemo<ReServeMapMarker[]>(() => {
    const list: ReServeMapMarker[] = [];
    if (delivery.pickupLat != null && delivery.pickupLng != null) {
      list.push({
        id: `pickup-${delivery.id}`,
        title: delivery.donorName,
        subtitle: 'Pickup Location',
        address: delivery.pickupLocation,
        lat: delivery.pickupLat,
        lng: delivery.pickupLng,
        category: 'donor',
        badge: 'Donor Pickup',
      });
    }
    if (delivery.destinationLat != null && delivery.destinationLng != null) {
      list.push({
        id: `dest-${delivery.id}`,
        title: delivery.destinationName,
        subtitle: delivery.type === 'NGO Donation' ? 'NGO Drop-off' : 'Buyer Delivery',
        address: delivery.destinationLocation,
        lat: delivery.destinationLat,
        lng: delivery.destinationLng,
        category: delivery.type === 'NGO Donation' ? 'ngo' : 'buyer',
        badge: delivery.type === 'NGO Donation' ? 'NGO Destination' : 'Destination',
      });
    }
    if (
      delivery.locationSharingActive &&
      delivery.lastReportedLat != null &&
      delivery.lastReportedLng != null
    ) {
      list.push({
        id: `runner-${delivery.id}`,
        title: delivery.runnerName || 'Delivery Partner',
        subtitle: `Verified GPS · ${delivery.lastLocationUpdatedAt || 'Recent'}`,
        address: delivery.lastReportedAddress || 'Shared live location',
        lat: delivery.lastReportedLat,
        lng: delivery.lastReportedLng,
        category: 'delivery',
        badge: 'Runner GPS',
      });
    }
    return list;
  }, [delivery]);

  const routeOrigin =
    delivery.pickupLat != null && delivery.pickupLng != null
      ? { lat: delivery.pickupLat, lng: delivery.pickupLng }
      : null;
  const routeDestination =
    delivery.destinationLat != null && delivery.destinationLng != null
      ? { lat: delivery.destinationLat, lng: delivery.destinationLng }
      : null;

  const displayedDistanceKm = routeSummary
    ? (routeSummary.distanceMeters / 1000).toFixed(1)
    : String(delivery.distanceKm);
  const displayedEtaMins = routeSummary
    ? Math.max(1, Math.round(routeSummary.durationMillis / 60000))
    : delivery.estimatedArrivalMins;

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-[#F6F8F7]">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#145A43]">
            {delivery.code || delivery.id} · {delivery.status}
          </p>
          <p className="text-sm font-semibold text-slate-900">
            {delivery.donorName} → {delivery.destinationName}
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1 font-mono-num font-semibold text-[#145A43] bg-[#E8F5EE] px-2.5 py-1 rounded-lg">
            <Clock className="w-3.5 h-3.5" />
            {delivery.status === 'Handed Over'
              ? 'Delivered'
              : `ETA ${displayedEtaMins} min · ${displayedDistanceKm} km`}
          </span>
        </div>
      </div>

      {/* Real Interactive Google Map */}
      <div className="p-4 space-y-3.5">
        <ReServeGoogleMap
          markers={markers}
          heightClass={mapHeightClass || (compact ? 'h-[250px]' : 'h-[360px]')}
          routeOrigin={routeOrigin}
          routeDestination={routeDestination}
          onRouteSummary={setRouteSummary}
        />

        {/* Pickup & Destination Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-200/80 bg-[#F6F8F7] p-3">
            <p className="text-[11px] font-semibold text-[#087F5B] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              Donor Pickup
            </p>
            <p className="text-sm font-semibold text-slate-900 mt-1">{delivery.donorName}</p>
            <p className="text-xs text-slate-600 mt-0.5">{delivery.pickupLocation}</p>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-[#F6F8F7] p-3">
            <p className="text-[11px] font-semibold text-[#145A43] flex items-center gap-1.5">
              <Navigation className="w-3.5 h-3.5" />
              {delivery.type === 'NGO Donation' ? 'NGO Destination' : 'Delivery Destination'}
            </p>
            <p className="text-sm font-semibold text-slate-900 mt-1">{delivery.destinationName}</p>
            <p className="text-xs text-slate-600 mt-0.5">{delivery.destinationLocation}</p>
          </div>
        </div>

        {/* Verified GPS Status Banner (Honest — Never Simulated) */}
        <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <Radio
              className={`w-4 h-4 shrink-0 ${
                delivery.locationSharingActive ? 'text-[#087F5B]' : 'text-slate-400'
              }`}
            />
            {delivery.locationSharingActive && delivery.lastReportedLat != null ? (
              <span className="text-slate-700">
                <strong className="text-[#145A43]">GPS Sharing Active:</strong>{' '}
                {delivery.lastReportedAddress ||
                  `${delivery.lastReportedLat.toFixed(4)}, ${delivery.lastReportedLng?.toFixed(4)}`}{' '}
                <span className="text-slate-400">({delivery.lastLocationUpdatedAt || 'Recent'})</span>
              </span>
            ) : (
              <span className="text-slate-600">
                Live runner GPS not shared yet. Updates appear via Supabase Realtime once the delivery partner enables location sharing.
              </span>
            )}
          </div>
          {runnerPointUrl && (
            <a
              href={runnerPointUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F5B] hover:underline whitespace-nowrap"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              Runner Pin
            </a>
          )}
        </div>

        {/* Real Google Maps Navigation Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={donorDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#E8F5EE] text-[#145A43] border border-[#087F5B]/20 hover:bg-[#d7eee2] transition-colors whitespace-nowrap"
          >
            <Navigation className="w-3.5 h-3.5" />
            Navigate to Donor
            <ExternalLink className="w-3 h-3" />
          </a>
          <a
            href={destinationDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#087F5B] text-white hover:bg-[#145A43] transition-colors whitespace-nowrap"
          >
            <Navigation className="w-3.5 h-3.5" />
            {delivery.type === 'NGO Donation' ? 'Navigate to NGO' : 'Open in Google Maps'}
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        {/* Stage Progress */}
        {!compact && (
          <div className="pt-2 border-t border-slate-100">
            <div className="grid grid-cols-5 gap-1.5">
              {STAGE_ORDER.map((step, idx) => {
                const reached = idx <= stageIdx && delivery.status !== 'Pending Acceptance';
                return (
                  <div key={step} className="text-center">
                    <div
                      className={`h-1.5 rounded-full mb-1.5 ${
                        reached ? 'bg-[#087F5B]' : 'bg-slate-200'
                      }`}
                    />
                    <span
                      className={`text-[10px] font-medium block truncate ${
                        reached ? 'text-[#145A43]' : 'text-slate-400'
                      }`}
                    >
                      {step}
                    </span>
                  </div>
                );
              })}
            </div>

            {delivery.trackingEvents.length > 0 && (
              <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5">
                {delivery.trackingEvents.slice(-3).map((evt) => (
                  <div
                    key={evt.id}
                    className="flex items-center justify-between gap-2 text-xs text-slate-600"
                  >
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#087F5B] shrink-0" />
                      <strong className="text-slate-800">{evt.status}:</strong> {evt.note}
                    </span>
                    <span className="text-[11px] font-mono-num text-slate-400 shrink-0">
                      {evt.timestamp}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
