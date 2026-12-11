import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  Layers,
  LocateFixed,
  MapPin,
  MessageSquareHeart,
  Package,
  PlusCircle,
  Sparkles,
  Star,
  Truck,
  XCircle,
} from 'lucide-react';
import { ReServeGoogleMap, type ReServeMapMarker } from '../../components/maps/ReServeGoogleMap';
import { RoleProfileSection } from '../../components/shared/RoleProfileSection';
import { RouteTrackerMap } from '../../components/shared/RouteTrackerMap';
import { SampleBadge } from '../../components/shared/SampleBadge';
import { useReServe } from '../../context/ReServeContext';
import {
  suggestNgoRequirementWithGemini,
  suggestSmartNgoMatchingWithGemini,
  type NgoSmartMatchResult,
} from '../../lib/ai/client';
import { buildGoogleMapsDirectionsUrl, formatCoords, requestBrowserLocation } from '../../lib/location';
import type { NgoRequirement, RatingFeedback } from '../../types/reserve';

type NgoTab =
  | 'overview'
  | 'requirements'
  | 'available'
  | 'matched'
  | 'tracking'
  | 'feedback'
  | 'history'
  | 'profile';

const CATEGORIES = [
  'Cooked Meals',
  'Bakery & Breads',
  'Fresh Produce',
  'Desserts & Sweets',
  'Beverages',
];

export function NgoDashboard() {
  const {
    currentUser,
    donations,
    ngoRequirements,
    deliveries,
    ratings,
    globalSearch,
    createNgoRequirement,
    acceptDonationOffer,
    rejectDonationOffer,
    coordinateMultipleDonors,
    assignDeliveryPartner,
    confirmFoodAcceptanceAndRate,
    showToast,
  } = useReServe();

  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = (searchParams.get('tab') as NgoTab) || 'overview';
  const goToTab = (tab: NgoTab) => setSearchParams({ tab });

  // Structured Food Requirements Form
  const [selectedCategories, setSelectedCategories] = useState<string[]>([
    'Cooked Meals',
    'Bakery & Breads',
  ]);
  const [requiredKg, setRequiredKg] = useState('50');
  const [requiredPlates, setRequiredPlates] = useState('200');
  const [requiredDeliveryTime, setRequiredDeliveryTime] = useState('Today, 8:30 PM');
  const [ngoLocation, setNgoLocation] = useState(
    currentUser?.location || 'Indiranagar 100ft Road, Bengaluru',
  );
  const [ngoLat, setNgoLat] = useState<number | null>(currentUser?.latitude ?? 12.9718);
  const [ngoLng, setNgoLng] = useState<number | null>(currentUser?.longitude ?? 77.6412);
  const [specialRequirements, setSpecialRequirements] = useState(
    'Warm vegetarian meals packed in sealed stainless or food-grade containers.',
  );
  const [urgency, setUrgency] = useState<NgoRequirement['urgency']>('High');
  const [aiReqLoading, setAiReqLoading] = useState(false);
  const [aiReqRationale, setAiReqRationale] = useState<string | null>(null);
  const [submittingReq, setSubmittingReq] = useState(false);

  // Multi-donor coordination selection
  const [selectedDonationIds, setSelectedDonationIds] = useState<string[]>([]);
  const [aiMatchingLoading, setAiMatchingLoading] = useState(false);
  const [aiMatchAdvice, setAiMatchAdvice] = useState<{
    source: 'gemini' | 'fallback';
    match: NgoSmartMatchResult;
  } | null>(null);

  // Donor Feedback Form
  const [feedbackDonationId, setFeedbackDonationId] = useState('');
  const [freshnessScore, setFreshnessScore] = useState(5);
  const [packagingIntact, setPackagingIntact] = useState(true);
  const [temperatureSafe, setTemperatureSafe] = useState(true);
  const [foodCondition, setFoodCondition] =
    useState<NonNullable<RatingFeedback['foodCondition']>>('Fresh & Warm');
  const [feedbackNotes, setFeedbackNotes] = useState('');

  const availableDonations = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return donations.filter((d) => {
      if (d.status !== 'Listed') return false;
      if (!q) return true;
      return (
        d.donorName.toLowerCase().includes(q) ||
        d.items.some((i) => i.name.toLowerCase().includes(q)) ||
        d.pickupLocation.toLowerCase().includes(q)
      );
    });
  }, [donations, globalSearch]);

  const matchedDonations = useMemo(
    () => donations.filter((d) => d.ngoAcceptanceStatus === 'Accepted' && d.status !== 'Completed'),
    [donations],
  );

  const completedDonations = useMemo(
    () => donations.filter((d) => d.status === 'Completed' || d.status === 'Delivered'),
    [donations],
  );

  const incomingDeliveries = useMemo(
    () =>
      deliveries.filter(
        (d) =>
          d.type === 'NGO Donation' && d.status !== 'Handed Over' && d.status !== 'Rejected',
      ),
    [deliveries],
  );

  const urgentRequirementsCount = useMemo(
    () =>
      ngoRequirements.filter((r) => r.urgency === 'Critical' || r.urgency === 'High').length,
    [ngoRequirements],
  );

  const primaryRequirement = ngoRequirements[0] || null;

  // Map markers: NGO location + nearby donors + active delivery partners
  const mapMarkers = useMemo<ReServeMapMarker[]>(() => {
    const list: ReServeMapMarker[] = [];
    if (ngoLat != null && ngoLng != null) {
      list.push({
        id: 'ngo-hub',
        title: currentUser?.organisationName || 'Hope Foundation Community Kitchen',
        subtitle: 'NGO Distribution Centre',
        address: ngoLocation,
        lat: ngoLat,
        lng: ngoLng,
        category: 'ngo',
        badge: 'Your NGO',
      });
    }
    donations.forEach((d) => {
      if (d.pickupLat != null && d.pickupLng != null && d.status !== 'Completed') {
        list.push({
          id: `don-${d.id}`,
          title: d.donorName,
          subtitle: `${d.estimatedPlates} plates (${d.totalKg} kg) · ${d.status}`,
          address: d.pickupLocation,
          lat: d.pickupLat,
          lng: d.pickupLng,
          category: 'donor',
          badge: d.status === 'Listed' ? 'Open Donor' : 'Matched Donor',
          meta: `${d.estimatedPlates} plates`,
        });
      }
    });
    incomingDeliveries.forEach((del) => {
      if (del.locationSharingActive && del.lastReportedLat != null && del.lastReportedLng != null) {
        list.push({
          id: `runner-${del.id}`,
          title: del.runnerName || 'Incoming Runner',
          subtitle: `${del.code || del.id} · ETA ${del.estimatedArrivalMins} mins`,
          address: del.lastReportedAddress || 'Live runner location',
          lat: del.lastReportedLat,
          lng: del.lastReportedLng,
          category: 'delivery',
          badge: 'Incoming Runner',
        });
      }
    });
    return list;
  }, [ngoLat, ngoLng, currentUser?.organisationName, ngoLocation, donations, incomingDeliveries]);

  const handleCaptureNgoGps = async () => {
    const res = await requestBrowserLocation();
    if (!res.ok || res.latitude == null || res.longitude == null) {
      showToast(res.error || 'Unable to detect GPS coordinates.', 'warning');
      return;
    }
    setNgoLat(res.latitude);
    setNgoLng(res.longitude);
    showToast(`NGO GPS saved: ${formatCoords(res.latitude, res.longitude)}`, 'info');
  };

  const handleAiRequirementSuggestions = async () => {
    setAiReqLoading(true);
    try {
      const res = await suggestNgoRequirementWithGemini({
        ngoName: currentUser?.organisationName || 'Hope Foundation Community Kitchen',
        location: ngoLocation,
        capacityPlates: currentUser?.ngoCapacityPlates || 200,
        contextNotes: specialRequirements,
      });
      const s = res.suggestion;
      setRequiredPlates(String(s.recommendedPlates));
      setRequiredKg(String(s.recommendedKg));
      setSelectedCategories(s.foodCategories.length > 0 ? s.foodCategories : ['Cooked Meals']);
      setRequiredDeliveryTime(s.suggestedDeliveryTime);
      setSpecialRequirements(s.specialRequirements);
      setAiReqRationale(
        `${res.source === 'gemini' ? 'Gemini AI Suggestion' : 'Fallback Suggestion'}: ${s.rationale}`,
      );
      showToast('Requirement fields updated with AI recommendations.', 'info');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to fetch AI suggestion.', 'error');
    } finally {
      setAiReqLoading(false);
    }
  };

  const handleCreateRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedCategories.length === 0) {
      showToast('Select at least one food category.', 'warning');
      return;
    }
    setSubmittingReq(true);
    await createNgoRequirement({
      requiredPlates: Math.max(10, Number(requiredPlates) || 100),
      requiredKg: Math.max(5, Number(requiredKg) || 25),
      foodCategories: selectedCategories,
      requiredDeliveryTime: requiredDeliveryTime.trim() || 'Today, 8:30 PM',
      location: ngoLocation.trim(),
      latitude: ngoLat,
      longitude: ngoLng,
      specialRequirements: specialRequirements.trim(),
      urgency,
    });
    setSubmittingReq(false);
  };

  const handleSmartAiMatch = async () => {
    if (!primaryRequirement) {
      showToast('Create a food requirement first to run smart donor matching.', 'warning');
      return;
    }
    if (availableDonations.length === 0) {
      showToast('No open donations available to match right now.', 'info');
      return;
    }
    setAiMatchingLoading(true);
    try {
      const res = await suggestSmartNgoMatchingWithGemini({
        requirement: {
          requiredPlates: primaryRequirement.requiredPlates,
          fulfilledPlates: primaryRequirement.fulfilledPlates,
          foodCategories: primaryRequirement.foodCategories,
          requiredDeliveryTime: primaryRequirement.requiredDeliveryTime,
          location: primaryRequirement.location,
        },
        availableDonations: availableDonations.map((d) => ({
          id: d.id,
          code: d.code || d.id,
          donorName: d.donorName,
          estimatedPlates: d.estimatedPlates,
          totalKg: d.totalKg,
          categories: d.items.map((i) => i.category),
          edibilityHoursLeft: d.edibilityHoursLeft,
          pickupLocation: d.pickupLocation,
        })),
      });
      setAiMatchAdvice({ source: res.source, match: res.match });
      if (res.match.recommendedDonationIds.length > 0) {
        setSelectedDonationIds(res.match.recommendedDonationIds);
      }
      showToast('Smart multi-donor combination ready for your review.', 'info');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Smart AI matching failed.', 'error');
    } finally {
      setAiMatchingLoading(false);
    }
  };

  const handleCoordinateSelected = async () => {
    if (!primaryRequirement || selectedDonationIds.length === 0) {
      showToast('Select one or more available donations to coordinate.', 'warning');
      return;
    }
    await coordinateMultipleDonors(primaryRequirement.id, selectedDonationIds);
    setSelectedDonationIds([]);
    setAiMatchAdvice(null);
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = feedbackDonationId || matchedDonations[0]?.id || completedDonations[0]?.id;
    if (!targetId) {
      showToast('Select a donation to rate.', 'warning');
      return;
    }
    await confirmFoodAcceptanceAndRate(targetId, {
      freshnessScore,
      packagingIntact,
      temperatureSafe,
      foodCondition,
      notes: feedbackNotes.trim() || 'Food arrived fresh, cleanly packaged, and distributed safely.',
    });
    setFeedbackNotes('');
  };

  return (
    <div className="space-y-6">
      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <>
          <div className="reserve-card rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#087F5B]">
                NGO Resource &amp; Food Distribution Centre
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#10241C] mt-0.5">
                {currentUser?.organisationName || 'Hope Foundation Community Kitchen'}
              </h1>
              <p className="text-sm text-[#556960]">
                {currentUser?.ngoRegistrationId || 'NGO-KA-2024-8821'} ·{' '}
                {currentUser?.location || 'Indiranagar 100ft Road, Bengaluru'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => goToTab('matched')}
                className="reserve-btn-secondary"
              >
                <Layers className="w-4 h-4" />
                Multi-Donor Matching
              </button>
              <button
                type="button"
                onClick={() => goToTab('requirements')}
                className="reserve-btn-primary"
              >
                <PlusCircle className="w-4 h-4" />
                Post Requirement
              </button>
            </div>
          </div>

          {/* 4 Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <NgoStatCard
              label="Active Requirements"
              value={String(ngoRequirements.length)}
              sub="Open kitchen targets"
              icon={ClipboardList}
            />
            <NgoStatCard
              label="Matched Donations"
              value={String(matchedDonations.length)}
              sub="Coordinated donor batches"
              icon={Layers}
            />
            <NgoStatCard
              label="Incoming Deliveries"
              value={String(incomingDeliveries.length)}
              sub="Active dispatches en route"
              icon={Truck}
            />
            <NgoStatCard
              label="Urgent Requirements"
              value={String(urgentRequirementsCount)}
              sub="High / Critical priority"
              icon={AlertCircle}
            />
          </div>

          {/* Main Overview Content */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Multi-Donor Requirement Progress Card */}
            <div className="lg:col-span-7 reserve-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-bold text-[#10241C]">
                    Active Food Requirements
                  </h2>
                  <p className="text-xs text-[#556960]">
                    Combined multi-donor progress toward today’s plate targets
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => goToTab('matched')}
                  className="text-xs font-semibold text-[#087F5B] hover:underline cursor-pointer"
                >
                  Coordinate Donors →
                </button>
              </div>

              {ngoRequirements.map((req) => {
                const pct = Math.min(
                  100,
                  Math.round((req.fulfilledPlates / Math.max(1, req.requiredPlates)) * 100),
                );
                return (
                  <div
                    key={req.id}
                    className="rounded-xl border border-[#E5ECE8] bg-[#F6F8F7] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono-num text-xs font-bold text-[#145A43]">
                          {req.code || req.id}
                        </span>
                        <SampleBadge show={req.isSample} />
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800">
                          {req.urgency}
                        </span>
                      </div>
                      <span className="text-xs font-mono-num font-bold text-[#145A43]">
                        {req.fulfilledPlates} / {req.requiredPlates} plates ({pct}%)
                      </span>
                    </div>

                    <div className="h-2.5 rounded-full bg-white border border-[#E5ECE8] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#087F5B]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    {req.contributions.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {req.contributions.map((c) => (
                          <div
                            key={c.id}
                            className="bg-white rounded-lg border border-[#E5ECE8] px-3 py-2 flex items-center justify-between text-xs"
                          >
                            <span className="font-medium text-[#10241C] truncate">{c.donorName}</span>
                            <span className="font-mono-num font-bold text-[#087F5B] shrink-0">
                              {c.matchedPlates} plates
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <p className="text-xs text-[#556960]">
                      Required by <strong>{req.requiredDeliveryTime}</strong> · Categories:{' '}
                      {req.foodCategories.join(', ')}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Available Donations & Incoming Deliveries */}
            <div className="lg:col-span-5 space-y-4">
              <div className="reserve-card rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#10241C]">
                    Available Donations ({availableDonations.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => goToTab('available')}
                    className="text-xs font-semibold text-[#087F5B] hover:underline cursor-pointer"
                  >
                    See All
                  </button>
                </div>

                {availableDonations.length === 0 ? (
                  <p className="text-xs text-[#556960] py-3">
                    All currently listed surplus donations have been matched.
                  </p>
                ) : (
                  availableDonations.slice(0, 3).map((don) => (
                    <div
                      key={don.id}
                      className="rounded-xl border border-[#E5ECE8] bg-[#F6F8F7] p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-bold text-[#10241C] truncate">{don.donorName}</span>
                          <SampleBadge show={don.isSample} />
                        </div>
                        <span className="font-mono-num font-bold text-[#087F5B] shrink-0">
                          {don.estimatedPlates} plates
                        </span>
                      </div>
                      <p className="text-xs text-[#556960]">
                        {don.items.map((i) => i.name).join(', ')} · Deadline {don.edibilityDeadline}
                      </p>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void acceptDonationOffer(don.id, primaryRequirement?.id)}
                          className="reserve-btn-primary text-xs py-1.5 px-3"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => void rejectDonationOffer(don.id)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 cursor-pointer"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="reserve-card rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#10241C]">
                    Incoming Deliveries
                  </h2>
                  <button
                    type="button"
                    onClick={() => goToTab('tracking')}
                    className="text-xs font-semibold text-[#087F5B] hover:underline cursor-pointer"
                  >
                    Track Map
                  </button>
                </div>
                {incomingDeliveries.slice(0, 2).map((del) => (
                  <div
                    key={del.id}
                    className="rounded-xl border border-[#E5ECE8] bg-[#F6F8F7] p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-bold text-[#10241C] truncate">{del.donorName}</span>
                        <SampleBadge show={del.isSample} />
                      </div>
                      <span className="font-semibold text-[#145A43] bg-[#E8F5EE] px-2 py-0.5 rounded-md shrink-0">
                        {del.status}
                      </span>
                    </div>
                    <p className="text-[#556960]">
                      {del.platesCount} plates · ETA {del.estimatedArrivalMins} mins
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {/* FOOD REQUIREMENTS TAB (Structured Form + AI Suggestions) */}
      {activeTab === 'requirements' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#10241C]">Food Requirements</h1>
              <p className="text-sm text-[#556960]">
                Publish structured meal requirements so nearby donors can coordinate supply
              </p>
            </div>
            <button
              type="button"
              onClick={handleAiRequirementSuggestions}
              disabled={aiReqLoading}
              className="reserve-btn-secondary"
            >
              <Sparkles className="w-4 h-4 text-[#087F5B]" />
              {aiReqLoading ? 'Generating Suggestions...' : 'AI Requirement Suggestions'}
            </button>
          </div>

          {aiReqRationale && (
            <div className="rounded-xl border border-[#087F5B]/25 bg-[#E8F5EE] px-4 py-3 text-xs text-[#145A43] flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-[#087F5B] shrink-0 mt-0.5" />
              <span>{aiReqRationale}</span>
            </div>
          )}

          <form onSubmit={handleCreateRequirement} className="reserve-card rounded-2xl p-6 space-y-5">
            <div>
              <label className="block text-xs font-semibold text-[#10241C] mb-2">
                Food Categories
              </label>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => {
                  const selected = selectedCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() =>
                        setSelectedCategories((prev) =>
                          selected ? prev.filter((c) => c !== cat) : [...prev, cat],
                        )
                      }
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#087F5B] text-white border-[#087F5B]'
                          : 'bg-white text-[#556960] border-[#D8E3DD] hover:border-[#087F5B]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Required Quantity (kg)
                </label>
                <input
                  type="number"
                  min={5}
                  value={requiredKg}
                  onChange={(e) => setRequiredKg(e.target.value)}
                  className="reserve-input font-mono-num"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Required Plates
                </label>
                <input
                  type="number"
                  min={10}
                  value={requiredPlates}
                  onChange={(e) => setRequiredPlates(e.target.value)}
                  className="reserve-input font-mono-num"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Required Delivery Time
                </label>
                <input
                  type="text"
                  value={requiredDeliveryTime}
                  onChange={(e) => setRequiredDeliveryTime(e.target.value)}
                  className="reserve-input"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Priority Level
                </label>
                <select
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as NgoRequirement['urgency'])}
                  className="reserve-input"
                >
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Standard">Standard</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#10241C]">NGO Location</label>
                  <button
                    type="button"
                    onClick={handleCaptureNgoGps}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F5B] hover:underline cursor-pointer"
                  >
                    <LocateFixed className="w-3.5 h-3.5" />
                    Use Browser GPS
                  </button>
                </div>
                <input
                  type="text"
                  value={ngoLocation}
                  onChange={(e) => setNgoLocation(e.target.value)}
                  className="reserve-input"
                  required
                />
                {ngoLat != null && ngoLng != null && (
                  <p className="text-[11px] font-mono-num text-[#556960] mt-1">
                    Coordinates: {formatCoords(ngoLat, ngoLng)}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Special Requirements
                </label>
                <input
                  type="text"
                  value={specialRequirements}
                  onChange={(e) => setSpecialRequirements(e.target.value)}
                  placeholder="Dietary needs, packaging preference, gate instructions..."
                  className="reserve-input"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={submittingReq} className="reserve-btn-primary">
                <PlusCircle className="w-4 h-4" />
                {submittingReq ? 'Publishing...' : 'Publish Food Requirement'}
              </button>
            </div>
          </form>

          {/* Published Requirements */}
          <div className="space-y-3">
            {ngoRequirements.map((req) => (
              <div key={req.id} className="reserve-card rounded-2xl p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-num text-xs font-bold text-[#145A43]">
                      {req.code || req.id}
                    </span>
                    <SampleBadge show={req.isSample} />
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-[#E8F5EE] text-[#145A43]">
                      {req.status}
                    </span>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-amber-50 text-amber-800">
                      {req.urgency}
                    </span>
                  </div>
                  <span className="font-mono-num text-sm font-bold text-[#10241C]">
                    {req.fulfilledPlates} / {req.requiredPlates} plates ({req.requiredKg} kg)
                  </span>
                </div>
                <p className="text-xs text-[#556960]">
                  Delivery by <strong>{req.requiredDeliveryTime}</strong> · {req.location}
                </p>
                {req.specialRequirements && (
                  <p className="text-xs text-[#10241C] bg-[#F6F8F7] px-3 py-2 rounded-lg border border-[#E5ECE8]">
                    <strong>Special Requirements:</strong> {req.specialRequirements}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AVAILABLE DONATIONS TAB */}
      {activeTab === 'available' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#10241C]">Available Donations</h1>
            <p className="text-sm text-[#556960]">
              Review nearby surplus donations on Google Maps and accept batches for pickup
            </p>
          </div>

          <div className="reserve-card rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-sm font-bold text-[#10241C]">
              Nearby Surplus Donors Map
            </h2>
            <ReServeGoogleMap markers={mapMarkers} heightClass="h-[300px]" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {availableDonations.length === 0 ? (
              <div className="md:col-span-2 reserve-card rounded-2xl p-8 text-center text-sm text-[#556960]">
                No pending open donations at the moment. New surplus declarations will appear here in realtime.
              </div>
            ) : (
              availableDonations.map((don) => (
                <div key={don.id} className="reserve-card rounded-2xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono-num text-xs font-bold text-[#145A43]">
                          {don.code || don.id}
                        </span>
                        <SampleBadge show={don.isSample} />
                      </div>
                      <span className="text-xs font-semibold text-[#087F5B] bg-[#E8F5EE] px-2.5 py-0.5 rounded-md">
                        {don.estimatedPlates} plates · {don.totalKg} kg
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold text-[#10241C]">
                      {don.donorName}
                    </h3>
                    <p className="text-xs font-medium text-[#10241C]">
                      {don.items.map((i) => i.name).join(' + ')}
                    </p>
                    <p className="text-xs text-[#556960]">{don.foodDetails}</p>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#556960] pt-1">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#087F5B]" />
                        {don.pickupLocation}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#087F5B]" />
                        Deadline: {don.edibilityDeadline}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E5ECE8]">
                    <a
                      href={buildGoogleMapsDirectionsUrl(
                        don.pickupLocation,
                        don.pickupLat,
                        don.pickupLng,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F5B] hover:underline"
                    >
                      Open in Google Maps
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void rejectDonationOffer(don.id)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Decline
                      </button>
                      <button
                        type="button"
                        onClick={() => void acceptDonationOffer(don.id, primaryRequirement?.id)}
                        className="reserve-btn-primary text-xs py-2"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Accept &amp; Dispatch
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* MATCHED DONATIONS & MULTI-DONOR COORDINATION TAB */}
      {activeTab === 'matched' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#10241C]">
                Matched Donations &amp; Multi-Donor Coordination
              </h1>
              <p className="text-sm text-[#556960]">
                Combine multiple donor batches together to fulfill one NGO meal requirement cleanly
              </p>
            </div>
            <button
              type="button"
              onClick={handleSmartAiMatch}
              disabled={aiMatchingLoading}
              className="reserve-btn-secondary"
            >
              <Sparkles className="w-4 h-4 text-[#087F5B]" />
              {aiMatchingLoading ? 'Analyzing Best Combination...' : 'AI Smart Donor Matching'}
            </button>
          </div>

          {aiMatchAdvice && (
            <div className="rounded-2xl border border-[#087F5B]/30 bg-[#E8F5EE] p-4 space-y-1.5 text-xs text-[#145A43]">
              <p className="font-bold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#087F5B]" />
                {aiMatchAdvice.source === 'gemini'
                  ? 'Gemini AI Multi-Donor Recommendation'
                  : 'Fallback Matching Recommendation'}{' '}
                ({aiMatchAdvice.match.combinedPlates} plates · {aiMatchAdvice.match.coveragePercent}% gap coverage)
              </p>
              <p>{aiMatchAdvice.match.strategySummary}</p>
              <p className="text-[#556960]">{aiMatchAdvice.match.safetyNote}</p>
            </div>
          )}

          {/* Clear Multi-Donor Fulfillment Breakdown */}
          {primaryRequirement && (
            <div className="reserve-card rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#087F5B]">
                    Multi-Donor Requirement Fulfillment
                  </p>
                  <h2 className="font-display text-lg font-bold text-[#10241C] mt-0.5">
                    Requirement: {primaryRequirement.requiredPlates} plates ({primaryRequirement.code || primaryRequirement.id})
                  </h2>
                </div>
                <span className="font-mono-num text-base font-bold text-[#145A43] bg-[#E8F5EE] px-3.5 py-1.5 rounded-xl">
                  {primaryRequirement.fulfilledPlates} / {primaryRequirement.requiredPlates} plates fulfilled
                </span>
              </div>

              {/* Segmented Combined Progress Bar */}
              <div className="space-y-2">
                <div className="h-4 rounded-full bg-[#F6F8F7] border border-[#E5ECE8] overflow-hidden flex">
                  {primaryRequirement.contributions.map((c, idx) => {
                    const widthPct = Math.min(
                      100,
                      (c.matchedPlates / Math.max(1, primaryRequirement.requiredPlates)) * 100,
                    );
                    const shades = ['bg-[#087F5B]', 'bg-[#145A43]', 'bg-[#2B9A74]'];
                    return (
                      <div
                        key={c.id}
                        className={`${shades[idx % shades.length]} h-full border-r border-white/60`}
                        style={{ width: `${widthPct}%` }}
                        title={`${c.donorName}: ${c.matchedPlates} plates`}
                      />
                    );
                  })}
                </div>

                {/* Explicit Donor Breakdown Cards (Donor A + Donor B + Donor C) */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                  {primaryRequirement.contributions.map((c, idx) => (
                    <div
                      key={c.id}
                      className="rounded-xl border border-[#E5ECE8] bg-[#F6F8F7] p-3.5"
                    >
                      <p className="text-[11px] font-semibold uppercase text-[#087F5B]">
                        Donor {String.fromCharCode(65 + idx)} · Confirmed
                      </p>
                      <p className="text-sm font-bold text-[#10241C] mt-0.5 truncate">
                        {c.donorName}
                      </p>
                      <p className="font-mono-num text-base font-bold text-[#145A43] mt-1">
                        {c.matchedPlates} plates{' '}
                        <span className="text-xs font-normal text-[#556960]">({c.matchedKg} kg)</span>
                      </p>
                    </div>
                  ))}
                  {primaryRequirement.fulfilledPlates < primaryRequirement.requiredPlates && (
                    <div className="rounded-xl border border-dashed border-[#087F5B]/40 bg-[#E8F5EE]/40 p-3.5 flex flex-col justify-center">
                      <p className="text-[11px] font-semibold uppercase text-[#145A43]">
                        Remaining Gap
                      </p>
                      <p className="font-mono-num text-lg font-bold text-[#087F5B] mt-0.5">
                        {primaryRequirement.requiredPlates - primaryRequirement.fulfilledPlates} plates
                      </p>
                      <p className="text-xs text-[#556960] mt-0.5">
                        Select additional donors below to reach 100%
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Select Additional Open Donors to Combine */}
              {availableDonations.length > 0 && (
                <div className="pt-4 border-t border-[#E5ECE8] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#10241C]">
                      Add Open Donors to Complete This Requirement
                    </p>
                    <button
                      type="button"
                      onClick={handleCoordinateSelected}
                      disabled={selectedDonationIds.length === 0}
                      className="reserve-btn-primary text-xs py-2"
                    >
                      Confirm Combined Match ({selectedDonationIds.length} selected)
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {availableDonations.map((don) => {
                      const checked = selectedDonationIds.includes(don.id);
                      return (
                        <label
                          key={don.id}
                          className={`rounded-xl border p-3.5 flex items-start gap-3 cursor-pointer transition-colors ${
                            checked
                              ? 'border-[#087F5B] bg-[#E8F5EE]/60'
                              : 'border-[#E5ECE8] bg-white hover:border-[#087F5B]/40'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedDonationIds((prev) =>
                                checked ? prev.filter((id) => id !== don.id) : [...prev, don.id],
                              )
                            }
                            className="mt-1 accent-[#087F5B]"
                          />
                          <div className="flex-1 min-w-0 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#10241C] truncate">
                                {don.donorName}
                              </span>
                              <span className="font-mono-num font-bold text-[#087F5B] shrink-0">
                                +{don.estimatedPlates} plates
                              </span>
                            </div>
                            <p className="text-[#556960] mt-0.5">
                              {don.items.map((i) => i.name).join(', ')} · {don.edibilityDeadline}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Accepted Donations & Delivery Partner Assignment */}
          <div className="reserve-card rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-base font-bold text-[#10241C]">
              Matched Batches &amp; Delivery Assignment
            </h2>
            <div className="divide-y divide-[#E5ECE8]">
              {matchedDonations.map((don) => (
                <div
                  key={don.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-bold text-[#10241C]">
                        {don.donorName}{' '}
                        <span className="font-mono-num text-xs text-[#087F5B] ml-1">
                          ({don.estimatedPlates} plates)
                        </span>
                      </p>
                      <SampleBadge show={don.isSample} />
                    </div>
                    <p className="text-xs text-[#556960]">
                      {don.items.map((i) => i.name).join(', ')} · Status: {don.status}
                    </p>
                  </div>
                  <div className="shrink-0">
                    {don.deliveryId ? (
                      <button
                        type="button"
                        onClick={() => goToTab('tracking')}
                        className="reserve-btn-secondary text-xs py-2"
                      >
                        Track {don.deliveryId}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void assignDeliveryPartner(don.id)}
                        className="reserve-btn-primary text-xs py-2"
                      >
                        <Truck className="w-3.5 h-3.5" />
                        Assign Delivery Partner
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* DELIVERY TRACKING TAB */}
      {activeTab === 'tracking' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#10241C]">Delivery Tracking</h1>
            <p className="text-sm text-[#556960]">
              Real-time Google Maps view of nearby donors and incoming NGO food deliveries
            </p>
          </div>

          <div className="reserve-card rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-base font-bold text-[#10241C]">
              Nearby Donors &amp; Incoming Dispatches Map
            </h2>
            <ReServeGoogleMap markers={mapMarkers} heightClass="h-[340px]" />
          </div>

          <div className="space-y-4">
            {incomingDeliveries.map((del) => (
              <RouteTrackerMap key={del.id} delivery={del} />
            ))}
          </div>
        </div>
      )}

      {/* DONOR FEEDBACK TAB */}
      {activeTab === 'feedback' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#10241C]">Donor Feedback</h1>
            <p className="text-sm text-[#556960]">
              Confirm food safety on arrival and submit verified quality ratings for donors
            </p>
          </div>

          <form onSubmit={handleSubmitFeedback} className="reserve-card rounded-2xl p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Select Donation Batch
                </label>
                <select
                  value={feedbackDonationId}
                  onChange={(e) => setFeedbackDonationId(e.target.value)}
                  className="reserve-input"
                >
                  <option value="">Choose donation...</option>
                  {[...matchedDonations, ...completedDonations].map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code || d.id} — {d.donorName} ({d.estimatedPlates} plates)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Freshness Score (1–5)
                </label>
                <select
                  value={freshnessScore}
                  onChange={(e) => setFreshnessScore(Number(e.target.value))}
                  className="reserve-input font-mono-num"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} / 5 Stars
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Food Condition on Arrival
                </label>
                <select
                  value={foodCondition}
                  onChange={(e) =>
                    setFoodCondition(
                      e.target.value as NonNullable<RatingFeedback['foodCondition']>,
                    )
                  }
                  className="reserve-input"
                >
                  <option value="Fresh & Warm">Fresh &amp; Warm</option>
                  <option value="Excellent">Excellent</option>
                  <option value="Good">Good</option>
                  <option value="Needs Attention">Needs Attention</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-6 text-xs font-medium text-[#10241C]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={packagingIntact}
                  onChange={(e) => setPackagingIntact(e.target.checked)}
                  className="accent-[#087F5B]"
                />
                Packaging sealed &amp; intact
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={temperatureSafe}
                  onChange={(e) => setTemperatureSafe(e.target.checked)}
                  className="accent-[#087F5B]"
                />
                Holding temperature verified safe
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                Quality Notes
              </label>
              <textarea
                rows={3}
                value={feedbackNotes}
                onChange={(e) => setFeedbackNotes(e.target.value)}
                placeholder="Share notes on food quality, punctual handover, and volunteer distribution..."
                className="reserve-input"
              />
            </div>

            <div className="flex justify-end">
              <button type="submit" className="reserve-btn-primary">
                <MessageSquareHeart className="w-4 h-4" />
                Submit Verified Feedback
              </button>
            </div>
          </form>

          <div className="reserve-card rounded-2xl p-6 space-y-3">
            <h2 className="font-display text-base font-bold text-[#10241C]">Submitted Ratings</h2>
            {ratings.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-[#E5ECE8] bg-[#F6F8F7] p-4 flex items-start justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-bold text-[#10241C]">{r.toName}</p>
                    <SampleBadge show={r.isSample} />
                  </div>
                  <p className="text-xs text-[#556960] mt-1">{r.comment}</p>
                </div>
                <span className="inline-flex items-center gap-1 font-mono-num text-xs font-bold text-[#145A43] bg-[#E8F5EE] px-2.5 py-1 rounded-lg shrink-0">
                  <Star className="w-3.5 h-3.5 fill-[#087F5B] text-[#087F5B]" />
                  {r.score.toFixed(1)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* HISTORY TAB */}
      {activeTab === 'history' && (
        <div className="space-y-5">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#10241C]">Distribution History</h1>
            <p className="text-sm text-[#556960]">
              Completed surplus donations received and served by your organisation
            </p>
          </div>
          <div className="reserve-card rounded-2xl divide-y divide-[#E5ECE8]">
            {completedDonations.map((don) => (
              <div key={don.id} className="p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono-num text-xs font-bold text-[#145A43]">
                      {don.code || don.id}
                    </span>
                    <SampleBadge show={don.isSample} />
                  </div>
                  <p className="text-sm font-bold text-[#10241C] mt-0.5">{don.donorName}</p>
                  <p className="text-xs text-[#556960]">
                    {don.items.map((i) => i.name).join(', ')} · {don.totalKg} kg ({don.estimatedPlates} plates)
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#145A43] bg-[#E8F5EE] px-3 py-1 rounded-lg">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {don.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PROFILE TAB */}
      {activeTab === 'profile' && <RoleProfileSection />}
    </div>
  );
}

function NgoStatCard({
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
