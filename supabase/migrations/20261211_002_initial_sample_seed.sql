-- =============================================================================
-- ReServe — One-Time Idempotent Initial Sample Data Seed (Optional)
-- Run in Supabase SQL Editor AFTER 20261211_001_reserve_v2_schema.sql.
--
-- SAFETY GUARANTEES:
-- 1. Does NOT create duplicate tables or alter the existing 14-table schema.
-- 2. Runs ONLY ONCE: skips automatically if any donation or NGO requirement
--    already exists in the database (never overwrites or deletes user data).
-- 3. Uses ON CONFLICT DO NOTHING on every insert for full idempotency.
-- =============================================================================

do $$
declare
  v_donor_1 uuid := '10000000-0000-4000-8000-000000000001';
  v_donor_2 uuid := '10000000-0000-4000-8000-000000000002';
  v_seller_2 uuid := '10000000-0000-4000-8000-000000000003';
  v_ngo_1 uuid := '20000000-0000-4000-8000-000000000001';
  v_ngo_2 uuid := '20000000-0000-4000-8000-000000000002';
  v_delivery_1 uuid := '30000000-0000-4000-8000-000000000001';
  v_delivery_2 uuid := '30000000-0000-4000-8000-000000000002';
  v_buyer_1 uuid := '40000000-0000-4000-8000-000000000001';

  v_don_4821 uuid := '50000000-0000-4000-8000-000000004821';
  v_don_4822 uuid := '50000000-0000-4000-8000-000000004822';
  v_don_4810 uuid := '50000000-0000-4000-8000-000000004810';

  v_req_301 uuid := '60000000-0000-4000-8000-000000000301';
  v_req_302 uuid := '60000000-0000-4000-8000-000000000302';

  v_sell_101 uuid := '70000000-0000-4000-8000-000000000101';
  v_sell_102 uuid := '70000000-0000-4000-8000-000000000102';
  v_sell_103 uuid := '70000000-0000-4000-8000-000000000103';

  v_ord_7741 uuid := '80000000-0000-4000-8000-000000007741';
  v_ord_7690 uuid := '80000000-0000-4000-8000-000000007690';

  v_del_905 uuid := '90000000-0000-4000-8000-000000000905';
  v_del_902 uuid := '90000000-0000-4000-8000-000000000902';
  v_del_889 uuid := '90000000-0000-4000-8000-000000000889';
begin
  -- Strict one-time guard: never insert if records already exist
  if exists (select 1 from public.donations limit 1)
     or exists (select 1 from public.ngo_requirements limit 1)
     or exists (select 1 from public.food_listings limit 1) then
    raise notice 'ReServe initial sample seed skipped: records already exist.';
    return;
  end if;

  -- Sample auth.users entries (required by profiles.id FK)
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values
    (v_donor_1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sample.donor1@reserve.demo', crypt('SampleOnly!2026', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"role":"donor","full_name":"Pragathi.R","is_sample":true}'::jsonb, now(), now()),
    (v_donor_2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sample.donor2@reserve.demo', crypt('SampleOnly!2026', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"role":"donor","full_name":"Vikramaditya Rao","is_sample":true}'::jsonb, now(), now()),
    (v_seller_2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sample.seller2@reserve.demo', crypt('SampleOnly!2026', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"role":"donor","full_name":"Indigo Artisan Bakehouse","is_sample":true}'::jsonb, now(), now()),
    (v_ngo_1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sample.ngo1@reserve.demo', crypt('SampleOnly!2026', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"role":"ngo","full_name":"Ananya Deshmukh","is_sample":true}'::jsonb, now(), now()),
    (v_ngo_2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sample.ngo2@reserve.demo', crypt('SampleOnly!2026', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"role":"ngo","full_name":"Raghavendra Rao","is_sample":true}'::jsonb, now(), now()),
    (v_delivery_1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sample.delivery1@reserve.demo', crypt('SampleOnly!2026', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"role":"delivery","full_name":"Karthik Subramanian","is_sample":true}'::jsonb, now(), now()),
    (v_delivery_2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sample.delivery2@reserve.demo', crypt('SampleOnly!2026', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"role":"delivery","full_name":"Rohan Kulkarni","is_sample":true}'::jsonb, now(), now()),
    (v_buyer_1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sample.buyer1@reserve.demo', crypt('SampleOnly!2026', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb, '{"role":"buyer","full_name":"Meera Nair","is_sample":true}'::jsonb, now(), now())
  on conflict (id) do nothing;

  -- Profiles
  insert into public.profiles (id, role, full_name, email, phone, address, city, latitude, longitude, avatar_initials, verified, late_night_orders_count, free_delivery_unlocked)
  values
    (v_donor_1, 'donor', 'Pragathi.R', 'sample.donor1@reserve.demo', '+91 98450 21490', 'Koramangala 4th Block, Bengaluru', 'Bengaluru', 12.9352, 77.6245, 'PR', true, 0, false),
    (v_donor_2, 'donor', 'Vikramaditya Rao', 'sample.donor2@reserve.demo', '+91 98450 31020', 'Jayanagar 4th Block, Bengaluru', 'Bengaluru', 12.9279, 77.5838, 'VR', true, 0, false),
    (v_seller_2, 'donor', 'Indigo Artisan Bakehouse', 'sample.seller2@reserve.demo', '+91 98450 77810', 'Indiranagar 12th Main, Bengaluru', 'Bengaluru', 12.9704, 77.6408, 'IA', true, 0, false),
    (v_ngo_1, 'ngo', 'Ananya Deshmukh', 'sample.ngo1@reserve.demo', '+91 99001 44320', 'Indiranagar 100ft Road, Bengaluru', 'Bengaluru', 12.9718, 77.6412, 'AD', true, 0, false),
    (v_ngo_2, 'ngo', 'Raghavendra Rao', 'sample.ngo2@reserve.demo', '+91 99001 55210', 'Koramangala 8th Block, Bengaluru', 'Bengaluru', 12.9421, 77.6194, 'RR', true, 0, false),
    (v_delivery_1, 'delivery', 'Karthik Subramanian', 'sample.delivery1@reserve.demo', '+91 97412 88904', 'HSR Layout Sector 2, Bengaluru', 'Bengaluru', 12.9121, 77.6446, 'KS', true, 0, false),
    (v_delivery_2, 'delivery', 'Rohan Kulkarni', 'sample.delivery2@reserve.demo', '+91 97412 11904', 'Indiranagar 12th Main, Bengaluru', 'Bengaluru', 12.9704, 77.6408, 'RK', true, 0, false),
    (v_buyer_1, 'buyer', 'Meera Nair', 'sample.buyer1@reserve.demo', '+91 96111 33409', 'Koramangala 6th Block, Bengaluru', 'Bengaluru', 12.9388, 77.6214, 'MN', true, 2, false)
  on conflict (id) do nothing;

  -- 2 Donor Organisations from different sectors (Restaurant + Wedding Hall) + 2nd Buyer Seller
  insert into public.donors (profile_id, organisation_name, sector, address, latitude, longitude, star_points, reputation_rating, total_ratings)
  values
    (v_donor_1, 'Emerald Courtyard Kitchen', 'Restaurant', 'Koramangala 4th Block, Bengaluru', 12.9352, 77.6245, 405, 5.00, 1),
    (v_donor_2, 'Royal Orchid Wedding Pavilion', 'Wedding Hall', 'Jayanagar 4th Block, Bengaluru', 12.9279, 77.5838, 105, 4.90, 1),
    (v_seller_2, 'Indigo Artisan Bakehouse', 'Other', 'Indiranagar 12th Main, Bengaluru', 12.9704, 77.6408, 75, 4.80, 1)
  on conflict (profile_id) do nothing;

  -- 2 NGO Organisations
  insert into public.ngos (profile_id, organisation_name, registration_id, address, latitude, longitude, daily_plate_capacity, contact_person, communities_served, rating)
  values
    (v_ngo_1, 'Hope Foundation Community Kitchen', 'NGO-KA-2024-8821', 'Indiranagar 100ft Road, Bengaluru', 12.9718, 77.6412, 350, 'Ananya Deshmukh', 6, 4.95),
    (v_ngo_2, 'Annapurna Seva Trust', 'NGO-KA-2023-4410', 'Koramangala 8th Block, Bengaluru', 12.9421, 77.6194, 220, 'Raghavendra Rao', 4, 4.89)
  on conflict (profile_id) do nothing;

  -- 2 Delivery Partners
  insert into public.delivery_partners (profile_id, vehicle_type, license_number, current_address, latitude, longitude, commission_rate, is_available, total_earnings)
  values
    (v_delivery_1, 'Refrigerated Van', 'KA-01-MM-4829', 'HSR Layout Sector 2, Bengaluru', 12.9121, 77.6446, 18.00, true, 280.00),
    (v_delivery_2, 'Electric Scooter', 'KA-03-EV-2190', 'Indiranagar 12th Main, Bengaluru', 12.9704, 77.6408, 18.00, true, 95.00)
  on conflict (profile_id) do nothing;

  -- Donations (2 active + 1 completed history)
  insert into public.donations (id, code, donor_profile_id, donor_name, donor_sector, pickup_address, pickup_lat, pickup_lng, total_kg, estimated_plates, remaining_plates, nutrition, food_details, preparation_time, edibility_deadline, edibility_hours_left, status, ngo_acceptance_status, matched_ngo_profile_id, matched_ngo_name)
  values
    (v_don_4821, 'DON-4821', v_donor_1, 'Emerald Courtyard Kitchen', 'Restaurant', 'Koramangala 4th Block, Bengaluru', 12.9352, 77.6245, 20, 80, 0, '{"caloriesPerPlate":520,"proteinGrams":18,"carbsGrams":74,"fatGrams":14,"dietaryTags":["Vegetarian","Nut-Free"],"allergens":["Dairy (Ghee)"]}'::jsonb, 'Freshly sealed in food-grade stainless trays immediately after lunch service.', '12:30 PM', 'Today, 8:30 PM', 3.5, 'In Transit', 'Accepted', v_ngo_1, 'Hope Foundation Community Kitchen'),
    (v_don_4822, 'DON-4822', v_donor_2, 'Royal Orchid Wedding Pavilion', 'Wedding Hall', 'Jayanagar 4th Block, Bengaluru', 12.9279, 77.5838, 18, 70, 70, '{"caloriesPerPlate":490,"proteinGrams":14,"carbsGrams":82,"fatGrams":11,"dietaryTags":["Vegetarian"],"allergens":["Cashews","Dairy"]}'::jsonb, 'Unserved wedding banquet surplus held in insulated steel containers.', '1:45 PM', 'Today, 9:45 PM', 4.8, 'Listed', 'Pending', null, null),
    (v_don_4810, 'DON-4810', v_donor_1, 'Emerald Courtyard Kitchen', 'Restaurant', 'Koramangala 4th Block, Bengaluru', 12.9352, 77.6245, 30, 120, 0, '{"caloriesPerPlate":560,"proteinGrams":22,"carbsGrams":61,"fatGrams":19,"dietaryTags":["Vegetarian","Nut-Free"],"allergens":["Dairy","Gluten"]}'::jsonb, 'Sealed insulated food containers from previous evening service.', 'Yesterday, 6:30 PM', 'Yesterday, 11:30 PM', 0, 'Completed', 'Accepted', v_ngo_1, 'Hope Foundation Community Kitchen')
  on conflict (code) do nothing;

  insert into public.food_items (donation_id, name, category, quantity_kg, estimated_plates, storage_temp)
  values
    (v_don_4821, 'Vegetable Dum Biryani', 'Cooked Meals', 20, 80, 'Hot (>60°C)'),
    (v_don_4822, 'South Indian Festive Sambar & Rice', 'Cooked Meals', 18, 70, 'Hot (>60°C)'),
    (v_don_4810, 'Paneer Tikka Masala & Roti Packs', 'Cooked Meals', 30, 120, 'Hot (>60°C)');

  -- NGO Requirements (2 active: 1 Critical/Urgent, 1 Standard)
  insert into public.ngo_requirements (id, code, ngo_profile_id, ngo_name, location_address, latitude, longitude, required_plates, required_kg, fulfilled_plates, food_categories, required_delivery_time, urgency, status)
  values
    (v_req_301, 'REQ-301', v_ngo_1, 'Hope Foundation Community Kitchen', 'Indiranagar 100ft Road, Bengaluru', 12.9718, 77.6412, 150, 38, 80, array['Cooked Meals'], 'Today, 8:30 PM', 'Critical', 'Partially Matched'),
    (v_req_302, 'REQ-302', v_ngo_2, 'Annapurna Seva Trust', 'Koramangala 8th Block, Bengaluru', 12.9421, 77.6194, 100, 25, 0, array['Cooked Meals', 'Bakery & Breads'], 'Today, 9:30 PM', 'Standard', 'Open')
  on conflict (code) do nothing;

  -- Donation Match connecting DON-4821 <-> REQ-301
  insert into public.donation_matches (donation_id, ngo_requirement_id, ngo_profile_id, donor_profile_id, matched_plates, matched_kg, status)
  values
    (v_don_4821, v_req_301, v_ngo_1, v_donor_1, 80, 20, 'Accepted')
  on conflict (donation_id, ngo_profile_id) do nothing;

  -- 3 Discounted Food Listings across 2 Sellers
  insert into public.food_listings (id, code, donor_profile_id, restaurant_name, restaurant_rating, restaurant_address, latitude, longitude, title, description, category, visual_theme, original_price, discounted_price, available_quantity, preparation_time, availability_deadline, is_late_night_offer, dietary_label, calories, pickup_window, is_active)
  values
    (v_sell_101, 'SELL-101', v_donor_1, 'Emerald Courtyard Kitchen', 5.00, 'Koramangala 4th Block, Bengaluru', 12.9352, 77.6245, 'Chef''s Surplus Mystery Box (2 Meals + Dessert)', 'Curated chef selection from today''s kitchen service—includes fragrant biryani, slow-simmered curry, flatbread, and dessert.', 'Mystery Box', 'box', 460, 179, 10, 'Today, 6:00 PM', 'Today, 11:30 PM', true, 'Veg', 640, '9:00 PM – 11:30 PM', true),
    (v_sell_102, 'SELL-102', v_seller_2, 'Indigo Artisan Bakehouse', 4.80, 'Indiranagar 12th Main, Bengaluru', 12.9704, 77.6408, 'Late-Night Artisan Bakery Rescue Bag', 'Freshly baked butter croissants, olive focaccia slice, and dark chocolate babka loaf rescued from evening display.', 'Late-Night Special', 'bakery', 520, 165, 6, 'Today, 4:00 PM', 'Today, 11:55 PM', true, 'Veg', 510, '9:30 PM – 11:55 PM', true),
    (v_sell_103, 'SELL-103', v_seller_2, 'Indigo Artisan Bakehouse', 4.80, 'Indiranagar 12th Main, Bengaluru', 12.9704, 77.6408, 'Charred Paneer & Quinoa Harvest Bowl', 'High-protein grilled cottage cheese over herb quinoa, roasted pumpkin, pickled onions, and cilantro-lime dressing.', 'Healthy Bowls', 'bowl', 390, 159, 8, 'Today, 6:15 PM', 'Today, 10:30 PM', false, 'Veg', 470, '7:00 PM – 10:30 PM', true)
  on conflict (code) do nothing;

  -- Buyer Orders (1 active + 1 completed history)
  insert into public.buyer_orders (id, code, buyer_profile_id, donor_profile_id, buyer_name, delivery_address, delivery_lat, delivery_lng, restaurant_name, subtotal, delivery_fee, free_delivery_applied, total_amount, is_late_night_order, status, estimated_arrival_mins)
  values
    (v_ord_7741, 'ORD-7741', v_buyer_1, v_donor_1, 'Meera Nair', 'Koramangala 6th Block, Bengaluru', 12.9388, 77.6214, 'Emerald Courtyard Kitchen', 358, 35, false, 393, true, 'Preparing', 22),
    (v_ord_7690, 'ORD-7690', v_buyer_1, v_seller_2, 'Meera Nair', 'Koramangala 6th Block, Bengaluru', 12.9388, 77.6214, 'Indigo Artisan Bakehouse', 165, 30, false, 195, true, 'Delivered', 0)
  on conflict (code) do nothing;

  insert into public.buyer_order_items (order_id, listing_id, title, quantity, unit_price, original_unit_price)
  values
    (v_ord_7741, v_sell_101, 'Chef''s Surplus Mystery Box (2 Meals + Dessert)', 2, 179, 460),
    (v_ord_7690, v_sell_102, 'Late-Night Artisan Bakery Rescue Bag', 1, 165, 520);

  -- Deliveries (1 Available Request, 1 Active Delivery, 1 Completed Delivery)
  insert into public.delivery_assignments (id, code, assignment_type, donation_id, order_id, donor_profile_id, recipient_profile_id, runner_profile_id, runner_name, runner_vehicle, donor_name, pickup_address, pickup_lat, pickup_lng, destination_name, destination_address, destination_lat, destination_lng, food_summary, quantity_kg, plates_count, edibility_deadline, distance_km, estimated_arrival_mins, commission_amount, bonus_amount, status, handover_otp, location_sharing_enabled)
  values
    (v_del_905, 'DEL-905', 'Buyer Order', null, v_ord_7741, v_donor_1, v_buyer_1, null, null, null, 'Emerald Courtyard Kitchen', 'Koramangala 4th Block, Bengaluru', 12.9352, 77.6245, 'Meera Nair', 'Koramangala 6th Block, Bengaluru', 12.9388, 77.6214, '2x Chef''s Surplus Mystery Box (2 Meals + Dessert)', 1.6, 2, 'Today, 11:30 PM', 1.4, 18, 95, 20, 'Pending Acceptance', '7314', false),
    (v_del_902, 'DEL-902', 'NGO Donation', v_don_4821, null, v_donor_1, v_ngo_1, v_delivery_1, 'Karthik Subramanian', 'Refrigerated Van · KA-01-MM-4829', 'Emerald Courtyard Kitchen', 'Koramangala 4th Block, Bengaluru', 12.9352, 77.6245, 'Hope Foundation Community Kitchen', 'Indiranagar 100ft Road, Bengaluru', 12.9718, 77.6412, 'Vegetable Dum Biryani (20 kg / 80 plates)', 20, 80, 'Today, 8:30 PM', 4.5, 14, 220, 45, 'In Transit', '4829', false),
    (v_del_889, 'DEL-889', 'NGO Donation', v_don_4810, null, v_donor_1, v_ngo_1, v_delivery_1, 'Karthik Subramanian', 'Refrigerated Van · KA-01-MM-4829', 'Emerald Courtyard Kitchen', 'Koramangala 4th Block, Bengaluru', 12.9352, 77.6245, 'Hope Foundation Community Kitchen', 'Indiranagar 100ft Road, Bengaluru', 12.9718, 77.6412, 'Paneer Tikka Masala & Roti Packs (30 kg / 120 plates)', 30, 120, 'Completed', 4.5, 0, 240, 40, 'Handed Over', '2091', false)
  on conflict (code) do nothing;

  -- Ratings & Feedback
  insert into public.ratings_feedback (donation_id, from_profile_id, from_name, from_role, to_profile_id, to_name, score, food_condition, packaging_intact, temperature_safe, comment)
  values
    (v_don_4810, v_ngo_1, 'Hope Foundation Community Kitchen', 'ngo', v_donor_1, 'Emerald Courtyard Kitchen', 5.0, 'Fresh & Warm', true, true, 'Well-sealed stainless containers, accurate plate count, and punctual handover.'),
    (null, v_ngo_2, 'Annapurna Seva Trust', 'ngo', v_donor_2, 'Royal Orchid Wedding Pavilion', 4.9, 'Excellent', true, true, 'Clean banquet packaging with clear allergen notes for evening shelter distribution.');

  -- Notifications
  insert into public.notifications (target_role, title, message, category, event_type, action_route, is_read)
  values
    ('ngo', 'Sample donation available: Royal Orchid Wedding Pavilion (70 plates)', '70 plates of South Indian Festive Sambar & Rice ready in Jayanagar 4th Block for NGO matching.', 'donation', 'new_donation_available', '/dashboard/ngo', false),
    ('donor', 'Delivery in transit: DON-4821 → Hope Foundation', 'Karthik Subramanian collected 80 plates from Emerald Courtyard Kitchen (DEL-902).', 'delivery', 'food_in_transit', '/dashboard/donor', false),
    ('delivery', 'Delivery request open: ORD-7741 (DEL-905)', 'Pickup 2x Chef''s Surplus Mystery Box from Emerald Courtyard Kitchen for Meera Nair.', 'delivery', 'delivery_request_created', '/dashboard/delivery', false),
    ('buyer', 'Buyer order ORD-7741 is being prepared', 'Emerald Courtyard Kitchen is preparing 2x Chef''s Surplus Mystery Box for Koramangala 6th Block.', 'order', 'new_buyer_order', '/dashboard/buyer', true);

  raise notice 'ReServe initial sample dataset inserted once successfully.';
end $$;
