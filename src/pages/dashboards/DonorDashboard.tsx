import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Award,
  Bell,
  CheckCircle2,
  Clock,
  ExternalLink,
  HandHeart,
  ImagePlus,
  LocateFixed,
  MapPin,
  Package,
  Plus,
  PlusCircle,
  Sparkles,
  Star,
  Store,
  Trash2,
  Truck,
} from 'lucide-react';
import { ReServeGoogleMap, type ReServeMapMarker } from '../../components/maps/ReServeGoogleMap';
import { RoleProfileSection } from '../../components/shared/RoleProfileSection';
import { RouteTrackerMap } from '../../components/shared/RouteTrackerMap';
import { SampleBadge } from '../../components/shared/SampleBadge';
import { useReServe } from '../../context/ReServeContext';
import { DEFAULT_DONOR_AVATAR, FOOD_PHOTO_BY_THEME } from '../../data/demoData';
import { analyzeFoodWithGemini } from '../../lib/ai/client';
import { buildGoogleMapsDirectionsUrl, formatCoords, requestBrowserLocation } from '../../lib/location';
import type {
  DonorSector,
  FoodBatchItem,
  NutritionalInfo,
  OrderStatus,
  SellFoodListing,
} from '../../types/reserve';

type DonorTab =
  | 'overview'
  | 'create'
  | 'donations'
  | 'sell'
  | 'orders'
  | 'tracking'
  | 'rewards'
  | 'profile';

const SECTORS: DonorSector[] = ['Restaurant', 'Wedding Hall', 'Concert', 'Ceremony', 'Other'];
const FOOD_CATEGORIES: FoodBatchItem['category'][] = [
  'Cooked Meals',
  'Bakery & Breads',
  'Fresh Produce',
  'Desserts & Sweets',
  'Beverages',
];
const STORAGE_TEMPS: FoodBatchItem['storageTemp'][] = ['Hot (>60°C)', 'Ambient', 'Chilled (2–6°C)'];
const DIETARY_OPTIONS: NutritionalInfo['dietaryTags'][number][] = [
  'Vegetarian',
  'Vegan',
  'Halal',
  'Gluten-Free',
  'Dairy-Free',
  'Nut-Free',
];

const ORDER_NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  Placed: 'Confirmed',
  Confirmed: 'Preparing',
  Preparing: 'Out for Delivery',
  'Out for Delivery': 'Delivered',
};

export function DonorDashboard() {
  const {
    currentUser,
    donations,
    sellListings,
    orders,
    ngos,
    deliveries,
    ratings,
    globalSearch,
    createDonation,
    createSellListing,
    updateOrderStatus,
    matchDonationToNgo,
    uploadFoodPhoto,
    showToast,
  } = useReServe();

  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = (searchParams.get('tab') as DonorTab) || 'overview';
  const goToTab = (tab: DonorTab) => setSearchParams({ tab });

  // Donation status filter
  const [statusFilter, setStatusFilter] = useState<'All' | 'Listed' | 'NGO Accepted' | 'In Transit' | 'Completed'>('All');

  // --- CREATE DONATION (7-Section Form State) ---
  const [donorSector, setDonorSector] = useState<DonorSector>(
    currentUser?.donorSector || 'Restaurant',
  );
  const [organisationName, setOrganisationName] = useState(
    currentUser?.organisationName || 'Emerald Courtyard Kitchen & Banquets',
  );
  const [items, setItems] = useState<FoodBatchItem[]>([
    {
      id: 'batch-1',
      name: 'Vegetable Pulao & Dal Tadka',
      category: 'Cooked Meals',
      quantityKg: 15,
      estimatedPlates: 60,
      storageTemp: 'Hot (>60°C)',
    },
  ]);
  const [foodDetails, setFoodDetails] = useState(
    'Freshly packed in sealed food-grade stainless trays immediately after service.',
  );
  const [preparedAt, setPreparedAt] = useState('Today, 1:30 PM');
  const [edibilityDeadline, setEdibilityDeadline] = useState('Today, 8:30 PM');
  const [edibilityHoursLeft, setEdibilityHoursLeft] = useState(4.5);
  const [nutrition, setNutrition] = useState<NutritionalInfo>({
    caloriesPerPlate: 490,
    proteinGrams: 16,
    carbsGrams: 70,
    fatGrams: 13,
    dietaryTags: ['Vegetarian', 'Nut-Free'],
    allergens: ['Dairy (Ghee)'],
  });
  const [allergenInput, setAllergenInput] = useState('Dairy (Ghee)');
  const [pickupLocation, setPickupLocation] = useState(
    currentUser?.location || 'Koramangala 4th Block, Bengaluru',
  );
  const [pickupLat, setPickupLat] = useState<number | null>(currentUser?.latitude ?? 12.9352);
  const [pickupLng, setPickupLng] = useState<number | null>(currentUser?.longitude ?? 77.6245);
  const [matchedNgoId, setMatchedNgoId] = useState('');
  const [donationImageUrl, setDonationImageUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiNote, setAiNote] = useState<{ source: 'gemini' | 'fallback'; text: string } | null>(
    null,
  );
  const [submittingDonation, setSubmittingDonation] = useState(false);

  // --- SELL FOOD FORM STATE ---
  const [sellTitle, setSellTitle] = useState('');
  const [sellDesc, setSellDesc] = useState('');
  const [sellCategory, setSellCategory] = useState<SellFoodListing['category']>('Dinner Meals');
  const [sellOriginalPrice, setSellOriginalPrice] = useState('360');
  const [sellDiscountedPrice, setSellDiscountedPrice] = useState('149');
  const [sellQty, setSellQty] = useState('8');
  const [sellDeadline, setSellDeadline] = useState('Today, 11:00 PM');
  const [sellPickupWindow, setSellPickupWindow] = useState('8:30 PM – 11:00 PM');
  const [sellLateNight, setSellLateNight] = useState(true);
  const [sellDietary, setSellDietary] = useState<SellFoodListing['dietaryLabel']>('Veg');
  const [sellImageUrl, setSellImageUrl] = useState('');
  const [submittingSell, setSubmittingSell] = useState(false);

  const donorAvatar = currentUser?.avatarUrl || DEFAULT_DONOR_AVATAR;

  // Filtered donations belonging to workspace / search
  const myDonations = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return donations.filter((d) => {
      if (statusFilter !== 'All' && d.status !== statusFilter) return false;
      if (!q) return true;
      return (
        d.donorName.toLowerCase().includes(q) ||
        (d.code || d.id).toLowerCase().includes(q) ||
        d.items.some((i) => i.name.toLowerCase().includes(q)) ||
        (d.matchedNgoName || '').toLowerCase().includes(q)
      );
    });
  }, [donations, statusFilter, globalSearch]);

  const totalKgDonated = useMemo(
    () => donations.reduce((sum, d) => sum + Number(d.totalKg || 0), 0),
    [donations],
  );
  const activeDonationsCount = useMemo(
    () => donations.filter((d) => d.status !== 'Completed' && d.status !== 'NGO Rejected').length,
    [donations],
  );
  const pendingCollectionsCount = useMemo(
    () =>
      donations.filter((d) => d.status === 'Listed' || d.status === 'NGO Accepted' || d.status === 'Runner Assigned')
        .length,
    [donations],
  );

  const donorDeliveries = useMemo(
    () => deliveries.filter((d) => d.type === 'NGO Donation'),
    [deliveries],
  );

  // Map markers: Donor pickup + Nearby NGOs + Active Runners
  const networkMarkers = useMemo<ReServeMapMarker[]>(() => {
    const list: ReServeMapMarker[] = [];
    if (pickupLat != null && pickupLng != null) {
      list.push({
        id: 'donor-hq',
        title: organisationName || currentUser?.name || 'Your Kitchen',
        subtitle: `${donorSector} · Primary Pickup`,
        address: pickupLocation,
        lat: pickupLat,
        lng: pickupLng,
        category: 'donor',
        badge: 'Your Pickup',
      });
    }
    ngos.forEach((n) => {
      if (n.latitude != null && n.longitude != null) {
        list.push({
          id: n.id,
          title: n.name,
          subtitle: `${n.needLevel} · Needs ${n.requiredPlates} plates`,
          address: n.location,
          lat: n.latitude,
          lng: n.longitude,
          category: 'ngo',
          badge: 'Nearby NGO',
          meta: `${n.distanceKm} km`,
        });
      }
    });
    donorDeliveries.forEach((del) => {
      if (del.locationSharingActive && del.lastReportedLat != null && del.lastReportedLng != null) {
        list.push({
          id: `runner-${del.id}`,
          title: del.runnerName || 'Delivery Partner',
          subtitle: `${del.code || del.id} · ${del.status}`,
          address: del.lastReportedAddress || 'Verified GPS checkpoint',
          lat: del.lastReportedLat,
          lng: del.lastReportedLng,
          category: 'delivery',
          badge: 'Runner GPS',
        });
      }
    });
    return list;
  }, [pickupLat, pickupLng, organisationName, currentUser?.name, donorSector, pickupLocation, ngos, donorDeliveries]);

  const totalFormKg = items.reduce((sum, i) => sum + Number(i.quantityKg || 0), 0);
  const totalFormPlates = items.reduce((sum, i) => sum + Number(i.estimatedPlates || 0), 0);

  const handleAddBatchItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `batch-${Date.now()}`,
        name: '',
        category: 'Cooked Meals',
        quantityKg: 8,
        estimatedPlates: 32,
        storageTemp: 'Hot (>60°C)',
      },
    ]);
  };

  const handleUpdateItem = (id: string, patch: Partial<FoodBatchItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const handleRemoveItem = (id: string) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleAnalyzeWithGemini = async () => {
    const primary = items[0];
    if (!primary?.name.trim()) {
      showToast('Enter a food item name first so Gemini AI can estimate plates and nutrition.', 'warning');
      return;
    }
    setAiAnalyzing(true);
    try {
      const result = await analyzeFoodWithGemini({
        foodName: items.map((i) => i.name).filter(Boolean).join(', '),
        quantityKg: totalFormKg || primary.quantityKg,
        foodDetails,
        preparedAt,
      });
      const a = result.analysis;
      // Distribute estimated plates proportionally across items
      const totalKgSafe = totalFormKg > 0 ? totalFormKg : 1;
      setItems((prev) =>
        prev.map((it, idx) => ({
          ...it,
          category: idx === 0 ? a.category : it.category,
          storageTemp: idx === 0 ? a.storageTemp : it.storageTemp,
          estimatedPlates: Math.max(
            4,
            Math.round((Number(it.quantityKg || 1) / totalKgSafe) * a.estimatedPlates),
          ),
        })),
      );
      setNutrition({
        caloriesPerPlate: a.caloriesPerPlate,
        proteinGrams: a.proteinGrams,
        carbsGrams: a.carbsGrams,
        fatGrams: a.fatGrams,
        dietaryTags: a.dietaryTags.length > 0 ? a.dietaryTags : ['Vegetarian'],
        allergens: a.allergens,
      });
      setAllergenInput(a.allergens.join(', '));
      setEdibilityHoursLeft(a.recommendedEdibilityHours);
      setAiNote({
        source: result.source,
        text:
          result.source === 'gemini'
            ? `Gemini AI Guidance: ${a.edibilityGuidance}`
            : `Fallback Estimate (${result.fallbackReason || 'Gemini unavailable'}): ${a.edibilityGuidance}`,
      });
      showToast(
        result.source === 'gemini'
          ? 'Gemini AI updated plate estimates, category, nutrition, and safety guidance.'
          : 'Applied fallback food analysis estimate.',
        'info',
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'AI food analysis failed.', 'error');
    } finally {
      setAiAnalyzing(false);
    }
  };

  const handleUploadDonationImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    const res = await uploadFoodPhoto(file);
    setUploadingPhoto(false);
    if (res.error) {
      showToast(res.error, 'error');
      return;
    }
    if (res.url) {
      setDonationImageUrl(res.url);
      showToast('Food photo uploaded successfully.');
    }
  };

  const handleCapturePickupGps = async () => {
    const res = await requestBrowserLocation();
    if (!res.ok || res.latitude == null || res.longitude == null) {
      showToast(res.error || 'Unable to capture GPS coordinates.', 'warning');
      return;
    }
    setPickupLat(res.latitude);
    setPickupLng(res.longitude);
    showToast(`Pickup GPS set: ${formatCoords(res.latitude, res.longitude)}`, 'info');
  };

  const handleSubmitDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = items.filter((i) => i.name.trim() && Number(i.quantityKg) > 0);
    if (validItems.length === 0) {
      showToast('Add at least one food item with name and weight in kg.', 'warning');
      return;
    }
    setSubmittingDonation(true);
    const created = await createDonation({
      donorSector,
      organisationName: organisationName.trim() || currentUser?.organisationName || 'Donor Kitchen',
      pickupLocation: pickupLocation.trim() || currentUser?.location || 'Bengaluru',
      pickupLat,
      pickupLng,
      items: validItems,
      nutrition: {
        ...nutrition,
        allergens: allergenInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      },
      foodDetails: foodDetails.trim(),
      imageUrl: donationImageUrl || undefined,
      preparedAt: preparedAt.trim(),
      edibilityDeadline: edibilityDeadline.trim(),
      edibilityHoursLeft: Number(edibilityHoursLeft) || 4,
      matchedNgoId: matchedNgoId || undefined,
    });
    setSubmittingDonation(false);
    if (created) {
      goToTab('donations');
    }
  };

  const handleSubmitSellFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sellTitle.trim()) {
      showToast('Enter a title for the discounted food listing.', 'warning');
      return;
    }
    setSubmittingSell(true);
    const theme =
      sellCategory === 'Bakery'
        ? 'bakery'
        : sellCategory === 'Healthy Bowls'
          ? 'bowl'
          : sellCategory === 'Mystery Box'
            ? 'box'
            : 'biryani';
    const created = await createSellListing({
      title: sellTitle.trim(),
      description:
        sellDesc.trim() || 'Fresh surplus meal prepared today and offered at a discounted rescue price.',
      category: sellCategory,
      visualTheme: theme,
      imageUrl: sellImageUrl || FOOD_PHOTO_BY_THEME[theme],
      originalPrice: Math.max(50, Number(sellOriginalPrice) || 320),
      discountedPrice: Math.max(20, Number(sellDiscountedPrice) || 140),
      availableQuantity: Math.max(1, Number(sellQty) || 6),
      preparationTime: 'Prepared Today',
      availabilityDeadline: sellDeadline.trim() || 'Today, 11:00 PM',
      isLateNightOffer: sellLateNight,
      dietaryLabel: sellDietary,
      calories: 520,
      pickupWindow: sellPickupWindow.trim() || '8:30 PM – 11:00 PM',
    });
    setSubmittingSell(false);
    if (created) {
      setSellTitle('');
      setSellDesc('');
      setSellImageUrl('');
    }
  };

  const computedStarPoints = useMemo(
    () => donations.reduce((sum, d) => sum + Math.round(Number(d.estimatedPlates || 0) * 1.5), 0),
    [donations],
  );
  const starPoints = currentUser?.starPoints ?? computedStarPoints;
  const donorRating = useMemo(() => {
    if (ratings.length > 0) {
      return ratings.reduce((sum, r) => sum + Number(r.score || 0), 0) / ratings.length;
    }
    return currentUser?.reputationRating ?? 5.0;
  }, [ratings, currentUser?.reputationRating]);
  const nextMilestone =
    starPoints < 500 ? 500 : starPoints < 1000 ? 1000 : starPoints < 3000 ? 3000 : 5000;
  const milestonePct = Math.min(100, Math.round((starPoints / nextMilestone) * 100));

  return (
    <div className="space-y-6">
      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <>
          {/* Top Welcome Header with Professional Profile Picture */}
          <div className="reserve-card rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <img
                src={donorAvatar}
                alt={currentUser?.name || 'Donor Lead'}
                className="w-16 h-16 rounded-2xl object-cover border-2 border-[#E8F5EE] shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#087F5B]">
                  Donation Management Centre
                </p>
                <h1 className="font-display text-xl sm:text-2xl font-bold text-[#10241C] truncate">
                  Welcome back, {currentUser?.name || 'Pragathi.R'}
                </h1>
                <p className="text-sm text-[#556960] truncate">
                  {currentUser?.organisationName || 'Emerald Courtyard Kitchen & Banquets'} ·{' '}
                  {currentUser?.location || 'Koramangala, Bengaluru'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <Link
                to="/notifications"
                className="p-2.5 rounded-xl border border-[#E5ECE8] bg-[#F6F8F7] text-[#145A43] hover:bg-[#E8F5EE] transition-colors"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
              </Link>
              <button
                type="button"
                onClick={() => goToTab('create')}
                className="reserve-btn-primary whitespace-nowrap"
              >
                <PlusCircle className="w-4 h-4" />
                Create Donation
              </button>
            </div>
          </div>

          {/* 4 Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <SummaryCard
              label="Total Donations"
              value={String(donations.length)}
              sub="Published batches"
              icon={HandHeart}
            />
            <SummaryCard
              label="Active Donations"
              value={String(activeDonationsCount)}
              sub="Currently in rescue flow"
              icon={Package}
            />
            <SummaryCard
              label="Food Donated"
              value={`${totalKgDonated} kg`}
              sub={`${donations.reduce((s, d) => s + d.estimatedPlates, 0)} estimated plates`}
              icon={CheckCircle2}
            />
            <SummaryCard
              label="Pending Collections"
              value={String(pendingCollectionsCount)}
              sub="Awaiting NGO or runner pickup"
              icon={Truck}
            />
          </div>

          {/* Main Overview Content: Recent Donations + Collection & Delivery Updates */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 reserve-card rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E5ECE8] flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#10241C]">
                    Recent Donations
                  </h2>
                  <p className="text-xs text-[#556960]">
                    Donation status, NGO acceptance, and pickup schedules
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => goToTab('donations')}
                  className="text-xs font-semibold text-[#087F5B] hover:underline cursor-pointer"
                >
                  View All →
                </button>
              </div>

              <div className="divide-y divide-[#E5ECE8]">
                {myDonations.slice(0, 5).map((don) => (
                  <div
                    key={don.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F6F8F7]/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-num text-xs font-bold text-[#145A43]">
                          {don.code || don.id}
                        </span>
                        <SampleBadge show={don.isSample} />
                        <StatusTag status={don.status} />
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                            don.ngoAcceptanceStatus === 'Accepted'
                              ? 'bg-[#E8F5EE] text-[#145A43]'
                              : don.ngoAcceptanceStatus === 'Rejected'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          NGO: {don.ngoAcceptanceStatus}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#10241C] mt-1 truncate">
                        {don.items.map((i) => i.name).join(' + ')}
                      </p>
                      <p className="text-xs text-[#556960] mt-0.5">
                        <span className="font-mono-num font-semibold text-[#10241C]">
                          {don.totalKg} kg
                        </span>{' '}
                        · {don.estimatedPlates} plates · Deadline: {don.edibilityDeadline}
                      </p>
                    </div>
                    <div className="text-left sm:text-right shrink-0">
                      <p className="text-xs font-medium text-[#10241C]">
                        {don.matchedNgoName || 'Awaiting NGO match'}
                      </p>
                      <p className="text-[11px] text-[#556960]">
                        {don.runnerName ? `Runner: ${don.runnerName}` : 'No runner assigned yet'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Collection & Delivery Updates Panel */}
            <div className="lg:col-span-4 space-y-4">
              <div className="reserve-card rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#10241C]">
                    Collection &amp; Delivery Updates
                  </h2>
                  <button
                    type="button"
                    onClick={() => goToTab('tracking')}
                    className="text-xs font-semibold text-[#087F5B] hover:underline cursor-pointer"
                  >
                    Open Map
                  </button>
                </div>

                {donorDeliveries.slice(0, 3).map((del) => (
                  <div
                    key={del.id}
                    className="rounded-xl border border-[#E5ECE8] bg-[#F6F8F7] p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono-num text-xs font-bold text-[#145A43]">
                          {del.code || del.id}
                        </span>
                        <SampleBadge show={del.isSample} />
                      </div>
                      <span className="text-[11px] font-semibold text-[#087F5B] bg-[#E8F5EE] px-2 py-0.5 rounded-md">
                        {del.status}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-[#10241C]">{del.destinationName}</p>
                    <p className="text-[11px] text-[#556960]">
                      {del.runnerName || 'Awaiting partner'} ·{' '}
                      {del.status === 'Handed Over'
                        ? `Completed ${del.handedOverAt || ''}`
                        : `ETA ${del.estimatedArrivalMins} mins`}
                    </p>
                  </div>
                ))}

                <div className="pt-2 border-t border-[#E5ECE8] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => goToTab('sell')}
                    className="reserve-btn-secondary w-full text-xs py-2"
                  >
                    <Store className="w-3.5 h-3.5" />
                    Manage Discounted Food
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* CREATE DONATION (Clean 7-Section Form + Gemini AI) */}
      {activeTab === 'create' && (
        <form onSubmit={handleSubmitDonation} className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#10241C]">Create Donation</h1>
              <p className="text-sm text-[#556960]">
                Structured 7-step surplus food declaration with Gemini AI plate &amp; nutrition assistance
              </p>
            </div>
            <button
              type="button"
              onClick={handleAnalyzeWithGemini}
              disabled={aiAnalyzing}
              className="reserve-btn-secondary"
            >
              <Sparkles className="w-4 h-4 text-[#087F5B]" />
              {aiAnalyzing ? 'Analyzing with Gemini AI...' : 'AI Estimate Plates & Nutrition'}
            </button>
          </div>

          {aiNote && (
            <div className="rounded-xl border border-[#087F5B]/25 bg-[#E8F5EE] px-4 py-3 text-xs text-[#145A43] flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-[#087F5B] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">
                  {aiNote.source === 'gemini' ? 'Gemini AI Assistance' : 'Fallback Estimate'} (Review before publishing)
                </p>
                <p className="mt-0.5">{aiNote.text}</p>
              </div>
            </div>
          )}

          {/* Section 1: Organisation Information */}
          <FormSection number="1" title="Organisation Information" subtitle="Donor sector and kitchen identity">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Donor Sector
                </label>
                <select
                  value={donorSector}
                  onChange={(e) => setDonorSector(e.target.value as DonorSector)}
                  className="reserve-input"
                >
                  {SECTORS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Organisation / Venue Name
                </label>
                <input
                  type="text"
                  value={organisationName}
                  onChange={(e) => setOrganisationName(e.target.value)}
                  className="reserve-input"
                  required
                />
              </div>
            </div>
          </FormSection>

          {/* Section 2 & 3: Multiple Food Items + Quantity & Estimated Plates */}
          <FormSection
            number="2 & 3"
            title="Food Information, Quantity & Estimated Plates"
            subtitle="Add one or multiple food items in this single donation batch"
            action={
              <button
                type="button"
                onClick={handleAddBatchItem}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F5B] hover:text-[#145A43] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Food Item
              </button>
            }
          >
            <div className="space-y-3">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-[#E5ECE8] bg-[#F6F8F7] p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                >
                  <div className="md:col-span-4">
                    <label className="block text-[11px] font-semibold text-[#556960] mb-1">
                      Food Item #{idx + 1}
                    </label>
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) => handleUpdateItem(item.id, { name: e.target.value })}
                      placeholder="e.g. Vegetable Dum Biryani"
                      className="reserve-input"
                      required
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-[11px] font-semibold text-[#556960] mb-1">
                      Category
                    </label>
                    <select
                      value={item.category}
                      onChange={(e) =>
                        handleUpdateItem(item.id, {
                          category: e.target.value as FoodBatchItem['category'],
                        })
                      }
                      className="reserve-input"
                    >
                      {FOOD_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#556960] mb-1">
                      Weight (kg)
                    </label>
                    <input
                      type="number"
                      min={1}
                      step="0.5"
                      value={item.quantityKg}
                      onChange={(e) => {
                        const kg = Number(e.target.value) || 0;
                        handleUpdateItem(item.id, {
                          quantityKg: kg,
                          estimatedPlates: Math.max(1, Math.round(kg * 4)),
                        });
                      }}
                      className="reserve-input font-mono-num"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-semibold text-[#556960] mb-1">
                      Est. Plates
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={item.estimatedPlates}
                      onChange={(e) =>
                        handleUpdateItem(item.id, {
                          estimatedPlates: Number(e.target.value) || 1,
                        })
                      }
                      className="reserve-input font-mono-num"
                    />
                  </div>
                  <div className="md:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.id)}
                      disabled={items.length <= 1}
                      className="p-2.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
                      aria-label="Remove food item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="md:col-span-4">
                    <label className="block text-[11px] font-semibold text-[#556960] mb-1">
                      Holding Temperature
                    </label>
                    <select
                      value={item.storageTemp}
                      onChange={(e) =>
                        handleUpdateItem(item.id, {
                          storageTemp: e.target.value as FoodBatchItem['storageTemp'],
                        })
                      }
                      className="reserve-input"
                    >
                      {STORAGE_TEMPS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                Packaging &amp; Food Details
              </label>
              <textarea
                rows={2}
                value={foodDetails}
                onChange={(e) => setFoodDetails(e.target.value)}
                className="reserve-input"
                placeholder="Describe container type, sealing, and serving instructions..."
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-6 rounded-xl bg-[#E8F5EE] px-4 py-3 text-xs text-[#145A43]">
              <span>
                Total Batch Weight:{' '}
                <strong className="font-mono-num text-sm">{totalFormKg} kg</strong>
              </span>
              <span>
                Total Estimated Plates:{' '}
                <strong className="font-mono-num text-sm">{totalFormPlates} plates</strong>
              </span>
            </div>
          </FormSection>

          {/* Section 4: Preparation, Edibility & Nutritional Information */}
          <FormSection
            number="4"
            title="Preparation, Edibility & Nutritional Information"
            subtitle="Ensure safe consumption window and clear dietary labels for NGO recipients"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Preparation Time
                </label>
                <input
                  type="text"
                  value={preparedAt}
                  onChange={(e) => setPreparedAt(e.target.value)}
                  className="reserve-input"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Edibility Deadline
                </label>
                <input
                  type="text"
                  value={edibilityDeadline}
                  onChange={(e) => setEdibilityDeadline(e.target.value)}
                  className="reserve-input"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Safe Window Remaining (hrs)
                </label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  step="0.5"
                  value={edibilityHoursLeft}
                  onChange={(e) => setEdibilityHoursLeft(Number(e.target.value) || 4)}
                  className="reserve-input font-mono-num"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
              <div>
                <label className="block text-[11px] font-semibold text-[#556960] mb-1">
                  Calories / Plate
                </label>
                <input
                  type="number"
                  value={nutrition.caloriesPerPlate}
                  onChange={(e) =>
                    setNutrition((n) => ({ ...n, caloriesPerPlate: Number(e.target.value) || 0 }))
                  }
                  className="reserve-input font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#556960] mb-1">
                  Protein (g)
                </label>
                <input
                  type="number"
                  value={nutrition.proteinGrams}
                  onChange={(e) =>
                    setNutrition((n) => ({ ...n, proteinGrams: Number(e.target.value) || 0 }))
                  }
                  className="reserve-input font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#556960] mb-1">
                  Carbs (g)
                </label>
                <input
                  type="number"
                  value={nutrition.carbsGrams}
                  onChange={(e) =>
                    setNutrition((n) => ({ ...n, carbsGrams: Number(e.target.value) || 0 }))
                  }
                  className="reserve-input font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#556960] mb-1">
                  Fat (g)
                </label>
                <input
                  type="number"
                  value={nutrition.fatGrams}
                  onChange={(e) =>
                    setNutrition((n) => ({ ...n, fatGrams: Number(e.target.value) || 0 }))
                  }
                  className="reserve-input font-mono-num"
                />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Dietary Tags
                </label>
                <div className="flex flex-wrap gap-2">
                  {DIETARY_OPTIONS.map((tag) => {
                    const selected = nutrition.dietaryTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setNutrition((prev) => ({
                            ...prev,
                            dietaryTags: selected
                              ? prev.dietaryTags.filter((t) => t !== tag)
                              : [...prev.dietaryTags, tag],
                          }))
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#087F5B] text-white border-[#087F5B]'
                            : 'bg-white text-[#556960] border-[#D8E3DD] hover:border-[#087F5B]'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Allergens (comma-separated)
                </label>
                <input
                  type="text"
                  value={allergenInput}
                  onChange={(e) => setAllergenInput(e.target.value)}
                  placeholder="Dairy, Gluten, Nuts..."
                  className="reserve-input"
                />
              </div>
            </div>
          </FormSection>

          {/* Section 5: Food Images */}
          <FormSection
            number="5"
            title="Food Images"
            subtitle="Upload a clear photo of the packed food containers (stored in Supabase Storage)"
          >
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-[#087F5B]/40 bg-[#E8F5EE]/50 text-xs font-semibold text-[#145A43] hover:bg-[#E8F5EE] cursor-pointer">
                <ImagePlus className="w-4 h-4 text-[#087F5B]" />
                {uploadingPhoto ? 'Uploading photo...' : 'Upload Food Photo (JPG/PNG/WebP)'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleUploadDonationImage}
                  className="hidden"
                />
              </label>
              {donationImageUrl && (
                <div className="flex items-center gap-3">
                  <img
                    src={donationImageUrl}
                    alt="Uploaded food batch"
                    className="w-16 h-12 rounded-lg object-cover border border-[#E5ECE8]"
                  />
                  <span className="text-xs font-medium text-[#087F5B]">Photo attached</span>
                </div>
              )}
            </div>
          </FormSection>

          {/* Section 6: Pickup Location & Nearby NGO Selection */}
          <FormSection
            number="6"
            title="Pickup Location & Nearby NGOs"
            subtitle="Verify address or browser GPS coordinates for accurate Google Maps dispatch"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-[#10241C]">Pickup Address</label>
                  <button
                    type="button"
                    onClick={handleCapturePickupGps}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F5B] hover:underline cursor-pointer"
                  >
                    <LocateFixed className="w-3.5 h-3.5" />
                    Use Browser GPS
                  </button>
                </div>
                <input
                  type="text"
                  value={pickupLocation}
                  onChange={(e) => setPickupLocation(e.target.value)}
                  className="reserve-input"
                  required
                />
                {pickupLat != null && pickupLng != null && (
                  <p className="text-[11px] font-mono-num text-[#556960] mt-1">
                    GPS: {formatCoords(pickupLat, pickupLng)}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Preferred Nearby NGO (Optional Direct Match)
                </label>
                <select
                  value={matchedNgoId}
                  onChange={(e) => setMatchedNgoId(e.target.value)}
                  className="reserve-input"
                >
                  <option value="">Open to all nearby NGOs</option>
                  {ngos.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name} ({n.distanceKm} km · {n.needLevel})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <ReServeGoogleMap
              markers={networkMarkers}
              heightClass="h-[260px]"
              showPlaceSearch
              onPlacePicked={(picked) => {
                setPickupLocation(picked.address);
                setPickupLat(picked.lat);
                setPickupLng(picked.lng);
              }}
            />
          </FormSection>

          {/* Section 7: Donation Confirmation */}
          <FormSection
            number="7"
            title="Donation Confirmation"
            subtitle="Review your declaration before notifying nearby NGOs"
          >
            <div className="rounded-xl bg-[#F6F8F7] border border-[#E5ECE8] p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <p className="text-[#556960]">Organisation</p>
                <p className="font-semibold text-[#10241C] mt-0.5">{organisationName}</p>
                <p className="text-[#556960]">{donorSector}</p>
              </div>
              <div>
                <p className="text-[#556960]">Total Food Batch</p>
                <p className="font-mono-num font-bold text-[#145A43] mt-0.5">
                  {totalFormKg} kg · {totalFormPlates} plates
                </p>
                <p className="text-[#556960]">{items.length} item(s)</p>
              </div>
              <div>
                <p className="text-[#556960]">Safety Deadline</p>
                <p className="font-semibold text-[#10241C] mt-0.5">{edibilityDeadline}</p>
                <p className="text-[#556960]">{pickupLocation}</p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => goToTab('overview')}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-[#556960] hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button type="submit" disabled={submittingDonation} className="reserve-btn-primary">
                <CheckCircle2 className="w-4 h-4" />
                {submittingDonation ? 'Publishing...' : 'Confirm & Publish Donation'}
              </button>
            </div>
          </FormSection>
        </form>
      )}

      {/* MY DONATIONS TAB */}
      {activeTab === 'donations' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#10241C]">My Donations</h1>
              <p className="text-sm text-[#556960]">
                Track every surplus food batch, NGO acceptance status, and delivery handover
              </p>
            </div>
            <button type="button" onClick={() => goToTab('create')} className="reserve-btn-primary">
              <PlusCircle className="w-4 h-4" />
              New Donation
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {(['All', 'Listed', 'NGO Accepted', 'In Transit', 'Completed'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#087F5B] text-white border-[#087F5B]'
                    : 'bg-white text-[#556960] border-[#E5ECE8] hover:border-[#087F5B]/50'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4">
            {myDonations.map((don) => (
              <div key={don.id} className="reserve-card rounded-2xl p-5 flex flex-col lg:flex-row gap-5">
                {don.imageUrl && (
                  <img
                    src={don.imageUrl}
                    alt={don.items[0]?.name || 'Donation'}
                    className="w-full lg:w-44 h-36 rounded-xl object-cover border border-[#E5ECE8] shrink-0"
                  />
                )}
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num text-xs font-bold text-[#145A43]">
                        {don.code || don.id}
                      </span>
                      <SampleBadge show={don.isSample} />
                      <StatusTag status={don.status} />
                      <span className="text-xs font-medium text-[#556960]">{don.donorSector}</span>
                    </div>
                    <span className="text-xs font-mono-num text-[#556960] flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#087F5B]" />
                      {don.edibilityDeadline}
                    </span>
                  </div>

                  <h3 className="font-display text-base font-bold text-[#10241C]">
                    {don.items.map((i) => `${i.name} (${i.quantityKg} kg)`).join(' · ')}
                  </h3>
                  <p className="text-xs text-[#556960]">{don.foodDetails}</p>

                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#10241C]">
                    <span className="font-mono-num font-semibold">
                      {don.totalKg} kg · {don.estimatedPlates} plates
                    </span>
                    <span>
                      {don.nutrition.caloriesPerPlate} kcal · {don.nutrition.proteinGrams}g protein
                    </span>
                    <span className="text-[#556960]">{don.pickupLocation}</span>
                  </div>

                  {don.conditionFeedback && (
                    <div className="mt-2 rounded-xl bg-[#E8F5EE] px-3.5 py-2 text-xs text-[#145A43]">
                      <strong>NGO Feedback ({don.conditionFeedback.ratedByNgo}):</strong>{' '}
                      {don.conditionFeedback.notes} ({don.conditionFeedback.freshnessScore}/5)
                    </div>
                  )}
                </div>

                <div className="lg:w-56 shrink-0 flex flex-col justify-between gap-3 border-t lg:border-t-0 lg:border-l border-[#E5ECE8] pt-3 lg:pt-0 lg:pl-4">
                  <div className="text-xs space-y-1">
                    <p className="text-[#556960]">NGO Acceptance</p>
                    <p className="font-semibold text-[#10241C]">
                      {don.matchedNgoName || 'Pending NGO Acceptance'}
                    </p>
                    {don.runnerName && (
                      <p className="text-[#556960]">Runner: {don.runnerName}</p>
                    )}
                  </div>

                  {don.status === 'Listed' && ngos[0] && (
                    <button
                      type="button"
                      onClick={() => void matchDonationToNgo(don.id, ngos[0].id)}
                      className="reserve-btn-secondary text-xs py-2"
                    >
                      Notify {ngos[0].name}
                    </button>
                  )}
                  {don.deliveryId && (
                    <button
                      type="button"
                      onClick={() => goToTab('tracking')}
                      className="reserve-btn-primary text-xs py-2"
                    >
                      Track Delivery
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SELL FOOD TAB (Separate Organized Page) */}
      {activeTab === 'sell' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#10241C]">Sell Surplus Food</h1>
            <p className="text-sm text-[#556960]">
              Publish discounted surplus meals directly to the Buyer Marketplace
            </p>
          </div>

          <form onSubmit={handleSubmitSellFood} className="reserve-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-[#10241C]">
              Create Discounted Food Listing
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Meal / Box Title
                </label>
                <input
                  type="text"
                  value={sellTitle}
                  onChange={(e) => setSellTitle(e.target.value)}
                  placeholder="e.g. Evening Chef’s Biryani & Raita Rescue Box"
                  className="reserve-input"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Category
                </label>
                <select
                  value={sellCategory}
                  onChange={(e) => setSellCategory(e.target.value as SellFoodListing['category'])}
                  className="reserve-input"
                >
                  <option value="Dinner Meals">Dinner Meals</option>
                  <option value="Mystery Box">Mystery Box</option>
                  <option value="Bakery">Bakery</option>
                  <option value="Late-Night Special">Late-Night Special</option>
                  <option value="Healthy Bowls">Healthy Bowls</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Original Price (₹)
                </label>
                <input
                  type="number"
                  min={20}
                  value={sellOriginalPrice}
                  onChange={(e) => setSellOriginalPrice(e.target.value)}
                  className="reserve-input font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Discounted Price (₹)
                </label>
                <input
                  type="number"
                  min={10}
                  value={sellDiscountedPrice}
                  onChange={(e) => setSellDiscountedPrice(e.target.value)}
                  className="reserve-input font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Available Quantity
                </label>
                <input
                  type="number"
                  min={1}
                  value={sellQty}
                  onChange={(e) => setSellQty(e.target.value)}
                  className="reserve-input font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Availability Deadline
                </label>
                <input
                  type="text"
                  value={sellDeadline}
                  onChange={(e) => setSellDeadline(e.target.value)}
                  className="reserve-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Pickup Window
                </label>
                <input
                  type="text"
                  value={sellPickupWindow}
                  onChange={(e) => setSellPickupWindow(e.target.value)}
                  className="reserve-input"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Dietary Label
                </label>
                <select
                  value={sellDietary}
                  onChange={(e) => setSellDietary(e.target.value as SellFoodListing['dietaryLabel'])}
                  className="reserve-input"
                >
                  <option value="Veg">Veg</option>
                  <option value="Vegan">Vegan</option>
                  <option value="Non-Veg">Non-Veg</option>
                </select>
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-[#10241C] mb-1.5">
                  Description
                </label>
                <input
                  type="text"
                  value={sellDesc}
                  onChange={(e) => setSellDesc(e.target.value)}
                  placeholder="Describe portions, contents, and freshness..."
                  className="reserve-input"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#10241C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={sellLateNight}
                  onChange={(e) => setSellLateNight(e.target.checked)}
                  className="rounded accent-[#087F5B]"
                />
                Feature in Late-Night Offers (counts toward Buyer 15-order milestone)
              </label>
              <button type="submit" disabled={submittingSell} className="reserve-btn-primary">
                <Store className="w-4 h-4" />
                {submittingSell ? 'Publishing...' : 'Publish to Buyer Marketplace'}
              </button>
            </div>
          </form>

          {/* Active Discounted Listings */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {sellListings.map((item) => {
              const discountPct = Math.round(
                ((item.originalPrice - item.discountedPrice) / Math.max(1, item.originalPrice)) * 100,
              );
              const imgSrc = item.imageUrl || FOOD_PHOTO_BY_THEME[item.visualTheme];
              return (
                <div key={item.id} className="reserve-card rounded-2xl overflow-hidden flex flex-col">
                  <div className="relative h-44 bg-[#F6F8F7]">
                    <img src={imgSrc} alt={item.title} className="w-full h-full object-cover" />
                    <span className="absolute top-3 left-3 bg-[#145A43] text-white text-xs font-mono-num font-bold px-2.5 py-1 rounded-lg">
                      {discountPct}% OFF
                    </span>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#087F5B]">
                          {item.category} · {item.dietaryLabel}
                        </p>
                        <SampleBadge show={item.isSample} />
                      </div>
                      <h3 className="font-display text-sm font-bold text-[#10241C] mt-1">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[#556960] mt-1 line-clamp-2">{item.description}</p>
                    </div>
                    <div className="pt-3 border-t border-[#E5ECE8] flex items-center justify-between">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono-num text-base font-bold text-[#145A43]">
                          ₹{item.discountedPrice}
                        </span>
                        <span className="font-mono-num text-xs text-slate-400 line-through">
                          ₹{item.originalPrice}
                        </span>
                      </div>
                      <span className="text-xs font-mono-num font-semibold text-[#556960]">
                        {item.availableQuantity} left · {item.availabilityDeadline}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* BUYER ORDERS TAB */}
      {activeTab === 'orders' && (
        <div className="space-y-5">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#10241C]">Buyer Orders</h1>
            <p className="text-sm text-[#556960]">
              Confirm and fulfill incoming discounted food orders from customers
            </p>
          </div>

          <div className="space-y-4">
            {orders.map((order) => {
              const nextStatus = ORDER_NEXT_STATUS[order.status];
              return (
                <div
                  key={order.id}
                  className="reserve-card rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num text-xs font-bold text-[#145A43]">
                        {order.code || order.id}
                      </span>
                      <SampleBadge show={order.isSample} />
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-[#E8F5EE] text-[#145A43]">
                        {order.status}
                      </span>
                      <span className="text-xs text-[#556960]">{order.createdAt}</span>
                    </div>
                    <p className="text-sm font-bold text-[#10241C]">
                      {order.buyerName} · {order.items.map((i) => `${i.quantity}x ${i.title}`).join(', ')}
                    </p>
                    <p className="text-xs text-[#556960]">
                      Deliver to: {order.buyerLocation} · Total:{' '}
                      <strong className="font-mono-num text-[#10241C]">₹{order.totalAmount}</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {nextStatus ? (
                      <button
                        type="button"
                        onClick={() => void updateOrderStatus(order.id, nextStatus)}
                        className="reserve-btn-primary text-xs py-2"
                      >
                        Mark as {nextStatus}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F5B]">
                        <CheckCircle2 className="w-4 h-4" />
                        Delivered
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* DELIVERY TRACKING TAB (Real Google Map of Nearby NGOs & Delivery Partners) */}
      {activeTab === 'tracking' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#10241C]">
              Delivery Tracking &amp; Nearby NGOs
            </h1>
            <p className="text-sm text-[#556960]">
              Live Google Maps view of nearby NGO kitchens, active pickup routes, and verified runner locations
            </p>
          </div>

          <div className="reserve-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-[#10241C]">
                  Nearby NGOs &amp; Delivery Network Map
                </h2>
                <p className="text-xs text-[#556960]">
                  Click any pin for distance, meal demand, and direct Google Maps navigation
                </p>
              </div>
              <span className="text-xs font-mono-num font-semibold text-[#145A43] bg-[#E8F5EE] px-3 py-1 rounded-lg">
                {ngos.length} Verified NGOs
              </span>
            </div>

            <ReServeGoogleMap markers={networkMarkers} heightClass="h-[360px]" />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
              {ngos.map((ngo) => (
                <div
                  key={ngo.id}
                  className="rounded-xl border border-[#E5ECE8] bg-[#F6F8F7] p-3 flex flex-col justify-between gap-2"
                >
                  <div>
                    <p className="text-xs font-bold text-[#10241C]">{ngo.name}</p>
                    <p className="text-[11px] text-[#556960] mt-0.5 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#087F5B] shrink-0" />
                      {ngo.distanceKm} km · {ngo.requiredPlates} plates needed
                    </p>
                  </div>
                  <a
                    href={buildGoogleMapsDirectionsUrl(ngo.location, ngo.latitude, ngo.longitude)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#087F5B] hover:underline"
                  >
                    Open in Google Maps
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              ))}
            </div>
          </div>

          {/* Active Donation Route Trackers */}
          <div className="space-y-4">
            {donorDeliveries.map((del) => (
              <RouteTrackerMap key={del.id} delivery={del} />
            ))}
          </div>
        </div>
      )}

      {/* REWARDS & FEEDBACK TAB */}
      {activeTab === 'rewards' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#10241C]">
              Rewards &amp; NGO Feedback
            </h1>
            <p className="text-sm text-[#556960]">
              Star points earned from verified donations, reputation rating, and NGO reviews
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="reserve-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#087F5B]">
                    Donor Star Points
                  </p>
                  <p className="font-mono-num text-3xl font-bold text-[#10241C] mt-1">
                    {starPoints.toLocaleString()} pts
                  </p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-[#E8F5EE] text-[#087F5B] flex items-center justify-center">
                  <Award className="w-6 h-6" />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-[#556960]">Next milestone: {nextMilestone.toLocaleString()} pts</span>
                  <span className="font-mono-num font-bold text-[#145A43]">{milestonePct}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-[#E8F5EE] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#087F5B]"
                    style={{ width: `${milestonePct}%` }}
                  />
                </div>
              </div>
              <p className="text-xs text-[#556960]">
                Earn 1.5 Star Points per verified rescued plate. Milestones unlock priority partner badges and zero-fee rescue pickups.
              </p>
            </div>

            <div className="reserve-card rounded-2xl p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#087F5B]">
                    Donor Reputation Rating
                  </p>
                  <p className="font-mono-num text-3xl font-bold text-[#10241C] mt-1">
                    {donorRating.toFixed(1)} / 5.0
                  </p>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-[#E8F5EE] text-[#087F5B] flex items-center justify-center">
                  <Star className="w-6 h-6 fill-[#087F5B]" />
                </div>
              </div>
              <p className="text-xs text-[#556960] mt-4">
                Rated directly by verified NGO kitchen leads on freshness, packaging integrity, and temperature safety.
              </p>
            </div>
          </div>

          <div className="reserve-card rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-[#10241C]">Verified NGO Feedback</h2>
            <div className="divide-y divide-[#E5ECE8]">
              {ratings.map((r) => (
                <div key={r.id} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-[#10241C]">{r.fromName}</p>
                      <SampleBadge show={r.isSample} />
                    </div>
                    <span className="text-xs font-mono-num font-bold text-[#145A43] bg-[#E8F5EE] px-2.5 py-0.5 rounded-md">
                      {r.score.toFixed(1)} / 5 · {r.foodCondition || 'Fresh'}
                    </span>
                  </div>
                  <p className="text-xs text-[#556960] leading-relaxed">{r.comment}</p>
                  <p className="text-[11px] text-slate-400">{r.date}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PROFILE TAB */}
      {activeTab === 'profile' && <RoleProfileSection />}
    </div>
  );
}

function SummaryCard({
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

function FormSection({
  number,
  title,
  subtitle,
  action,
  children,
}: {
  number: string;
  title: string;
  subtitle: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="reserve-card rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5ECE8]">
        <div className="flex items-center gap-3">
          <span className="min-w-[28px] h-7 px-2 rounded-lg bg-[#E8F5EE] text-[#145A43] font-mono-num text-xs font-bold flex items-center justify-center">
            {number}
          </span>
          <div>
            <h2 className="font-display text-base font-bold text-[#10241C]">{title}</h2>
            <p className="text-xs text-[#556960]">{subtitle}</p>
          </div>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

function StatusTag({ status }: { status: string }) {
  const cls =
    status === 'Completed' || status === 'Delivered'
      ? 'bg-[#E8F5EE] text-[#145A43]'
      : status === 'In Transit' || status === 'Collected'
        ? 'bg-[#087F5B] text-white'
        : status === 'NGO Rejected'
          ? 'bg-rose-50 text-rose-700'
          : 'bg-slate-100 text-slate-700';

  return <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-md ${cls}`}>{status}</span>;
}
