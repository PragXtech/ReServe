-- =============================================================================
-- ReServe Version 2 — Complete Supabase PostgreSQL Schema, Indexes, RLS,
-- Storage Bucket & Realtime Publication
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- Custom Enums
-- -----------------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('donor', 'ngo', 'delivery', 'buyer');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.donor_sector as enum ('Restaurant', 'Wedding Hall', 'Concert', 'Ceremony', 'Other');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.donation_status as enum (
    'Listed', 'NGO Accepted', 'NGO Rejected', 'Runner Assigned',
    'Collected', 'In Transit', 'Delivered', 'Completed'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.delivery_status as enum (
    'Pending Acceptance', 'Accepted', 'Collected', 'In Transit',
    'Arrived at NGO', 'Handed Over', 'Rejected'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.order_status as enum (
    'Placed', 'Confirmed', 'Preparing', 'Runner Assigned',
    'Out for Delivery', 'Delivered', 'Cancelled'
  );
exception when duplicate_object then null; end $$;

-- -----------------------------------------------------------------------------
-- 1. User Profiles & Roles
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null,
  full_name text not null,
  email text not null unique,
  phone text default '',
  address text not null default '',
  city text not null default 'Bengaluru',
  latitude double precision,
  longitude double precision,
  avatar_initials text not null default 'RS',
  verified boolean not null default false,
  late_night_orders_count integer not null default 0 check (late_night_orders_count >= 0),
  free_delivery_unlocked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_city on public.profiles(city);

-- -----------------------------------------------------------------------------
-- 2. Donors & Donor Organisations
-- -----------------------------------------------------------------------------
create table if not exists public.donors (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  organisation_name text not null,
  sector public.donor_sector not null default 'Restaurant',
  address text not null default '',
  latitude double precision,
  longitude double precision,
  star_points integer not null default 0 check (star_points >= 0),
  reputation_rating numeric(3,2) not null default 5.00 check (reputation_rating between 1 and 5),
  total_ratings integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_donors_profile_id on public.donors(profile_id);
create index if not exists idx_donors_sector on public.donors(sector);

-- -----------------------------------------------------------------------------
-- 3. NGOs
-- -----------------------------------------------------------------------------
create table if not exists public.ngos (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  organisation_name text not null,
  registration_id text not null default '',
  address text not null default '',
  latitude double precision,
  longitude double precision,
  daily_plate_capacity integer not null default 200 check (daily_plate_capacity > 0),
  contact_person text not null default '',
  communities_served integer not null default 1,
  rating numeric(3,2) not null default 5.00,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_ngos_profile_id on public.ngos(profile_id);

-- -----------------------------------------------------------------------------
-- 4. Delivery Partners
-- -----------------------------------------------------------------------------
create table if not exists public.delivery_partners (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  vehicle_type text not null default 'Electric Scooter',
  license_number text not null default '',
  current_address text not null default '',
  latitude double precision,
  longitude double precision,
  commission_rate numeric(5,2) not null default 18.00,
  is_available boolean not null default true,
  total_earnings numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_delivery_partners_profile_id on public.delivery_partners(profile_id);
create index if not exists idx_delivery_partners_available on public.delivery_partners(is_available);

-- -----------------------------------------------------------------------------
-- 5. Donations
-- -----------------------------------------------------------------------------
create table if not exists public.donations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('DON-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  donor_id uuid references public.donors(id) on delete set null,
  donor_profile_id uuid not null references public.profiles(id) on delete cascade,
  donor_name text not null,
  donor_sector public.donor_sector not null default 'Restaurant',
  pickup_address text not null,
  pickup_lat double precision,
  pickup_lng double precision,
  total_kg numeric(8,2) not null check (total_kg > 0),
  estimated_plates integer not null check (estimated_plates > 0),
  remaining_plates integer not null default 0 check (remaining_plates >= 0),
  nutrition jsonb not null default '{}'::jsonb,
  food_details text not null default '',
  image_url text,
  preparation_time text not null default 'Just now',
  edibility_deadline text not null,
  edibility_hours_left numeric(5,2) not null default 4,
  status public.donation_status not null default 'Listed',
  ngo_acceptance_status text not null default 'Pending',
  matched_ngo_profile_id uuid references public.profiles(id) on delete set null,
  matched_ngo_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_donations_donor_profile on public.donations(donor_profile_id);
create index if not exists idx_donations_status on public.donations(status);
create index if not exists idx_donations_created_at on public.donations(created_at desc);

-- -----------------------------------------------------------------------------
-- 6. Food Listings (Discounted / Sell Food) & Food Items
-- -----------------------------------------------------------------------------
create table if not exists public.food_listings (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('SELL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5))),
  donor_id uuid references public.donors(id) on delete set null,
  donor_profile_id uuid not null references public.profiles(id) on delete cascade,
  restaurant_name text not null,
  restaurant_rating numeric(3,2) not null default 4.80,
  restaurant_address text not null,
  latitude double precision,
  longitude double precision,
  title text not null,
  description text not null default '',
  category text not null default 'Dinner Meals',
  image_url text,
  visual_theme text not null default 'box',
  original_price numeric(10,2) not null check (original_price > 0),
  discounted_price numeric(10,2) not null check (discounted_price > 0 and discounted_price <= original_price),
  available_quantity integer not null default 1 check (available_quantity >= 0),
  preparation_time text not null default 'Today',
  availability_deadline text not null,
  is_late_night_offer boolean not null default false,
  dietary_label text not null default 'Veg',
  calories integer not null default 500,
  pickup_window text not null default '8:00 PM – 11:30 PM',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_food_listings_donor on public.food_listings(donor_profile_id);
create index if not exists idx_food_listings_active on public.food_listings(is_active, available_quantity);
create index if not exists idx_food_listings_late_night on public.food_listings(is_late_night_offer);

create table if not exists public.food_items (
  id uuid primary key default gen_random_uuid(),
  donation_id uuid references public.donations(id) on delete cascade,
  listing_id uuid references public.food_listings(id) on delete cascade,
  name text not null,
  category text not null default 'Cooked Meals',
  quantity_kg numeric(8,2) not null default 1 check (quantity_kg > 0),
  estimated_plates integer not null default 4 check (estimated_plates > 0),
  storage_temp text not null default 'Hot (>60°C)',
  image_url text,
  created_at timestamptz not null default now()
);
create index if not exists idx_food_items_donation on public.food_items(donation_id);
create index if not exists idx_food_items_listing on public.food_items(listing_id);

-- -----------------------------------------------------------------------------
-- 7. NGO Food Requirements
-- -----------------------------------------------------------------------------
create table if not exists public.ngo_requirements (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('REQ-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5))),
  ngo_id uuid references public.ngos(id) on delete set null,
  ngo_profile_id uuid not null references public.profiles(id) on delete cascade,
  ngo_name text not null,
  location_address text not null,
  latitude double precision,
  longitude double precision,
  required_plates integer not null check (required_plates > 0),
  required_kg numeric(8,2) not null default 25 check (required_kg > 0),
  fulfilled_plates integer not null default 0 check (fulfilled_plates >= 0),
  food_categories text[] not null default '{}',
  required_delivery_time text not null,
  urgency text not null default 'High' check (urgency in ('Critical', 'High', 'Standard')),
  status text not null default 'Open' check (status in ('Open', 'Partially Matched', 'Fulfilled', 'Cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_ngo_requirements_ngo on public.ngo_requirements(ngo_profile_id);
create index if not exists idx_ngo_requirements_status on public.ngo_requirements(status);

-- -----------------------------------------------------------------------------
-- 8. Donation Matching (Supports Multiple Donors Fulfilling One NGO Requirement)
-- -----------------------------------------------------------------------------
create table if not exists public.donation_matches (
  id uuid primary key default gen_random_uuid(),
  donation_id uuid not null references public.donations(id) on delete cascade,
  ngo_requirement_id uuid references public.ngo_requirements(id) on delete set null,
  ngo_profile_id uuid not null references public.profiles(id) on delete cascade,
  donor_profile_id uuid not null references public.profiles(id) on delete cascade,
  matched_plates integer not null check (matched_plates > 0),
  matched_kg numeric(8,2) not null default 1,
  match_score integer not null default 80,
  status text not null default 'Accepted' check (status in ('Pending', 'Accepted', 'Rejected', 'Completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (donation_id, ngo_profile_id)
);
create index if not exists idx_donation_matches_req on public.donation_matches(ngo_requirement_id);
create index if not exists idx_donation_matches_ngo on public.donation_matches(ngo_profile_id);
create index if not exists idx_donation_matches_donation on public.donation_matches(donation_id);

-- -----------------------------------------------------------------------------
-- 9. Buyer Orders & Order Items
-- -----------------------------------------------------------------------------
create table if not exists public.buyer_orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('ORD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5))),
  buyer_profile_id uuid not null references public.profiles(id) on delete cascade,
  donor_profile_id uuid not null references public.profiles(id) on delete cascade,
  buyer_name text not null,
  delivery_address text not null,
  delivery_lat double precision,
  delivery_lng double precision,
  restaurant_name text not null,
  subtotal numeric(10,2) not null check (subtotal >= 0),
  delivery_fee numeric(10,2) not null default 0 check (delivery_fee >= 0),
  free_delivery_applied boolean not null default false,
  total_amount numeric(10,2) not null check (total_amount >= 0),
  is_late_night_order boolean not null default false,
  status public.order_status not null default 'Placed',
  estimated_arrival_mins integer not null default 25,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_buyer_orders_buyer on public.buyer_orders(buyer_profile_id);
create index if not exists idx_buyer_orders_donor on public.buyer_orders(donor_profile_id);
create index if not exists idx_buyer_orders_created on public.buyer_orders(created_at desc);

create table if not exists public.buyer_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.buyer_orders(id) on delete cascade,
  listing_id uuid references public.food_listings(id) on delete set null,
  title text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(10,2) not null check (unit_price >= 0),
  original_unit_price numeric(10,2) not null check (original_unit_price >= 0),
  created_at timestamptz not null default now()
);
create index if not exists idx_buyer_order_items_order on public.buyer_order_items(order_id);

-- -----------------------------------------------------------------------------
-- 10. Delivery Assignments
-- -----------------------------------------------------------------------------
create table if not exists public.delivery_assignments (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('DEL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5))),
  assignment_type text not null check (assignment_type in ('NGO Donation', 'Buyer Order')),
  donation_id uuid references public.donations(id) on delete cascade,
  order_id uuid references public.buyer_orders(id) on delete cascade,
  donor_profile_id uuid not null references public.profiles(id) on delete cascade,
  recipient_profile_id uuid not null references public.profiles(id) on delete cascade,
  runner_profile_id uuid references public.profiles(id) on delete set null,
  runner_name text,
  runner_vehicle text,
  donor_name text not null,
  pickup_address text not null,
  pickup_lat double precision,
  pickup_lng double precision,
  destination_name text not null,
  destination_address text not null,
  destination_lat double precision,
  destination_lng double precision,
  food_summary text not null,
  quantity_kg numeric(8,2) not null default 1,
  plates_count integer not null default 1,
  edibility_deadline text not null,
  distance_km numeric(6,2) not null default 2.5,
  estimated_arrival_mins integer not null default 20,
  commission_amount numeric(10,2) not null default 120,
  bonus_amount numeric(10,2) not null default 25,
  status public.delivery_status not null default 'Pending Acceptance',
  handover_otp text not null default lpad((floor(random() * 9000 + 1000))::int::text, 4, '0'),
  location_sharing_enabled boolean not null default false,
  last_reported_lat double precision,
  last_reported_lng double precision,
  last_reported_address text,
  last_location_updated_at timestamptz,
  collected_at timestamptz,
  arrived_at timestamptz,
  handed_over_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_deliveries_status on public.delivery_assignments(status);
create index if not exists idx_deliveries_runner on public.delivery_assignments(runner_profile_id);
create index if not exists idx_deliveries_donation on public.delivery_assignments(donation_id);
create index if not exists idx_deliveries_order on public.delivery_assignments(order_id);

-- -----------------------------------------------------------------------------
-- 11. Delivery Tracking & Opt-In Location Updates
-- -----------------------------------------------------------------------------
create table if not exists public.delivery_tracking_events (
  id uuid primary key default gen_random_uuid(),
  delivery_id uuid not null references public.delivery_assignments(id) on delete cascade,
  runner_profile_id uuid references public.profiles(id) on delete set null,
  status public.delivery_status not null,
  note text not null default '',
  latitude double precision,
  longitude double precision,
  location_label text,
  is_gps_verified boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_tracking_delivery on public.delivery_tracking_events(delivery_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 12. Ratings & Food-Condition Feedback
-- -----------------------------------------------------------------------------
create table if not exists public.ratings_feedback (
  id uuid primary key default gen_random_uuid(),
  donation_id uuid references public.donations(id) on delete set null,
  order_id uuid references public.buyer_orders(id) on delete set null,
  from_profile_id uuid not null references public.profiles(id) on delete cascade,
  from_name text not null,
  from_role public.user_role not null,
  to_profile_id uuid not null references public.profiles(id) on delete cascade,
  to_name text not null,
  score numeric(3,1) not null check (score between 1 and 5),
  food_condition text,
  packaging_intact boolean default true,
  temperature_safe boolean default true,
  comment text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_ratings_to on public.ratings_feedback(to_profile_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 13. Rewards & Points Ledger
-- -----------------------------------------------------------------------------
create table if not exists public.donor_rewards (
  id uuid primary key default gen_random_uuid(),
  donor_profile_id uuid not null references public.profiles(id) on delete cascade,
  points_delta integer not null,
  reason text not null,
  reference_donation_id uuid references public.donations(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_rewards_donor on public.donor_rewards(donor_profile_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 14. Notifications
-- -----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_profile_id uuid references public.profiles(id) on delete cascade,
  target_role public.user_role,
  title text not null,
  message text not null,
  category text not null default 'donation' check (category in ('urgent', 'donation', 'delivery', 'order', 'milestone')),
  event_type text not null default 'general',
  action_route text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_notifications_recipient on public.notifications(recipient_profile_id, created_at desc);
create index if not exists idx_notifications_role on public.notifications(target_role, created_at desc);

-- -----------------------------------------------------------------------------
-- Updated-At Trigger Helper
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare tbl text;
begin
  foreach tbl in array array[
    'profiles','donors','ngos','delivery_partners','donations',
    'food_listings','ngo_requirements','donation_matches',
    'buyer_orders','delivery_assignments'
  ] loop
    execute format('drop trigger if exists trg_%s_updated_at on public.%I;', tbl, tbl);
    execute format('create trigger trg_%s_updated_at before update on public.%I for each row execute function public.set_updated_at();', tbl, tbl);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- Helper Function to Read Current User's Role Securely Inside RLS
-- -----------------------------------------------------------------------------
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- -----------------------------------------------------------------------------
-- Enable Row Level Security (RLS) Across All Tables
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.donors enable row level security;
alter table public.ngos enable row level security;
alter table public.delivery_partners enable row level security;
alter table public.donations enable row level security;
alter table public.food_listings enable row level security;
alter table public.food_items enable row level security;
alter table public.ngo_requirements enable row level security;
alter table public.donation_matches enable row level security;
alter table public.buyer_orders enable row level security;
alter table public.buyer_order_items enable row level security;
alter table public.delivery_assignments enable row level security;
alter table public.delivery_tracking_events enable row level security;
alter table public.ratings_feedback enable row level security;
alter table public.donor_rewards enable row level security;
alter table public.notifications enable row level security;

-- Profiles policies
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated" on public.profiles
  for select to authenticated using (true);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (auth.uid() = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- Donors policies
drop policy if exists "donors_select_all" on public.donors;
create policy "donors_select_all" on public.donors
  for select to authenticated using (true);
drop policy if exists "donors_manage_own" on public.donors;
create policy "donors_manage_own" on public.donors
  for all to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid() and public.current_user_role() = 'donor');

-- NGOs policies
drop policy if exists "ngos_select_all" on public.ngos;
create policy "ngos_select_all" on public.ngos
  for select to authenticated using (true);
drop policy if exists "ngos_manage_own" on public.ngos;
create policy "ngos_manage_own" on public.ngos
  for all to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid() and public.current_user_role() = 'ngo');

-- Delivery partners policies
drop policy if exists "delivery_partners_select_all" on public.delivery_partners;
create policy "delivery_partners_select_all" on public.delivery_partners
  for select to authenticated using (true);
drop policy if exists "delivery_partners_manage_own" on public.delivery_partners;
create policy "delivery_partners_manage_own" on public.delivery_partners
  for all to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid() and public.current_user_role() = 'delivery');

-- Donations policies
drop policy if exists "donations_select_participants" on public.donations;
create policy "donations_select_participants" on public.donations
  for select to authenticated
  using (
    donor_profile_id = auth.uid()
    or public.current_user_role() in ('ngo', 'delivery')
  );
drop policy if exists "donations_insert_donor" on public.donations;
create policy "donations_insert_donor" on public.donations
  for insert to authenticated
  with check (donor_profile_id = auth.uid() and public.current_user_role() = 'donor');
drop policy if exists "donations_update_authorized" on public.donations;
create policy "donations_update_authorized" on public.donations
  for update to authenticated
  using (
    donor_profile_id = auth.uid()
    or public.current_user_role() in ('ngo', 'delivery')
  );

-- Food listings policies (Buyers & Donors can read active listings; Donors manage their own)
drop policy if exists "food_listings_select_all" on public.food_listings;
create policy "food_listings_select_all" on public.food_listings
  for select to authenticated using (true);
drop policy if exists "food_listings_insert_donor" on public.food_listings;
create policy "food_listings_insert_donor" on public.food_listings
  for insert to authenticated
  with check (donor_profile_id = auth.uid() and public.current_user_role() = 'donor');
drop policy if exists "food_listings_update_donor_or_buyer_stock" on public.food_listings;
create policy "food_listings_update_donor_or_buyer_stock" on public.food_listings
  for update to authenticated
  using (donor_profile_id = auth.uid() or public.current_user_role() = 'buyer');

-- Food items policies
drop policy if exists "food_items_select_auth" on public.food_items;
create policy "food_items_select_auth" on public.food_items
  for select to authenticated using (true);
drop policy if exists "food_items_insert_donor" on public.food_items;
create policy "food_items_insert_donor" on public.food_items
  for insert to authenticated
  with check (public.current_user_role() = 'donor');

-- NGO requirements policies
drop policy if exists "ngo_requirements_select_auth" on public.ngo_requirements;
create policy "ngo_requirements_select_auth" on public.ngo_requirements
  for select to authenticated using (public.current_user_role() in ('ngo', 'donor', 'delivery'));
drop policy if exists "ngo_requirements_manage_ngo" on public.ngo_requirements;
create policy "ngo_requirements_manage_ngo" on public.ngo_requirements
  for all to authenticated
  using (ngo_profile_id = auth.uid())
  with check (ngo_profile_id = auth.uid() and public.current_user_role() = 'ngo');

-- Donation matches policies
drop policy if exists "donation_matches_select" on public.donation_matches;
create policy "donation_matches_select" on public.donation_matches
  for select to authenticated
  using (
    donor_profile_id = auth.uid()
    or ngo_profile_id = auth.uid()
    or public.current_user_role() in ('ngo', 'delivery')
  );
drop policy if exists "donation_matches_insert" on public.donation_matches;
create policy "donation_matches_insert" on public.donation_matches
  for insert to authenticated
  with check (public.current_user_role() in ('ngo', 'donor'));
drop policy if exists "donation_matches_update" on public.donation_matches;
create policy "donation_matches_update" on public.donation_matches
  for update to authenticated
  using (ngo_profile_id = auth.uid() or donor_profile_id = auth.uid());

-- Buyer orders & items policies
drop policy if exists "buyer_orders_select" on public.buyer_orders;
create policy "buyer_orders_select" on public.buyer_orders
  for select to authenticated
  using (
    buyer_profile_id = auth.uid()
    or donor_profile_id = auth.uid()
    or public.current_user_role() = 'delivery'
  );
drop policy if exists "buyer_orders_insert_buyer" on public.buyer_orders;
create policy "buyer_orders_insert_buyer" on public.buyer_orders
  for insert to authenticated
  with check (buyer_profile_id = auth.uid() and public.current_user_role() = 'buyer');
drop policy if exists "buyer_orders_update" on public.buyer_orders;
create policy "buyer_orders_update" on public.buyer_orders
  for update to authenticated
  using (
    donor_profile_id = auth.uid()
    or buyer_profile_id = auth.uid()
    or public.current_user_role() = 'delivery'
  );

drop policy if exists "buyer_order_items_select" on public.buyer_order_items;
create policy "buyer_order_items_select" on public.buyer_order_items
  for select to authenticated using (true);
drop policy if exists "buyer_order_items_insert_buyer" on public.buyer_order_items;
create policy "buyer_order_items_insert_buyer" on public.buyer_order_items
  for insert to authenticated
  with check (public.current_user_role() = 'buyer');

-- Delivery assignments & tracking events policies
drop policy if exists "deliveries_select" on public.delivery_assignments;
create policy "deliveries_select" on public.delivery_assignments
  for select to authenticated
  using (
    donor_profile_id = auth.uid()
    or recipient_profile_id = auth.uid()
    or runner_profile_id = auth.uid()
    or (public.current_user_role() = 'delivery' and status = 'Pending Acceptance')
  );
drop policy if exists "deliveries_insert" on public.delivery_assignments;
create policy "deliveries_insert" on public.delivery_assignments
  for insert to authenticated
  with check (public.current_user_role() in ('donor', 'ngo', 'buyer'));
drop policy if exists "deliveries_update" on public.delivery_assignments;
create policy "deliveries_update" on public.delivery_assignments
  for update to authenticated
  using (
    runner_profile_id = auth.uid()
    or donor_profile_id = auth.uid()
    or recipient_profile_id = auth.uid()
    or (public.current_user_role() = 'delivery' and status = 'Pending Acceptance')
  );

drop policy if exists "tracking_select" on public.delivery_tracking_events;
create policy "tracking_select" on public.delivery_tracking_events
  for select to authenticated using (true);
drop policy if exists "tracking_insert" on public.delivery_tracking_events;
create policy "tracking_insert" on public.delivery_tracking_events
  for insert to authenticated
  with check (public.current_user_role() in ('delivery', 'ngo', 'donor'));

-- Ratings & Rewards policies
drop policy if exists "ratings_select" on public.ratings_feedback;
create policy "ratings_select" on public.ratings_feedback
  for select to authenticated using (true);
drop policy if exists "ratings_insert" on public.ratings_feedback;
create policy "ratings_insert" on public.ratings_feedback
  for insert to authenticated with check (from_profile_id = auth.uid());

drop policy if exists "rewards_select_own" on public.donor_rewards;
create policy "rewards_select_own" on public.donor_rewards
  for select to authenticated using (donor_profile_id = auth.uid());
drop policy if exists "rewards_insert_auth" on public.donor_rewards;
create policy "rewards_insert_auth" on public.donor_rewards
  for insert to authenticated with check (donor_profile_id = auth.uid() or public.current_user_role() = 'ngo');

-- Notifications policies
drop policy if exists "notifications_select" on public.notifications;
create policy "notifications_select" on public.notifications
  for select to authenticated
  using (
    recipient_profile_id = auth.uid()
    or target_role = public.current_user_role()
  );
drop policy if exists "notifications_insert" on public.notifications;
create policy "notifications_insert" on public.notifications
  for insert to authenticated with check (true);
drop policy if exists "notifications_update_read" on public.notifications;
create policy "notifications_update_read" on public.notifications
  for update to authenticated
  using (
    recipient_profile_id = auth.uid()
    or target_role = public.current_user_role()
  );

-- -----------------------------------------------------------------------------
-- Supabase Storage Bucket: food-images (Public Read, Authenticated Donor Upload)
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'food-images',
  'food-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists "food_images_public_read" on storage.objects;
create policy "food_images_public_read" on storage.objects
  for select using (bucket_id = 'food-images');

drop policy if exists "food_images_auth_upload" on storage.objects;
create policy "food_images_auth_upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'food-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "food_images_auth_delete_own" on storage.objects;
create policy "food_images_auth_delete_own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'food-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- -----------------------------------------------------------------------------
-- Enable Supabase Realtime Publication on Operational Tables
-- -----------------------------------------------------------------------------
do $$
declare rt_table text;
begin
  foreach rt_table in array array[
    'donations', 'food_listings', 'ngo_requirements', 'donation_matches',
    'delivery_assignments', 'delivery_tracking_events', 'buyer_orders',
    'ratings_feedback', 'notifications'
  ] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I;', rt_table);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
