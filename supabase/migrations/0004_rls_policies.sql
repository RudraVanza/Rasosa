-- 0004_rls_policies.sql
-- Strict Row Level Security across all tables. Roles are stored in profiles.role.

-- Helper functions (SECURITY DEFINER avoids infinite recursion when querying profiles)
CREATE OR REPLACE FUNCTION current_user_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM profiles WHERE id = auth.uid() AND deleted_at IS NULL;
$$;

CREATE OR REPLACE FUNCTION is_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(current_user_role() = 'owner', false);
$$;

CREATE OR REPLACE FUNCTION is_barber_or_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(current_user_role() IN ('owner', 'barber'), false);
$$;

CREATE OR REPLACE FUNCTION current_barber_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM barbers WHERE profile_id = auth.uid() AND deleted_at IS NULL LIMIT 1;
$$;

-- Enable RLS on all 23 tables
ALTER TABLE shop_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE barbers ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE barber_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE working_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE time_off ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE gift_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointment_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE points_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE gallery_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE waitlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminders_sent ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

-- 1. shop_settings: Public read, owner write
CREATE POLICY shop_settings_read ON shop_settings FOR SELECT USING (true);
CREATE POLICY shop_settings_owner_write ON shop_settings FOR ALL USING (is_owner()) WITH CHECK (is_owner());

-- 2. barbers: Public reads active barbers; owner manages all
CREATE POLICY barbers_public_read ON barbers
  FOR SELECT USING ((is_active = true AND deleted_at IS NULL) OR is_owner() OR profile_id = auth.uid());
CREATE POLICY barbers_owner_write ON barbers
  FOR ALL USING (is_owner()) WITH CHECK (is_owner());

-- 3. profiles: Users read/update own profile (without escalating role/no-show flags); owner manages all
CREATE POLICY profiles_select ON profiles
  FOR SELECT USING (id = auth.uid() OR is_owner() OR (is_barber_or_owner() AND EXISTS (
    SELECT 1 FROM appointments a WHERE a.customer_id = profiles.id AND a.barber_id = current_barber_id()
  )));
CREATE POLICY profiles_update_self ON profiles
  FOR UPDATE USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role = (SELECT p.role FROM profiles p WHERE p.id = auth.uid())
    AND no_show_count = (SELECT p.no_show_count FROM profiles p WHERE p.id = auth.uid())
    AND requires_owner_approval = (SELECT p.requires_owner_approval FROM profiles p WHERE p.id = auth.uid())
  );
CREATE POLICY profiles_owner_all ON profiles FOR ALL USING (is_owner()) WITH CHECK (is_owner());

-- 4. services & barber_services: Public reads active; owner manages
CREATE POLICY services_public_read ON services
  FOR SELECT USING ((is_active = true AND deleted_at IS NULL) OR is_owner());
CREATE POLICY services_owner_write ON services FOR ALL USING (is_owner()) WITH CHECK (is_owner());

CREATE POLICY barber_services_public_read ON barber_services FOR SELECT USING (true);
CREATE POLICY barber_services_owner_write ON barber_services FOR ALL USING (is_owner()) WITH CHECK (is_owner());

-- 5. working_hours & time_off: Public read (for slot UI); owner write
CREATE POLICY working_hours_public_read ON working_hours FOR SELECT USING (true);
CREATE POLICY working_hours_owner_write ON working_hours FOR ALL USING (is_owner()) WITH CHECK (is_owner());

CREATE POLICY time_off_public_read ON time_off FOR SELECT USING (true);
CREATE POLICY time_off_owner_write ON time_off FOR ALL USING (is_owner()) WITH CHECK (is_owner());

-- 6. coupons & gift_cards: Owner manages; validation happens via server API / RPC
CREATE POLICY coupons_owner_all ON coupons FOR ALL USING (is_owner()) WITH CHECK (is_owner());
CREATE POLICY gift_cards_owner_all ON gift_cards FOR ALL USING (is_owner()) WITH CHECK (is_owner());

-- 7. appointments: Customer sees own; barber sees assigned; owner sees/manages all
CREATE POLICY appointments_select ON appointments
  FOR SELECT USING (
    is_owner()
    OR customer_id = auth.uid()
    OR (current_user_role() = 'barber' AND barber_id = current_barber_id())
  );
CREATE POLICY appointments_customer_update ON appointments
  FOR UPDATE USING (customer_id = auth.uid())
  WITH CHECK (customer_id = auth.uid() AND status IN ('cancelled', 'confirmed', 'pending'));
CREATE POLICY appointments_barber_update ON appointments
  FOR UPDATE USING (current_user_role() = 'barber' AND barber_id = current_barber_id())
  WITH CHECK (current_user_role() = 'barber' AND barber_id = current_barber_id());
CREATE POLICY appointments_owner_all ON appointments
  FOR ALL USING (is_owner()) WITH CHECK (is_owner());

-- 8. appointment_services: Follows appointment access
CREATE POLICY appointment_services_select ON appointment_services
  FOR SELECT USING (
    is_owner()
    OR EXISTS (
      SELECT 1 FROM appointments a
      WHERE a.id = appointment_services.appointment_id
        AND (a.customer_id = auth.uid() OR (current_user_role() = 'barber' AND a.barber_id = current_barber_id()))
    )
  );
CREATE POLICY appointment_services_owner_write ON appointment_services
  FOR ALL USING (is_owner()) WITH CHECK (is_owner());

-- 9. points_ledger: Customer reads own; ONLY owner can insert/update/delete
CREATE POLICY points_ledger_select ON points_ledger
  FOR SELECT USING (customer_id = auth.uid() OR is_owner());
CREATE POLICY points_ledger_owner_write ON points_ledger
  FOR ALL USING (is_owner()) WITH CHECK (is_owner());

-- 10. rewards & redemptions
CREATE POLICY rewards_public_read ON rewards FOR SELECT USING (is_active = true OR is_owner());
CREATE POLICY rewards_owner_write ON rewards FOR ALL USING (is_owner()) WITH CHECK (is_owner());

CREATE POLICY redemptions_select ON redemptions
  FOR SELECT USING (customer_id = auth.uid() OR is_owner());
CREATE POLICY redemptions_customer_insert ON redemptions
  FOR INSERT WITH CHECK (customer_id = auth.uid() AND status = 'pending');
CREATE POLICY redemptions_owner_all ON redemptions
  FOR ALL USING (is_owner()) WITH CHECK (is_owner());

-- 11. referrals
CREATE POLICY referrals_select ON referrals
  FOR SELECT USING (referrer_id = auth.uid() OR referee_id = auth.uid() OR is_owner());
CREATE POLICY referrals_owner_all ON referrals FOR ALL USING (is_owner()) WITH CHECK (is_owner());

-- 12. reviews: Public reads approved; customer inserts for own completed appointment; owner moderates
CREATE POLICY reviews_read ON reviews
  FOR SELECT USING (is_approved = true OR customer_id = auth.uid() OR is_owner());
CREATE POLICY reviews_customer_insert ON reviews
  FOR INSERT WITH CHECK (
    customer_id = auth.uid()
    AND is_approved = false
    AND EXISTS (
      SELECT 1 FROM appointments a
      WHERE a.id = reviews.appointment_id
        AND a.customer_id = auth.uid()
        AND a.status = 'completed'
    )
  );
CREATE POLICY reviews_owner_all ON reviews FOR ALL USING (is_owner()) WITH CHECK (is_owner());

-- 13. gallery_items: Public reads published; owner manages
CREATE POLICY gallery_public_read ON gallery_items FOR SELECT USING (is_published = true OR is_owner());
CREATE POLICY gallery_owner_write ON gallery_items FOR ALL USING (is_owner()) WITH CHECK (is_owner());

-- 14. waitlist: Customer sees/inserts own; owner manages all
CREATE POLICY waitlist_select ON waitlist
  FOR SELECT USING (customer_id = auth.uid() OR is_owner());
CREATE POLICY waitlist_insert ON waitlist
  FOR INSERT WITH CHECK (customer_id IS NULL OR customer_id = auth.uid());
CREATE POLICY waitlist_owner_all ON waitlist FOR ALL USING (is_owner()) WITH CHECK (is_owner());

-- 15. notifications: User reads/marks read own; owner manages
CREATE POLICY notifications_user_select ON notifications
  FOR SELECT USING (user_id = auth.uid() OR is_owner());
CREATE POLICY notifications_user_update ON notifications
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY notifications_owner_all ON notifications FOR ALL USING (is_owner()) WITH CHECK (is_owner());

-- 16. reminders_sent: Owner / service role only
CREATE POLICY reminders_sent_owner_all ON reminders_sent FOR ALL USING (is_owner()) WITH CHECK (is_owner());

-- 17. push_subscriptions: User manages own subscriptions
CREATE POLICY push_subs_user_all ON push_subscriptions
  FOR ALL USING (user_id = auth.uid() OR is_owner()) WITH CHECK (user_id = auth.uid() OR is_owner());

-- 18. customer_notes: Owner & barbers only (customers NEVER see private notes)
CREATE POLICY customer_notes_staff_all ON customer_notes
  FOR ALL USING (is_barber_or_owner()) WITH CHECK (is_barber_or_owner());

-- 19. audit_log: Owner read-only (inserts done via service role / triggers)
CREATE POLICY audit_log_owner_read ON audit_log FOR SELECT USING (is_owner());
