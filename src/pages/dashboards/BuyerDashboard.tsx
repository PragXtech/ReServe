import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Gift,
  LocateFixed,
  MapPin,
  Minus,
  Moon,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Star,
  Store,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { ReServeGoogleMap, type ReServeMapMarker } from '../../components/maps/ReServeGoogleMap';
import { RoleProfileSection } from '../../components/shared/RoleProfileSection';
import { SampleBadge } from '../../components/shared/SampleBadge';
import { useReServe } from '../../context/ReServeContext';
import { FOOD_PHOTO_BY_THEME } from '../../data/demoData';
import {
  buildGoogleMapsDirectionsUrl,
  formatCoords,
  requestBrowserLocation,
} from '../../lib/location';
import type { SellFoodListing } from '../../types/reserve';

type BuyerTab =
  | 'home'
  | 'explore'
  | 'restaurants'
  | 'offers'
  | 'cart'
  | 'orders'
  | 'tracking'
  | 'rewards'
  | 'profile';

const CATEGORIES: Array<'All' | SellFoodListing['category']> = [
  'All',
  'Dinner Meals',
  'Mystery Box',
  'Bakery',
  'Late-Night Special',
  'Healthy Bowls',
];

export function BuyerDashboard() {
  const {
    currentUser,
    sellListings,
    cart,
    orders,
    globalSearch,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    placeBuyerOrder,
    showToast,
  } = useReServe();

  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = (searchParams.get('tab') as BuyerTab) || 'home';
  const goToTab = (tab: BuyerTab) => setSearchParams({ tab });

  const [localSearch, setLocalSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | SellFoodListing['category']>('All');
  const [dietFilter, setDietFilter] = useState<'All' | 'Veg' | 'Vegan' | 'Non-Veg'>('All');
  const [sortBy, setSortBy] = useState<'discount' | 'price' | 'distance'>('discount');
  const [buyerLocation, setBuyerLocation] = useState(
    currentUser?.location || 'Koramangala 6th Block, Bengaluru',
  );
  const [buyerLat, setBuyerLat] = useState<number | null>(currentUser?.latitude ?? 12.9388);
  const [buyerLng, setBuyerLng] = useState<number | null>(currentUser?.longitude ?? 77.6214);
  const [locating, setLocating] = useState(false);
  const [detailListing, setDetailListing] = useState<SellFoodListing | null>(null);
  const [placingOrder, setPlacingOrder] = useState(false);

  const computedLateNightOrders = useMemo(
    () => orders.filter((o) => o.isLateNightOrder).length,
    [orders],
  );
  const lateNightCount = Math.max(computedLateNightOrders, currentUser?.lateNightOrdersCount ?? 0);
  const freeDeliveryUnlocked = Boolean(currentUser?.freeDeliveryUnlocked) || lateNightCount >= 15;
  const remainingForFreeDelivery = Math.max(0, 15 - lateNightCount);

  const combinedQuery = (localSearch || globalSearch).trim().toLowerCase();

  const filteredListings = useMemo(() => {
    const list = sellListings.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (dietFilter !== 'All' && item.dietaryLabel !== dietFilter) return false;
      if (!combinedQuery) return true;
      return (
        item.title.toLowerCase().includes(combinedQuery) ||
        item.restaurantName.toLowerCase().includes(combinedQuery) ||
        item.category.toLowerCase().includes(combinedQuery) ||
        item.restaurantLocation.toLowerCase().includes(combinedQuery)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price') return a.discountedPrice - b.discountedPrice;
      if (sortBy === 'distance') return a.distanceKm - b.distanceKm;
      const discA = (a.originalPrice - a.discountedPrice) / Math.max(1, a.originalPrice);
      const discB = (b.originalPrice - b.discountedPrice) / Math.max(1, b.originalPrice);
      return discB - discA;
    });
  }, [sellListings, selectedCategory, dietFilter, combinedQuery, sortBy]);

  const lateNightListings = useMemo(
    () => sellListings.filter((s) => s.isLateNightOffer),
    [sellListings],
  );

  // Deduplicated Nearby Restaurants from active listings
  const nearbyRestaurants = useMemo(() => {
    const byName: Record<
      string,
      {
        id: string;
        name: string;
        location: string;
        lat: number | null;
        lng: number | null;
        rating: number;
        distanceKm: number;
        dealsCount: number;
        bestDiscountPct: number;
      }
    > = {};
    sellListings.forEach((s) => {
      const disc = Math.round(((s.originalPrice - s.discountedPrice) / Math.max(1, s.originalPrice)) * 100);
      if (!byName[s.restaurantName]) {
        byName[s.restaurantName] = {
          id: s.donorId || s.id,
          name: s.restaurantName,
          location: s.restaurantLocation,
          lat: s.latitude ?? null,
          lng: s.longitude ?? null,
          rating: s.restaurantRating,
          distanceKm: s.distanceKm,
          dealsCount: 1,
          bestDiscountPct: disc,
        };
      } else {
        byName[s.restaurantName].dealsCount += 1;
        byName[s.restaurantName].bestDiscountPct = Math.max(
          byName[s.restaurantName].bestDiscountPct,
          disc,
        );
      }
    });
    return Object.values(byName).sort((a, b) => a.distanceKm - b.distanceKm);
  }, [sellListings]);

  const restaurantMarkers = useMemo<ReServeMapMarker[]>(() => {
    const markers: ReServeMapMarker[] = [];
    if (buyerLat != null && buyerLng != null) {
      markers.push({
        id: 'buyer-home',
        title: 'Your Delivery Location',
        subtitle: buyerLocation,
        address: buyerLocation,
        lat: buyerLat,
        lng: buyerLng,
        category: 'user',
        badge: 'You',
      });
    }
    nearbyRestaurants.forEach((r) => {
      if (r.lat != null && r.lng != null) {
        markers.push({
          id: `rest-${r.name}`,
          title: r.name,
          subtitle: `${r.dealsCount} active deal(s) · Up to ${r.bestDiscountPct}% off`,
          address: r.location,
          lat: r.lat,
          lng: r.lng,
          category: 'restaurant',
          badge: `${r.rating.toFixed(1)} ★`,
          meta: `${r.distanceKm} km`,
        });
      }
    });
    return markers;
  }, [buyerLat, buyerLng, buyerLocation, nearbyRestaurants]);

  const cartSubtotal = cart.reduce((s, item) => s + item.listing.discountedPrice * item.quantity, 0);
  const cartOriginalTotal = cart.reduce(
    (s, item) => s + item.listing.originalPrice * item.quantity,
    0,
  );
  const cartSavings = Math.max(0, cartOriginalTotal - cartSubtotal);
  const deliveryFee = cart.length === 0 ? 0 : freeDeliveryUnlocked ? 0 : 35;
  const grandTotal = cartSubtotal + deliveryFee;

  const activeOrder = orders.find((o) => o.status !== 'Delivered') || orders[0] || null;

  const handleUseGps = async () => {
    setLocating(true);
    const res = await requestBrowserLocation();
    setLocating(false);
    if (!res.ok || res.latitude == null || res.longitude == null) {
      showToast(res.error || 'Could not detect browser location.', 'warning');
      return;
    }
    setBuyerLat(res.latitude);
    setBuyerLng(res.longitude);
    showToast(`GPS coordinates updated: ${formatCoords(res.latitude, res.longitude)}`, 'info');
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setPlacingOrder(true);
    const created = await placeBuyerOrder(buyerLocation.trim() || 'Koramangala, Bengaluru', {
      latitude: buyerLat,
      longitude: buyerLng,
    });
    setPlacingOrder(false);
    if (created) {
      goToTab('tracking');
    }
  };

  return (
    <div className="space-y-6">
      {/* HOME MARKETPLACE TAB */}
      {activeTab === 'home' && (
        <>
          {/* Search + Location Selector Bar */}
          <div className="reserve-card rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#087F5B]">
                  ReServe Marketplace
                </p>
                <h1 className="font-display text-2xl font-bold text-[#10241C] mt-0.5">
                  Fresh Surplus Meals at Up to 65% Off
                </h1>
              </div>

              {/* Location Selector */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-2 bg-[#F6F8F7] border border-[#E5ECE8] rounded-xl px-3 py-2 text-xs">
                  <MapPin className="w-4 h-4 text-[#087F5B] shrink-0" />
                  <input
                    type="text"
                    value={buyerLocation}
                    onChange={(e) => setBuyerLocation(e.target.value)}
                    aria-label="Delivery location"
                    className="bg-transparent text-[#10241C] font-medium focus:outline-none w-52 sm:w-64"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleUseGps}
                  disabled={locating}
                  className="reserve-btn-secondary text-xs py-2 px-3 whitespace-nowrap"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  {locating ? 'Locating...' : 'GPS'}
                </button>
              </div>
            </div>

            {/* Search + Category Pills */}
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                  placeholder="Search biryani, bakery bags, mystery boxes, or nearby restaurants..."
                  className="reserve-input pl-10"
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border whitespace-nowrap transition-colors cursor-pointer ${
                      selectedCategory === cat
                        ? 'bg-[#087F5B] text-white border-[#087F5B]'
                        : 'bg-white text-[#556960] border-[#E5ECE8] hover:border-[#087F5B]/40'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Slim Milestone Progress Strip */}
          <div className="rounded-2xl bg-[#E8F5EE] border border-[#087F5B]/20 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Gift className="w-5 h-5 text-[#087F5B] shrink-0" />
              <p className="text-xs sm:text-sm text-[#145A43]">
                {freeDeliveryUnlocked ? (
                  <strong>Free Delivery Unlocked!</strong>
                ) : (
                  <>
                    <strong className="font-mono-num">{lateNightCount}/15</strong> late-night
                    rescue orders completed — place{' '}
                    <strong className="font-mono-num">{remainingForFreeDelivery} more</strong> to
                    unlock Free Delivery.
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => goToTab('offers')}
              className="text-xs font-semibold text-[#087F5B] hover:underline whitespace-nowrap cursor-pointer"
            >
              Browse Late-Night Deals →
            </button>
          </div>

          {/* Nearby Restaurants Strip */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#10241C]">Nearby Restaurants</h2>
              <button
                type="button"
                onClick={() => goToTab('restaurants')}
                className="text-xs font-semibold text-[#087F5B] hover:underline cursor-pointer"
              >
                View on Google Maps →
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {nearbyRestaurants.slice(0, 4).map((rest) => (
                <div
                  key={rest.name}
                  className="reserve-card reserve-card-hover rounded-2xl p-4 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono-num font-bold text-[#145A43] bg-[#E8F5EE] px-2 py-0.5 rounded-md">
                        Up to {rest.bestDiscountPct}% OFF
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-mono-num font-semibold text-[#10241C]">
                        <Star className="w-3.5 h-3.5 fill-[#087F5B] text-[#087F5B]" />
                        {rest.rating.toFixed(1)}
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-bold text-[#10241C] mt-2">
                      {rest.name}
                    </h3>
                    <p className="text-xs text-[#556960] mt-0.5 truncate">{rest.location}</p>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-[#E5ECE8]">
                    <span className="font-mono-num text-[#556960]">{rest.distanceKm} km away</span>
                    <a
                      href={buildGoogleMapsDirectionsUrl(rest.location, rest.lat, rest.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#087F5B] hover:underline"
                    >
                      Directions
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Discounted Food Offers & Recommended Listings */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-[#10241C]">
                  Discounted Food Offers &amp; Recommended
                </h2>
                <p className="text-xs text-[#556960]">
                  Freshly prepared restaurant surplus available before tonight’s closing window
                </p>
              </div>
              <button
                type="button"
                onClick={() => goToTab('explore')}
                className="text-xs font-semibold text-[#087F5B] hover:underline cursor-pointer"
              >
                Explore All →
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredListings.map((item) => (
                <MarketplaceFoodCard
                  key={item.id}
                  item={item}
                  onViewDetails={() => setDetailListing(item)}
                  onAddToCart={() => addToCart(item)}
                />
              ))}
            </div>
          </section>

          {/* Late-Night Deals Section */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Moon className="w-4 h-4 text-[#087F5B]" />
                <h2 className="font-display text-lg font-bold text-[#10241C]">Late-Night Deals</h2>
              </div>
              <span className="text-xs text-[#556960]">Counts toward Free Delivery reward</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {lateNightListings.slice(0, 3).map((item) => (
                <MarketplaceFoodCard
                  key={item.id}
                  item={item}
                  onViewDetails={() => setDetailListing(item)}
                  onAddToCart={() => addToCart(item)}
                />
              ))}
            </div>
          </section>
        </>
      )}

      {/* EXPLORE FOOD TAB */}
      {activeTab === 'explore' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#10241C]">Explore Food</h1>
              <p className="text-sm text-[#556960]">
                Filter surplus meals by category, dietary preference, price, or discount
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={dietFilter}
                onChange={(e) => setDietFilter(e.target.value as typeof dietFilter)}
                className="reserve-input w-auto text-xs py-2"
              >
                <option value="All">All Dietary</option>
                <option value="Veg">Veg</option>
                <option value="Vegan">Vegan</option>
                <option value="Non-Veg">Non-Veg</option>
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="reserve-input w-auto text-xs py-2"
              >
                <option value="discount">Highest Discount</option>
                <option value="price">Lowest Price</option>
                <option value="distance">Nearest First</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#087F5B] text-white border-[#087F5B]'
                    : 'bg-white text-[#556960] border-[#E5ECE8]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredListings.map((item) => (
              <MarketplaceFoodCard
                key={item.id}
                item={item}
                onViewDetails={() => setDetailListing(item)}
                onAddToCart={() => addToCart(item)}
              />
            ))}
          </div>
        </div>
      )}

      {/* NEARBY RESTAURANTS TAB (Real Google Map) */}
      {activeTab === 'restaurants' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#10241C]">
              Nearby Restaurants &amp; Food Sellers
            </h1>
            <p className="text-sm text-[#556960]">
              Interactive Google Maps view of partner kitchens offering surplus meals nearby
            </p>
          </div>

          <div className="reserve-card rounded-2xl p-5 space-y-4">
            <ReServeGoogleMap
              markers={restaurantMarkers}
              heightClass="h-[390px]"
              showPlaceSearch
              onPlacePicked={(picked) => {
                setBuyerLocation(picked.address);
                setBuyerLat(picked.lat);
                setBuyerLng(picked.lng);
              }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {nearbyRestaurants.map((rest) => (
              <div
                key={rest.name}
                className="reserve-card rounded-2xl p-5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Store className="w-4 h-4 text-[#087F5B]" />
                    <h3 className="font-display text-base font-bold text-[#10241C] truncate">
                      {rest.name}
                    </h3>
                  </div>
                  <p className="text-xs text-[#556960] mt-1">{rest.location}</p>
                  <p className="text-xs font-mono-num text-[#145A43] font-semibold mt-1">
                    {rest.dealsCount} offer(s) · Up to {rest.bestDiscountPct}% off · {rest.distanceKm} km
                  </p>
                </div>
                <a
                  href={buildGoogleMapsDirectionsUrl(rest.location, rest.lat, rest.lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="reserve-btn-secondary text-xs py-2 shrink-0"
                >
                  Open in Google Maps
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* OFFERS TAB */}
      {activeTab === 'offers' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#10241C]">
              Late-Night &amp; Flash Surplus Offers
            </h1>
            <p className="text-sm text-[#556960]">
              Every late-night order brings you closer to Free Delivery on your 15th order
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {lateNightListings.map((item) => (
              <MarketplaceFoodCard
                key={item.id}
                item={item}
                onViewDetails={() => setDetailListing(item)}
                onAddToCart={() => addToCart(item)}
              />
            ))}
          </div>
        </div>
      )}

      {/* CART & CHECKOUT TAB */}
      {activeTab === 'cart' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#10241C]">Your Cart</h1>
            <p className="text-sm text-[#556960]">
              Confirm your delivery address and place your discounted surplus order
            </p>
          </div>

          {cart.length === 0 ? (
            <div className="reserve-card rounded-2xl p-10 text-center space-y-3">
              <ShoppingCart className="w-10 h-10 text-[#087F5B] mx-auto" />
              <p className="font-display text-base font-bold text-[#10241C]">Your cart is empty</p>
              <p className="text-xs text-[#556960]">
                Browse fresh surplus meals at up to 65% off from nearby kitchens.
              </p>
              <button
                type="button"
                onClick={() => goToTab('home')}
                className="reserve-btn-primary mt-2"
              >
                Explore Marketplace
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 reserve-card rounded-2xl divide-y divide-[#E5ECE8]">
                {cart.map(({ listing, quantity }) => (
                  <div key={listing.id} className="p-4 flex items-center gap-4">
                    <img
                      src={listing.imageUrl || FOOD_PHOTO_BY_THEME[listing.visualTheme]}
                      alt={listing.title}
                      className="w-20 h-16 rounded-xl object-cover border border-[#E5ECE8] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-bold text-[#10241C] truncate">{listing.title}</p>
                        <SampleBadge show={listing.isSample} />
                      </div>
                      <p className="text-xs text-[#556960]">{listing.restaurantName}</p>
                      <p className="font-mono-num text-xs font-bold text-[#145A43] mt-1">
                        ₹{listing.discountedPrice}{' '}
                        <span className="text-slate-400 line-through font-normal">
                          ₹{listing.originalPrice}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateCartQty(listing.id, -1)}
                        className="p-1.5 rounded-lg border border-[#E5ECE8] hover:bg-[#F6F8F7] cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-7 text-center font-mono-num text-sm font-bold">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(listing.id, 1)}
                        className="p-1.5 rounded-lg border border-[#E5ECE8] hover:bg-[#F6F8F7] cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromCart(listing.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer ml-1"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
                <div className="p-4 flex justify-end">
                  <button
                    type="button"
                    onClick={clearCart}
                    className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                  >
                    Clear Cart
                  </button>
                </div>
              </div>

              <form onSubmit={handlePlaceOrder} className="lg:col-span-5 reserve-card rounded-2xl p-5 space-y-4 h-fit">
                <h2 className="font-display text-base font-bold text-[#10241C]">Order Summary</h2>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-[#10241C]">Delivery Address</label>
                    <button
                      type="button"
                      onClick={handleUseGps}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F5B] hover:underline cursor-pointer"
                    >
                      <LocateFixed className="w-3.5 h-3.5" />
                      Use Browser GPS
                    </button>
                  </div>
                  <input
                    type="text"
                    value={buyerLocation}
                    onChange={(e) => setBuyerLocation(e.target.value)}
                    className="reserve-input"
                    required
                  />
                </div>

                <div className="space-y-2 text-xs pt-2 border-t border-[#E5ECE8]">
                  <div className="flex justify-between text-[#556960]">
                    <span>Subtotal</span>
                    <span className="font-mono-num font-semibold text-[#10241C]">₹{cartSubtotal}</span>
                  </div>
                  <div className="flex justify-between text-[#087F5B] font-semibold">
                    <span>Total Rescue Savings</span>
                    <span className="font-mono-num">-₹{cartSavings}</span>
                  </div>
                  <div className="flex justify-between text-[#556960]">
                    <span>Delivery Fee</span>
                    <span className="font-mono-num font-semibold text-[#10241C]">
                      {deliveryFee === 0 ? 'FREE (Milestone Reward)' : `₹${deliveryFee}`}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-bold text-[#10241C] pt-2 border-t border-[#E5ECE8]">
                    <span>Total Payable</span>
                    <span className="font-mono-num text-[#145A43]">₹{grandTotal}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={placingOrder}
                  className="reserve-btn-primary w-full py-3"
                >
                  <ShoppingBag className="w-4 h-4" />
                  {placingOrder ? 'Placing Order...' : `Place Order · ₹${grandTotal}`}
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* MY ORDERS TAB */}
      {activeTab === 'orders' && (
        <div className="space-y-5">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#10241C]">My Orders</h1>
            <p className="text-sm text-[#556960]">Track active orders and past food rescue purchases</p>
          </div>

          <div className="space-y-4">
            {orders.map((order) => (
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
                  <p className="text-sm font-bold text-[#10241C]">{order.restaurantName}</p>
                  <p className="text-xs text-[#556960]">
                    {order.items.map((i) => `${i.quantity}x ${i.title}`).join(', ')}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <p className="font-mono-num text-base font-bold text-[#10241C]">
                      ₹{order.totalAmount}
                    </p>
                    <p className="text-[11px] text-[#556960]">
                      {order.status === 'Delivered'
                        ? 'Completed'
                        : `ETA ${order.estimatedArrivalMins} mins`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => goToTab('tracking')}
                    className="reserve-btn-secondary text-xs py-2"
                  >
                    Track
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ORDER TRACKING TAB */}
      {activeTab === 'tracking' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#10241C]">Order Tracking</h1>
            <p className="text-sm text-[#556960]">
              Live order stage updates and Google Maps restaurant-to-door view
            </p>
          </div>

          {activeOrder ? (
            <div className="reserve-card rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono-num text-xs font-bold text-[#087F5B]">
                      {activeOrder.code || activeOrder.id}
                    </span>
                    <SampleBadge show={activeOrder.isSample} />
                  </div>
                  <h2 className="font-display text-lg font-bold text-[#10241C]">
                    {activeOrder.restaurantName}
                  </h2>
                  <p className="text-xs text-[#556960]">
                    Delivering to {activeOrder.buyerLocation} · Runner:{' '}
                    {activeOrder.runnerName || 'Assigning'}
                  </p>
                </div>
                <span className="font-mono-num text-sm font-bold text-[#145A43] bg-[#E8F5EE] px-3.5 py-1.5 rounded-xl">
                  {activeOrder.status === 'Delivered'
                    ? 'Delivered'
                    : `${activeOrder.status} · ETA ${activeOrder.estimatedArrivalMins} mins`}
                </span>
              </div>

              {/* Order Steps */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {['Placed', 'Confirmed', 'Preparing', 'Runner Assigned', 'Out for Delivery', 'Delivered'].map(
                  (step, idx) => {
                    const currentIdx = [
                      'Placed',
                      'Confirmed',
                      'Preparing',
                      'Runner Assigned',
                      'Out for Delivery',
                      'Delivered',
                    ].indexOf(activeOrder.status);
                    const done = idx <= currentIdx;
                    return (
                      <div key={step} className="text-center">
                        <div
                          className={`h-2 rounded-full mb-1.5 ${
                            done ? 'bg-[#087F5B]' : 'bg-slate-200'
                          }`}
                        />
                        <span
                          className={`text-[10px] font-semibold block ${
                            done ? 'text-[#145A43]' : 'text-slate-400'
                          }`}
                        >
                          {step}
                        </span>
                      </div>
                    );
                  },
                )}
              </div>

              <ReServeGoogleMap markers={restaurantMarkers.slice(0, 3)} heightClass="h-[340px]" />
            </div>
          ) : (
            <div className="reserve-card rounded-2xl p-8 text-center text-sm text-[#556960]">
              No active orders to track yet.
            </div>
          )}
        </div>
      )}

      {/* REWARDS TAB */}
      {activeTab === 'rewards' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#10241C]">Buyer Rewards</h1>
            <p className="text-sm text-[#556960]">
              Complete 15 late-night surplus food orders to unlock permanent Free Delivery
            </p>
          </div>

          <div className="reserve-card rounded-2xl p-6 space-y-4 max-w-2xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#087F5B]">
                  15-Order Late-Night Milestone
                </p>
                <p className="font-mono-num text-3xl font-bold text-[#10241C] mt-1">
                  {Math.min(15, lateNightCount)} / 15 Orders
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-[#E8F5EE] text-[#087F5B] flex items-center justify-center">
                <Gift className="w-6 h-6" />
              </div>
            </div>
            <div className="h-3 rounded-full bg-[#E8F5EE] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#087F5B]"
                style={{ width: `${Math.min(100, Math.round((lateNightCount / 15) * 100))}%` }}
              />
            </div>
            <p className="text-xs text-[#556960]">
              {freeDeliveryUnlocked
                ? 'Congratulations! Free Delivery is active automatically on every ReServe order.'
                : `Place ${remainingForFreeDelivery} more late-night rescue order(s) to unlock zero delivery fees.`}
            </p>
            <button
              type="button"
              onClick={() => goToTab('offers')}
              className="reserve-btn-primary text-xs"
            >
              Browse Late-Night Deals
            </button>
          </div>
        </div>
      )}

      {/* PROFILE TAB */}
      {activeTab === 'profile' && <RoleProfileSection />}

      {/* FOOD DETAILS MODAL */}
      {detailListing && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
          onClick={() => setDetailListing(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#E5ECE8]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-56 bg-[#F6F8F7]">
              <img
                src={detailListing.imageUrl || FOOD_PHOTO_BY_THEME[detailListing.visualTheme]}
                alt={detailListing.title}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setDetailListing(null)}
                className="absolute top-3 right-3 p-2 rounded-xl bg-white/95 text-[#10241C] hover:bg-white shadow-sm cursor-pointer"
                aria-label="Close details"
              >
                <X className="w-4 h-4" />
              </button>
              <span className="absolute bottom-3 left-3 bg-[#145A43] text-white text-xs font-mono-num font-bold px-2.5 py-1 rounded-lg">
                {Math.round(
                  ((detailListing.originalPrice - detailListing.discountedPrice) /
                    Math.max(1, detailListing.originalPrice)) *
                    100,
                )}
                % OFF
              </span>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#087F5B]">
                  {detailListing.restaurantName} · {detailListing.dietaryLabel}
                </p>
                <h2 className="font-display text-xl font-bold text-[#10241C] mt-1">
                  {detailListing.title}
                </h2>
                <p className="text-sm text-[#556960] mt-2 leading-relaxed">
                  {detailListing.description}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs bg-[#F6F8F7] rounded-xl p-3.5 border border-[#E5ECE8]">
                <div>
                  <p className="text-[#556960]">Available Quantity</p>
                  <p className="font-mono-num font-bold text-[#10241C] mt-0.5">
                    {detailListing.availableQuantity} portions left
                  </p>
                </div>
                <div>
                  <p className="text-[#556960]">Availability Deadline</p>
                  <p className="font-semibold text-[#10241C] mt-0.5">
                    {detailListing.availabilityDeadline}
                  </p>
                </div>
                <div>
                  <p className="text-[#556960]">Pickup Window</p>
                  <p className="font-semibold text-[#10241C] mt-0.5">
                    {detailListing.pickupWindow}
                  </p>
                </div>
                <div>
                  <p className="text-[#556960]">Nutrition</p>
                  <p className="font-mono-num font-semibold text-[#10241C] mt-0.5">
                    ~{detailListing.calories} kcal
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#E5ECE8]">
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono-num text-2xl font-bold text-[#145A43]">
                      ₹{detailListing.discountedPrice}
                    </span>
                    <span className="font-mono-num text-sm text-slate-400 line-through">
                      ₹{detailListing.originalPrice}
                    </span>
                  </div>
                  <a
                    href={buildGoogleMapsDirectionsUrl(
                      detailListing.restaurantLocation,
                      detailListing.latitude,
                      detailListing.longitude,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F5B] hover:underline mt-0.5"
                  >
                    Open Kitchen in Google Maps
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    addToCart(detailListing);
                    setDetailListing(null);
                  }}
                  className="reserve-btn-primary"
                >
                  <ShoppingCart className="w-4 h-4" />
                  Add to Cart
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MarketplaceFoodCard({
  item,
  onViewDetails,
  onAddToCart,
}: {
  item: SellFoodListing;
  onViewDetails: () => void;
  onAddToCart: () => void;
}) {
  const discountPct = Math.round(
    ((item.originalPrice - item.discountedPrice) / Math.max(1, item.originalPrice)) * 100,
  );
  const photo = item.imageUrl || FOOD_PHOTO_BY_THEME[item.visualTheme];

  return (
    <div className="reserve-card reserve-card-hover rounded-2xl overflow-hidden flex flex-col">
      <div className="relative aspect-[4/3] bg-[#F6F8F7] overflow-hidden">
        <img
          src={photo}
          alt={item.title}
          className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.03]"
        />
        <span className="absolute top-3 left-3 bg-[#145A43] text-white text-xs font-mono-num font-bold px-2.5 py-1 rounded-lg">
          {discountPct}% OFF
        </span>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#087F5B] truncate">
              {item.restaurantName} · {item.distanceKm} km
            </p>
            <SampleBadge show={item.isSample} />
          </div>
          <h3 className="font-display text-base font-bold text-[#10241C] mt-1 leading-snug line-clamp-2">
            {item.title}
          </h3>
          <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-[#556960]">
            <span className="font-mono-num font-semibold text-[#10241C]">
              {item.availableQuantity} left
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#087F5B]" />
              {item.availabilityDeadline}
            </span>
          </div>
        </div>

        <div className="pt-3 border-t border-[#E5ECE8] space-y-3">
          <div className="flex items-baseline justify-between">
            <div className="flex items-baseline gap-2">
              <span className="font-mono-num text-lg font-bold text-[#145A43]">
                ₹{item.discountedPrice}
              </span>
              <span className="font-mono-num text-xs text-slate-400 line-through">
                ₹{item.originalPrice}
              </span>
            </div>
            <span className="text-xs font-medium text-[#556960]">{item.dietaryLabel}</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onViewDetails}
              className="reserve-btn-secondary text-xs py-2"
            >
              View Details
            </button>
            <button
              type="button"
              onClick={onAddToCart}
              disabled={item.availableQuantity <= 0}
              className="reserve-btn-primary text-xs py-2"
            >
              Add to Cart
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
