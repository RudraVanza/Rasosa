-- 0006_loyalty_rpcs.sql
-- Atomic loyalty redemption, expiry-aware point awards, referral completion,
-- and counter code redemption RPCs.

-- 1. Complete pending referral bonus after a referred customer's first completed visit
CREATE OR REPLACE FUNCTION complete_referral_if_eligible(
  p_customer_id uuid,
  p_actor_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ref referrals%ROWTYPE;
  v_bonus integer;
  v_expiry_days integer;
  v_expires_at timestamptz := NULL;
BEGIN
  IF p_customer_id IS NULL THEN
    RETURN;
  END IF;

  SELECT * INTO v_ref
  FROM referrals
  WHERE referee_id = p_customer_id
    AND status = 'pending'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT referral_bonus_points, points_expiry_days
  INTO v_bonus, v_expiry_days
  FROM shop_settings WHERE id = 1;

  v_bonus := COALESCE(v_bonus, v_ref.bonus_points, 100);
  IF v_expiry_days IS NOT NULL THEN
    v_expires_at := now() + make_interval(days => v_expiry_days);
  END IF;

  IF v_bonus > 0 THEN
    INSERT INTO points_ledger (customer_id, points, reason, expires_at, created_by)
    VALUES
      (v_ref.referrer_id, v_bonus, 'Referral bonus: friend completed first visit', v_expires_at, p_actor_id),
      (v_ref.referee_id, v_bonus, 'Welcome referral bonus: first visit completed', v_expires_at, p_actor_id);
  END IF;

  UPDATE referrals
  SET status = 'completed', bonus_points = v_bonus, completed_at = now()
  WHERE id = v_ref.id;
END;
$$;

-- 2. Update confirm_appointment_points to apply optional expiry and trigger referral bonus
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
  v_expiry_days integer;
  v_expires_at timestamptz := NULL;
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

  SELECT points_expiry_days INTO v_expiry_days FROM shop_settings WHERE id = 1;
  IF v_expiry_days IS NOT NULL THEN
    v_expires_at := now() + make_interval(days => v_expiry_days);
  END IF;

  IF p_points > 0 THEN
    INSERT INTO points_ledger (customer_id, appointment_id, points, reason, expires_at, created_by)
    VALUES (
      v_appt.customer_id,
      v_appt.id,
      p_points,
      'Completed visit points',
      v_expires_at,
      p_actor_id
    );
  END IF;

  UPDATE appointments
  SET
    points_awarded = p_points,
    points_confirmed_at = now(),
    points_confirmed_by = p_actor_id
  WHERE id = v_appt.id;

  PERFORM complete_referral_if_eligible(v_appt.customer_id, p_actor_id);
END;
$$;

-- 3. Atomic customer reward redemption request (deducts immediately under lock)
CREATE OR REPLACE FUNCTION request_reward_redemption(
  p_customer_id uuid,
  p_reward_id uuid
)
RETURNS TABLE (
  redemption_id uuid,
  code text,
  points_spent integer,
  status redemption_status
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reward rewards%ROWTYPE;
  v_balance integer;
  v_code text;
  v_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('points_ledger:' || p_customer_id::text));

  SELECT * INTO v_reward
  FROM rewards
  WHERE id = p_reward_id AND is_active = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'REWARD_NOT_FOUND';
  END IF;

  v_balance := get_points_balance(p_customer_id);
  IF v_balance < v_reward.points_cost THEN
    RAISE EXCEPTION 'INSUFFICIENT_POINTS';
  END IF;

  v_code := 'RDM-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  INSERT INTO points_ledger (customer_id, points, reason, created_by)
  VALUES (
    p_customer_id,
    -v_reward.points_cost,
    'Reward redemption: ' || v_reward.title,
    p_customer_id
  );

  INSERT INTO redemptions (customer_id, reward_id, points_spent, code, status)
  VALUES (p_customer_id, v_reward.id, v_reward.points_cost, v_code, 'pending')
  RETURNING id INTO v_id;

  RETURN QUERY SELECT v_id, v_code, v_reward.points_cost, 'pending'::redemption_status;
END;
$$;

-- 4. Owner processes redemption status (approve, redeem, or cancel with automatic refund)
CREATE OR REPLACE FUNCTION process_redemption_status(
  p_redemption_id uuid,
  p_new_status redemption_status,
  p_actor_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_redemp redemptions%ROWTYPE;
BEGIN
  SELECT * INTO v_redemp FROM redemptions WHERE id = p_redemption_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'REDEMPTION_NOT_FOUND';
  END IF;

  IF v_redemp.status IN ('redeemed', 'cancelled') THEN
    RAISE EXCEPTION 'REDEMPTION_FINALIZED';
  END IF;

  IF p_new_status = 'cancelled' THEN
    INSERT INTO points_ledger (customer_id, points, reason, created_by)
    VALUES (
      v_redemp.customer_id,
      v_redemp.points_spent,
      'Refund cancelled redemption: ' || v_redemp.code,
      p_actor_id
    );
  END IF;

  UPDATE redemptions
  SET
    status = p_new_status,
    approved_by = CASE WHEN p_new_status IN ('approved', 'redeemed') THEN p_actor_id ELSE approved_by END,
    redeemed_at = CASE WHEN p_new_status = 'redeemed' THEN now() ELSE redeemed_at END
  WHERE id = v_redemp.id;
END;
$$;
