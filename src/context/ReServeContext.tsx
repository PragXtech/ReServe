import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEMO_CONTINUITY_EVENT,
  DEMO_DELIVERY_PARTNERS,
  DEMO_DONOR_ORGS,
  DEMO_USERS,
} from '../data/demoData';
import type { SupabaseClient, User as SupabaseAuthUser } from '@supabase/supabase-js';
import { calculateDistanceKm } from '../lib/location';
import {
  buildResetSampleSnapshot,
  loadOrSeedInitialWorkspace,
  saveWorkspaceSnapshot,
} from '../lib/persistence/initialSeed';
import { getAuthCallbackUrl, isValidUserRole } from '../lib/supabase/authRedirect';
import {
  getSupabaseClient,
  initializeSupabase,
  uploadFoodImage,
} from '../lib/supabase/client';
import { demoRepositoryAdapter } from '../lib/supabase/config';
import {
  createProfileRecordsInSupabase,
  fetchAllWorkspaceDataFromSupabase,
  fetchUserProfileFromSupabase,
  insertNotificationInSupabase,
} from '../lib/supabase/repository';
import type {
  AppearancePreferences,
  BuyerOrder,
  CartItem,
  DeliveryPartnerProfile,
  DeliveryRecord,
  DonationRecord,
  DonorOrgProfile,
  DonorSector,
  FoodBatchItem,
  NgoProfile,
  NgoRequirement,
  NotificationItem,
  NutritionalInfo,
  OrderStatus,
  RatingFeedback,
  RescueContinuityEvent,
  SellFoodListing,
  SupabaseConnectionState,
  UserProfile,
  UserRole,
} from '../types/reserve';

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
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
}

export interface NewDonationInput {
  donorSector: DonorSector;
  organisationName: string;
  pickupLocation: string;
  pickupLat?: number | null;
  pickupLng?: number | null;
  items: FoodBatchItem[];
  nutrition: NutritionalInfo;
  foodDetails: string;
  imageUrl?: string;
  preparedAt: string;
  edibilityDeadline: string;
  edibilityHoursLeft: number;
  matchedNgoId?: string;
}

export interface NewSellFoodInput {
  title: string;
  description: string;
  category: SellFoodListing['category'];
  visualTheme: SellFoodListing['visualTheme'];
  imageUrl?: string;
  originalPrice: number;
  discountedPrice: number;
  availableQuantity: number;
  preparationTime: string;
  availabilityDeadline: string;
  isLateNightOffer: boolean;
  dietaryLabel: SellFoodListing['dietaryLabel'];
  calories: number;
  pickupWindow: string;
}

export interface NewNgoRequirementInput {
  requiredPlates: number;
  requiredKg: number;
  foodCategories: string[];
  requiredDeliveryTime: string;
  location?: string;
  latitude?: number | null;
  longitude?: number | null;
  specialRequirements?: string;
  urgency: NgoRequirement['urgency'];
}

interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

interface StoredAccount {
  profile: UserProfile;
  password: string;
}

interface ReServeContextValue {
  // Supabase & System State
  supabaseState: SupabaseConnectionState;
  supabaseMessage: string;
  isLiveSupabase: boolean;
  isSupabaseAuthActive: boolean;
  appUrl: string;
  mapsConfigured: boolean;
  googleMapsApiKey: string;
  aiConfigured: boolean;
  dataLoading: boolean;
  authLoading: boolean;
  refreshWorkspace: () => Promise<void>;
  uploadFoodPhoto: (file: File) => Promise<{ url?: string; error?: string }>;
  // Auth & User
  currentUser: UserProfile | null;
  isAuthenticated: boolean;
  appearance: AppearancePreferences;
  updateAppearance: (patch: Partial<AppearancePreferences>) => void;
  login: (email: string, password: string) => Promise<{ ok: boolean; role?: UserRole; error?: string }>;
  loginWithDemoRole: (role: UserRole) => UserProfile | null;
  register: (payload: RegisterPayload) => Promise<{ ok: boolean; user?: UserProfile; message?: string; error?: string }>;
  syncSupabaseSession: () => Promise<{ ok: boolean; user?: UserProfile; error?: string }>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; message?: string; error?: string }>;
  updatePassword: (newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  // Shared Domain State
  donorOrgs: DonorOrgProfile[];
  deliveryPartners: DeliveryPartnerProfile[];
  donations: DonationRecord[];
  sellListings: SellFoodListing[];
  ngos: NgoProfile[];
  ngoRequirements: NgoRequirement[];
  deliveries: DeliveryRecord[];
  orders: BuyerOrder[];
  ratings: RatingFeedback[];
  notifications: NotificationItem[];
  continuityEvent: RescueContinuityEvent;
  cart: CartItem[];
  globalSearch: string;
  setGlobalSearch: (val: string) => void;
  // Donor Actions
  createDonation: (input: NewDonationInput) => Promise<DonationRecord | null>;
  updateDonation: (
    donationId: string,
    patch: Partial<Pick<DonationRecord, 'pickupLocation' | 'edibilityDeadline' | 'foodDetails' | 'status'>>,
  ) => Promise<void>;
  matchDonationToNgo: (donationId: string, ngoId: string) => Promise<void>;
  createSellListing: (input: NewSellFoodInput) => Promise<SellFoodListing | null>;
  updateSellListing: (
    listingId: string,
    patch: Partial<Pick<SellFoodListing, 'discountedPrice' | 'availableQuantity' | 'availabilityDeadline'>>,
  ) => Promise<void>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  // NGO Actions
  createNgoRequirement: (input: NewNgoRequirementInput) => Promise<NgoRequirement | null>;
  updateNgoRequirement: (
    requirementId: string,
    patch: Partial<
      Pick<
        NgoRequirement,
        'requiredPlates' | 'requiredKg' | 'urgency' | 'requiredDeliveryTime' | 'specialRequirements'
      >
    >,
  ) => Promise<void>;
  acceptDonationOffer: (donationId: string, requirementId?: string, overrideNgoId?: string) => Promise<void>;
  rejectDonationOffer: (donationId: string, reason?: string) => Promise<void>;
  coordinateMultipleDonors: (requirementId: string, donationIds: string[]) => Promise<void>;
  assignDeliveryPartner: (donationId: string, runnerName?: string) => Promise<void>;
  confirmFoodAcceptanceAndRate: (
    donationId: string,
    feedback: {
      freshnessScore: number;
      packagingIntact: boolean;
      temperatureSafe: boolean;
      notes: string;
      foodCondition: RatingFeedback['foodCondition'];
    },
  ) => Promise<void>;
  // Delivery Actions
  acceptDeliveryRequest: (deliveryId: string) => Promise<void>;
  rejectDeliveryRequest: (deliveryId: string) => Promise<void>;
  advanceDeliveryStage: (
    deliveryId: string,
    otpInput?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  shareDeliveryLocationCheckpoint: (
    deliveryId: string,
    checkpoint: {
      latitude?: number | null;
      longitude?: number | null;
      locationLabel: string;
      isGpsVerified: boolean;
    },
  ) => Promise<void>;
  // Buyer Actions
  addToCart: (listing: SellFoodListing) => void;
  updateCartQty: (listingId: string, delta: number) => void;
  removeFromCart: (listingId: string) => void;
  clearCart: () => void;
  placeBuyerOrder: (
    deliveryLocation: string,
    coords?: { latitude?: number | null; longitude?: number | null },
  ) => Promise<BuyerOrder | null>;
  // Continuity & Notifications
  simulateContinuityStep: () => void;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  resetDemoWorkspace: () => void;
  // Toast
  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
}

export function getDashboardPathForRole(role: UserRole): string {
  switch (role) {
    case 'donor':
      return '/dashboard/donor';
    case 'ngo':
      return '/dashboard/ngo';
    case 'delivery':
      return '/dashboard/delivery';
    case 'buyer':
      return '/dashboard/buyer';
  }
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'donor':
      return 'Donor';
    case 'ngo':
      return 'NGO Partner';
    case 'delivery':
      return 'Delivery Partner';
    case 'buyer':
      return 'Buyer';
  }
}

const DEFAULT_APPEARANCE: AppearancePreferences = {
  theme: 'light',
  accent: 'emerald',
  animationsEnabled: true,
  highContrast: false,
  compactTables: false,
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(demoRepositoryAdapter.getStorageKey(key));
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(demoRepositoryAdapter.getStorageKey(key), JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

const ReServeContext = createContext<ReServeContextValue | undefined>(undefined);

export function ReServeProvider({ children }: { children: React.ReactNode }) {
  const [supabaseState, setSupabaseState] = useState<SupabaseConnectionState>('initializing');
  const [supabaseMessage, setSupabaseMessage] = useState('Checking Supabase connection...');
  const [appUrl, setAppUrl] = useState('');
  const [mapsConfigured, setMapsConfigured] = useState(false);
  const [googleMapsApiKey, setGoogleMapsApiKey] = useState('');
  const [aiConfigured, setAiConfigured] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  const isLiveSupabase = supabaseState === 'connected';
  const isSupabaseAuthActive =
    supabaseState === 'connected' || supabaseState === 'schema_pending';

  // Isolated sample accounts (used ONLY when Supabase is not configured)
  const [demoAccounts, setDemoAccounts] = useState<StoredAccount[]>(() =>
    loadJson<StoredAccount[]>('accounts', [
      { profile: DEMO_USERS.donor, password: 'password123' },
      { profile: DEMO_USERS.ngo, password: 'password123' },
      { profile: DEMO_USERS.delivery, password: 'password123' },
      { profile: DEMO_USERS.buyer, password: 'password123' },
    ]),
  );

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [appearance, setAppearance] = useState<AppearancePreferences>(() =>
    loadJson<AppearancePreferences>('appearance', DEFAULT_APPEARANCE),
  );

  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [donorOrgs, setDonorOrgs] = useState<DonorOrgProfile[]>(DEMO_DONOR_ORGS);
  const [deliveryPartners, setDeliveryPartners] = useState<DeliveryPartnerProfile[]>(
    DEMO_DELIVERY_PARTNERS,
  );
  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [sellListings, setSellListings] = useState<SellFoodListing[]>([]);
  const [ngos, setNgos] = useState<NgoProfile[]>([]);
  const [ngoRequirements, setNgoRequirements] = useState<NgoRequirement[]>([]);
  const [deliveries, setDeliveries] = useState<DeliveryRecord[]>([]);
  const [orders, setOrders] = useState<BuyerOrder[]>([]);
  const [ratings, setRatings] = useState<RatingFeedback[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [continuityEvent, setContinuityEvent] = useState<RescueContinuityEvent>(DEMO_CONTINUITY_EVENT);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [globalSearch, setGlobalSearch] = useState('');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToast({ id, text, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Apply appearance preferences
  useEffect(() => {
    const root = document.documentElement;
    const prefersDark =
      window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const useDark = appearance.theme === 'dark' || (appearance.theme === 'auto' && prefersDark);
    root.classList.toggle('dark', useDark);
    root.setAttribute('data-accent', appearance.accent);
    root.classList.toggle('reduced-motion', !appearance.animationsEnabled);
    saveJson('appearance', appearance);
  }, [appearance]);

  const loadSampleDemoState = useCallback(() => {
    const { workspace } = loadOrSeedInitialWorkspace(localStorage);
    setDonorOrgs(workspace.donorOrgs);
    setDeliveryPartners(workspace.deliveryPartners);
    setNgos(workspace.ngos);
    setDonations(workspace.donations);
    setSellListings(workspace.sellListings);
    setNgoRequirements(workspace.ngoRequirements);
    setDeliveries(workspace.deliveries);
    setOrders(workspace.orders);
    setRatings(workspace.ratings);
    setNotifications(workspace.notifications);
    setCart(workspace.cart);
    setCurrentUser(loadJson<UserProfile | null>('current_user', null));
    setWorkspaceReady(true);
  }, []);

  const refreshWorkspace = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client || supabaseState !== 'connected') return;
    setDataLoading(true);
    try {
      const hydrated = await fetchAllWorkspaceDataFromSupabase(client);
      setDonations(hydrated.donations);
      setSellListings(hydrated.sellListings);
      setNgos(hydrated.ngos);
      setNgoRequirements(hydrated.ngoRequirements);
      setDeliveries(hydrated.deliveries);
      setOrders(hydrated.orders);
      setRatings(hydrated.ratings);
      setNotifications(hydrated.notifications);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to sync workspace from Supabase.';
      showToast(msg, 'error');
    } finally {
      setDataLoading(false);
    }
  }, [supabaseState, showToast]);

  const buildProfileFromAuthMetadata = useCallback((authUser: SupabaseAuthUser): UserProfile => {
    const meta = (authUser.user_metadata || {}) as Record<string, unknown>;
    const role: UserRole = isValidUserRole(meta.role) ? meta.role : 'buyer';
    const email = (authUser.email || '').trim().toLowerCase();
    const rawName =
      (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
      (email ? email.split('@')[0] : 'ReServe Member');
    const initials = rawName
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || 'R')
      .join('');

    const parsedLat = typeof meta.latitude === 'number' ? meta.latitude : null;
    const parsedLng = typeof meta.longitude === 'number' ? meta.longitude : null;

    return {
      id: authUser.id,
      name: rawName,
      email,
      role,
      phone: typeof meta.phone === 'string' ? meta.phone : '',
      location: typeof meta.location === 'string' && meta.location.trim() ? meta.location.trim() : 'Bengaluru',
      city: 'Bengaluru',
      latitude: parsedLat,
      longitude: parsedLng,
      avatarInitials: initials || 'RS',
      verified: Boolean(authUser.email_confirmed_at),
      joinedDate: String(authUser.created_at || new Date().toISOString()).slice(0, 10),
      organisationName:
        typeof meta.organisation_name === 'string' ? meta.organisation_name : undefined,
      donorSector: typeof meta.donor_sector === 'string' ? (meta.donor_sector as DonorSector) : undefined,
      starPoints: role === 'donor' ? 100 : undefined,
      reputationRating: 5.0,
      ngoRegistrationId:
        typeof meta.ngo_registration_id === 'string' ? meta.ngo_registration_id : undefined,
      ngoCapacityPlates:
        typeof meta.ngo_capacity_plates === 'number'
          ? meta.ngo_capacity_plates
          : role === 'ngo'
            ? 200
            : undefined,
      vehicleType:
        typeof meta.vehicle_type === 'string'
          ? (meta.vehicle_type as UserProfile['vehicleType'])
          : role === 'delivery'
            ? 'Electric Scooter'
            : undefined,
      licenseNumber: typeof meta.license_number === 'string' ? meta.license_number : undefined,
      deliveryCommissionRate: role === 'delivery' ? 18 : undefined,
      lateNightOrdersCount: role === 'buyer' ? 0 : undefined,
      freeDeliveryUnlocked: false,
    };
  }, []);

  const hydrateUserFromSupabaseAuth = useCallback(
    async (
      client: SupabaseClient,
      authUser: SupabaseAuthUser,
      stateOverride?: SupabaseConnectionState,
    ): Promise<UserProfile | null> => {
      const effectiveState = stateOverride ?? supabaseState;

      if (effectiveState === 'connected') {
        let profile = await fetchUserProfileFromSupabase(client, authUser.id);
        if (!profile) {
          const meta = (authUser.user_metadata || {}) as Record<string, unknown>;
          const role: UserRole = isValidUserRole(meta.role) ? meta.role : 'buyer';
          const normalizedEmail = (authUser.email || '').trim().toLowerCase();
          await createProfileRecordsInSupabase(client, {
            userId: authUser.id,
            name:
              (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
              normalizedEmail.split('@')[0] ||
              'ReServe Member',
            email: normalizedEmail,
            role,
            phone: typeof meta.phone === 'string' ? meta.phone : '',
            location:
              typeof meta.location === 'string' && meta.location.trim()
                ? meta.location.trim()
                : 'Bengaluru',
            latitude: typeof meta.latitude === 'number' ? meta.latitude : null,
            longitude: typeof meta.longitude === 'number' ? meta.longitude : null,
            organisationName:
              typeof meta.organisation_name === 'string' ? meta.organisation_name : undefined,
            donorSector:
              typeof meta.donor_sector === 'string'
                ? (meta.donor_sector as DonorSector)
                : undefined,
            ngoRegistrationId:
              typeof meta.ngo_registration_id === 'string' ? meta.ngo_registration_id : undefined,
            ngoCapacityPlates:
              typeof meta.ngo_capacity_plates === 'number' ? meta.ngo_capacity_plates : undefined,
            vehicleType:
              typeof meta.vehicle_type === 'string'
                ? (meta.vehicle_type as UserProfile['vehicleType'])
                : undefined,
            licenseNumber:
              typeof meta.license_number === 'string' ? meta.license_number : undefined,
          });
          profile = await fetchUserProfileFromSupabase(client, authUser.id);
        }
        return profile || buildProfileFromAuthMetadata(authUser);
      }

      // Supabase Auth is verified while SQL tables are pending migration
      return buildProfileFromAuthMetadata(authUser);
    },
    [supabaseState, buildProfileFromAuthMetadata],
  );

  // Boot Supabase or fallback cleanly to isolated sample preview mode
  useEffect(() => {
    let active = true;
    let authUnsub: (() => void) | null = null;

    (async () => {
      const init = await initializeSupabase();
      if (!active) return;

      setSupabaseState(init.state);
      setSupabaseMessage(init.message);
      setAppUrl(init.config.appUrl || '');
      setMapsConfigured(init.config.mapsConfigured);
      setGoogleMapsApiKey(init.config.googleMapsApiKey);
      setAiConfigured(Boolean(init.config.aiConfigured));

      const authAvailable =
        (init.state === 'connected' || init.state === 'schema_pending') && Boolean(init.client);

      if (init.state !== 'connected') {
        loadSampleDemoState();
      }

      if (authAvailable && init.client) {
        const client = init.client;
        const {
          data: { session },
        } = await client.auth.getSession();

        if (session?.user) {
          const prof = await hydrateUserFromSupabaseAuth(client, session.user, init.state);
          if (active) setCurrentUser(prof);
          if (init.state === 'connected') {
            const hydrated = await fetchAllWorkspaceDataFromSupabase(client);
            if (active) {
              setDonations(hydrated.donations);
              setSellListings(hydrated.sellListings);
              setNgos(hydrated.ngos);
              setNgoRequirements(hydrated.ngoRequirements);
              setDeliveries(hydrated.deliveries);
              setOrders(hydrated.orders);
              setRatings(hydrated.ratings);
              setNotifications(hydrated.notifications);
            }
          }
        } else if (init.state === 'schema_pending' && active) {
          // Do not auto-restore demo user over real Supabase Auth when signed out
          setCurrentUser(null);
        }

        const { data: listener } = client.auth.onAuthStateChange(async (_event, newSession) => {
          if (!active) return;
          if (!newSession?.user) {
            setCurrentUser(null);
            return;
          }
          const prof = await hydrateUserFromSupabaseAuth(client, newSession.user, init.state);
          if (active) setCurrentUser(prof);
        });
        authUnsub = () => listener.subscription.unsubscribe();
      }

      if (active) setAuthLoading(false);
    })();

    return () => {
      active = false;
      authUnsub?.();
    };
  }, [loadSampleDemoState, hydrateUserFromSupabaseAuth]);

  // Subscribe to Supabase Realtime whenever connected + authenticated
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client || !isLiveSupabase || !currentUser) return;

    void refreshWorkspace();

    const channel = client
      .channel('reserve-live-ops')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'donations' }, () => {
        void refreshWorkspace();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'food_listings' }, () => {
        void refreshWorkspace();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ngo_requirements' }, () => {
        void refreshWorkspace();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'donation_matches' }, () => {
        void refreshWorkspace();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'delivery_assignments' }, () => {
        void refreshWorkspace();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'buyer_orders' }, () => {
        void refreshWorkspace();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => {
        void refreshWorkspace();
      })
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [isLiveSupabase, currentUser, refreshWorkspace]);

  // Persist workspace state ONLY after hydration completes so initial empty arrays never overwrite stored records
  useEffect(() => {
    if (isLiveSupabase || supabaseState === 'initializing' || !workspaceReady) return;
    saveJson('accounts', demoAccounts);
    saveJson('current_user', currentUser);
    saveWorkspaceSnapshot(localStorage, {
      donorOrgs,
      deliveryPartners,
      ngos,
      donations,
      sellListings,
      ngoRequirements,
      deliveries,
      orders,
      ratings,
      notifications,
      cart,
    });
  }, [
    isLiveSupabase,
    supabaseState,
    workspaceReady,
    demoAccounts,
    currentUser,
    donorOrgs,
    deliveryPartners,
    ngos,
    donations,
    sellListings,
    ngoRequirements,
    deliveries,
    orders,
    ratings,
    notifications,
    cart,
  ]);

  const pushLocalOrDbNotification = async (item: {
    title: string;
    message: string;
    category: NotificationItem['category'];
    eventType: string;
    targetRoles: UserRole[];
    recipientProfileId?: string;
    actionRoute?: string;
  }) => {
    const client = getSupabaseClient();
    if (isLiveSupabase && client) {
      await insertNotificationInSupabase(client, item);
      return;
    }
    setNotifications((prev) => [
      {
        id: `NOT-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: item.title,
        message: item.message,
        category: item.category,
        eventType: item.eventType,
        targetRoles: item.targetRoles,
        timestamp: 'Just now',
        read: false,
        actionRoute: item.actionRoute,
        isSample: false,
      },
      ...prev,
    ]);
  };

  const updateAppearance = (patch: Partial<AppearancePreferences>) => {
    setAppearance((prev) => ({ ...prev, ...patch }));
  };

  const uploadFoodPhoto = async (file: File) => {
    const uid = currentUser?.id || 'guest';
    return uploadFoodImage(file, uid);
  };

  // --- AUTHENTICATION ---
  const syncSupabaseSession = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) {
      return { ok: false, error: 'Supabase Auth client is not initialized.' };
    }
    const {
      data: { session },
      error,
    } = await client.auth.getSession();

    if (error || !session?.user) {
      return {
        ok: false,
        error: error?.message || 'No active verified session was found. Please sign in.',
      };
    }

    const profile = await hydrateUserFromSupabaseAuth(client, session.user);
    if (!profile) {
      return { ok: false, error: 'Unable to load your verified ReServe profile.' };
    }
    setCurrentUser(profile);
    if (isLiveSupabase) {
      await refreshWorkspace();
    }
    return { ok: true, user: profile };
  }, [hydrateUserFromSupabaseAuth, isLiveSupabase, refreshWorkspace]);

  const login = async (email: string, password: string) => {
    const normalized = email.trim().toLowerCase();
    const client = getSupabaseClient();

    if (isSupabaseAuthActive && client) {
      const { data, error } = await client.auth.signInWithPassword({
        email: normalized,
        password,
      });
      if (error || !data.user) {
        return { ok: false, error: error?.message || 'Unable to sign in.' };
      }
      const profile = await hydrateUserFromSupabaseAuth(client, data.user);
      if (!profile) {
        return { ok: false, error: 'Account profile could not be loaded.' };
      }
      setCurrentUser(profile);
      if (isLiveSupabase) {
        await refreshWorkspace();
      }
      showToast(`Signed in as ${profile.name} (${getRoleLabel(profile.role)})`);
      return { ok: true, role: profile.role };
    }

    // Isolated Sample Demo Mode Login
    const match = demoAccounts.find(
      (acc) => acc.profile.email.toLowerCase() === normalized && acc.password === password,
    );
    if (!match) {
      return {
        ok: false,
        error:
          'Invalid email or password. Use a registered sample account or select a Sample Role Preview below.',
      };
    }
    setCurrentUser(match.profile);
    showToast(`Signed in to Sample Preview as ${match.profile.name} (${getRoleLabel(match.profile.role)})`);
    return { ok: true, role: match.profile.role };
  };

  const loginWithDemoRole = (role: UserRole) => {
    if (isSupabaseAuthActive) {
      showToast('Live Supabase Auth is active. Please sign in or register with your real account.', 'info');
      return null;
    }
    const existing = demoAccounts.find((acc) => acc.profile.role === role)?.profile || DEMO_USERS[role];
    setCurrentUser(existing);
    showToast(`Sample Preview: entered ${getRoleLabel(role)} workspace as ${existing.name}`);
    return existing;
  };

  const register = async (payload: RegisterPayload) => {
    const normalized = payload.email.trim().toLowerCase();
    const client = getSupabaseClient();

    if (isSupabaseAuthActive && client) {
      const emailRedirectTo = getAuthCallbackUrl(appUrl);
      const { data, error } = await client.auth.signUp({
        email: normalized,
        password: payload.password,
        options: {
          emailRedirectTo,
          data: {
            role: payload.role,
            full_name: payload.name.trim(),
            phone: payload.phone.trim(),
            location: payload.location.trim(),
            latitude: payload.latitude ?? null,
            longitude: payload.longitude ?? null,
            organisation_name: payload.organisationName?.trim(),
            donor_sector: payload.donorSector,
            ngo_registration_id: payload.ngoRegistrationId?.trim(),
            ngo_capacity_plates: payload.ngoCapacityPlates,
            vehicle_type: payload.vehicleType,
            license_number: payload.licenseNumber?.trim(),
          },
        },
      });

      if (error || !data.user) {
        return { ok: false, error: error?.message || 'Registration failed.' };
      }

      // Only create & open dashboard immediately if Supabase itself returned an authenticated session
      // (email verification is never bypassed on the client).
      if (data.session) {
        if (isLiveSupabase) {
          const res = await createProfileRecordsInSupabase(client, {
            userId: data.user.id,
            name: payload.name,
            email: normalized,
            role: payload.role,
            phone: payload.phone,
            location: payload.location,
            latitude: payload.latitude,
            longitude: payload.longitude,
            organisationName: payload.organisationName,
            donorSector: payload.donorSector,
            ngoRegistrationId: payload.ngoRegistrationId,
            ngoCapacityPlates: payload.ngoCapacityPlates,
            vehicleType: payload.vehicleType,
            licenseNumber: payload.licenseNumber,
          });
          if (res.error) return { ok: false, error: res.error };
        }

        const profile = await hydrateUserFromSupabaseAuth(client, data.user);
        if (profile) {
          setCurrentUser(profile);
          if (isLiveSupabase) {
            await refreshWorkspace();
          }
          showToast(`Welcome to ReServe, ${profile.name}!`);
          return { ok: true, user: profile };
        }
      }

      return {
        ok: true,
        message:
          'Account created! Please check your email inbox and click the confirmation link to verify your account and open your role dashboard.',
      };
    }

    // Isolated Sample Demo Mode Registration
    if (demoAccounts.some((a) => a.profile.email.toLowerCase() === normalized)) {
      return { ok: false, error: 'An account with this email already exists. Please sign in.' };
    }
    const initials = payload.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || 'R')
      .join('');

    const profile: UserProfile = {
      id: `demo-${payload.role}-${Date.now()}`,
      name: payload.name.trim(),
      email: normalized,
      role: payload.role,
      phone: payload.phone.trim() || '+91 98000 00000',
      location: payload.location.trim() || 'Koramangala, Bengaluru',
      city: 'Bengaluru',
      latitude: payload.latitude ?? null,
      longitude: payload.longitude ?? null,
      avatarInitials: initials || 'RS',
      verified: true,
      joinedDate: new Date().toISOString().slice(0, 10),
      organisationName: payload.organisationName?.trim(),
      donorSector: payload.donorSector,
      starPoints: payload.role === 'donor' ? 100 : undefined,
      reputationRating: 5.0,
      ngoRegistrationId: payload.ngoRegistrationId?.trim(),
      ngoCapacityPlates: payload.ngoCapacityPlates || (payload.role === 'ngo' ? 200 : undefined),
      vehicleType: payload.vehicleType || (payload.role === 'delivery' ? 'Electric Scooter' : undefined),
      licenseNumber: payload.licenseNumber?.trim(),
      deliveryCommissionRate: payload.role === 'delivery' ? 18 : undefined,
      lateNightOrdersCount: payload.role === 'buyer' ? 0 : undefined,
      freeDeliveryUnlocked: false,
    };

    setDemoAccounts((prev) => [...prev, { profile, password: payload.password }]);
    setCurrentUser(profile);
    showToast(`Account created for ${profile.name}. Redirecting to your ${getRoleLabel(profile.role)} dashboard.`);
    return { ok: true, user: profile };
  };

  const requestPasswordReset = async (email: string) => {
    const normalized = email.trim().toLowerCase();
    if (!normalized) return { ok: false, error: 'Enter your registered email address.' };

    const client = getSupabaseClient();
    if (isSupabaseAuthActive && client) {
      const { error } = await client.auth.resetPasswordForEmail(normalized, {
        redirectTo: getAuthCallbackUrl(appUrl, '/reset-password'),
      });
      if (error) return { ok: false, error: error.message };
      return {
        ok: true,
        message: 'Password reset link sent! Check your email to set a new password.',
      };
    }

    const exists = demoAccounts.some((a) => a.profile.email.toLowerCase() === normalized);
    if (!exists) {
      return { ok: false, error: 'No sample account found with that email.' };
    }
    return {
      ok: true,
      message:
        'Sample Preview Mode: Supabase Auth email delivery activates once SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are configured.',
    };
  };

  const updatePassword = async (newPassword: string) => {
    if (newPassword.length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters.' };
    }
    const client = getSupabaseClient();
    if (isSupabaseAuthActive && client) {
      const { error } = await client.auth.updateUser({ password: newPassword });
      if (error) return { ok: false, error: error.message };
      showToast('Password updated successfully.');
      return { ok: true };
    }
    return { ok: true };
  };

  const logout = async () => {
    const client = getSupabaseClient();
    if (isSupabaseAuthActive && client) {
      await client.auth.signOut();
    }
    setCurrentUser(null);
    showToast('Signed out of ReServe.', 'info');
  };

  const updateProfile = async (patch: Partial<UserProfile>) => {
    if (!currentUser) return;
    const updated = { ...currentUser, ...patch };
    const client = getSupabaseClient();

    if (isLiveSupabase && client) {
      await client
        .from('profiles')
        .update({
          full_name: updated.name,
          phone: updated.phone,
          address: updated.location,
          latitude: updated.latitude ?? null,
          longitude: updated.longitude ?? null,
          late_night_orders_count: updated.lateNightOrdersCount ?? 0,
          free_delivery_unlocked: Boolean(updated.freeDeliveryUnlocked),
        })
        .eq('id', updated.id);

      if (updated.role === 'donor') {
        await client
          .from('donors')
          .update({
            organisation_name: updated.organisationName,
            sector: updated.donorSector,
            address: updated.location,
            latitude: updated.latitude ?? null,
            longitude: updated.longitude ?? null,
            star_points: updated.starPoints ?? 0,
          })
          .eq('profile_id', updated.id);
      } else if (updated.role === 'ngo') {
        await client
          .from('ngos')
          .update({
            organisation_name: updated.organisationName,
            registration_id: updated.ngoRegistrationId,
            address: updated.location,
            latitude: updated.latitude ?? null,
            longitude: updated.longitude ?? null,
            daily_plate_capacity: updated.ngoCapacityPlates ?? 200,
          })
          .eq('profile_id', updated.id);
      } else if (updated.role === 'delivery') {
        await client
          .from('delivery_partners')
          .update({
            vehicle_type: updated.vehicleType,
            license_number: updated.licenseNumber,
            current_address: updated.location,
            latitude: updated.latitude ?? null,
            longitude: updated.longitude ?? null,
          })
          .eq('profile_id', updated.id);
      }
    } else {
      setDemoAccounts((prev) =>
        prev.map((acc) => (acc.profile.id === updated.id ? { ...acc, profile: updated } : acc)),
      );
    }

    setCurrentUser(updated);
    showToast('Profile details saved.');
  };

  // --- DONOR ACTIONS ---
  const createDonation = async (input: NewDonationInput) => {
    const totalKg = input.items.reduce((sum, item) => sum + Number(item.quantityKg || 0), 0);
    const estimatedPlates = input.items.reduce(
      (sum, item) => sum + Number(item.estimatedPlates || 0),
      0,
    );
    const matchedNgo = input.matchedNgoId ? ngos.find((n) => n.id === input.matchedNgoId) : undefined;
    const earnedPoints = Math.max(50, Math.round(estimatedPlates * 1.5));
    const client = getSupabaseClient();

    if (isLiveSupabase && client && currentUser) {
      const { data: donRow, error } = await client
        .from('donations')
        .insert({
          donor_profile_id: currentUser.id,
          donor_name: input.organisationName,
          donor_sector: input.donorSector,
          pickup_address: input.pickupLocation,
          pickup_lat: input.pickupLat ?? currentUser.latitude ?? null,
          pickup_lng: input.pickupLng ?? currentUser.longitude ?? null,
          total_kg: totalKg,
          estimated_plates: estimatedPlates,
          remaining_plates: matchedNgo ? 0 : estimatedPlates,
          nutrition: input.nutrition,
          food_details: input.foodDetails,
          image_url: input.imageUrl || null,
          preparation_time: input.preparedAt,
          edibility_deadline: input.edibilityDeadline,
          edibility_hours_left: input.edibilityHoursLeft,
          status: matchedNgo ? 'NGO Accepted' : 'Listed',
          ngo_acceptance_status: matchedNgo ? 'Accepted' : 'Pending',
          matched_ngo_profile_id: matchedNgo?.id || null,
          matched_ngo_name: matchedNgo?.name || null,
        })
        .select('*')
        .single();

      if (error || !donRow) {
        showToast(error?.message || 'Failed to save donation to Supabase.', 'error');
        return null;
      }

      await client.from('food_items').insert(
        input.items.map((item) => ({
          donation_id: donRow.id,
          name: item.name,
          category: item.category,
          quantity_kg: item.quantityKg,
          estimated_plates: item.estimatedPlates,
          storage_temp: item.storageTemp,
          image_url: item.imageUrl || input.imageUrl || null,
        })),
      );

      await client.from('donor_rewards').insert({
        donor_profile_id: currentUser.id,
        points_delta: earnedPoints,
        reason: `Published surplus donation ${donRow.code}`,
        reference_donation_id: donRow.id,
      });

      await updateProfile({ starPoints: (currentUser.starPoints || 0) + earnedPoints });

      await pushLocalOrDbNotification({
        title: `New donation available: ${input.organisationName} (${estimatedPlates} plates)`,
        message: `${totalKg} kg surplus food ready at ${input.pickupLocation} until ${input.edibilityDeadline}.`,
        category: 'donation',
        eventType: 'new_donation_available',
        targetRoles: ['ngo', 'donor'],
        actionRoute: '/dashboard/ngo',
      });

      await refreshWorkspace();
      showToast(`Donation ${donRow.code} saved to Supabase.`);
      return donations.find((d) => d.id === donRow.id) || null;
    }

    // Isolated Sample Demo Mode
    const id = `DON-${Math.floor(4830 + Math.random() * 900)}`;
    const record: DonationRecord = {
      id,
      code: id,
      donorId: currentUser?.id || DEMO_USERS.donor.id,
      donorName: input.organisationName,
      donorSector: input.donorSector,
      pickupLocation: input.pickupLocation,
      pickupLat: input.pickupLat ?? currentUser?.latitude ?? null,
      pickupLng: input.pickupLng ?? currentUser?.longitude ?? null,
      items: input.items,
      totalKg,
      estimatedPlates,
      remainingPlates: matchedNgo ? 0 : estimatedPlates,
      nutrition: input.nutrition,
      foodDetails: input.foodDetails,
      imageUrl: input.imageUrl,
      preparedAt: input.preparedAt,
      edibilityDeadline: input.edibilityDeadline,
      edibilityHoursLeft: input.edibilityHoursLeft,
      status: matchedNgo ? 'NGO Accepted' : 'Listed',
      ngoAcceptanceStatus: matchedNgo ? 'Accepted' : 'Pending',
      matchedNgoId: matchedNgo?.id,
      matchedNgoName: matchedNgo?.name,
      createdAt: new Date().toISOString(),
      isSample: false,
    };

    setDonations((prev) => [record, ...prev]);

    if (currentUser?.role === 'donor') {
      await updateProfile({ starPoints: (currentUser.starPoints || 0) + earnedPoints });
    }

    await pushLocalOrDbNotification({
      title: `New donation available: ${id} (${estimatedPlates} plates)`,
      message: `${input.organisationName} published ${totalKg} kg at ${input.pickupLocation}.`,
      category: 'donation',
      eventType: 'new_donation_available',
      targetRoles: ['ngo', 'donor'],
      actionRoute: '/dashboard/ngo',
    });

    showToast(`Donation ${id} published.`);
    return record;
  };

  const updateDonation = async (
    donationId: string,
    patch: Partial<Pick<DonationRecord, 'pickupLocation' | 'edibilityDeadline' | 'foodDetails' | 'status'>>,
  ) => {
    const client = getSupabaseClient();
    if (isLiveSupabase && client) {
      await client
        .from('donations')
        .update({
          ...(patch.pickupLocation !== undefined ? { pickup_address: patch.pickupLocation } : {}),
          ...(patch.edibilityDeadline !== undefined ? { edibility_deadline: patch.edibilityDeadline } : {}),
          ...(patch.foodDetails !== undefined ? { food_details: patch.foodDetails } : {}),
          ...(patch.status !== undefined ? { status: patch.status } : {}),
        })
        .eq('id', donationId);
      await refreshWorkspace();
    } else {
      setDonations((prev) =>
        prev.map((d) => (d.id === donationId ? { ...d, ...patch } : d)),
      );
    }
    showToast('Donation details updated.');
  };

  const matchDonationToNgo = async (donationId: string, ngoId: string) => {
    const ngo = ngos.find((n) => n.id === ngoId);
    const donation = donations.find((d) => d.id === donationId);
    if (!ngo || !donation) return;

    const matchingReq = ngoRequirements.find((r) => r.ngoId === ngo.id && r.status !== 'Fulfilled');
    await acceptDonationOffer(donation.id, matchingReq?.id, ngo.id);
  };

  const createSellListing = async (input: NewSellFoodInput) => {
    const client = getSupabaseClient();

    if (isLiveSupabase && client && currentUser) {
      const { data: row, error } = await client
        .from('food_listings')
        .insert({
          donor_profile_id: currentUser.id,
          restaurant_name: currentUser.organisationName || currentUser.name,
          restaurant_rating: currentUser.reputationRating || 4.8,
          restaurant_address: currentUser.location || 'Bengaluru',
          latitude: currentUser.latitude ?? null,
          longitude: currentUser.longitude ?? null,
          title: input.title,
          description: input.description,
          category: input.category,
          image_url: input.imageUrl || null,
          visual_theme: input.visualTheme,
          original_price: input.originalPrice,
          discounted_price: input.discountedPrice,
          available_quantity: input.availableQuantity,
          preparation_time: input.preparationTime,
          availability_deadline: input.availabilityDeadline,
          is_late_night_offer: input.isLateNightOffer,
          dietary_label: input.dietaryLabel,
          calories: input.calories,
          pickup_window: input.pickupWindow,
          is_active: true,
        })
        .select('*')
        .single();

      if (error || !row) {
        showToast(error?.message || 'Failed to publish food listing.', 'error');
        return null;
      }

      await pushLocalOrDbNotification({
        title: `New discounted food offer: ${input.title}`,
        message: `${row.restaurant_name} listed ${input.availableQuantity} portions at ₹${input.discountedPrice} (was ₹${input.originalPrice}).`,
        category: 'order',
        eventType: 'new_sell_listing',
        targetRoles: ['buyer', 'donor'],
        actionRoute: '/dashboard/buyer',
      });

      await refreshWorkspace();
      showToast(`Published "${input.title}" to Buyer Marketplace.`);
      return sellListings.find((s) => s.id === row.id) || null;
    }

    const id = `SELL-${Math.floor(110 + Math.random() * 880)}`;
    const listing: SellFoodListing = {
      id,
      code: id,
      donorId: currentUser?.id || DEMO_USERS.donor.id,
      restaurantName: currentUser?.organisationName || 'Emerald Courtyard Kitchen',
      restaurantRating: currentUser?.reputationRating || 4.9,
      restaurantLocation: currentUser?.location || 'Koramangala 4th Block, Bengaluru',
      latitude: currentUser?.latitude ?? null,
      longitude: currentUser?.longitude ?? null,
      distanceKm: 1.2,
      ...input,
      isSample: false,
    };
    setSellListings((prev) => [listing, ...prev]);

    await pushLocalOrDbNotification({
      title: `New discounted food offer: ${input.title}`,
      message: `${listing.restaurantName} listed ${input.availableQuantity} portions at ₹${input.discountedPrice}.`,
      category: 'order',
      eventType: 'new_sell_listing',
      targetRoles: ['buyer', 'donor'],
      actionRoute: '/dashboard/buyer',
    });
    showToast(`Listed "${input.title}" in the Buyer Marketplace.`);
    return listing;
  };

  const updateSellListing = async (
    listingId: string,
    patch: Partial<Pick<SellFoodListing, 'discountedPrice' | 'availableQuantity' | 'availabilityDeadline'>>,
  ) => {
    const client = getSupabaseClient();
    if (isLiveSupabase && client) {
      await client
        .from('food_listings')
        .update({
          ...(patch.discountedPrice !== undefined ? { discounted_price: patch.discountedPrice } : {}),
          ...(patch.availableQuantity !== undefined ? { available_quantity: patch.availableQuantity } : {}),
          ...(patch.availabilityDeadline !== undefined ? { availability_deadline: patch.availabilityDeadline } : {}),
        })
        .eq('id', listingId);
      await refreshWorkspace();
    } else {
      setSellListings((prev) =>
        prev.map((l) => (l.id === listingId ? { ...l, ...patch } : l)),
      );
    }
    showToast('Food listing updated.');
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus) => {
    const client = getSupabaseClient();
    const order = orders.find((o) => o.id === orderId);

    if (isLiveSupabase && client) {
      const { error } = await client
        .from('buyer_orders')
        .update({
          status,
          estimated_arrival_mins: status === 'Delivered' ? 0 : status === 'Out for Delivery' ? 12 : 20,
        })
        .eq('id', orderId);
      if (error) {
        showToast(error.message, 'error');
        return;
      }
      await refreshWorkspace();
    } else {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status,
                estimatedArrivalMins:
                  status === 'Delivered' ? 0 : status === 'Out for Delivery' ? 12 : o.estimatedArrivalMins,
              }
            : o,
        ),
      );
    }

    await pushLocalOrDbNotification({
      title: `Order ${order?.code || orderId} status changed: ${status}`,
      message: `${order?.restaurantName || 'Kitchen'} updated your order status to ${status}.`,
      category: 'order',
      eventType: 'order_status_changed',
      targetRoles: ['buyer', 'donor'],
      actionRoute: '/dashboard/buyer',
    });
    showToast(`Order ${order?.code || orderId} updated to ${status}.`);
  };

  // --- NGO ACTIONS ---
  const createNgoRequirement = async (input: NewNgoRequirementInput) => {
    const client = getSupabaseClient();

    if (isLiveSupabase && client && currentUser) {
      const { data: row, error } = await client
        .from('ngo_requirements')
        .insert({
          ngo_profile_id: currentUser.id,
          ngo_name: currentUser.organisationName || currentUser.name,
          location_address: input.location?.trim() || currentUser.location || 'Bengaluru',
          latitude: input.latitude ?? currentUser.latitude ?? null,
          longitude: input.longitude ?? currentUser.longitude ?? null,
          required_plates: input.requiredPlates,
          required_kg: input.requiredKg,
          fulfilled_plates: 0,
          food_categories: input.foodCategories,
          required_delivery_time: input.requiredDeliveryTime,
          urgency: input.urgency,
          status: 'Open',
        })
        .select('*')
        .single();

      if (error || !row) {
        showToast(error?.message || 'Failed to save NGO requirement.', 'error');
        return null;
      }

      await pushLocalOrDbNotification({
        title: `NGO Food Requirement: ${input.requiredPlates} plates needed`,
        message: `${row.ngo_name} needs ${input.requiredPlates} plates (${input.requiredKg} kg) by ${input.requiredDeliveryTime}.`,
        category: 'urgent',
        eventType: 'ngo_requirement_created',
        targetRoles: ['donor', 'ngo'],
        actionRoute: '/dashboard/donor',
      });

      await refreshWorkspace();
      showToast(`Requirement ${row.code} saved to Supabase.`);
      return ngoRequirements.find((r) => r.id === row.id) || null;
    }

    const id = `REQ-${Math.floor(310 + Math.random() * 600)}`;
    const req: NgoRequirement = {
      id,
      code: id,
      ngoId: currentUser?.id || DEMO_USERS.ngo.id,
      ngoName: currentUser?.organisationName || 'Hope Foundation Community Kitchen',
      location: input.location?.trim() || currentUser?.location || 'Indiranagar 100ft Road, Bengaluru',
      latitude: input.latitude ?? currentUser?.latitude ?? null,
      longitude: input.longitude ?? currentUser?.longitude ?? null,
      requiredPlates: input.requiredPlates,
      requiredKg: input.requiredKg,
      fulfilledPlates: 0,
      foodCategories: input.foodCategories,
      requiredDeliveryTime: input.requiredDeliveryTime,
      specialRequirements: input.specialRequirements?.trim() || undefined,
      urgency: input.urgency,
      coordinatedDonationIds: [],
      contributions: [],
      status: 'Open',
      createdAt: new Date().toISOString(),
      isSample: false,
    };
    setNgoRequirements((prev) => [req, ...prev]);
    await pushLocalOrDbNotification({
      title: `NGO Food Requirement: ${input.requiredPlates} plates needed`,
      message: `${req.ngoName} requires ${input.requiredPlates} plates by ${input.requiredDeliveryTime}.`,
      category: 'urgent',
      eventType: 'ngo_requirement_created',
      targetRoles: ['donor', 'ngo'],
    });
    showToast(`Requirement ${id} published.`);
    return req;
  };

  const updateNgoRequirement = async (
    requirementId: string,
    patch: Partial<
      Pick<
        NgoRequirement,
        'requiredPlates' | 'requiredKg' | 'urgency' | 'requiredDeliveryTime' | 'specialRequirements'
      >
    >,
  ) => {
    const client = getSupabaseClient();
    if (isLiveSupabase && client) {
      await client
        .from('ngo_requirements')
        .update({
          ...(patch.requiredPlates !== undefined ? { required_plates: patch.requiredPlates } : {}),
          ...(patch.requiredKg !== undefined ? { required_kg: patch.requiredKg } : {}),
          ...(patch.urgency !== undefined ? { urgency: patch.urgency } : {}),
          ...(patch.requiredDeliveryTime !== undefined ? { required_delivery_time: patch.requiredDeliveryTime } : {}),
        })
        .eq('id', requirementId);
      await refreshWorkspace();
    } else {
      setNgoRequirements((prev) =>
        prev.map((r) => (r.id === requirementId ? { ...r, ...patch } : r)),
      );
    }
    showToast('NGO requirement updated.');
  };

  const acceptDonationOffer = async (
    donationId: string,
    requirementId?: string,
    overrideNgoId?: string,
  ) => {
    const donation = donations.find((d) => d.id === donationId);
    if (!donation) return;

    const overriddenNgo = overrideNgoId ? ngos.find((n) => n.id === overrideNgoId) : undefined;
    const ngoId = overriddenNgo?.id || currentUser?.id || DEMO_USERS.ngo.id;
    const ngoName =
      overriddenNgo?.name || currentUser?.organisationName || 'Hope Foundation Community Kitchen';
    const ngoLoc =
      overriddenNgo?.location || currentUser?.location || 'Indiranagar 100ft Road, Bengaluru';
    const targetReq =
      (requirementId ? ngoRequirements.find((r) => r.id === requirementId) : ngoRequirements.find((r) => r.ngoId === ngoId && r.status !== 'Fulfilled') || ngoRequirements[0]) ||
      null;
    const distanceKm =
      calculateDistanceKm(
        donation.pickupLat,
        donation.pickupLng,
        overriddenNgo?.latitude ?? currentUser?.latitude,
        overriddenNgo?.longitude ?? currentUser?.longitude,
      ) ?? 3.2;

    const client = getSupabaseClient();

    if (isLiveSupabase && client && currentUser) {
      await client
        .from('donations')
        .update({
          status: 'NGO Accepted',
          ngo_acceptance_status: 'Accepted',
          matched_ngo_profile_id: ngoId,
          matched_ngo_name: ngoName,
          remaining_plates: 0,
        })
        .eq('id', donationId);

      if (targetReq) {
        await client.from('donation_matches').upsert({
          donation_id: donationId,
          ngo_requirement_id: targetReq.id,
          ngo_profile_id: ngoId,
          donor_profile_id: donation.donorId,
          matched_plates: donation.estimatedPlates,
          matched_kg: donation.totalKg,
          status: 'Accepted',
        });

        const nextFulfilled = targetReq.fulfilledPlates + donation.estimatedPlates;
        await client
          .from('ngo_requirements')
          .update({
            fulfilled_plates: nextFulfilled,
            status: nextFulfilled >= targetReq.requiredPlates ? 'Fulfilled' : 'Partially Matched',
          })
          .eq('id', targetReq.id);
      }

      // Create delivery request automatically on NGO acceptance (Step 5 of core workflow)
      const { data: delRow } = await client
        .from('delivery_assignments')
        .insert({
          assignment_type: 'NGO Donation',
          donation_id: donationId,
          donor_profile_id: donation.donorId,
          recipient_profile_id: ngoId,
          donor_name: donation.donorName,
          pickup_address: donation.pickupLocation,
          pickup_lat: donation.pickupLat ?? null,
          pickup_lng: donation.pickupLng ?? null,
          destination_name: ngoName,
          destination_address: ngoLoc,
          destination_lat: currentUser.latitude ?? null,
          destination_lng: currentUser.longitude ?? null,
          food_summary: `${donation.items.map((i) => i.name).join(' + ')} (${donation.totalKg} kg / ${donation.estimatedPlates} plates)`,
          quantity_kg: donation.totalKg,
          plates_count: donation.estimatedPlates,
          edibility_deadline: donation.edibilityDeadline,
          distance_km: distanceKm,
          estimated_arrival_mins: Math.max(10, Math.round(distanceKm * 4 + 8)),
          commission_amount: Math.round(120 + donation.totalKg * 3.5),
          bonus_amount: donation.edibilityHoursLeft <= 3 ? 50 : 25,
          status: 'Pending Acceptance',
        })
        .select('*')
        .single();

      await pushLocalOrDbNotification({
        title: `Donation accepted by ${ngoName}`,
        message: `${donation.code || donation.id} (${donation.estimatedPlates} plates) was accepted. Delivery request ${delRow?.code || ''} created.`,
        category: 'donation',
        eventType: 'donation_accepted',
        targetRoles: ['donor', 'ngo'],
        actionRoute: '/dashboard/donor',
      });

      await pushLocalOrDbNotification({
        title: `Delivery request created: ${delRow?.code || 'New Dispatch'}`,
        message: `Pickup ${donation.totalKg} kg from ${donation.donorName} to ${ngoName} (${distanceKm} km).`,
        category: 'delivery',
        eventType: 'delivery_request_created',
        targetRoles: ['delivery'],
        actionRoute: '/dashboard/delivery',
      });

      await refreshWorkspace();
      showToast(`Accepted ${donation.code || donation.id} and created delivery request.`);
      return;
    }

    // Sample Demo Mode
    const deliveryId = `DEL-${Math.floor(910 + Math.random() * 80)}`;
    setDonations((prev) =>
      prev.map((d) =>
        d.id === donationId
          ? {
              ...d,
              status: 'NGO Accepted',
              ngoAcceptanceStatus: 'Accepted',
              matchedNgoId: ngoId,
              matchedNgoName: ngoName,
              remainingPlates: 0,
              deliveryId,
            }
          : d,
      ),
    );

    if (targetReq) {
      setNgoRequirements((prev) =>
        prev.map((r) => {
          if (r.id !== targetReq.id) return r;
          if (r.coordinatedDonationIds.includes(donationId)) return r;
          const nextContributions = [
            ...r.contributions,
            {
              id: `match-${Date.now()}`,
              donationId: donation.id,
              donationCode: donation.code || donation.id,
              donorName: donation.donorName,
              matchedPlates: donation.estimatedPlates,
              matchedKg: donation.totalKg,
              status: 'Accepted' as const,
            },
          ];
          const nextFulfilled = nextContributions.reduce((s, c) => s + c.matchedPlates, 0);
          return {
            ...r,
            coordinatedDonationIds: [...r.coordinatedDonationIds, donationId],
            contributions: nextContributions,
            fulfilledPlates: nextFulfilled,
            status: nextFulfilled >= r.requiredPlates ? 'Fulfilled' : 'Partially Matched',
          };
        }),
      );
    }

    if (!deliveries.some((d) => d.referenceId === donationId)) {
      const newDel: DeliveryRecord = {
        id: deliveryId,
        code: deliveryId,
        type: 'NGO Donation',
        referenceId: donationId,
        donorId: donation.donorId,
        recipientId: ngoId,
        donorName: donation.donorName,
        pickupLocation: donation.pickupLocation,
        pickupLat: donation.pickupLat ?? null,
        pickupLng: donation.pickupLng ?? null,
        destinationName: ngoName,
        destinationLocation: ngoLoc,
        destinationLat: currentUser?.latitude ?? null,
        destinationLng: currentUser?.longitude ?? null,
        foodSummary: `${donation.items.map((i) => i.name).join(' + ')} (${donation.totalKg} kg / ${donation.estimatedPlates} plates)`,
        quantityKg: donation.totalKg,
        platesCount: donation.estimatedPlates,
        edibilityDeadline: donation.edibilityDeadline,
        distanceKm,
        estimatedArrivalMins: Math.max(10, Math.round(distanceKm * 4 + 8)),
        commissionAmount: Math.round(120 + donation.totalKg * 3.5),
        bonusAmount: 40,
        status: 'Pending Acceptance',
        locationSharingActive: false,
        handoverOtp: String(Math.floor(1000 + Math.random() * 9000)),
        trackingEvents: [],
        createdAt: new Date().toISOString(),
        isSample: false,
      };
      setDeliveries((prev) => [newDel, ...prev]);
    }

    await pushLocalOrDbNotification({
      title: `Donation accepted: ${donation.code || donation.id}`,
      message: `${ngoName} accepted ${donation.estimatedPlates} plates. Delivery request ${deliveryId} created.`,
      category: 'donation',
      eventType: 'donation_accepted',
      targetRoles: ['donor', 'ngo', 'delivery'],
      actionRoute: '/dashboard/delivery',
    });
    showToast(`Accepted ${donation.code || donation.id} and created delivery request ${deliveryId}.`);
  };

  const rejectDonationOffer = async (donationId: string, reason = 'Capacity reached for this slot') => {
    const donation = donations.find((d) => d.id === donationId);
    if (!donation) return;
    const ngoName = currentUser?.organisationName || 'NGO Partner';
    const client = getSupabaseClient();

    if (isLiveSupabase && client) {
      await client
        .from('donations')
        .update({
          status: 'NGO Rejected',
          ngo_acceptance_status: 'Rejected',
        })
        .eq('id', donationId);
      await refreshWorkspace();
    } else {
      setDonations((prev) =>
        prev.map((d) =>
          d.id === donationId
            ? { ...d, status: 'NGO Rejected', ngoAcceptanceStatus: 'Rejected' }
            : d,
        ),
      );
    }

    await pushLocalOrDbNotification({
      title: `Donation rejected: ${donation.code || donation.id}`,
      message: `${ngoName} declined the offer (${reason}). Available for other nearby NGOs.`,
      category: 'urgent',
      eventType: 'donation_rejected',
      targetRoles: ['donor', 'ngo'],
      actionRoute: '/dashboard/donor',
    });
    showToast(`Declined ${donation.code || donation.id}. Donor notified.`, 'info');
  };

  const coordinateMultipleDonors = async (requirementId: string, donationIds: string[]) => {
    if (donationIds.length === 0) return;
    for (const donId of donationIds) {
      await acceptDonationOffer(donId, requirementId);
    }
    showToast(`Connected ${donationIds.length} donor batch(es) to requirement.`);
  };

  const assignDeliveryPartner = async (donationId: string, runnerName = 'Nearby Partner Requested') => {
    const donation = donations.find((d) => d.id === donationId);
    if (!donation) return;
    const existingDelivery = deliveries.find((d) => d.referenceId === donationId);
    if (!existingDelivery) {
      await acceptDonationOffer(donationId);
      return;
    }

    const client = getSupabaseClient();
    if (isLiveSupabase && client) {
      await client
        .from('delivery_assignments')
        .update({ status: 'Pending Acceptance', runner_name: runnerName })
        .eq('id', existingDelivery.id);
      await refreshWorkspace();
    }

    await pushLocalOrDbNotification({
      title: `Delivery request broadcast for ${donation.code || donation.id}`,
      message: `${donation.estimatedPlates} plates ready for pickup from ${donation.donorName}.`,
      category: 'delivery',
      eventType: 'delivery_request_created',
      targetRoles: ['delivery', 'ngo', 'donor'],
      actionRoute: '/dashboard/delivery',
    });
    showToast(`Delivery partner request broadcast for ${donation.code || donation.id}.`);
  };

  const confirmFoodAcceptanceAndRate = async (
    donationId: string,
    feedback: {
      freshnessScore: number;
      packagingIntact: boolean;
      temperatureSafe: boolean;
      notes: string;
      foodCondition: RatingFeedback['foodCondition'];
    },
  ) => {
    const donation = donations.find((d) => d.id === donationId);
    if (!donation) return;
    const ngoName = currentUser?.organisationName || 'Hope Foundation Community Kitchen';
    const client = getSupabaseClient();

    if (isLiveSupabase && client && currentUser) {
      await client
        .from('donations')
        .update({ status: 'Completed', ngo_acceptance_status: 'Accepted' })
        .eq('id', donationId);

      await client
        .from('donation_matches')
        .update({ status: 'Completed' })
        .eq('donation_id', donationId);

      await client.from('ratings_feedback').insert({
        donation_id: donationId,
        from_profile_id: currentUser.id,
        from_name: ngoName,
        from_role: 'ngo',
        to_profile_id: donation.donorId,
        to_name: donation.donorName,
        score: feedback.freshnessScore,
        food_condition: feedback.foodCondition || 'Fresh & Warm',
        packaging_intact: feedback.packagingIntact,
        temperature_safe: feedback.temperatureSafe,
        comment: feedback.notes,
      });

      await pushLocalOrDbNotification({
        title: `NGO confirmed handover & rated ${feedback.freshnessScore}/5`,
        message: `${ngoName} confirmed safe receipt of ${donation.code || donation.id} (${donation.estimatedPlates} plates). Donation marked Completed.`,
        category: 'donation',
        eventType: 'ngo_confirms_handover',
        targetRoles: ['donor', 'ngo', 'delivery'],
        actionRoute: '/dashboard/donor',
      });

      await refreshWorkspace();
      showToast(`Handover confirmed and ${feedback.freshnessScore}-star feedback saved.`);
      return;
    }

    // Sample Demo Mode
    setDonations((prev) =>
      prev.map((d) =>
        d.id === donationId
          ? {
              ...d,
              status: 'Completed',
              conditionFeedback: {
                freshnessScore: feedback.freshnessScore,
                packagingIntact: feedback.packagingIntact,
                temperatureSafe: feedback.temperatureSafe,
                notes: feedback.notes,
                ratedByNgo: ngoName,
                submittedAt: 'Just now',
              },
            }
          : d,
      ),
    );

    setRatings((prev) => [
      {
        id: `RAT-${Date.now()}`,
        donationId,
        fromName: ngoName,
        fromRole: 'ngo',
        toId: donation.donorId,
        toName: donation.donorName,
        score: feedback.freshnessScore,
        foodCondition: feedback.foodCondition,
        comment: feedback.notes,
        date: 'Just now',
        isSample: false,
      },
      ...prev,
    ]);

    await pushLocalOrDbNotification({
      title: `NGO confirmed handover & rated ${feedback.freshnessScore}/5`,
      message: `${ngoName} verified ${donation.estimatedPlates} plates from ${donation.code || donation.id}.`,
      category: 'donation',
      eventType: 'ngo_confirms_handover',
      targetRoles: ['donor', 'ngo'],
    });
    showToast(`Handover confirmed and ${feedback.freshnessScore}-star feedback sent.`);
  };

  // --- DELIVERY PARTNER ACTIONS ---
  const acceptDeliveryRequest = async (deliveryId: string) => {
    const target = deliveries.find((d) => d.id === deliveryId);
    if (!target) return;

    const runnerId = currentUser?.id || DEMO_USERS.delivery.id;
    const runnerName = currentUser?.name || DEMO_USERS.delivery.name;
    const runnerVehicle = `${currentUser?.vehicleType || 'Refrigerated Van'} · ${currentUser?.licenseNumber || 'Verified'}`;
    const client = getSupabaseClient();

    if (isLiveSupabase && client) {
      await client
        .from('delivery_assignments')
        .update({
          status: 'Accepted',
          runner_profile_id: runnerId,
          runner_name: runnerName,
          runner_vehicle: runnerVehicle,
        })
        .eq('id', deliveryId);

      await client.from('delivery_tracking_events').insert({
        delivery_id: deliveryId,
        runner_profile_id: runnerId,
        status: 'Accepted',
        note: `Delivery partner ${runnerName} accepted dispatch`,
        location_label: currentUser?.location || target.pickupLocation,
        latitude: currentUser?.latitude ?? null,
        longitude: currentUser?.longitude ?? null,
        is_gps_verified: Boolean(currentUser?.latitude && currentUser?.longitude),
      });

      if (target.type === 'NGO Donation') {
        await client
          .from('donations')
          .update({ status: 'Runner Assigned' })
          .eq('id', target.referenceId);
      } else {
        await client
          .from('buyer_orders')
          .update({ status: 'Runner Assigned' })
          .eq('id', target.referenceId);
      }

      await pushLocalOrDbNotification({
        title: `Delivery partner assigned: ${runnerName}`,
        message: `Accepted ${target.code || target.id} for pickup from ${target.donorName}.`,
        category: 'delivery',
        eventType: 'delivery_partner_assigned',
        targetRoles: ['donor', 'ngo', 'buyer', 'delivery'],
      });

      await refreshWorkspace();
      showToast(`Accepted delivery ${target.code || target.id}.`);
      return;
    }

    setDeliveries((prev) =>
      prev.map((d) =>
        d.id === deliveryId
          ? {
              ...d,
              status: 'Accepted',
              runnerId,
              runnerName,
              runnerVehicle,
              trackingEvents: [
                ...d.trackingEvents,
                {
                  id: `trk-${Date.now()}`,
                  status: 'Accepted',
                  note: `${runnerName} accepted dispatch`,
                  locationLabel: currentUser?.location || d.pickupLocation,
                  isGpsVerified: Boolean(currentUser?.latitude && currentUser?.longitude),
                  timestamp: 'Just now',
                },
              ],
            }
          : d,
      ),
    );

    if (target.type === 'NGO Donation') {
      setDonations((prev) =>
        prev.map((don) =>
          don.id === target.referenceId
            ? { ...don, status: 'Runner Assigned', runnerName, deliveryId }
            : don,
        ),
      );
    } else {
      setOrders((prev) =>
        prev.map((ord) =>
          ord.id === target.referenceId
            ? { ...ord, status: 'Runner Assigned', runnerName, deliveryId }
            : ord,
        ),
      );
    }

    await pushLocalOrDbNotification({
      title: `Delivery partner assigned: ${runnerName}`,
      message: `En route to ${target.donorName} for pickup.`,
      category: 'delivery',
      eventType: 'delivery_partner_assigned',
      targetRoles: ['donor', 'ngo', 'buyer', 'delivery'],
    });
    showToast(`Accepted delivery ${target.code || target.id}.`);
  };

  const rejectDeliveryRequest = async (deliveryId: string) => {
    const client = getSupabaseClient();
    if (isLiveSupabase && client) {
      await client
        .from('delivery_assignments')
        .update({ status: 'Rejected' })
        .eq('id', deliveryId);
      await refreshWorkspace();
    } else {
      setDeliveries((prev) =>
        prev.map((d) => (d.id === deliveryId ? { ...d, status: 'Rejected' } : d)),
      );
    }
    showToast(`Declined delivery request.`, 'info');
  };

  const advanceDeliveryStage = async (deliveryId: string, otpInput?: string) => {
    const target = deliveries.find((d) => d.id === deliveryId);
    if (!target) return { ok: false, error: 'Delivery not found.' };

    let nextStatus = target.status;
    let eta = target.estimatedArrivalMins;
    let eventType = 'delivery_updated';
    let notifTitle = '';

    if (target.status === 'Accepted') {
      nextStatus = 'Collected';
      eta = Math.max(8, target.estimatedArrivalMins - 3);
      eventType = 'food_collected';
      notifTitle = `Food collected from ${target.donorName}`;
    } else if (target.status === 'Collected') {
      nextStatus = 'In Transit';
      eta = Math.max(4, Math.round(target.estimatedArrivalMins / 2));
      eventType = 'food_in_transit';
      notifTitle = `Food in transit to ${target.destinationName}`;
    } else if (target.status === 'In Transit') {
      nextStatus = 'Arrived at NGO';
      eta = 1;
      eventType = 'food_delivered';
      notifTitle = `Runner arrived at ${target.destinationName}`;
    } else if (target.status === 'Arrived at NGO') {
      if (otpInput && otpInput.trim() !== target.handoverOtp) {
        return {
          ok: false,
          error: `Handover code mismatch. Expected OTP: ${target.handoverOtp}`,
        };
      }
      nextStatus = 'Handed Over';
      eta = 0;
      eventType = 'food_delivered';
      notifTitle = `Food handed over to ${target.destinationName}`;
    }

    const nowIso = new Date().toISOString();
    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const client = getSupabaseClient();

    if (isLiveSupabase && client) {
      await client
        .from('delivery_assignments')
        .update({
          status: nextStatus,
          estimated_arrival_mins: eta,
          collected_at: nextStatus === 'Collected' ? nowIso : undefined,
          arrived_at: nextStatus === 'Arrived at NGO' ? nowIso : undefined,
          handed_over_at: nextStatus === 'Handed Over' ? nowIso : undefined,
        })
        .eq('id', deliveryId);

      await client.from('delivery_tracking_events').insert({
        delivery_id: deliveryId,
        runner_profile_id: currentUser?.id || null,
        status: nextStatus,
        note: notifTitle,
        location_label: target.lastReportedAddress || target.destinationLocation,
        latitude: target.lastReportedLat ?? null,
        longitude: target.lastReportedLng ?? null,
        is_gps_verified: Boolean(target.lastReportedLat && target.lastReportedLng),
      });

      if (target.type === 'NGO Donation') {
        const donStatus =
          nextStatus === 'Collected'
            ? 'Collected'
            : nextStatus === 'In Transit'
              ? 'In Transit'
              : 'Delivered';
        await client.from('donations').update({ status: donStatus }).eq('id', target.referenceId);
      } else {
        const ordStatus: OrderStatus =
          nextStatus === 'Handed Over' ? 'Delivered' : 'Out for Delivery';
        await client
          .from('buyer_orders')
          .update({ status: ordStatus, estimated_arrival_mins: eta })
          .eq('id', target.referenceId);
      }

      await pushLocalOrDbNotification({
        title: notifTitle,
        message: `${target.foodSummary} · Status: ${nextStatus}${nextStatus === 'Arrived at NGO' ? ` · OTP: ${target.handoverOtp}` : ''}.`,
        category: 'delivery',
        eventType,
        targetRoles: ['donor', 'ngo', 'buyer', 'delivery'],
      });

      await refreshWorkspace();
      showToast(`Delivery moved to "${nextStatus}".`);
      return { ok: true };
    }

    // Sample Demo Mode
    setDeliveries((prev) =>
      prev.map((d) =>
        d.id === deliveryId
          ? {
              ...d,
              status: nextStatus,
              estimatedArrivalMins: eta,
              collectionConfirmedAt: nextStatus === 'Collected' ? nowLabel : d.collectionConfirmedAt,
              arrivedAt: nextStatus === 'Arrived at NGO' ? nowLabel : d.arrivedAt,
              handedOverAt: nextStatus === 'Handed Over' ? nowLabel : d.handedOverAt,
              trackingEvents: [
                ...d.trackingEvents,
                {
                  id: `trk-${Date.now()}`,
                  status: nextStatus,
                  note: notifTitle,
                  locationLabel: d.lastReportedAddress || d.destinationLocation,
                  latitude: d.lastReportedLat ?? null,
                  longitude: d.lastReportedLng ?? null,
                  isGpsVerified: Boolean(d.lastReportedLat && d.lastReportedLng),
                  timestamp: nowLabel,
                },
              ],
            }
          : d,
      ),
    );

    if (target.type === 'NGO Donation') {
      const donStatus =
        nextStatus === 'Collected'
          ? 'Collected'
          : nextStatus === 'In Transit'
            ? 'In Transit'
            : 'Delivered';
      setDonations((prev) =>
        prev.map((don) => (don.id === target.referenceId ? { ...don, status: donStatus } : don)),
      );
    } else {
      const ordStatus: OrderStatus = nextStatus === 'Handed Over' ? 'Delivered' : 'Out for Delivery';
      setOrders((prev) =>
        prev.map((ord) =>
          ord.id === target.referenceId
            ? { ...ord, status: ordStatus, estimatedArrivalMins: eta }
            : ord,
        ),
      );
    }

    await pushLocalOrDbNotification({
      title: notifTitle,
      message: `${target.foodSummary} · Status: ${nextStatus}.`,
      category: 'delivery',
      eventType,
      targetRoles: ['donor', 'ngo', 'buyer', 'delivery'],
    });
    showToast(`Delivery ${target.code || target.id} moved to "${nextStatus}".`);
    return { ok: true };
  };

  const shareDeliveryLocationCheckpoint = async (
    deliveryId: string,
    checkpoint: {
      latitude?: number | null;
      longitude?: number | null;
      locationLabel: string;
      isGpsVerified: boolean;
    },
  ) => {
    const target = deliveries.find((d) => d.id === deliveryId);
    if (!target) return;
    const nowIso = new Date().toISOString();
    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const client = getSupabaseClient();

    if (isLiveSupabase && client) {
      await client
        .from('delivery_assignments')
        .update({
          location_sharing_enabled: true,
          last_reported_lat: checkpoint.latitude ?? null,
          last_reported_lng: checkpoint.longitude ?? null,
          last_reported_address: checkpoint.locationLabel,
          last_location_updated_at: nowIso,
        })
        .eq('id', deliveryId);

      await client.from('delivery_tracking_events').insert({
        delivery_id: deliveryId,
        runner_profile_id: currentUser?.id || null,
        status: target.status,
        note: checkpoint.isGpsVerified
          ? 'Shared verified browser GPS location'
          : 'Updated manual location checkpoint',
        latitude: checkpoint.latitude ?? null,
        longitude: checkpoint.longitude ?? null,
        location_label: checkpoint.locationLabel,
        is_gps_verified: checkpoint.isGpsVerified,
      });

      await refreshWorkspace();
      showToast(
        checkpoint.isGpsVerified
          ? 'Browser GPS location checkpoint shared.'
          : 'Manual location checkpoint saved.',
      );
      return;
    }

    setDeliveries((prev) =>
      prev.map((d) =>
        d.id === deliveryId
          ? {
              ...d,
              locationSharingActive: true,
              lastReportedLat: checkpoint.latitude ?? null,
              lastReportedLng: checkpoint.longitude ?? null,
              lastReportedAddress: checkpoint.locationLabel,
              lastLocationUpdatedAt: nowLabel,
              trackingEvents: [
                ...d.trackingEvents,
                {
                  id: `trk-${Date.now()}`,
                  status: d.status,
                  note: checkpoint.isGpsVerified
                    ? 'Shared verified browser GPS location'
                    : 'Updated manual location checkpoint',
                  latitude: checkpoint.latitude ?? null,
                  longitude: checkpoint.longitude ?? null,
                  locationLabel: checkpoint.locationLabel,
                  isGpsVerified: checkpoint.isGpsVerified,
                  timestamp: nowLabel,
                },
              ],
            }
          : d,
      ),
    );
    showToast(
      checkpoint.isGpsVerified
        ? 'Browser GPS location checkpoint shared.'
        : 'Manual location checkpoint saved.',
    );
  };

  // --- BUYER ACTIONS ---
  const addToCart = (listing: SellFoodListing) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.listing.id === listing.id);
      if (existing) {
        if (existing.quantity >= listing.availableQuantity) return prev;
        return prev.map((c) =>
          c.listing.id === listing.id ? { ...c, quantity: c.quantity + 1 } : c,
        );
      }
      return [...prev, { listing, quantity: 1 }];
    });
    showToast(`Added "${listing.title}" to cart.`);
  };

  const updateCartQty = (listingId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.listing.id !== listingId) return c;
          const next = Math.min(c.listing.availableQuantity, c.quantity + delta);
          return { ...c, quantity: next };
        })
        .filter((c) => c.quantity > 0),
    );
  };

  const removeFromCart = (listingId: string) => {
    setCart((prev) => prev.filter((c) => c.listing.id !== listingId));
  };

  const clearCart = () => setCart([]);

  const placeBuyerOrder = async (
    deliveryLocation: string,
    coords?: { latitude?: number | null; longitude?: number | null },
  ) => {
    if (cart.length === 0) return null;
    const subtotal = cart.reduce((sum, c) => sum + c.listing.discountedPrice * c.quantity, 0);
    const hasLateNight = cart.some((c) => c.listing.isLateNightOffer);
    const currentCount = currentUser?.lateNightOrdersCount ?? 0;
    const nextLateNightCount = hasLateNight ? currentCount + 1 : currentCount;
    const freeDeliveryEligible =
      Boolean(currentUser?.freeDeliveryUnlocked) || nextLateNightCount >= 15;
    const deliveryFee = freeDeliveryEligible ? 0 : 35;
    const primaryListing = cart[0].listing;
    const address = deliveryLocation.trim() || currentUser?.location || 'Koramangala, Bengaluru';
    const client = getSupabaseClient();

    if (isLiveSupabase && client && currentUser) {
      const { data: orderRow, error } = await client
        .from('buyer_orders')
        .insert({
          buyer_profile_id: currentUser.id,
          donor_profile_id: primaryListing.donorId,
          buyer_name: currentUser.name,
          delivery_address: address,
          delivery_lat: coords?.latitude ?? currentUser.latitude ?? null,
          delivery_lng: coords?.longitude ?? currentUser.longitude ?? null,
          restaurant_name: primaryListing.restaurantName,
          subtotal,
          delivery_fee: deliveryFee,
          free_delivery_applied: freeDeliveryEligible,
          total_amount: subtotal + deliveryFee,
          is_late_night_order: hasLateNight,
          status: 'Confirmed',
          estimated_arrival_mins: 24,
        })
        .select('*')
        .single();

      if (error || !orderRow) {
        showToast(error?.message || 'Could not place order.', 'error');
        return null;
      }

      await client.from('buyer_order_items').insert(
        cart.map((c) => ({
          order_id: orderRow.id,
          listing_id: c.listing.id,
          title: c.listing.title,
          quantity: c.quantity,
          unit_price: c.listing.discountedPrice,
          original_unit_price: c.listing.originalPrice,
        })),
      );

      // Decrement stock in food_listings
      for (const item of cart) {
        await client
          .from('food_listings')
          .update({ available_quantity: Math.max(0, item.listing.availableQuantity - item.quantity) })
          .eq('id', item.listing.id);
      }

      // Queue delivery assignment for Delivery Partners
      await client.from('delivery_assignments').insert({
        assignment_type: 'Buyer Order',
        order_id: orderRow.id,
        donor_profile_id: primaryListing.donorId,
        recipient_profile_id: currentUser.id,
        donor_name: primaryListing.restaurantName,
        pickup_address: primaryListing.restaurantLocation,
        pickup_lat: primaryListing.latitude ?? null,
        pickup_lng: primaryListing.longitude ?? null,
        destination_name: currentUser.name,
        destination_address: address,
        destination_lat: coords?.latitude ?? currentUser.latitude ?? null,
        destination_lng: coords?.longitude ?? currentUser.longitude ?? null,
        food_summary: cart.map((c) => `${c.quantity}x ${c.listing.title}`).join(', '),
        quantity_kg: Number((cart.reduce((s, c) => s + c.quantity, 0) * 0.8).toFixed(1)),
        plates_count: cart.reduce((s, c) => s + c.quantity, 0),
        edibility_deadline: primaryListing.availabilityDeadline,
        distance_km: primaryListing.distanceKm || 2.0,
        estimated_arrival_mins: 20,
        commission_amount: 75,
        bonus_amount: hasLateNight ? 25 : 10,
        status: 'Pending Acceptance',
      });

      await updateProfile({
        lateNightOrdersCount: nextLateNightCount,
        freeDeliveryUnlocked: freeDeliveryEligible,
      });

      await pushLocalOrDbNotification({
        title: `New buyer order ${orderRow.code} placed`,
        message: `${currentUser.name} ordered ₹${subtotal + deliveryFee} from ${primaryListing.restaurantName}.`,
        category: 'order',
        eventType: 'new_buyer_order',
        targetRoles: ['donor', 'buyer', 'delivery'],
        actionRoute: '/dashboard/donor',
      });

      clearCart();
      await refreshWorkspace();
      showToast(`Order ${orderRow.code} saved to Supabase.`);
      return orders.find((o) => o.id === orderRow.id) || null;
    }

    // Sample Demo Mode
    const orderId = `ORD-${Math.floor(7750 + Math.random() * 900)}`;
    const deliveryId = `DEL-${Math.floor(940 + Math.random() * 50)}`;
    const order: BuyerOrder = {
      id: orderId,
      code: orderId,
      buyerId: currentUser?.id || DEMO_USERS.buyer.id,
      buyerName: currentUser?.name || DEMO_USERS.buyer.name,
      buyerLocation: address,
      deliveryLat: coords?.latitude ?? currentUser?.latitude ?? null,
      deliveryLng: coords?.longitude ?? currentUser?.longitude ?? null,
      donorId: primaryListing.donorId,
      restaurantName: primaryListing.restaurantName,
      items: cart.map((c) => ({
        listingId: c.listing.id,
        title: c.listing.title,
        quantity: c.quantity,
        unitPrice: c.listing.discountedPrice,
        originalUnitPrice: c.listing.originalPrice,
      })),
      subtotal,
      deliveryFee,
      freeDeliveryApplied: freeDeliveryEligible,
      totalAmount: subtotal + deliveryFee,
      isLateNightOrder: hasLateNight,
      status: 'Confirmed',
      deliveryId,
      runnerName: 'Awaiting runner assignment',
      estimatedArrivalMins: 24,
      createdAt: 'Just now',
      isSample: false,
    };

    setOrders((prev) => [order, ...prev]);
    setSellListings((prev) =>
      prev.map((l) => {
        const bought = cart.find((c) => c.listing.id === l.id);
        return bought
          ? { ...l, availableQuantity: Math.max(0, l.availableQuantity - bought.quantity) }
          : l;
      }),
    );

    const newDel: DeliveryRecord = {
      id: deliveryId,
      code: deliveryId,
      type: 'Buyer Order',
      referenceId: orderId,
      donorId: primaryListing.donorId,
      recipientId: order.buyerId,
      donorName: primaryListing.restaurantName,
      pickupLocation: primaryListing.restaurantLocation,
      pickupLat: primaryListing.latitude ?? null,
      pickupLng: primaryListing.longitude ?? null,
      destinationName: order.buyerName,
      destinationLocation: address,
      destinationLat: coords?.latitude ?? currentUser?.latitude ?? null,
      destinationLng: coords?.longitude ?? currentUser?.longitude ?? null,
      foodSummary: cart.map((c) => `${c.quantity}x ${c.listing.title}`).join(', '),
      quantityKg: Number((cart.reduce((s, c) => s + c.quantity, 0) * 0.8).toFixed(1)),
      platesCount: cart.reduce((s, c) => s + c.quantity, 0),
      edibilityDeadline: primaryListing.availabilityDeadline,
      distanceKm: primaryListing.distanceKm || 1.8,
      estimatedArrivalMins: 20,
      commissionAmount: 75,
      bonusAmount: hasLateNight ? 25 : 10,
      status: 'Pending Acceptance',
      locationSharingActive: false,
      handoverOtp: String(Math.floor(1000 + Math.random() * 9000)),
      trackingEvents: [],
      createdAt: new Date().toISOString(),
      isSample: false,
    };
    setDeliveries((prev) => [newDel, ...prev]);

    if (currentUser?.role === 'buyer') {
      await updateProfile({
        lateNightOrdersCount: nextLateNightCount,
        freeDeliveryUnlocked: freeDeliveryEligible,
      });
    }

    clearCart();
    await pushLocalOrDbNotification({
      title: `New buyer order ${orderId} placed`,
      message: `${order.buyerName} ordered from ${primaryListing.restaurantName}. Delivery ${deliveryId} queued.`,
      category: 'order',
      eventType: 'new_buyer_order',
      targetRoles: ['donor', 'buyer', 'delivery'],
    });

    showToast(
      hasLateNight && currentCount < 15 && nextLateNightCount >= 15
        ? `Order ${orderId} placed! 15-order milestone unlocked with Free Delivery.`
        : `Order ${orderId} placed successfully.`,
    );
    return order;
  };

  // --- CONTINUITY & NOTIFICATIONS ---
  const simulateContinuityStep = () => {
    setContinuityEvent((prev) => {
      const nextStep = prev.currentStep === 5 ? 1 : ((prev.currentStep + 1) as 1 | 2 | 3 | 4 | 5);
      const percents: Record<number, number> = { 1: 15, 2: 40, 3: 65, 4: 85, 5: 100 };
      return { ...prev, currentStep: nextStep, recoveryPercent: percents[nextStep] };
    });
  };

  const markNotificationRead = async (id: string) => {
    const client = getSupabaseClient();
    if (isLiveSupabase && client) {
      await client.from('notifications').update({ is_read: true }).eq('id', id);
    }
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllNotificationsRead = async () => {
    const client = getSupabaseClient();
    if (isLiveSupabase && client && currentUser) {
      await client
        .from('notifications')
        .update({ is_read: true })
        .or(`recipient_profile_id.eq.${currentUser.id},target_role.eq.${currentUser.role}`);
    }
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    showToast('All notifications marked as read.', 'info');
  };

  const resetDemoWorkspace = () => {
    if (isLiveSupabase) {
      void refreshWorkspace();
      showToast('Synced latest records from Supabase.', 'info');
      return;
    }
    const fresh = buildResetSampleSnapshot();
    setDonorOrgs(fresh.donorOrgs);
    setDeliveryPartners(fresh.deliveryPartners);
    setNgos(fresh.ngos);
    setDonations(fresh.donations);
    setSellListings(fresh.sellListings);
    setNgoRequirements(fresh.ngoRequirements);
    setDeliveries(fresh.deliveries);
    setOrders(fresh.orders);
    setRatings(fresh.ratings);
    setNotifications(fresh.notifications);
    setCart(fresh.cart);
    setContinuityEvent(DEMO_CONTINUITY_EVENT);
    showToast('Sample preview dataset reset.', 'info');
  };

  const value = useMemo<ReServeContextValue>(
    () => ({
      supabaseState,
      supabaseMessage,
      isLiveSupabase,
      isSupabaseAuthActive,
      appUrl,
      mapsConfigured,
      googleMapsApiKey,
      aiConfigured,
      dataLoading,
      authLoading,
      refreshWorkspace,
      uploadFoodPhoto,
      currentUser,
      isAuthenticated: Boolean(currentUser),
      appearance,
      updateAppearance,
      login,
      loginWithDemoRole,
      register,
      syncSupabaseSession,
      requestPasswordReset,
      updatePassword,
      logout,
      updateProfile,
      donorOrgs,
      deliveryPartners,
      donations,
      sellListings,
      ngos,
      ngoRequirements,
      deliveries,
      orders,
      ratings,
      notifications,
      continuityEvent,
      cart,
      globalSearch,
      setGlobalSearch,
      createDonation,
      updateDonation,
      matchDonationToNgo,
      createSellListing,
      updateSellListing,
      updateOrderStatus,
      createNgoRequirement,
      updateNgoRequirement,
      acceptDonationOffer,
      rejectDonationOffer,
      coordinateMultipleDonors,
      assignDeliveryPartner,
      confirmFoodAcceptanceAndRate,
      acceptDeliveryRequest,
      rejectDeliveryRequest,
      advanceDeliveryStage,
      shareDeliveryLocationCheckpoint,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      placeBuyerOrder,
      simulateContinuityStep,
      markNotificationRead,
      markAllNotificationsRead,
      resetDemoWorkspace,
      toast,
      showToast,
    }),
    [
      supabaseState,
      supabaseMessage,
      isLiveSupabase,
      isSupabaseAuthActive,
      appUrl,
      mapsConfigured,
      googleMapsApiKey,
      aiConfigured,
      dataLoading,
      authLoading,
      refreshWorkspace,
      syncSupabaseSession,
      currentUser,
      appearance,
      donorOrgs,
      deliveryPartners,
      donations,
      sellListings,
      ngos,
      ngoRequirements,
      deliveries,
      orders,
      ratings,
      notifications,
      continuityEvent,
      cart,
      globalSearch,
      toast,
      showToast,
    ],
  );

  return <ReServeContext.Provider value={value}>{children}</ReServeContext.Provider>;
}

export function useReServe() {
  const ctx = useContext(ReServeContext);
  if (!ctx) throw new Error('useReServe must be used inside ReServeProvider');
  return ctx;
}
