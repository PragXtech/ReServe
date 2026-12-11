export type UserRole = 'donor' | 'ngo' | 'delivery' | 'buyer';

export type DonorSector = 'Restaurant' | 'Wedding Hall' | 'Concert' | 'Ceremony' | 'Other';

export type ThemeMode = 'light' | 'dark' | 'auto';
export type AccentColor = 'emerald' | 'teal' | 'amber' | 'forest' | 'sage';

export type SupabaseConnectionState =
  | 'initializing'
  | 'connected'
  | 'schema_pending'
  | 'unconfigured'
  | 'error';

export interface AppearancePreferences {
  theme: ThemeMode;
  accent: AccentColor;
  animationsEnabled: boolean;
  highContrast: boolean;
  compactTables: boolean;
}

export interface Coordinates {
  latitude: number | null;
  longitude: number | null;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  location: string;
  city: string;
  latitude?: number | null;
  longitude?: number | null;
  avatarInitials: string;
  avatarUrl?: string;
  verified: boolean;
  joinedDate: string;
  // Role-specific metadata
  organisationName?: string;
  donorSector?: DonorSector;
  starPoints?: number;
  reputationRating?: number;
  ngoRegistrationId?: string;
  ngoCapacityPlates?: number;
  vehicleType?: 'Electric Scooter' | 'Refrigerated Van' | 'Cargo Bike' | 'Hatchback';
  licenseNumber?: string;
  deliveryCommissionRate?: number;
  lateNightOrdersCount?: number;
  freeDeliveryUnlocked?: boolean;
  roleTitle?: string;
}

export interface NutritionalInfo {
  caloriesPerPlate: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  dietaryTags: Array<'Vegetarian' | 'Vegan' | 'Halal' | 'Gluten-Free' | 'Dairy-Free' | 'Nut-Free'>;
  allergens: string[];
}

export interface FoodBatchItem {
  id: string;
  name: string;
  category: 'Cooked Meals' | 'Bakery & Breads' | 'Fresh Produce' | 'Desserts & Sweets' | 'Beverages';
  quantityKg: number;
  estimatedPlates: number;
  storageTemp: 'Hot (>60°C)' | 'Ambient' | 'Chilled (2–6°C)';
  imageUrl?: string;
}

export type DonationStatus =
  | 'Listed'
  | 'NGO Accepted'
  | 'NGO Rejected'
  | 'Runner Assigned'
  | 'Collected'
  | 'In Transit'
  | 'Delivered'
  | 'Completed';

export interface DonationRecord {
  id: string;
  code?: string;
  donorId: string;
  donorName: string;
  donorSector: DonorSector;
  pickupLocation: string;
  pickupLat?: number | null;
  pickupLng?: number | null;
  items: FoodBatchItem[];
  totalKg: number;
  estimatedPlates: number;
  remainingPlates?: number;
  nutrition: NutritionalInfo;
  foodDetails: string;
  imageUrl?: string;
  preparedAt: string;
  edibilityDeadline: string;
  edibilityHoursLeft: number;
  status: DonationStatus;
  ngoAcceptanceStatus: 'Pending' | 'Accepted' | 'Rejected';
  matchedNgoId?: string;
  matchedNgoName?: string;
  backupNgoName?: string;
  deliveryId?: string;
  runnerName?: string;
  createdAt: string;
  isSample?: boolean;
  conditionFeedback?: {
    freshnessScore: number;
    packagingIntact: boolean;
    temperatureSafe: boolean;
    notes: string;
    ratedByNgo: string;
    submittedAt: string;
  };
}

export interface DonorOrgProfile {
  id: string;
  name: string;
  sector: DonorSector;
  contactName: string;
  location: string;
  rating: number;
  verified: boolean;
  isSample?: boolean;
}

export interface DeliveryPartnerProfile {
  id: string;
  name: string;
  vehicleType: 'Electric Scooter' | 'Refrigerated Van' | 'Cargo Bike' | 'Hatchback';
  licenseNumber: string;
  location: string;
  rating: number;
  verified: boolean;
  isSample?: boolean;
}

export type DishVisualTheme =
  | 'biryani'
  | 'thali'
  | 'bakery'
  | 'bowl'
  | 'curry'
  | 'wrap'
  | 'salad'
  | 'box';

export interface SellFoodListing {
  id: string;
  code?: string;
  donorId: string;
  restaurantName: string;
  restaurantRating: number;
  restaurantLocation: string;
  latitude?: number | null;
  longitude?: number | null;
  distanceKm: number;
  title: string;
  description: string;
  category: 'Dinner Meals' | 'Mystery Box' | 'Bakery' | 'Late-Night Special' | 'Healthy Bowls';
  visualTheme: DishVisualTheme;
  imageUrl?: string;
  originalPrice: number;
  discountedPrice: number;
  availableQuantity: number;
  preparationTime?: string;
  availabilityDeadline: string;
  isLateNightOffer: boolean;
  dietaryLabel: 'Veg' | 'Non-Veg' | 'Vegan';
  calories: number;
  pickupWindow: string;
  isSample?: boolean;
}

export interface NgoProfile {
  id: string;
  name: string;
  registrationId: string;
  location: string;
  latitude?: number | null;
  longitude?: number | null;
  distanceKm: number;
  needLevel: 'High Need' | 'Moderate' | 'Normal';
  requiredPlates: number;
  fulfilledPlates: number;
  preferredCategories: string[];
  requiredDeliveryTime: string;
  contactPerson: string;
  rating: number;
  communitiesServed: number;
  coordinates: { x: number; y: number };
  isSample?: boolean;
}

export interface DonationMatchContribution {
  id: string;
  donationId: string;
  donationCode: string;
  donorName: string;
  matchedPlates: number;
  matchedKg: number;
  status: 'Pending' | 'Accepted' | 'Rejected' | 'Completed';
}

export interface NgoRequirement {
  id: string;
  code?: string;
  ngoId: string;
  ngoName: string;
  location: string;
  latitude?: number | null;
  longitude?: number | null;
  requiredPlates: number;
  requiredKg: number;
  fulfilledPlates: number;
  foodCategories: string[];
  requiredDeliveryTime: string;
  specialRequirements?: string;
  urgency: 'Critical' | 'High' | 'Standard';
  coordinatedDonationIds: string[];
  contributions: DonationMatchContribution[];
  status: 'Open' | 'Partially Matched' | 'Fulfilled';
  createdAt: string;
  isSample?: boolean;
}

export type DeliveryStatus =
  | 'Pending Acceptance'
  | 'Accepted'
  | 'Collected'
  | 'In Transit'
  | 'Arrived at NGO'
  | 'Handed Over'
  | 'Rejected';

export interface DeliveryTrackingEvent {
  id: string;
  status: DeliveryStatus;
  note: string;
  latitude?: number | null;
  longitude?: number | null;
  locationLabel?: string;
  isGpsVerified: boolean;
  timestamp: string;
}

export interface DeliveryRecord {
  id: string;
  code?: string;
  type: 'NGO Donation' | 'Buyer Order';
  referenceId: string;
  donorId?: string;
  recipientId?: string;
  donorName: string;
  pickupLocation: string;
  pickupLat?: number | null;
  pickupLng?: number | null;
  destinationName: string;
  destinationLocation: string;
  destinationLat?: number | null;
  destinationLng?: number | null;
  foodSummary: string;
  quantityKg: number;
  platesCount: number;
  edibilityDeadline: string;
  distanceKm: number;
  estimatedArrivalMins: number;
  commissionAmount: number;
  bonusAmount: number;
  status: DeliveryStatus;
  runnerId?: string;
  runnerName?: string;
  runnerVehicle?: string;
  locationSharingActive: boolean;
  lastReportedLat?: number | null;
  lastReportedLng?: number | null;
  lastReportedAddress?: string;
  lastLocationUpdatedAt?: string;
  collectionConfirmedAt?: string;
  arrivedAt?: string;
  handedOverAt?: string;
  handoverOtp: string;
  trackingEvents: DeliveryTrackingEvent[];
  createdAt: string;
  isSample?: boolean;
}

export type OrderStatus =
  | 'Placed'
  | 'Confirmed'
  | 'Preparing'
  | 'Runner Assigned'
  | 'Out for Delivery'
  | 'Delivered';

export interface CartItem {
  listing: SellFoodListing;
  quantity: number;
}

export interface BuyerOrder {
  id: string;
  code?: string;
  buyerId: string;
  buyerName: string;
  buyerLocation: string;
  deliveryLat?: number | null;
  deliveryLng?: number | null;
  donorId: string;
  restaurantName: string;
  items: Array<{
    listingId: string;
    title: string;
    quantity: number;
    unitPrice: number;
    originalUnitPrice: number;
  }>;
  subtotal: number;
  deliveryFee: number;
  freeDeliveryApplied: boolean;
  totalAmount: number;
  isLateNightOrder: boolean;
  status: OrderStatus;
  deliveryId?: string;
  runnerName?: string;
  estimatedArrivalMins: number;
  createdAt: string;
  isSample?: boolean;
}

export interface RatingFeedback {
  id: string;
  donationId?: string;
  fromName: string;
  fromRole: UserRole;
  toId: string;
  toName: string;
  score: number;
  foodCondition?: 'Excellent' | 'Fresh & Warm' | 'Good' | 'Needs Attention';
  comment: string;
  date: string;
  isSample?: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category: 'urgent' | 'donation' | 'delivery' | 'order' | 'milestone';
  eventType?: string;
  targetRoles: UserRole[];
  timestamp: string;
  read: boolean;
  actionRoute?: string;
  isSample?: boolean;
}

export interface RescueContinuityEvent {
  id: string;
  incidentTitle: string;
  failedLocation: string;
  originalNgo: string;
  backupNgo: string;
  backupDistanceKm: number;
  runnerName: string;
  mealsAtRisk: number;
  currentStep: 1 | 2 | 3 | 4 | 5;
  recoveryPercent: number;
  dishSummary: string;
}

export interface RadarZone {
  id: string;
  area: string;
  demandIncreasePct: number;
  needLevel: 'High Need' | 'Normal' | 'NGO Coverage';
  activeNgos: number;
  platesNeeded: number;
  x: number;
  y: number;
}
