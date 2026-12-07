-- 0003_functions_and_triggers.sql
-- Business-critical triggers, atomic booking RPC (including "Any available barber"),
-- points ledger non-negative guard, and no-show threshold tracking.

-- 1. Generic updated_at trigger
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_shop_settings_updated_at
  BEFORE UPDATE ON shop_settings FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_barbers_updated_at
  BEFORE UPDATE ON barbers FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_services_updated_at
  BEFORE UPDATE ON services FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_appointments_updated_at
  BEFORE UPDATE ON appointments FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_customer_notes_updated_at
  BEFORE UPDATE ON customer_notes FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 2. Auto-create profile on auth.users signup with a unique referral code
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code text;
BEGIN
  v_code := 'RCB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  INSERT INTO public.profiles (id, role, full_name, email, phone, referral_code)
  VALUES (
    NEW.id,
    'customer',
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
    NEW.email,
    NEW.phone,
    v_code
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- 3. Points balance helpers & non-negative ledger enforcement
CREATE OR REPLACE FUNCTION get_points_balance(p_customer_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(SUM(points), 0)::integer
  FROM points_ledger
  WHERE customer_id = p_customer_id
    AND (expires_at IS NULL OR expires_at > now());
$$;

CREATE OR REPLACE FUNCTION get_lifetime_points(p_customer_id uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(SUM(points), 0)::integer
  FROM points_ledger
  WHERE customer_id = p_customer_id
    AND points > 0;
$$;

CREATE OR REPLACE FUNCTION prevent_negative_points_balance()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_customer_id uuid;
  v_current_balance integer;
  v_delta integer;
BEGIN
  v_customer_id := COALESCE(NEW.customer_id, OLD.customer_id);

  -- Serialize concurrent ledger mutations per customer
  PERFORM pg_advisory_xact_lock(hashtext('points_ledger:' || v_customer_id::text));

  SELECT COALESCE(SUM(points), 0)::integer
  INTO v_current_balance
  FROM points_ledger
  WHERE customer_id = v_customer_id
    AND (expires_at IS NULL OR expires_at > now());

  IF TG_OP = 'INSERT' THEN
    v_delta := NEW.points;
  ELSIF TG_OP = 'UPDATE' THEN
    v_delta := NEW.points - OLD.points;
  ELSE
    v_delta := -OLD.points;
  END IF;

  IF (v_current_balance + v_delta) < 0 THEN
    RAISE EXCEPTION 'INSUFFICIENT_POINTS: balance (%) cannot drop below zero (attempted delta %)',
      v_current_balance, v_delta;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_points_ledger_non_negative ON points_ledger;
CREATE TRIGGER trg_points_ledger_non_negative
  BEFORE INSERT OR UPDATE OR DELETE ON points_ledger
  FOR EACH ROW EXECUTE FUNCTION prevent_negative_points_balance();

-- 4. Atomic booking RPC (handles both specific barber and "Any available barber")
CREATE OR REPLACE FUNCTION book_appointment(
  p_customer_id uuid,
  p_guest_name text,
  p_guest_phone text,
  p_guest_email text,
  p_barber_id uuid,          -- NULL means "Any available barber"
  p_service_ids uuid[],
  p_starts_at timestamptz,
  p_coupon_code text DEFAULT NULL,
  p_gift_card_code text DEFAULT NULL,
  p_source text DEFAULT 'web',
  p_manage_token_hash text DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS TABLE (
  appointment_id uuid,
  assigned_barber_id uuid,
  status appointment_status,
  starts_at timestamptz,
  ends_at timestamptz,
  final_price_inr integer,
  points_suggested integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_settings shop_settings%ROWTYPE;
  v_service_count integer;
  v_total_duration integer;
  v_subtotal integer;
  v_points_suggested integer;
  v_ends_at timestamptz;
  v_discount integer := 0;
  v_coupon coupons%ROWTYPE;
  v_gift_card gift_cards%ROWTYPE;
  v_coupon_id uuid := NULL;
  v_gift_card_id uuid := NULL;
  v_requires_approval boolean := false;
  v_initial_status appointment_status := 'confirmed';
  v_tz text;
  v_local_start timestamp;
  v_local_end timestamp;
  v_dow smallint;
  v_candidate RECORD;
  v_inserted_id uuid;
  v_assigned_id uuid;
BEGIN
  IF p_service_ids IS NULL OR array_length(p_service_ids, 1) IS NULL THEN
    RAISE EXCEPTION 'NO_SERVICES_SELECTED';
  END IF;

  IF p_customer_id IS NULL AND (COALESCE(trim(p_guest_name), '') = '' OR COALESCE(trim(p_guest_email), '') = '') THEN
    RAISE EXCEPTION 'GUEST_DETAILS_REQUIRED';
  END IF;

  SELECT * INTO v_settings FROM shop_settings WHERE id = 1;
  v_tz := COALESCE(v_settings.timezone, 'Asia/Kolkata');

  -- Validate services and compute totals from authoritative DB prices
  SELECT
    COUNT(*)::integer,
    COALESCE(SUM(s.duration_min), 0)::integer,
    COALESCE(SUM(s.price_inr), 0)::integer,
    COALESCE(SUM(s.points_earned), 0)::integer
  INTO v_service_count, v_total_duration, v_subtotal, v_points_suggested
  FROM services s
  WHERE s.id = ANY(p_service_ids)
    AND s.is_active = true
    AND s.deleted_at IS NULL;

  IF v_service_count <> array_length(p_service_ids, 1) THEN
    RAISE EXCEPTION 'INVALID_OR_INACTIVE_SERVICE';
  END IF;

  v_ends_at := p_starts_at + make_interval(mins => v_total_duration);
  v_local_start := p_starts_at AT TIME ZONE v_tz;
  v_local_end := v_ends_at AT TIME ZONE v_tz;

  -- Must start and finish on the same local shop day
  IF v_local_start::date <> v_local_end::date THEN
    RAISE EXCEPTION 'OUTSIDE_WORKING_HOURS';
  END IF;

  v_dow := EXTRACT(DOW FROM v_local_start)::smallint;

  -- Customer approval gate after 3+ no-shows
  IF p_customer_id IS NOT NULL THEN
    SELECT p.requires_owner_approval INTO v_requires_approval
    FROM profiles p WHERE p.id = p_customer_id;

    IF COALESCE(v_requires_approval, false) THEN
      v_initial_status := 'pending';
    END IF;
  END IF;

  -- Optional coupon application (locked FOR UPDATE to enforce max_uses atomically)
  IF p_coupon_code IS NOT NULL AND trim(p_coupon_code) <> '' THEN
    SELECT * INTO v_coupon
    FROM coupons c
    WHERE upper(c.code) = upper(trim(p_coupon_code))
      AND c.is_active = true
      AND (c.expires_at IS NULL OR c.expires_at > now())
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'INVALID_COUPON';
    END IF;

    IF v_coupon.max_uses IS NOT NULL AND v_coupon.uses_count >= v_coupon.max_uses THEN
      RAISE EXCEPTION 'COUPON_EXHAUSTED';
    END IF;

    IF v_subtotal < v_coupon.min_spend_inr THEN
      RAISE EXCEPTION 'COUPON_MIN_SPEND_NOT_MET';
    END IF;

    IF v_coupon.discount_type = 'percent' THEN
      v_discount := LEAST(v_subtotal, ROUND(v_subtotal * v_coupon.discount_value / 100.0)::integer);
    ELSE
      v_discount := LEAST(v_subtotal, v_coupon.discount_value);
    END IF;

    v_coupon_id := v_coupon.id;
  END IF;

  -- Optional gift card balance deduction (locked FOR UPDATE)
  IF p_gift_card_code IS NOT NULL AND trim(p_gift_card_code) <> '' THEN
    SELECT * INTO v_gift_card
    FROM gift_cards g
    WHERE upper(g.code) = upper(trim(p_gift_card_code))
      AND g.is_active = true
      AND (g.expires_at IS NULL OR g.expires_at > now())
      AND g.remaining_balance_inr > 0
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'INVALID_GIFT_CARD';
    END IF;

    DECLARE
      v_after_coupon integer := GREATEST(0, v_subtotal - v_discount);
      v_gc_used integer := LEAST(v_after_coupon, v_gift_card.remaining_balance_inr);
    BEGIN
      v_discount := v_discount + v_gc_used;
      v_gift_card_id := v_gift_card.id;

      UPDATE gift_cards
      SET remaining_balance_inr = remaining_balance_inr - v_gc_used
      WHERE id = v_gift_card.id;
    END;
  END IF;

  -- Iterate candidate barbers atomically:
  -- 1) Must be active & capable of performing ALL selected services
  -- 2) Must be open during [v_local_start::time, v_local_end::time] and not overlapping lunch break
  -- 3) Must have no overlapping time_off (shop-wide or barber-specific)
  -- 4) Ordered fairly by fewest active appointments on that local day, then deterministic id
  FOR v_candidate IN
    SELECT b.id
    FROM barbers b
    WHERE b.is_active = true
      AND b.deleted_at IS NULL
      AND (p_barber_id IS NULL OR b.id = p_barber_id)
      AND (
        SELECT COUNT(*)
        FROM barber_services bs
        WHERE bs.barber_id = b.id
          AND bs.service_id = ANY(p_service_ids)
      ) = v_service_count
      AND EXISTS (
        SELECT 1
        FROM working_hours wh
        WHERE wh.day_of_week = v_dow
          AND wh.id = COALESCE(
            (SELECT wh_b.id FROM working_hours wh_b WHERE wh_b.barber_id = b.id AND wh_b.day_of_week = v_dow),
            (SELECT wh_s.id FROM working_hours wh_s WHERE wh_s.barber_id IS NULL AND wh_s.day_of_week = v_dow)
          )
          AND wh.is_closed = false
          AND v_local_start::time >= wh.open_time
          AND v_local_end::time <= wh.close_time
          AND (
            wh.break_start IS NULL
            OR v_local_end::time <= wh.break_start
            OR v_local_start::time >= wh.break_end
          )
      )
      AND NOT EXISTS (
        SELECT 1
        FROM time_off t
        WHERE (t.barber_id IS NULL OR t.barber_id = b.id)
          AND tstzrange(t.starts_at, t.ends_at, '[)') && tstzrange(p_starts_at, v_ends_at, '[)')
      )
    ORDER BY (
      SELECT COUNT(*)
      FROM appointments a
      WHERE a.barber_id = b.id
        AND a.status IN ('pending', 'confirmed')
        AND (a.starts_at AT TIME ZONE v_tz)::date = v_local_start::date
    ) ASC, b.sort_order ASC, b.id ASC
  LOOP
    -- Lock candidate barber row to serialize assignment on this barber
    PERFORM 1 FROM barbers WHERE id = v_candidate.id FOR UPDATE;

    BEGIN
      INSERT INTO appointments (
        customer_id,
        guest_name,
        guest_phone,
        guest_email,
        barber_id,
        starts_at,
        ends_at,
        status,
        total_duration_min,
        subtotal_inr,
        discount_inr,
        final_price_inr,
        points_suggested,
        coupon_id,
        gift_card_id,
        source,
        manage_token_hash,
        notes
      )
      VALUES (
        p_customer_id,
        p_guest_name,
        p_guest_phone,
        p_guest_email,
        v_candidate.id,
        p_starts_at,
        v_ends_at,
        v_initial_status,
        v_total_duration,
        v_subtotal,
        v_discount,
        GREATEST(0, v_subtotal - v_discount),
        CASE WHEN p_customer_id IS NOT NULL THEN v_points_suggested ELSE 0 END,
        v_coupon_id,
        v_gift_card_id,
        p_source,
        p_manage_token_hash,
        p_notes
      )
      RETURNING id, barber_id INTO v_inserted_id, v_assigned_id;

      -- Snapshot booked services
      INSERT INTO appointment_services (
        appointment_id, service_id, service_name, duration_min, price_inr, points_earned
      )
      SELECT
        v_inserted_id, s.id, s.name, s.duration_min, s.price_inr, s.points_earned
      FROM services s
      WHERE s.id = ANY(p_service_ids);

      IF v_coupon_id IS NOT NULL THEN
        UPDATE coupons SET uses_count = uses_count + 1 WHERE id = v_coupon_id;
      END IF;

      RETURN QUERY
      SELECT
        v_inserted_id,
        v_assigned_id,
        v_initial_status,
        p_starts_at,
        v_ends_at,
        GREATEST(0, v_subtotal - v_discount),
        CASE WHEN p_customer_id IS NOT NULL THEN v_points_suggested ELSE 0 END;
      RETURN;

    EXCEPTION
      WHEN exclusion_violation THEN
        -- Concurrent booking claimed this barber's slot; try the next available barber
        CONTINUE;
    END;
  END LOOP;

  RAISE EXCEPTION 'SLOT_TAKEN';
END;
$$;

-- 5. Track no-shows and flag requires_owner_approval after threshold (default 3)
CREATE OR REPLACE FUNCTION track_no_show_threshold()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_threshold integer;
  v_new_count integer;
BEGIN
  IF NEW.status = 'no_show' AND OLD.status <> 'no_show' AND NEW.customer_id IS NOT NULL THEN
    SELECT no_show_approval_threshold INTO v_threshold FROM shop_settings WHERE id = 1;
    v_threshold := COALESCE(v_threshold, 3);

    UPDATE profiles
    SET
      no_show_count = no_show_count + 1,
      requires_owner_approval = (no_show_count + 1 >= v_threshold)
    WHERE id = NEW.customer_id
    RETURNING no_show_count INTO v_new_count;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_track_no_show ON appointments;
CREATE TRIGGER trg_track_no_show
  AFTER UPDATE OF status ON appointments
  FOR EACH ROW EXECUTE FUNCTION track_no_show_threshold();

-- 6. Reset 24h/2h reminder records when an appointment is rescheduled so new reminders send
CREATE OR REPLACE FUNCTION reset_reminders_on_reschedule()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.starts_at IS DISTINCT FROM OLD.starts_at THEN
    DELETE FROM reminders_sent
    WHERE appointment_id = NEW.id
      AND reminder_type IN ('24h', '2h');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reset_reminders_on_reschedule ON appointments;
CREATE TRIGGER trg_reset_reminders_on_reschedule
  AFTER UPDATE OF starts_at ON appointments
  FOR EACH ROW EXECUTE FUNCTION reset_reminders_on_reschedule();

-- 7. Owner confirms & awards appointment points (supports auto_award_points = false default)
CREATE OR REPLACE FUNCTION confirm_appointment_points(
  p_appointment_id uuid,
  p_points integer,
  p_actor_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_appt appointments%ROWTYPE;
BEGIN
  SELECT * INTO v_appt FROM appointments WHERE id = p_appointment_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'APPOINTMENT_NOT_FOUND';
  END IF;
  IF v_appt.status <> 'completed' THEN
    RAISE EXCEPTION 'APPOINTMENT_NOT_COMPLETED';
  END IF;
  IF v_appt.customer_id IS NULL THEN
    RAISE EXCEPTION 'GUEST_CANNOT_EARN_POINTS';
  END IF;
  IF v_appt.points_confirmed_at IS NOT NULL THEN
    RAISE EXCEPTION 'POINTS_ALREADY_CONFIRMED';
  END IF;

  IF p_points > 0 THEN
    INSERT INTO points_ledger (customer_id, appointment_id, points, reason, created_by)
    VALUES (
      v_appt.customer_id,
      v_appt.id,
      p_points,
      'Completed visit points',
      p_actor_id
    );
  END IF;

  UPDATE appointments
  SET
    points_awarded = p_points,
    points_confirmed_at = now(),
    points_confirmed_by = p_actor_id
  WHERE id = v_appt.id;
END;
$$;
