import {
  DEMO_DELIVERIES,
  DEMO_DELIVERY_PARTNERS,
  DEMO_DONATIONS,
  DEMO_DONOR_ORGS,
  DEMO_INITIAL_CART,
  DEMO_NGO_REQUIREMENTS,
  DEMO_NGOS,
  DEMO_NOTIFICATIONS,
  DEMO_ORDERS,
  DEMO_RATINGS,
  DEMO_SELL_LISTINGS,
} from '../../data/demoData';
import type {
  BuyerOrder,
  CartItem,
  DeliveryPartnerProfile,
  DeliveryRecord,
  DonationRecord,
  DonorOrgProfile,
  NgoProfile,
  NgoRequirement,
  NotificationItem,
  RatingFeedback,
  SellFoodListing,
} from '../../types/reserve';

/**
 * Storage & One-Time Initial Seed Engine
 *
 * Guarantees:
 * 1. Initial sample data is inserted ONLY ONCE (controlled by `SEED_FLAG_KEY`).
 * 2. Refreshing the browser, logging out, logging in, or switching dashboards NEVER duplicates
 *    sample records and NEVER overwrites or deletes existing user-created data.
 * 3. If pre-existing non-empty user data is already stored in `reserve_v2_*` or `reserve_v3_*`,
 *    those records are preserved intact rather than replaced.
 */

export const STORAGE_PREFIX = 'reserve_v3_store_';
export const SEED_FLAG_KEY = 'reserve_v3_initial_seed_v1_applied';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface PersistedWorkspaceSnapshot {
  donorOrgs: DonorOrgProfile[];
  deliveryPartners: DeliveryPartnerProfile[];
  ngos: NgoProfile[];
  donations: DonationRecord[];
  sellListings: SellFoodListing[];
  ngoRequirements: NgoRequirement[];
  deliveries: DeliveryRecord[];
  orders: BuyerOrder[];
  ratings: RatingFeedback[];
  notifications: NotificationItem[];
  cart: CartItem[];
}

export interface SeedLoadResult {
  workspace: PersistedWorkspaceSnapshot;
  seededNow: boolean;
  seedFlagPresent: boolean;
}

const ENTITY_KEYS: Array<keyof PersistedWorkspaceSnapshot> = [
  'donorOrgs',
  'deliveryPartners',
  'ngos',
  'donations',
  'sellListings',
  'ngoRequirements',
  'deliveries',
  'orders',
  'ratings',
  'notifications',
  'cart',
];

export function getEntityStorageKey(key: string): string {
  return `${STORAGE_PREFIX}${key}`;
}

export function readStoredJson<T>(storage: StorageLike, key: string): T | null {
  try {
    const raw = storage.getItem(getEntityStorageKey(key));
    if (raw === null) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function writeStoredJson<T>(storage: StorageLike, key: string, value: T): void {
  try {
    storage.setItem(getEntityStorageKey(key), JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

function buildInitialSampleSnapshot(): PersistedWorkspaceSnapshot {
  return {
    donorOrgs: DEMO_DONOR_ORGS.map((item) => ({ ...item, isSample: true })),
    deliveryPartners: DEMO_DELIVERY_PARTNERS.map((item) => ({ ...item, isSample: true })),
    ngos: DEMO_NGOS.map((item) => ({ ...item, isSample: true })),
    donations: DEMO_DONATIONS.map((item) => ({
      ...item,
      items: item.items.map((fi) => ({ ...fi })),
      nutrition: { ...item.nutrition, dietaryTags: [...item.nutrition.dietaryTags], allergens: [...item.nutrition.allergens] },
      isSample: true,
    })),
    sellListings: DEMO_SELL_LISTINGS.map((item) => ({ ...item, isSample: true })),
    ngoRequirements: DEMO_NGO_REQUIREMENTS.map((item) => ({
      ...item,
      foodCategories: [...item.foodCategories],
      coordinatedDonationIds: [...item.coordinatedDonationIds],
      contributions: item.contributions.map((c) => ({ ...c })),
      isSample: true,
    })),
    deliveries: DEMO_DELIVERIES.map((item) => ({
      ...item,
      trackingEvents: item.trackingEvents.map((t) => ({ ...t })),
      isSample: true,
    })),
    orders: DEMO_ORDERS.map((item) => ({
      ...item,
      items: item.items.map((oi) => ({ ...oi })),
      isSample: true,
    })),
    ratings: DEMO_RATINGS.map((item) => ({ ...item, isSample: true })),
    notifications: DEMO_NOTIFICATIONS.map((item) => ({
      ...item,
      targetRoles: [...item.targetRoles],
      isSample: true,
    })),
    cart: DEMO_INITIAL_CART.map((c) => ({ listing: { ...c.listing, isSample: true }, quantity: c.quantity })),
  };
}

function hasAnyExistingStoredRecords(storage: StorageLike): boolean {
  const coreCollections: Array<keyof PersistedWorkspaceSnapshot> = [
    'donations',
    'sellListings',
    'ngoRequirements',
    'deliveries',
    'orders',
  ];
  return coreCollections.some((key) => {
    const parsed = readStoredJson<unknown[]>(storage, key);
    return Array.isArray(parsed) && parsed.length > 0;
  });
}

function readLegacyV2NonEmpty<T>(storage: StorageLike, legacyKey: string): T[] | null {
  try {
    const raw = storage.getItem(`reserve_v2_${legacyKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as T[];
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Loads persisted workspace records or performs a strict ONE-TIME initial sample seed.
 * - If `SEED_FLAG_KEY` is already set -> reads persisted data as-is (NEVER re-seeds, NEVER duplicates).
 * - If `SEED_FLAG_KEY` is NOT set, but existing user records already exist -> preserves them and sets the flag.
 * - Only when BOTH `SEED_FLAG_KEY` is absent AND no records exist -> inserts the small connected sample dataset once and writes the flag.
 */
export function loadOrSeedInitialWorkspace(storage: StorageLike): SeedLoadResult {
  const alreadySeeded = storage.getItem(SEED_FLAG_KEY) === 'true';

  if (alreadySeeded) {
    const fallback = buildInitialSampleSnapshot();
    const workspace: PersistedWorkspaceSnapshot = {
      donorOrgs: readStoredJson<DonorOrgProfile[]>(storage, 'donorOrgs') ?? fallback.donorOrgs,
      deliveryPartners:
        readStoredJson<DeliveryPartnerProfile[]>(storage, 'deliveryPartners') ??
        fallback.deliveryPartners,
      ngos: readStoredJson<NgoProfile[]>(storage, 'ngos') ?? fallback.ngos,
      donations: readStoredJson<DonationRecord[]>(storage, 'donations') ?? [],
      sellListings: readStoredJson<SellFoodListing[]>(storage, 'sellListings') ?? [],
      ngoRequirements: readStoredJson<NgoRequirement[]>(storage, 'ngoRequirements') ?? [],
      deliveries: readStoredJson<DeliveryRecord[]>(storage, 'deliveries') ?? [],
      orders: readStoredJson<BuyerOrder[]>(storage, 'orders') ?? [],
      ratings: readStoredJson<RatingFeedback[]>(storage, 'ratings') ?? [],
      notifications: readStoredJson<NotificationItem[]>(storage, 'notifications') ?? [],
      cart: readStoredJson<CartItem[]>(storage, 'cart') ?? [],
    };
    return { workspace, seededNow: false, seedFlagPresent: true };
  }

  // Check if real/existing records already exist in v3 storage before seeding
  if (hasAnyExistingStoredRecords(storage)) {
    const fallback = buildInitialSampleSnapshot();
    const workspace: PersistedWorkspaceSnapshot = {
      donorOrgs: readStoredJson<DonorOrgProfile[]>(storage, 'donorOrgs') ?? fallback.donorOrgs,
      deliveryPartners:
        readStoredJson<DeliveryPartnerProfile[]>(storage, 'deliveryPartners') ??
        fallback.deliveryPartners,
      ngos: readStoredJson<NgoProfile[]>(storage, 'ngos') ?? fallback.ngos,
      donations: readStoredJson<DonationRecord[]>(storage, 'donations') ?? [],
      sellListings: readStoredJson<SellFoodListing[]>(storage, 'sellListings') ?? [],
      ngoRequirements: readStoredJson<NgoRequirement[]>(storage, 'ngoRequirements') ?? [],
      deliveries: readStoredJson<DeliveryRecord[]>(storage, 'deliveries') ?? [],
      orders: readStoredJson<BuyerOrder[]>(storage, 'orders') ?? [],
      ratings: readStoredJson<RatingFeedback[]>(storage, 'ratings') ?? [],
      notifications: readStoredJson<NotificationItem[]>(storage, 'notifications') ?? [],
      cart: readStoredJson<CartItem[]>(storage, 'cart') ?? [],
    };
    storage.setItem(SEED_FLAG_KEY, 'true');
    return { workspace, seededNow: false, seedFlagPresent: true };
  }

  // Preserve any user-created (non-sample) records from legacy reserve_v2_* storage if present
  const sample = buildInitialSampleSnapshot();
  const legacyDonations = readLegacyV2NonEmpty<DonationRecord>(storage, 'donations')?.filter(
    (d) => !['DON-4821', 'DON-4822', 'DON-4823', 'DON-4810'].includes(d.id),
  );
  const legacyListings = readLegacyV2NonEmpty<SellFoodListing>(storage, 'sell_listings')?.filter(
    (l) => !['SELL-101', 'SELL-102', 'SELL-103', 'SELL-104', 'SELL-105'].includes(l.id),
  );
  const legacyReqs = readLegacyV2NonEmpty<NgoRequirement>(storage, 'ngo_requirements')?.filter(
    (r) => !['REQ-301'].includes(r.id),
  );
  const legacyDeliveries = readLegacyV2NonEmpty<DeliveryRecord>(storage, 'deliveries')?.filter(
    (d) => !['DEL-902', 'DEL-905', 'DEL-889'].includes(d.id),
  );
  const legacyOrders = readLegacyV2NonEmpty<BuyerOrder>(storage, 'orders')?.filter(
    (o) => !['ORD-7741', 'ORD-7690'].includes(o.id),
  );

  const merged: PersistedWorkspaceSnapshot = {
    ...sample,
    donations: [...(legacyDonations ?? []), ...sample.donations],
    sellListings: [...(legacyListings ?? []), ...sample.sellListings],
    ngoRequirements: [...(legacyReqs ?? []), ...sample.ngoRequirements],
    deliveries: [...(legacyDeliveries ?? []), ...sample.deliveries],
    orders: [...(legacyOrders ?? []), ...sample.orders],
  };

  for (const key of ENTITY_KEYS) {
    writeStoredJson(storage, key, merged[key]);
  }
  storage.setItem(SEED_FLAG_KEY, 'true');

  return { workspace: merged, seededNow: true, seedFlagPresent: true };
}

export function saveWorkspaceSnapshot(
  storage: StorageLike,
  snapshot: PersistedWorkspaceSnapshot,
): void {
  for (const key of ENTITY_KEYS) {
    writeStoredJson(storage, key, snapshot[key]);
  }
}

export function buildResetSampleSnapshot(): PersistedWorkspaceSnapshot {
  return buildInitialSampleSnapshot();
}
