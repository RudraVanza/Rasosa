-- 0002_core_tables.sql
-- Core schema for Royal Cut Barbers. All timestamps stored in UTC (timestamptz).

-- 1. Shop Settings (singleton row id = 1)
CREATE TABLE IF NOT EXISTS shop_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  name text NOT NULL DEFAULT 'Royal Cut Barbers',
  tagline text NOT NULL DEFAULT 'Sharp Cuts. Sharper Style.',
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  currency text NOT NULL DEFAULT 'INR',
  slot_interval_min integer NOT NULL DEFAULT 15 CHECK (slot_interval_min > 0),
  booking_window_days integer NOT NULL DEFAULT 30 CHECK (booking_window_days > 0),
  min_notice_min integer NOT NULL DEFAULT 120 CHECK (min_notice_min >= 0),
  cancel_cutoff_min integer NOT NULL DEFAULT 180 CHECK (cancel_cutoff_min >= 0),
  no_show_approval_threshold integer NOT NULL DEFAULT 3 CHECK (no_show_approval_threshold >= 1),
  auto_award_points boolean NOT NULL DEFAULT false,
  points_expiry_days integer CHECK (points_expiry_days IS NULL OR points_expiry_days > 0),
  referral_bonus_points integer NOT NULL DEFAULT 100 CHECK (referral_bonus_points >= 0),
  birthday_bonus_points integer NOT NULL DEFAULT 100 CHECK (birthday_bonus_points >= 0),
  guest_verification_method text NOT NULL DEFAULT 'email_otp',
  phone_otp_enabled boolean NOT NULL DEFAULT false,
  whatsapp_enabled boolean NOT NULL DEFAULT false,
  walk_in_wait_enabled boolean NOT NULL DEFAULT true,
  walk_in_wait_minutes integer NOT NULL DEFAULT 15 CHECK (walk_in_wait_minutes >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Barbers (created before profiles so preferred_barber_id can reference it)
CREATE TABLE IF NOT EXISTS barbers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid UNIQUE,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  title text NOT NULL,
  bio text NOT NULL DEFAULT '',
  specialties text[] NOT NULL DEFAULT '{}',
  photo_url text,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Profiles (linked 1:1 with auth.users)
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role user_role NOT NULL DEFAULT 'customer',
  full_name text NOT NULL DEFAULT '',
  phone text,
  email text,
  avatar_url text,
  preferred_barber_id uuid REFERENCES barbers(id) ON DELETE SET NULL,
  birthday date,
  referral_code text UNIQUE,
  referred_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  no_show_count integer NOT NULL DEFAULT 0 CHECK (no_show_count >= 0),
  requires_owner_approval boolean NOT NULL DEFAULT false,
  notification_prefs jsonb NOT NULL DEFAULT '{"email": true, "whatsapp": false, "push": true, "in_app": true}'::jsonb,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE barbers
  ADD CONSTRAINT barbers_profile_id_fkey
  FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE SET NULL;

-- 4. Services
CREATE TABLE IF NOT EXISTS services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  category text NOT NULL DEFAULT 'Hair',
  description text NOT NULL DEFAULT '',
  duration_min integer NOT NULL CHECK (duration_min > 0),
  price_inr integer NOT NULL CHECK (price_inr >= 0),
  points_earned integer NOT NULL DEFAULT 0 CHECK (points_earned >= 0),
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Barber <-> Service capability map
CREATE TABLE IF NOT EXISTS barber_services (
  barber_id uuid NOT NULL REFERENCES barbers(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  PRIMARY KEY (barber_id, service_id)
);

-- 6. Working hours (barber_id NULL = shop default schedule)
CREATE TABLE IF NOT EXISTS working_hours (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barber_id uuid REFERENCES barbers(id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  open_time time NOT NULL,
  close_time time NOT NULL,
  break_start time,
  break_end time,
  is_closed boolean NOT NULL DEFAULT false,
  CHECK (close_time > open_time),
  CHECK (
    (break_start IS NULL AND break_end IS NULL) OR
    (break_start IS NOT NULL AND break_end IS NOT NULL AND break_end > break_start)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS working_hours_shop_day_uidx
  ON working_hours (day_of_week) WHERE barber_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS working_hours_barber_day_uidx
  ON working_hours (barber_id, day_of_week) WHERE barber_id IS NOT NULL;

-- 7. Time off / Holidays (barber_id NULL = full shop holiday)
CREATE TABLE IF NOT EXISTS time_off (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  barber_id uuid REFERENCES barbers(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  reason text NOT NULL DEFAULT '',
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS time_off_range_idx ON time_off (barber_id, starts_at, ends_at);

-- 8. Coupons
CREATE TABLE IF NOT EXISTS coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  discount_type discount_type NOT NULL,
  discount_value integer NOT NULL CHECK (discount_value > 0),
  min_spend_inr integer NOT NULL DEFAULT 0 CHECK (min_spend_inr >= 0),
  max_uses integer CHECK (max_uses IS NULL OR max_uses > 0),
  uses_count integer NOT NULL DEFAULT 0 CHECK (uses_count >= 0),
  expires_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 9. Gift Cards
CREATE TABLE IF NOT EXISTS gift_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  initial_balance_inr integer NOT NULL CHECK (initial_balance_inr > 0),
  remaining_balance_inr integer NOT NULL CHECK (remaining_balance_inr >= 0),
  recipient_email text,
  expires_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 10. Appointments
CREATE TABLE IF NOT EXISTS appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  guest_name text,
  guest_phone text,
  guest_email text,
  barber_id uuid NOT NULL REFERENCES barbers(id) ON DELETE RESTRICT,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status appointment_status NOT NULL DEFAULT 'confirmed',
  total_duration_min integer NOT NULL CHECK (total_duration_min > 0),
  subtotal_inr integer NOT NULL CHECK (subtotal_inr >= 0),
  discount_inr integer NOT NULL DEFAULT 0 CHECK (discount_inr >= 0),
  final_price_inr integer NOT NULL CHECK (final_price_inr >= 0),
  points_suggested integer NOT NULL DEFAULT 0 CHECK (points_suggested >= 0),
  points_awarded integer NOT NULL DEFAULT 0 CHECK (points_awarded >= 0),
  points_confirmed_at timestamptz,
  points_confirmed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  coupon_id uuid REFERENCES coupons(id) ON DELETE SET NULL,
  gift_card_id uuid REFERENCES gift_cards(id) ON DELETE SET NULL,
  payment_method text NOT NULL DEFAULT 'pay_at_shop',
  source text NOT NULL DEFAULT 'web', -- web | walk_in | phone
  manage_token_hash text UNIQUE,
  notes text,
  cancelled_at timestamptz,
  cancel_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at),
  CHECK (customer_id IS NOT NULL OR (guest_name IS NOT NULL AND guest_email IS NOT NULL))
);

-- Database-level double-booking prevention: two active appointments cannot overlap for the same barber.
ALTER TABLE appointments
  ADD CONSTRAINT appointments_no_double_booking
  EXCLUDE USING gist (
    barber_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  )
  WHERE (status IN ('pending', 'confirmed'));

CREATE INDEX IF NOT EXISTS appointments_barber_starts_idx
  ON appointments (barber_id, starts_at, status);
CREATE INDEX IF NOT EXISTS appointments_customer_starts_idx
  ON appointments (customer_id, starts_at DESC);
CREATE INDEX IF NOT EXISTS appointments_status_starts_idx
  ON appointments (status, starts_at);

-- 11. Appointment Services snapshot
CREATE TABLE IF NOT EXISTS appointment_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
  service_name text NOT NULL,
  duration_min integer NOT NULL CHECK (duration_min > 0),
  price_inr integer NOT NULL CHECK (price_inr >= 0),
  points_earned integer NOT NULL DEFAULT 0 CHECK (points_earned >= 0)
);

CREATE INDEX IF NOT EXISTS appointment_services_appt_idx ON appointment_services (appointment_id);

-- 12. Points Ledger (auditable append-only style ledger; sum = balance)
CREATE TABLE IF NOT EXISTS points_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  appointment_id uuid REFERENCES appointments(id) ON DELETE SET NULL,
  points integer NOT NULL CHECK (points <> 0),
  reason text NOT NULL,
  expires_at timestamptz,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS points_ledger_customer_idx ON points_ledger (customer_id, created_at DESC);

-- 13. Rewards Catalog
CREATE TABLE IF NOT EXISTS rewards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  points_cost integer NOT NULL CHECK (points_cost > 0),
  reward_type text NOT NULL DEFAULT 'discount', -- free_service | percent_off | flat_off
  value integer NOT NULL DEFAULT 0 CHECK (value >= 0),
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 14. Redemptions
CREATE TABLE IF NOT EXISTS redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reward_id uuid NOT NULL REFERENCES rewards(id) ON DELETE RESTRICT,
  points_spent integer NOT NULL CHECK (points_spent > 0),
  code text NOT NULL UNIQUE,
  status redemption_status NOT NULL DEFAULT 'pending',
  approved_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  redeemed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS redemptions_customer_idx ON redemptions (customer_id, created_at DESC);

-- 15. Referrals
CREATE TABLE IF NOT EXISTS referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  referee_id uuid NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  code_used text NOT NULL,
  status referral_status NOT NULL DEFAULT 'pending',
  bonus_points integer NOT NULL DEFAULT 100 CHECK (bonus_points >= 0),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (referrer_id <> referee_id)
);

-- 16. Reviews
CREATE TABLE IF NOT EXISTS reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid UNIQUE REFERENCES appointments(id) ON DELETE SET NULL,
  customer_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  author_name text NOT NULL DEFAULT 'Guest',
  barber_id uuid REFERENCES barbers(id) ON DELETE SET NULL,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text NOT NULL DEFAULT '',
  is_approved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS reviews_barber_approved_idx ON reviews (barber_id, is_approved);

-- 17. Gallery (Before / After transformations)
CREATE TABLE IF NOT EXISTS gallery_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  category text NOT NULL DEFAULT 'Haircut',
  before_url text NOT NULL,
  after_url text NOT NULL,
  barber_id uuid REFERENCES barbers(id) ON DELETE SET NULL,
  is_published boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 18. Waitlist
CREATE TABLE IF NOT EXISTS waitlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  contact_name text NOT NULL,
  contact_phone text,
  contact_email text NOT NULL,
  barber_id uuid REFERENCES barbers(id) ON DELETE SET NULL,
  preferred_date date NOT NULL,
  preferred_window text,
  service_ids uuid[] NOT NULL DEFAULT '{}',
  status waitlist_status NOT NULL DEFAULT 'waiting',
  notified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS waitlist_date_status_idx ON waitlist (preferred_date, status);

-- 19. In-app Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notifications_user_unread_idx
  ON notifications (user_id, read_at, created_at DESC);

-- 20. Reminders Sent (deduplication table)
CREATE TABLE IF NOT EXISTS reminders_sent (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  reminder_type reminder_type NOT NULL,
  channel notification_channel NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (appointment_id, reminder_type, channel)
);

-- 21. Web Push Subscriptions
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 22. Customer Private Notes (Owner & Staff only)
CREATE TABLE IF NOT EXISTS customer_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  note text NOT NULL,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS customer_notes_customer_idx ON customer_notes (customer_id);

-- 23. Audit Log
CREATE TABLE IF NOT EXISTS audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_log_entity_idx ON audit_log (entity_type, entity_id, created_at DESC);
