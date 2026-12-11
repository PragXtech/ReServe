import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  BuyerOrder,
  DeliveryRecord,
  DeliveryStatus,
  DeliveryTrackingEvent,
  DonationMatchContribution,
  DonationRecord,
  DonorSector,
  FoodBatchItem,
  NgoProfile,
  NgoRequirement,
  NotificationItem,
  OrderStatus,
  RatingFeedback,
  SellFoodListing,
  UserProfile,
  UserRole,
} from '../../types/reserve';

function formatTimeLabel(iso?: string | null): string {
  if (!iso) return 'Just now';
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}

export async function fetchUserProfileFromSupabase(
  client: SupabaseClient,
  userId: string,
): Promise<UserProfile | null> {
  const { data: prof, error } = await client
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error || !prof) return null;

  let donorRow: Record<string, unknown> | null = null;
  let ngoRow: Record<string, unknown> | null = null;
  let partnerRow: Record<string, unknown> | null = null;

  if (prof.role === 'donor') {
    const { data } = await client.from('donors').select('*').eq('profile_id', userId).maybeSingle();
    donorRow = data;
  } else if (prof.role === 'ngo') {
    const { data } = await client.from('ngos').select('*').eq('profile_id', userId).maybeSingle();
    ngoRow = data;
  } else if (prof.role === 'delivery') {
    const { data } = await client
      .from('delivery_partners')
      .select('*')
      .eq('profile_id', userId)
      .maybeSingle();
    partnerRow = data;
  }

  return {
    id: prof.id,
    name: prof.full_name,
    email: prof.email,
    role: prof.role as UserRole,
    phone: prof.phone || '',
    location: prof.address || '',
    city: prof.city || 'Bengaluru',
    latitude: prof.latitude ?? null,
    longitude: prof.longitude ?? null,
    avatarInitials: prof.avatar_initials || 'RS',
    verified: Boolean(prof.verified),
    joinedDate: String(prof.created_at || '').slice(0, 10),
    organisationName:
      (donorRow?.organisation_name as string | undefined) ||
      (ngoRow?.organisation_name as string | undefined),
    donorSector: donorRow?.sector as DonorSector | undefined,
    starPoints: typeof donorRow?.star_points === 'number' ? donorRow.star_points : undefined,
    reputationRating:
      Number(donorRow?.reputation_rating ?? ngoRow?.rating ?? 5.0) || 5.0,
    ngoRegistrationId: ngoRow?.registration_id as string | undefined,
    ngoCapacityPlates:
      typeof ngoRow?.daily_plate_capacity === 'number' ? ngoRow.daily_plate_capacity : undefined,
    vehicleType: partnerRow?.vehicle_type as UserProfile['vehicleType'],
    licenseNumber: partnerRow?.license_number as string | undefined,
    deliveryCommissionRate:
      typeof partnerRow?.commission_rate === 'number' ? partnerRow.commission_rate : undefined,
    lateNightOrdersCount: prof.late_night_orders_count ?? 0,
    freeDeliveryUnlocked: Boolean(prof.free_delivery_unlocked),
  };
}

export async function createProfileRecordsInSupabase(
  client: SupabaseClient,
  params: {
    userId: string;
    name: string;
    email: string;
    role: UserRole;
    phone: string;
    location: string;
    latitude?: number | null;
    longitude?: number | null;
    organisationName?: string;
    donorSector?: DonorSector;
    ngoRegistrationId?: string;
    ngoCapacityPlates?: number;
    vehicleType?: UserProfile['vehicleType'];
    licenseNumber?: string;
  },
): Promise<{ error?: string }> {
  const initials = params.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || 'R')
    .join('');

  const { error: profErr } = await client.from('profiles').upsert({
    id: params.userId,
    role: params.role,
    full_name: params.name.trim(),
    email: params.email.trim().toLowerCase(),
    phone: params.phone.trim(),
    address: params.location.trim(),
    latitude: params.latitude ?? null,
    longitude: params.longitude ?? null,
    avatar_initials: initials || 'RS',
    verified: true,
  });

  if (profErr) return { error: profErr.message };

  if (params.role === 'donor') {
    const { error } = await client.from('donors').upsert({
      profile_id: params.userId,
      organisation_name: params.organisationName?.trim() || `${params.name.trim()} Kitchen`,
      sector: params.donorSector || 'Restaurant',
      address: params.location.trim(),
      latitude: params.latitude ?? null,
      longitude: params.longitude ?? null,
      star_points: 100,
    });
    if (error) return { error: error.message };
  } else if (params.role === 'ngo') {
    const { error } = await client.from('ngos').upsert({
      profile_id: params.userId,
      organisation_name: params.organisationName?.trim() || `${params.name.trim()} NGO`,
      registration_id: params.ngoRegistrationId?.trim() || '',
      address: params.location.trim(),
      latitude: params.latitude ?? null,
      longitude: params.longitude ?? null,
      daily_plate_capacity: params.ngoCapacityPlates || 200,
      contact_person: params.name.trim(),
    });
    if (error) return { error: error.message };
  } else if (params.role === 'delivery') {
    const { error } = await client.from('delivery_partners').upsert({
      profile_id: params.userId,
      vehicle_type: params.vehicleType || 'Electric Scooter',
      license_number: params.licenseNumber?.trim() || '',
      current_address: params.location.trim(),
      latitude: params.latitude ?? null,
      longitude: params.longitude ?? null,
    });
    if (error) return { error: error.message };
  }

  return {};
}

export interface HydratedSupabaseWorkspace {
  donations: DonationRecord[];
  sellListings: SellFoodListing[];
  ngos: NgoProfile[];
  ngoRequirements: NgoRequirement[];
  deliveries: DeliveryRecord[];
  orders: BuyerOrder[];
  ratings: RatingFeedback[];
  notifications: NotificationItem[];
}

export async function fetchAllWorkspaceDataFromSupabase(
  client: SupabaseClient,
): Promise<HydratedSupabaseWorkspace> {
  const [
    donationsRes,
    foodItemsRes,
    listingsRes,
    ngosRes,
    reqsRes,
    matchesRes,
    deliveriesRes,
    trackingRes,
    ordersRes,
    orderItemsRes,
    ratingsRes,
    notifsRes,
  ] = await Promise.all([
    client.from('donations').select('*').order('created_at', { ascending: false }),
    client.from('food_items').select('*'),
    client.from('food_listings').select('*').eq('is_active', true).order('created_at', { ascending: false }),
    client.from('ngos').select('*').order('created_at', { ascending: false }),
    client.from('ngo_requirements').select('*').order('created_at', { ascending: false }),
    client.from('donation_matches').select('*').order('created_at', { ascending: false }),
    client.from('delivery_assignments').select('*').order('created_at', { ascending: false }),
    client.from('delivery_tracking_events').select('*').order('created_at', { ascending: true }),
    client.from('buyer_orders').select('*').order('created_at', { ascending: false }),
    client.from('buyer_order_items').select('*'),
    client.from('ratings_feedback').select('*').order('created_at', { ascending: false }),
    client.from('notifications').select('*').order('created_at', { ascending: false }).limit(50),
  ]);

  const itemsByDonation = new Map<string, FoodBatchItem[]>();
  (foodItemsRes.data || []).forEach((row) => {
    if (!row.donation_id) return;
    const list = itemsByDonation.get(row.donation_id) || [];
    list.push({
      id: row.id,
      name: row.name,
      category: row.category,
      quantityKg: Number(row.quantity_kg),
      estimatedPlates: Number(row.estimated_plates),
      storageTemp: row.storage_temp,
      imageUrl: row.image_url || undefined,
    });
    itemsByDonation.set(row.donation_id, list);
  });

  const trackingByDelivery = new Map<string, DeliveryTrackingEvent[]>();
  (trackingRes.data || []).forEach((row) => {
    const list = trackingByDelivery.get(row.delivery_id) || [];
    list.push({
      id: row.id,
      status: row.status as DeliveryStatus,
      note: row.note || '',
      latitude: row.latitude ?? null,
      longitude: row.longitude ?? null,
      locationLabel: row.location_label || undefined,
      isGpsVerified: Boolean(row.is_gps_verified),
      timestamp: formatTimeLabel(row.created_at),
    });
    trackingByDelivery.set(row.delivery_id, list);
  });

  const deliveries: DeliveryRecord[] = (deliveriesRes.data || []).map((row) => ({
    id: row.id,
    code: row.code,
    type: row.assignment_type,
    referenceId: row.donation_id || row.order_id || row.id,
    donorId: row.donor_profile_id,
    recipientId: row.recipient_profile_id,
    donorName: row.donor_name,
    pickupLocation: row.pickup_address,
    pickupLat: row.pickup_lat ?? null,
    pickupLng: row.pickup_lng ?? null,
    destinationName: row.destination_name,
    destinationLocation: row.destination_address,
    destinationLat: row.destination_lat ?? null,
    destinationLng: row.destination_lng ?? null,
    foodSummary: row.food_summary,
    quantityKg: Number(row.quantity_kg),
    platesCount: Number(row.plates_count),
    edibilityDeadline: row.edibility_deadline,
    distanceKm: Number(row.distance_km),
    estimatedArrivalMins: Number(row.estimated_arrival_mins),
    commissionAmount: Number(row.commission_amount),
    bonusAmount: Number(row.bonus_amount),
    status: row.status as DeliveryStatus,
    runnerId: row.runner_profile_id || undefined,
    runnerName: row.runner_name || undefined,
    runnerVehicle: row.runner_vehicle || undefined,
    locationSharingActive: Boolean(row.location_sharing_enabled),
    lastReportedLat: row.last_reported_lat ?? null,
    lastReportedLng: row.last_reported_lng ?? null,
    lastReportedAddress: row.last_reported_address || undefined,
    lastLocationUpdatedAt: row.last_location_updated_at
      ? formatTimeLabel(row.last_location_updated_at)
      : undefined,
    collectionConfirmedAt: row.collected_at ? formatTimeLabel(row.collected_at) : undefined,
    arrivedAt: row.arrived_at ? formatTimeLabel(row.arrived_at) : undefined,
    handedOverAt: row.handed_over_at ? formatTimeLabel(row.handed_over_at) : undefined,
    handoverOtp: row.handover_otp,
    trackingEvents: trackingByDelivery.get(row.id) || [],
    createdAt: row.created_at,
  }));

  const deliveryByDonation = new Map<string, DeliveryRecord>();
  const deliveryByOrder = new Map<string, DeliveryRecord>();
  deliveries.forEach((d) => {
    if (d.type === 'NGO Donation') deliveryByDonation.set(d.referenceId, d);
    if (d.type === 'Buyer Order') deliveryByOrder.set(d.referenceId, d);
  });

  const ratingsByDonation = new Map<string, Record<string, unknown>>();
  (ratingsRes.data || []).forEach((r) => {
    if (r.donation_id) ratingsByDonation.set(r.donation_id, r);
  });

  const donations: DonationRecord[] = (donationsRes.data || []).map((row) => {
    const del = deliveryByDonation.get(row.id);
    const fb = ratingsByDonation.get(row.id);
    return {
      id: row.id,
      code: row.code,
      donorId: row.donor_profile_id,
      donorName: row.donor_name,
      donorSector: row.donor_sector as DonorSector,
      pickupLocation: row.pickup_address,
      pickupLat: row.pickup_lat ?? null,
      pickupLng: row.pickup_lng ?? null,
      items: itemsByDonation.get(row.id) || [],
      totalKg: Number(row.total_kg),
      estimatedPlates: Number(row.estimated_plates),
      remainingPlates: Number(row.remaining_plates ?? row.estimated_plates),
      nutrition: row.nutrition || {
        caloriesPerPlate: 450,
        proteinGrams: 15,
        carbsGrams: 60,
        fatGrams: 12,
        dietaryTags: ['Vegetarian'],
        allergens: [],
      },
      foodDetails: row.food_details || '',
      imageUrl: row.image_url || undefined,
      preparedAt: row.preparation_time || 'Today',
      edibilityDeadline: row.edibility_deadline,
      edibilityHoursLeft: Number(row.edibility_hours_left ?? 4),
      status: row.status,
      ngoAcceptanceStatus: (row.ngo_acceptance_status || 'Pending') as DonationRecord['ngoAcceptanceStatus'],
      matchedNgoId: row.matched_ngo_profile_id || undefined,
      matchedNgoName: row.matched_ngo_name || undefined,
      deliveryId: del?.id,
      runnerName: del?.runnerName,
      createdAt: row.created_at,
      conditionFeedback: fb
        ? {
            freshnessScore: Number(fb.score),
            packagingIntact: Boolean(fb.packaging_intact),
            temperatureSafe: Boolean(fb.temperature_safe),
            notes: String(fb.comment || ''),
            ratedByNgo: String(fb.from_name || 'NGO Partner'),
            submittedAt: formatTimeLabel(String(fb.created_at || '')),
          }
        : undefined,
    };
  });

  const donationsById = new Map<string, DonationRecord>(donations.map((d) => [d.id, d]));

  const matchesByReq = new Map<string, DonationMatchContribution[]>();
  (matchesRes.data || []).forEach((m) => {
    if (!m.ngo_requirement_id) return;
    const don = donationsById.get(m.donation_id);
    const list = matchesByReq.get(m.ngo_requirement_id) || [];
    list.push({
      id: m.id,
      donationId: m.donation_id,
      donationCode: don?.code || m.donation_id.slice(0, 8),
      donorName: don?.donorName || 'Donor Kitchen',
      matchedPlates: Number(m.matched_plates),
      matchedKg: Number(m.matched_kg),
      status: m.status,
    });
    matchesByReq.set(m.ngo_requirement_id, list);
  });

  const ngoRequirements: NgoRequirement[] = (reqsRes.data || []).map((row) => {
    const contributions = matchesByReq.get(row.id) || [];
    return {
      id: row.id,
      code: row.code,
      ngoId: row.ngo_profile_id,
      ngoName: row.ngo_name,
      location: row.location_address,
      latitude: row.latitude ?? null,
      longitude: row.longitude ?? null,
      requiredPlates: Number(row.required_plates),
      requiredKg: Number(row.required_kg ?? 25),
      fulfilledPlates: Number(row.fulfilled_plates ?? 0),
      foodCategories: Array.isArray(row.food_categories) ? row.food_categories : [],
      requiredDeliveryTime: row.required_delivery_time,
      urgency: row.urgency,
      coordinatedDonationIds: contributions.map((c) => c.donationId),
      contributions,
      status: row.status,
      createdAt: row.created_at,
    };
  });

  const ngos: NgoProfile[] = (ngosRes.data || []).map((row, idx) => ({
    id: row.profile_id,
    name: row.organisation_name,
    registrationId: row.registration_id || '',
    location: row.address || 'Bengaluru',
    latitude: row.latitude ?? null,
    longitude: row.longitude ?? null,
    distanceKm: 2.5,
    needLevel: 'High Need',
    requiredPlates: Number(row.daily_plate_capacity ?? 200),
    fulfilledPlates: 0,
    preferredCategories: ['Cooked Meals', 'Bakery & Breads'],
    requiredDeliveryTime: 'Today',
    contactPerson: row.contact_person || 'Coordinator',
    rating: Number(row.rating ?? 5.0),
    communitiesServed: Number(row.communities_served ?? 1),
    coordinates: { x: 25 + ((idx * 17) % 55), y: 28 + ((idx * 19) % 45) },
  }));

  const sellListings: SellFoodListing[] = (listingsRes.data || []).map((row) => ({
    id: row.id,
    code: row.code,
    donorId: row.donor_profile_id,
    restaurantName: row.restaurant_name,
    restaurantRating: Number(row.restaurant_rating ?? 4.8),
    restaurantLocation: row.restaurant_address,
    latitude: row.latitude ?? null,
    longitude: row.longitude ?? null,
    distanceKm: 1.8,
    title: row.title,
    description: row.description || '',
    category: row.category,
    visualTheme: row.visual_theme || 'box',
    imageUrl: row.image_url || undefined,
    originalPrice: Number(row.original_price),
    discountedPrice: Number(row.discounted_price),
    availableQuantity: Number(row.available_quantity),
    preparationTime: row.preparation_time || 'Today',
    availabilityDeadline: row.availability_deadline,
    isLateNightOffer: Boolean(row.is_late_night_offer),
    dietaryLabel: row.dietary_label || 'Veg',
    calories: Number(row.calories ?? 500),
    pickupWindow: row.pickup_window || '8:00 PM – 11:30 PM',
  }));

  const itemsByOrder = new Map<string, BuyerOrder['items']>();
  (orderItemsRes.data || []).forEach((item) => {
    const list = itemsByOrder.get(item.order_id) || [];
    list.push({
      listingId: item.listing_id || item.id,
      title: item.title,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unit_price),
      originalUnitPrice: Number(item.original_unit_price),
    });
    itemsByOrder.set(item.order_id, list);
  });

  const orders: BuyerOrder[] = (ordersRes.data || []).map((row) => {
    const del = deliveryByOrder.get(row.id);
    return {
      id: row.id,
      code: row.code,
      buyerId: row.buyer_profile_id,
      buyerName: row.buyer_name,
      buyerLocation: row.delivery_address,
      deliveryLat: row.delivery_lat ?? null,
      deliveryLng: row.delivery_lng ?? null,
      donorId: row.donor_profile_id,
      restaurantName: row.restaurant_name,
      items: itemsByOrder.get(row.id) || [],
      subtotal: Number(row.subtotal),
      deliveryFee: Number(row.delivery_fee),
      freeDeliveryApplied: Boolean(row.free_delivery_applied),
      totalAmount: Number(row.total_amount),
      isLateNightOrder: Boolean(row.is_late_night_order),
      status: row.status as OrderStatus,
      deliveryId: del?.id,
      runnerName: del?.runnerName || 'Awaiting runner assignment',
      estimatedArrivalMins: Number(del?.estimatedArrivalMins ?? row.estimated_arrival_mins ?? 25),
      createdAt: formatTimeLabel(row.created_at),
    };
  });

  const ratings: RatingFeedback[] = (ratingsRes.data || []).map((r) => ({
    id: r.id,
    donationId: r.donation_id || undefined,
    fromName: r.from_name,
    fromRole: r.from_role as UserRole,
    toId: r.to_profile_id,
    toName: r.to_name,
    score: Number(r.score),
    foodCondition: r.food_condition || undefined,
    comment: r.comment || '',
    date: formatTimeLabel(r.created_at),
  }));

  const notifications: NotificationItem[] = (notifsRes.data || []).map((n) => ({
    id: n.id,
    title: n.title,
    message: n.message,
    category: n.category,
    eventType: n.event_type,
    targetRoles: n.target_role ? [n.target_role as UserRole] : ['donor', 'ngo', 'delivery', 'buyer'],
    timestamp: formatTimeLabel(n.created_at),
    read: Boolean(n.is_read),
    actionRoute: n.action_route || undefined,
  }));

  return {
    donations,
    sellListings,
    ngos,
    ngoRequirements,
    deliveries,
    orders,
    ratings,
    notifications,
  };
}

export async function insertNotificationInSupabase(
  client: SupabaseClient,
  payload: {
    recipientProfileId?: string;
    targetRoles: UserRole[];
    title: string;
    message: string;
    category: NotificationItem['category'];
    eventType: string;
    actionRoute?: string;
  },
): Promise<void> {
  const rows = payload.targetRoles.map((role) => ({
    recipient_profile_id: payload.recipientProfileId || null,
    target_role: role,
    title: payload.title,
    message: payload.message,
    category: payload.category,
    event_type: payload.eventType,
    action_route: payload.actionRoute || null,
  }));
  await client.from('notifications').insert(rows);
}
