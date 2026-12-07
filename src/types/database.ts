export type UserRole = "customer" | "barber" | "owner";

export type AppointmentStatus =
  | "pending"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "no_show";

export type NotificationChannel = "email" | "whatsapp" | "push" | "in_app";
export type DiscountType = "percent" | "flat";
export type RedemptionStatus = "pending" | "approved" | "redeemed" | "cancelled";
export type ReminderType = "confirmation" | "24h" | "2h" | "win_back" | "birthday";

export interface ShopSettings {
  id: number;
  name: string;
  tagline: string;
  timezone: string;
  currency: string;
  slot_interval_min: number;
  booking_window_days: number;
  min_notice_min: number;
  cancel_cutoff_min: number;
  no_show_approval_threshold: number;
  auto_award_points: boolean;
  points_expiry_days: number | null;
  referral_bonus_points: number;
  birthday_bonus_points: number;
  guest_verification_method: string;
  phone_otp_enabled: boolean;
  whatsapp_enabled: boolean;
  walk_in_wait_enabled: boolean;
  walk_in_wait_minutes: number;
  updated_at: string;
}

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  phone: string | null;
  email: string | null;
  avatar_url: string | null;
  preferred_barber_id: string | null;
  birthday: string | null;
  referral_code: string | null;
  referred_by: string | null;
  no_show_count: number;
  requires_owner_approval: boolean;
  notification_prefs: Record<NotificationChannel, boolean>;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Barber {
  id: string;
  profile_id: string | null;
  slug: string;
  name: string;
  title: string;
  bio: string;
  specialties: string[];
  photo_url: string | null;
  is_active: boolean;
  sort_order: number;
  deleted_at: string | null;
}

export interface Service {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  duration_min: number;
  price_inr: number;
  points_earned: number;
  is_active: boolean;
  sort_order: number;
  deleted_at: string | null;
}

export interface Appointment {
  id: string;
  customer_id: string | null;
  guest_name: string | null;
  guest_phone: string | null;
  guest_email: string | null;
  barber_id: string;
  starts_at: string;
  ends_at: string;
  status: AppointmentStatus;
  total_duration_min: number;
  subtotal_inr: number;
  discount_inr: number;
  final_price_inr: number;
  points_suggested: number;
  points_awarded: number;
  points_confirmed_at: string | null;
  points_confirmed_by: string | null;
  coupon_id: string | null;
  gift_card_id: string | null;
  payment_method: string;
  source: string;
  notes: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  created_at: string;
  updated_at: string;
}
