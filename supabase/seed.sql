-- seed.sql
-- Idempotent seed data for Royal Cut Barbers.

-- 1. Shop Settings
INSERT INTO shop_settings (
  id, name, tagline, timezone, currency, slot_interval_min,
  booking_window_days, min_notice_min, cancel_cutoff_min,
  no_show_approval_threshold, auto_award_points, points_expiry_days,
  referral_bonus_points, birthday_bonus_points, guest_verification_method,
  phone_otp_enabled, whatsapp_enabled, walk_in_wait_enabled
)
VALUES (
  1, 'Royal Cut Barbers', 'Sharp Cuts. Sharper Style.', 'Asia/Kolkata', 'INR', 15,
  30, 120, 180,
  3, false, NULL,
  100, 100, 'email_otp',
  false, false, true
)
ON CONFLICT (id) DO NOTHING;

-- 2. Shop Default Working Hours (Mon-Sat 10:00-21:00, Sun 11:00-18:00, Lunch 14:00-15:00)
INSERT INTO working_hours (barber_id, day_of_week, open_time, close_time, break_start, break_end, is_closed)
VALUES
  (NULL, 0, '11:00', '18:00', '14:00', '15:00', false),
  (NULL, 1, '10:00', '21:00', '14:00', '15:00', false),
  (NULL, 2, '10:00', '21:00', '14:00', '15:00', false),
  (NULL, 3, '10:00', '21:00', '14:00', '15:00', false),
  (NULL, 4, '10:00', '21:00', '14:00', '15:00', false),
  (NULL, 5, '10:00', '21:00', '14:00', '15:00', false),
  (NULL, 6, '10:00', '21:00', '14:00', '15:00', false)
ON CONFLICT DO NOTHING;

-- 3. Barbers
INSERT INTO barbers (slug, name, title, bio, specialties, photo_url, sort_order)
VALUES
  (
    'aman',
    'Aman',
    'Senior Stylist',
    '9+ years crafting tailored fades, classic scissor work, and bespoke executive styles.',
    ARRAY['Skin Fades', 'Scissor Cuts', 'Groom Styling'],
    '/images/barbers/aman.jpg',
    1
  ),
  (
    'rohan',
    'Rohan',
    'Beard Specialist',
    'Master of sharp razor lineups, hot-towel straight-razor shaves, and beard sculpting.',
    ARRAY['Beard Sculpting', 'Hot Towel Shave', 'Facial Care'],
    '/images/barbers/rohan.jpg',
    2
  ),
  (
    'vikram',
    'Vikram',
    'Junior Barber',
    'Precision-focused stylist specializing in modern crops, textured tapers, and scalp massages.',
    ARRAY['Modern Crops', 'Classic Cuts', 'Head Massage'],
    '/images/barbers/vikram.jpg',
    3
  )
ON CONFLICT (slug) DO NOTHING;

-- 4. Services (8 core services)
INSERT INTO services (slug, name, category, description, duration_min, price_inr, points_earned, sort_order)
VALUES
  ('haircut', 'Haircut', 'Hair', 'Consultation, precision cut, rinse, and signature matte or pomade finish.', 30, 300, 30, 1),
  ('beard-trim', 'Beard Trim', 'Beard', 'Clipper shaping, straight-razor cheek & neck line-up, and beard balm.', 20, 150, 15, 2),
  ('haircut-beard', 'Haircut + Beard', 'Packages', 'Our signature duo combining a tailored haircut with crisp beard sculpting.', 45, 400, 40, 3),
  ('shave', 'Shave', 'Beard', 'Traditional hot-towel lather, two-pass straight-razor shave, and cooling alum.', 20, 150, 15, 4),
  ('hair-color', 'Hair Color', 'Hair', 'Ammonia-free natural coverage or fashion tone with post-color conditioning.', 60, 800, 80, 5),
  ('head-massage', 'Head Massage', 'Grooming', 'Warm herbal oil acupressure scalp & neck massage to melt away tension.', 20, 200, 20, 6),
  ('facial', 'Facial', 'Grooming', 'Deep charcoal cleanse, gentle exfoliation, steam, and hydrating mask.', 40, 600, 60, 7),
  ('groom-package', 'Groom Package', 'Packages', 'Full ritual: bespoke haircut, beard design, charcoal facial, and head massage.', 90, 1500, 150, 8)
ON CONFLICT (slug) DO NOTHING;

-- 5. Assign all 3 barbers to all active services (owner can customize later)
INSERT INTO barber_services (barber_id, service_id)
SELECT b.id, s.id
FROM barbers b
CROSS JOIN services s
ON CONFLICT DO NOTHING;

-- 6. Seed Rewards Catalog
INSERT INTO rewards (title, description, points_cost, reward_type, value, sort_order)
SELECT v.title, v.description, v.points_cost, v.reward_type, v.value, v.sort_order
FROM (
  VALUES
    ('Free Beard Trim', 'Redeem for a complimentary precision beard trim & razor line-up.', 100, 'free_service', 150, 1),
    ('20% Off Next Visit', 'Enjoy 20% off any single service or combo on your next appointment.', 250, 'percent_off', 20, 2),
    ('Free Signature Haircut', 'Redeem for a complimentary Royal Cut signature haircut.', 500, 'free_service', 300, 3)
) AS v(title, description, points_cost, reward_type, value, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM rewards r WHERE r.title = v.title);

-- 7. Sample Welcome Coupon
INSERT INTO coupons (code, description, discount_type, discount_value, min_spend_inr, max_uses, is_active)
VALUES ('ROYAL10', '10% off your first royal grooming session', 'percent', 10, 300, 500, true)
ON CONFLICT (code) DO NOTHING;
