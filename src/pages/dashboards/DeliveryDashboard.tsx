import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  History,
  KeyRound,
  LocateFixed,
  MapPin,
  Navigation,
  PackageCheck,
  Radio,
  Truck,
  Wallet,
  XCircle,
} from 'lucide-react';
import { RoleProfileSection } from '../../components/shared/RoleProfileSection';
import { RouteTrackerMap } from '../../components/shared/RouteTrackerMap';
import { SampleBadge } from '../../components/shared/SampleBadge';
import { useReServe } from '../../context/ReServeContext';
import {
  buildGoogleMapsDirectionsUrl,
  formatCoords,
  requestBrowserLocation,
} from '../../lib/location';

type DeliveryTab =
  | 'overview'
  | 'requests'
  | 'deliveries'
  | 'tracking'
  | 'navigation'
  | 'earnings'
  | 'history'
  | 'profile';

export function DeliveryDashboard() {
  const {
    currentUser,
    deliveries,
    acceptDeliveryRequest,
    rejectDeliveryRequest,
    advanceDeliveryStage,
    shareDeliveryLocationCheckpoint,
    showToast,
  } = useReServe();

  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = (searchParams.get('tab') as DeliveryTab) || 'overview';
  const goToTab = (tab: DeliveryTab) => setSearchParams({ tab });

  const [selectedDeliveryId, setSelectedDeliveryId] = useState<string>('');
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [manualCheckpoint, setManualCheckpoint] = useState('');
  const [sharingGps, setSharingGps] = useState(false);

  const availableRequests = useMemo(
    () => deliveries.filter((d) => d.status === 'Pending Acceptance'),
    [deliveries],
  );

  const activeDeliveries = useMemo(
    () =>
      deliveries.filter(
        (d) =>
          d.status === 'Accepted' ||
          d.status === 'Collected' ||
          d.status === 'In Transit' ||
          d.status === 'Arrived at NGO',
      ),
    [deliveries],
  );

  const completedDeliveries = useMemo(
    () => deliveries.filter((d) => d.status === 'Handed Over'),
    [deliveries],
  );

  const focusedDelivery = useMemo(() => {
    if (selectedDeliveryId) {
      const found = deliveries.find((d) => d.id === selectedDeliveryId);
      if (found) return found;
    }
    return activeDeliveries[0] || availableRequests[0] || deliveries[0] || null;
  }, [deliveries, selectedDeliveryId, activeDeliveries, availableRequests]);

  const todaysEarnings = useMemo(
    () =>
      completedDeliveries.reduce(
        (sum, d) => sum + Number(d.commissionAmount || 0) + Number(d.bonusAmount || 0),
        0,
      ),
    [completedDeliveries],
  );

  const pendingEarnings = useMemo(
    () =>
      activeDeliveries.reduce(
        (sum, d) => sum + Number(d.commissionAmount || 0) + Number(d.bonusAmount || 0),
        0,
      ),
    [activeDeliveries],
  );

  const handleShareGpsCheckpoint = async (deliveryId: string) => {
    setSharingGps(true);
    const gps = await requestBrowserLocation();
    setSharingGps(false);

    if (!gps.ok || gps.latitude == null || gps.longitude == null) {
      showToast(
        gps.error || 'Location permission denied. You can log a manual checkpoint note below.',
        'warning',
      );
      return;
    }

    await shareDeliveryLocationCheckpoint(deliveryId, {
      latitude: gps.latitude,
      longitude: gps.longitude,
      locationLabel:
        manualCheckpoint.trim() || `GPS Verified (${formatCoords(gps.latitude, gps.longitude)})`,
      isGpsVerified: true,
    });
    setManualCheckpoint('');
  };

  const handleLogManualCheckpoint = async (deliveryId: string) => {
    if (!manualCheckpoint.trim()) {
      showToast('Enter a landmark or road checkpoint description.', 'warning');
      return;
    }
    await shareDeliveryLocationCheckpoint(deliveryId, {
      latitude: null,
      longitude: null,
      locationLabel: manualCheckpoint.trim(),
      isGpsVerified: false,
    });
    setManualCheckpoint('');
  };

  const handleAdvance = async (deliveryId: string, requiresOtp: boolean) => {
    const otp = requiresOtp ? (otpInputs[deliveryId] || '').trim() : undefined;
    const res = await advanceDeliveryStage(deliveryId, otp);
    if (!res.ok && res.error) {
      showToast(res.error, 'error');
    }
  };

  const getNextActionLabel = (status: string) => {
    switch (status) {
      case 'Accepted':
        return 'Confirm Collection';
      case 'Collected':
        return 'Start Transit to NGO';
      case 'In Transit':
        return 'Mark Arrived at NGO';
      case 'Arrived at NGO':
        return 'Confirm Food Handover';
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <>
          <div className="reserve-card rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#087F5B]">
                Logistics &amp; Delivery Operations Centre
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#10241C] mt-0.5">
                {currentUser?.name || 'Karthik Subramanian'}
              </h1>
              <p className="text-sm text-[#556960]">
                {currentUser?.vehicleType || 'Refrigerated Van'} ·{' '}
                {currentUser?.licenseNumber || 'KA-01-MM-4829'} ·{' '}
                {currentUser?.location || 'Bengaluru'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => goToTab('requests')}
                className="reserve-btn-secondary"
              >
                <PackageCheck className="w-4 h-4" />
                Requests ({availableRequests.length})
              </button>
              <button
                type="button"
                onClick={() => goToTab('navigation')}
                className="reserve-btn-primary"
              >
                <Navigation className="w-4 h-4" />
                Active Navigation
              </button>
            </div>
          </div>

          {/* 4 Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <DeliveryStatCard
              label="Available Requests"
              value={String(availableRequests.length)}
              sub="Ready to accept"
              icon={PackageCheck}
            />
            <DeliveryStatCard
              label="Active Deliveries"
              value={String(activeDeliveries.length)}
              sub="Currently in progress"
              icon={Truck}
            />
            <DeliveryStatCard
              label="Completed Deliveries"
              value={String(completedDeliveries.length)}
              sub="Verified handovers"
              icon={CheckCircle2}
            />
            <DeliveryStatCard
              label="Today's Earnings"
              value={`₹${todaysEarnings}`}
              sub={`+₹${pendingEarnings} in active trips`}
              icon={Wallet}
            />
          </div>

          {/* Active Delivery Map + Available Requests */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-4">
              {focusedDelivery ? (
                <RouteTrackerMap delivery={focusedDelivery} mapHeightClass="h-[340px]" />
              ) : (
                <div className="reserve-card rounded-2xl p-8 text-center text-sm text-[#556960]">
                  No active deliveries right now. Accept an available request to begin navigation.
                </div>
              )}
            </div>

            <div className="lg:col-span-4 space-y-4">
              <div className="reserve-card rounded-2xl p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#10241C]">
                    Available Requests
                  </h2>
                  <button
                    type="button"
                    onClick={() => goToTab('requests')}
                    className="text-xs font-semibold text-[#087F5B] hover:underline cursor-pointer"
                  >
                    View All
                  </button>
                </div>

                {availableRequests.length === 0 ? (
                  <p className="text-xs text-[#556960] py-2">
                    No unassigned pickup requests right now.
                  </p>
                ) : (
                  availableRequests.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-xl border border-[#E5ECE8] bg-[#F6F8F7] p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-num font-bold text-[#145A43]">
                            {req.code || req.id}
                          </span>
                          <SampleBadge show={req.isSample} />
                        </div>
                        <span className="font-mono-num font-bold text-[#087F5B]">
                          ₹{req.commissionAmount + req.bonusAmount}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[#10241C]">
                        {req.donorName} → {req.destinationName}
                      </p>
                      <p className="text-[11px] text-[#556960]">
                        {req.distanceKm} km · {req.quantityKg} kg · Deadline {req.edibilityDeadline}
                      </p>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            void acceptDeliveryRequest(req.id);
                            setSelectedDeliveryId(req.id);
                          }}
                          className="reserve-btn-primary text-xs py-1.5 flex-1"
                        >
                          Accept Request
                        </button>
                        <button
                          type="button"
                          onClick={() => void rejectDeliveryRequest(req.id)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* AVAILABLE REQUESTS TAB */}
      {activeTab === 'requests' && (
        <div className="space-y-5">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#10241C]">
              Available Delivery Requests
            </h1>
            <p className="text-sm text-[#556960]">
              Accept nearby surplus food pickups with transparent payout and edibility windows
            </p>
          </div>

          {availableRequests.length === 0 ? (
            <div className="reserve-card rounded-2xl p-8 text-center text-sm text-[#556960]">
              All current delivery requests have been claimed. New NGO dispatches will appear here automatically.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {availableRequests.map((req) => (
                <div key={req.id} className="reserve-card rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-num text-xs font-bold text-[#145A43] bg-[#E8F5EE] px-2.5 py-1 rounded-lg">
                        {req.code || req.id} · {req.type}
                      </span>
                      <SampleBadge show={req.isSample} />
                    </div>
                    <span className="font-mono-num text-base font-bold text-[#087F5B]">
                      ₹{req.commissionAmount} + ₹{req.bonusAmount} bonus
                    </span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <p className="text-sm font-bold text-[#10241C]">{req.foodSummary}</p>
                    <p className="text-[#556960] flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#087F5B] shrink-0 mt-0.5" />
                      <span>
                        <strong>Pickup:</strong> {req.donorName}, {req.pickupLocation}
                      </span>
                    </p>
                    <p className="text-[#556960] flex items-start gap-1.5">
                      <Navigation className="w-3.5 h-3.5 text-[#145A43] shrink-0 mt-0.5" />
                      <span>
                        <strong>Destination:</strong> {req.destinationName}, {req.destinationLocation}
                      </span>
                    </p>
                    <p className="text-[#556960] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#087F5B]" />
                      {req.distanceKm} km · Est. {req.estimatedArrivalMins} mins · Deadline{' '}
                      {req.edibilityDeadline}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-[#E5ECE8]">
                    <button
                      type="button"
                      onClick={() => {
                        void acceptDeliveryRequest(req.id);
                        setSelectedDeliveryId(req.id);
                        goToTab('navigation');
                      }}
                      className="reserve-btn-primary flex-1 text-xs py-2.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Accept &amp; Start Navigation
                    </button>
                    <button
                      type="button"
                      onClick={() => void rejectDeliveryRequest(req.id)}
                      className="px-3.5 py-2.5 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 cursor-pointer"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MY DELIVERIES TAB */}
      {activeTab === 'deliveries' && (
        <div className="space-y-5">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#10241C]">My Active Deliveries</h1>
            <p className="text-sm text-[#556960]">
              Confirm food collection, update transit status, and complete NGO handover with OTP
            </p>
          </div>

          {activeDeliveries.length === 0 ? (
            <div className="reserve-card rounded-2xl p-8 text-center text-sm text-[#556960]">
              You have no active deliveries. Check Available Requests to accept a dispatch.
            </div>
          ) : (
            <div className="space-y-4">
              {activeDeliveries.map((del) => {
                const nextLabel = getNextActionLabel(del.status);
                const needsOtp = del.status === 'Arrived at NGO';
                return (
                  <div key={del.id} className="reserve-card rounded-2xl p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono-num text-xs font-bold text-[#145A43]">
                            {del.code || del.id}
                          </span>
                          <SampleBadge show={del.isSample} />
                          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-[#E8F5EE] text-[#145A43]">
                            {del.status}
                          </span>
                        </div>
                        <h3 className="font-display text-base font-bold text-[#10241C] mt-1">
                          {del.donorName} → {del.destinationName}
                        </h3>
                      </div>
                      <span className="font-mono-num text-sm font-bold text-[#087F5B]">
                        ₹{del.commissionAmount + del.bonusAmount}
                      </span>
                    </div>

                    <p className="text-xs text-[#556960]">{del.foodSummary}</p>

                    <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#E5ECE8]">
                      <a
                        href={buildGoogleMapsDirectionsUrl(
                          del.pickupLocation,
                          del.pickupLat,
                          del.pickupLng,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="reserve-btn-secondary text-xs py-2"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        Navigate to Donor
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <a
                        href={buildGoogleMapsDirectionsUrl(
                          del.destinationLocation,
                          del.destinationLat,
                          del.destinationLng,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="reserve-btn-secondary text-xs py-2"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        Navigate to NGO
                        <ExternalLink className="w-3 h-3" />
                      </a>

                      <div className="flex-1" />

                      {needsOtp && (
                        <div className="flex items-center gap-2">
                          <KeyRound className="w-4 h-4 text-[#087F5B]" />
                          <input
                            type="text"
                            maxLength={6}
                            value={otpInputs[del.id] || ''}
                            onChange={(e) =>
                              setOtpInputs((prev) => ({ ...prev, [del.id]: e.target.value }))
                            }
                            placeholder={`OTP (${del.handoverOtp})`}
                            className="w-32 px-3 py-2 text-xs font-mono-num rounded-xl border border-[#D8E3DD] focus:outline-none focus:border-[#087F5B]"
                          />
                        </div>
                      )}

                      {nextLabel && (
                        <button
                          type="button"
                          onClick={() => void handleAdvance(del.id, needsOtp)}
                          className="reserve-btn-primary text-xs py-2"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {nextLabel}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* LIVE TRACKING TAB (Major Interactive Google Map + Opt-in GPS Sharing) */}
      {activeTab === 'tracking' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#10241C]">Live Tracking</h1>
              <p className="text-sm text-[#556960]">
                Real interactive Google Maps view with opt-in browser GPS sharing synced via Supabase Realtime
              </p>
            </div>
            {deliveries.length > 1 && (
              <select
                value={focusedDelivery?.id || ''}
                onChange={(e) => setSelectedDeliveryId(e.target.value)}
                className="reserve-input max-w-xs"
              >
                {deliveries.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code || d.id} — {d.donorName} ({d.status})
                  </option>
                ))}
              </select>
            )}
          </div>

          {focusedDelivery ? (
            <>
              <RouteTrackerMap delivery={focusedDelivery} mapHeightClass="h-[440px]" />

              <div className="reserve-card rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#10241C] flex items-center gap-2">
                      <Radio className="w-4 h-4 text-[#087F5B]" />
                      Share Real Location Update
                    </h2>
                    <p className="text-xs text-[#556960]">
                      Coordinates are only shared when you click below and grant browser GPS permission (never simulated).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleShareGpsCheckpoint(focusedDelivery.id)}
                    disabled={sharingGps}
                    className="reserve-btn-primary text-xs py-2.5"
                  >
                    <LocateFixed className="w-4 h-4" />
                    {sharingGps ? 'Requesting GPS...' : 'Share Verified Browser GPS'}
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={manualCheckpoint}
                    onChange={(e) => setManualCheckpoint(e.target.value)}
                    placeholder="Or enter a manual road checkpoint (e.g. Crossing Domlur Flyover)..."
                    className="reserve-input flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => void handleLogManualCheckpoint(focusedDelivery.id)}
                    className="reserve-btn-secondary whitespace-nowrap"
                  >
                    Log Checkpoint Note
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="reserve-card rounded-2xl p-8 text-center text-sm text-[#556960]">
              No delivery selected for tracking.
            </div>
          )}
        </div>
      )}

      {/* NAVIGATION TAB (Exact 7-Step Delivery Partner Google Maps Workflow) */}
      {activeTab === 'navigation' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#10241C]">
              Active Delivery Navigation
            </h1>
            <p className="text-sm text-[#556960]">
              Step-by-step pickup and NGO handover navigation powered by Google Maps
            </p>
          </div>

          {focusedDelivery ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Major Google Map Section */}
              <div className="lg:col-span-7">
                <RouteTrackerMap delivery={focusedDelivery} mapHeightClass="h-[460px]" />
              </div>

              {/* Explicit Step-by-Step Workflow Panel */}
              <div className="lg:col-span-5 reserve-card rounded-2xl p-5 space-y-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#087F5B]">
                    Delivery Workflow · {focusedDelivery.code || focusedDelivery.id}
                  </p>
                  <h2 className="font-display text-lg font-bold text-[#10241C] mt-0.5">
                    {focusedDelivery.status}
                  </h2>
                </div>

                <div className="space-y-3">
                  {/* Step 1: Accept */}
                  <WorkflowStep
                    step="1"
                    title="Accept Request"
                    done={focusedDelivery.status !== 'Pending Acceptance'}
                    detail={`${focusedDelivery.donorName} (${focusedDelivery.quantityKg} kg / ${focusedDelivery.platesCount} plates)`}
                    action={
                      focusedDelivery.status === 'Pending Acceptance' ? (
                        <button
                          type="button"
                          onClick={() => void acceptDeliveryRequest(focusedDelivery.id)}
                          className="reserve-btn-primary text-xs py-1.5 w-full"
                        >
                          Accept Request
                        </button>
                      ) : undefined
                    }
                  />

                  {/* Step 2 & 3: Navigate to Donor */}
                  <WorkflowStep
                    step="2"
                    title="Navigate to Donor Pickup"
                    done={
                      focusedDelivery.status === 'Collected' ||
                      focusedDelivery.status === 'In Transit' ||
                      focusedDelivery.status === 'Arrived at NGO' ||
                      focusedDelivery.status === 'Handed Over'
                    }
                    detail={focusedDelivery.pickupLocation}
                    action={
                      <a
                        href={buildGoogleMapsDirectionsUrl(
                          focusedDelivery.pickupLocation,
                          focusedDelivery.pickupLat,
                          focusedDelivery.pickupLng,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="reserve-btn-secondary text-xs py-2 w-full"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        Navigate to Donor (Google Maps)
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    }
                  />

                  {/* Step 4: Confirm Collection */}
                  <WorkflowStep
                    step="3"
                    title="Confirm Food Collection"
                    done={
                      focusedDelivery.status === 'Collected' ||
                      focusedDelivery.status === 'In Transit' ||
                      focusedDelivery.status === 'Arrived at NGO' ||
                      focusedDelivery.status === 'Handed Over'
                    }
                    detail={
                      focusedDelivery.collectionConfirmedAt
                        ? `Collected at ${focusedDelivery.collectionConfirmedAt}`
                        : 'Verify sealed containers before departing donor kitchen'
                    }
                    action={
                      focusedDelivery.status === 'Accepted' ? (
                        <button
                          type="button"
                          onClick={() => void handleAdvance(focusedDelivery.id, false)}
                          className="reserve-btn-primary text-xs py-2 w-full"
                        >
                          Confirm Collection
                        </button>
                      ) : undefined
                    }
                  />

                  {/* Step 5 & 6: Navigate to NGO */}
                  <WorkflowStep
                    step="4"
                    title="Navigate to NGO Destination"
                    done={
                      focusedDelivery.status === 'Arrived at NGO' ||
                      focusedDelivery.status === 'Handed Over'
                    }
                    detail={`${focusedDelivery.destinationName} — ${focusedDelivery.destinationLocation}`}
                    action={
                      <div className="space-y-2">
                        <a
                          href={buildGoogleMapsDirectionsUrl(
                            focusedDelivery.destinationLocation,
                            focusedDelivery.destinationLat,
                            focusedDelivery.destinationLng,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="reserve-btn-primary text-xs py-2 w-full"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          Navigate to NGO (Google Maps)
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        {(focusedDelivery.status === 'Collected' ||
                          focusedDelivery.status === 'In Transit') && (
                          <button
                            type="button"
                            onClick={() => void handleAdvance(focusedDelivery.id, false)}
                            className="reserve-btn-secondary text-xs py-2 w-full"
                          >
                            {focusedDelivery.status === 'Collected'
                              ? 'Start Transit to NGO'
                              : 'Mark Arrived at NGO'}
                          </button>
                        )}
                      </div>
                    }
                  />

                  {/* Step 7: Confirm Handover */}
                  <WorkflowStep
                    step="5"
                    title="Confirm Food Handover in ReServe"
                    done={focusedDelivery.status === 'Handed Over'}
                    detail={
                      focusedDelivery.handedOverAt
                        ? `Handed over at ${focusedDelivery.handedOverAt}`
                        : `Enter NGO verification OTP (${focusedDelivery.handoverOtp}) upon arrival`
                    }
                    action={
                      focusedDelivery.status === 'Arrived at NGO' ? (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            maxLength={6}
                            value={otpInputs[focusedDelivery.id] || ''}
                            onChange={(e) =>
                              setOtpInputs((prev) => ({
                                ...prev,
                                [focusedDelivery.id]: e.target.value,
                              }))
                            }
                            placeholder={`OTP ${focusedDelivery.handoverOtp}`}
                            className="reserve-input font-mono-num text-xs py-1.5 flex-1"
                          />
                          <button
                            type="button"
                            onClick={() => void handleAdvance(focusedDelivery.id, true)}
                            className="reserve-btn-primary text-xs py-1.5 whitespace-nowrap"
                          >
                            Confirm Handover
                          </button>
                        </div>
                      ) : undefined
                    }
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="reserve-card rounded-2xl p-8 text-center text-sm text-[#556960]">
              Accept a delivery request to activate turn-by-turn navigation.
            </div>
          )}
        </div>
      )}

      {/* EARNINGS TAB */}
      {activeTab === 'earnings' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#10241C]">Earnings &amp; Payouts</h1>
            <p className="text-sm text-[#556960]">
              Base delivery commission plus timely food-rescue bonuses per completed trip
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <DeliveryStatCard
              label="Completed Payouts"
              value={`₹${todaysEarnings}`}
              sub={`${completedDeliveries.length} verified trips`}
              icon={Wallet}
            />
            <DeliveryStatCard
              label="In-Progress Value"
              value={`₹${pendingEarnings}`}
              sub={`${activeDeliveries.length} active trip(s)`}
              icon={Truck}
            />
            <DeliveryStatCard
              label="Commission Rate"
              value={`${currentUser?.deliveryCommissionRate || 18}%`}
              sub="Plus ₹25–₹50 rush bonus"
              icon={CheckCircle2}
            />
          </div>

          <div className="reserve-card rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5ECE8]">
              <h2 className="font-display text-base font-bold text-[#10241C]">Trip Ledger</h2>
            </div>
            <div className="divide-y divide-[#E5ECE8]">
              {deliveries.map((d) => (
                <div key={d.id} className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="font-bold text-[#10241C]">
                        {d.code || d.id} · {d.donorName} → {d.destinationName}
                      </p>
                      <SampleBadge show={d.isSample} />
                    </div>
                    <p className="text-[#556960]">
                      {d.distanceKm} km · Base ₹{d.commissionAmount} + Bonus ₹{d.bonusAmount}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono-num text-sm font-bold text-[#145A43]">
                      ₹{d.commissionAmount + d.bonusAmount}
                    </p>
                    <p className="text-[11px] text-[#556960]">{d.status}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* DELIVERY HISTORY TAB */}
      {activeTab === 'history' && (
        <div className="space-y-5">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#10241C]">Delivery History</h1>
            <p className="text-sm text-[#556960]">Completed food rescue handovers and timestamps</p>
          </div>
          <div className="reserve-card rounded-2xl divide-y divide-[#E5ECE8]">
            {completedDeliveries.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#556960]">
                Completed deliveries will appear here once handover OTP is confirmed.
              </div>
            ) : (
              completedDeliveries.map((d) => (
                <div key={d.id} className="p-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <History className="w-4 h-4 text-[#087F5B]" />
                      <span className="font-mono-num text-xs font-bold text-[#145A43]">
                        {d.code || d.id}
                      </span>
                      <SampleBadge show={d.isSample} />
                      <span className="text-xs font-semibold text-[#145A43] bg-[#E8F5EE] px-2 py-0.5 rounded-md">
                        Handed Over
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#10241C]">
                      {d.donorName} → {d.destinationName}
                    </p>
                    <p className="text-xs text-[#556960]">
                      {d.foodSummary} · Handed over {d.handedOverAt || 'Completed'}
                    </p>
                  </div>
                  <span className="font-mono-num text-sm font-bold text-[#087F5B]">
                    ₹{d.commissionAmount + d.bonusAmount}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* PROFILE TAB */}
      {activeTab === 'profile' && <RoleProfileSection />}
    </div>
  );
}

function DeliveryStatCard({
  label,
  value,
  sub,
  icon: Icon,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="reserve-card rounded-2xl p-5 flex items-start justify-between gap-3">
      <div>
        <p className="text-xs font-semibold text-[#556960]">{label}</p>
        <p className="font-mono-num text-2xl font-bold text-[#10241C] mt-1.5">{value}</p>
        <p className="text-xs text-[#556960] mt-1">{sub}</p>
      </div>
      <div className="w-10 h-10 rounded-xl bg-[#E8F5EE] text-[#087F5B] flex items-center justify-center shrink-0">
        <Icon className="w-5 h-5" />
      </div>
    </div>
  );
}

function WorkflowStep({
  step,
  title,
  detail,
  done,
  action,
}: {
  step: string;
  title: string;
  detail: string;
  done: boolean;
  action?: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-xl border p-3.5 space-y-2 ${
        done ? 'border-[#087F5B]/30 bg-[#E8F5EE]/50' : 'border-[#E5ECE8] bg-[#F6F8F7]'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <span
          className={`w-6 h-6 rounded-full text-xs font-mono-num font-bold flex items-center justify-center shrink-0 ${
            done ? 'bg-[#087F5B] text-white' : 'bg-white border border-[#D8E3DD] text-[#556960]'
          }`}
        >
          {done ? '✓' : step}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-[#10241C]">{title}</p>
          <p className="text-[11px] text-[#556960] mt-0.5">{detail}</p>
        </div>
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}
