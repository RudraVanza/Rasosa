export interface WorkingDayConfig {
  dayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sunday, 6 = Saturday
  label: string;
  openTime: string; // HH:mm (24h, in shop timezone)
  closeTime: string; // HH:mm (24h, in shop timezone)
  breakStart: string | null;
  breakEnd: string | null;
  isClosed: boolean;
}

export interface SeedServiceConfig {
  slug: string;
  name: string;
  category: "Hair" | "Beard" | "Grooming" | "Packages";
  durationMin: number;
  priceInr: number;
  pointsEarned: number;
  description: string;
}

export interface SeedBarberConfig {
  slug: string;
  name: string;
  title: string;
  bio: string;
  specialties: string[];
  photoUrl: string;
}

export type LoyaltyTier = "Silver" | "Gold" | "Platinum";

export interface LoyaltyTierThreshold {
  tier: LoyaltyTier;
  minLifetimePoints: number;
  perkSummary: string;
}

/**
 * Single source of truth for Royal Cut Barbers defaults.
 * Runtime overrides live in the `shop_settings` database table,
 * while these constants power fallback rendering, validation, and seeding.
 */
export const SHOP_CONFIG = {
  name: "Royal Cut Barbers",
  tagline: "Sharp Cuts. Sharper Style.",
  phone: "+91 98765 43210",
  whatsappNumber: "919876543210",
  email: "hello@royalcutbarbers.in",
  address: "14, Heritage Arcade, C.G. Road, Navrangpura, Ahmedabad, Gujarat 380009",
  googleMapsEmbedUrl:
    "https://www.google.com/maps?q=CG+Road+Navrangpura+Ahmedabad&output=embed",

  // Scheduling & booking rules
  timezone: "Asia/Kolkata",
  currency: "INR" as const,
  currencySymbol: "₹",
  slotIntervalMin: 15,
  bookingWindowDays: null as number | null, // Open calendar: show slots for any selected future date
  minNoticeMin: 120, // 2 hours
  cancelCutoffMin: 180, // 3 hours before start
  noShowApprovalThreshold: 3, // Require owner approval after 3 no-shows

  // Auth & verification defaults
  auth: {
    guestVerificationDefault: "email_otp" as const,
    phoneOtpEnabled: false, // Disabled until an SMS provider is configured
    googleOAuthEnabled: true,
  },

  // Loyalty defaults
  loyalty: {
    autoAwardPoints: false, // Owner confirms suggested points upon completion
    pointsExpiryDays: null as number | null, // Off by default
    referralBonusPoints: 100,
    birthdayBonusPoints: 100,
    tiers: [
      {
        tier: "Silver",
        minLifetimePoints: 0,
        perkSummary: "Earn points on every visit & birthday bonus",
      },
      {
        tier: "Gold",
        minLifetimePoints: 500,
        perkSummary: "Priority waitlist & 1.25x seasonal bonus events",
      },
      {
        tier: "Platinum",
        minLifetimePoints: 1500,
        perkSummary: "Complimentary hot towel finish & VIP booking access",
      },
    ] satisfies LoyaltyTierThreshold[],
  },

  // Notifications & channels
  notifications: {
    emailEnabled: true,
    inAppEnabled: true,
    webPushEnabled: true,
    whatsappEnabled: false, // Stubbed until Phase 7 email + in-app are verified
    reminderOffsetsHours: [24, 2] as const,
    winBackDays: 45,
  },

  // Walk-in indicator & payments
  walkInWaitIndicatorEnabled: true,
  defaultPaymentMethod: "pay_at_shop" as const,

  // Working hours: Mon-Sat 10:00-21:00, Sun 11:00-18:00, lunch 14:00-15:00
  workingHours: [
    {
      dayOfWeek: 0,
      label: "Sunday",
      openTime: "11:00",
      closeTime: "18:00",
      breakStart: "14:00",
      breakEnd: "15:00",
      isClosed: false,
    },
    {
      dayOfWeek: 1,
      label: "Monday",
      openTime: "10:00",
      closeTime: "21:00",
      breakStart: "14:00",
      breakEnd: "15:00",
      isClosed: false,
    },
    {
      dayOfWeek: 2,
      label: "Tuesday",
      openTime: "10:00",
      closeTime: "21:00",
      breakStart: "14:00",
      breakEnd: "15:00",
      isClosed: false,
    },
    {
      dayOfWeek: 3,
      label: "Wednesday",
      openTime: "10:00",
      closeTime: "21:00",
      breakStart: "14:00",
      breakEnd: "15:00",
      isClosed: false,
    },
    {
      dayOfWeek: 4,
      label: "Thursday",
      openTime: "10:00",
      closeTime: "21:00",
      breakStart: "14:00",
      breakEnd: "15:00",
      isClosed: false,
    },
    {
      dayOfWeek: 5,
      label: "Friday",
      openTime: "10:00",
      closeTime: "21:00",
      breakStart: "14:00",
      breakEnd: "15:00",
      isClosed: false,
    },
    {
      dayOfWeek: 6,
      label: "Saturday",
      openTime: "10:00",
      closeTime: "21:00",
      breakStart: "14:00",
      breakEnd: "15:00",
      isClosed: false,
    },
  ] satisfies WorkingDayConfig[],

  // Seed barbers
  barbers: [
    {
      slug: "aman",
      name: "Aman",
      title: "Senior Stylist",
      bio: "9+ years crafting tailored fades, classic scissor work, and bespoke executive styles.",
      specialties: ["Skin Fades", "Scissor Cuts", "Groom Styling"],
      photoUrl: "/images/barbers/aman.jpg",
    },
    {
      slug: "rohan",
      name: "Rohan",
      title: "Beard Specialist",
      bio: "Master of sharp razor lineups, hot-towel straight-razor shaves, and beard sculpting.",
      specialties: ["Beard Sculpting", "Hot Towel Shave", "Facial Care"],
      photoUrl: "/images/barbers/rohan.jpg",
    },
    {
      slug: "vikram",
      name: "Vikram",
      title: "Junior Barber",
      bio: "Precision-focused stylist specializing in modern crops, textured tapers, and scalp massages.",
      specialties: ["Modern Crops", "Classic Cuts", "Head Massage"],
      photoUrl: "/images/barbers/vikram.jpg",
    },
  ] satisfies SeedBarberConfig[],

  // Seed services
  services: [
    {
      slug: "haircut",
      name: "Haircut",
      category: "Hair",
      durationMin: 30,
      priceInr: 300,
      pointsEarned: 30,
      description: "Consultation, precision cut, rinse, and signature matte or pomade finish.",
    },
    {
      slug: "beard-trim",
      name: "Beard Trim",
      category: "Beard",
      durationMin: 20,
      priceInr: 150,
      pointsEarned: 15,
      description: "Clipper shaping, straight-razor cheek & neck line-up, and beard balm.",
    },
    {
      slug: "haircut-beard",
      name: "Haircut + Beard",
      category: "Packages",
      durationMin: 45,
      priceInr: 400,
      pointsEarned: 40,
      description: "Our signature duo combining a tailored haircut with crisp beard sculpting.",
    },
    {
      slug: "shave",
      name: "Shave",
      category: "Beard",
      durationMin: 20,
      priceInr: 150,
      pointsEarned: 15,
      description: "Traditional hot-towel lather, two-pass straight-razor shave, and cooling alum.",
    },
    {
      slug: "hair-color",
      name: "Hair Color",
      category: "Hair",
      durationMin: 60,
      priceInr: 800,
      pointsEarned: 80,
      description: "Ammonia-free natural coverage or fashion tone with post-color conditioning.",
    },
    {
      slug: "head-massage",
      name: "Head Massage",
      category: "Grooming",
      durationMin: 20,
      priceInr: 200,
      pointsEarned: 20,
      description: "Warm herbal oil acupressure scalp & neck massage to melt away tension.",
    },
    {
      slug: "facial",
      name: "Facial",
      category: "Grooming",
      durationMin: 40,
      priceInr: 600,
      pointsEarned: 60,
      description: "Deep charcoal cleanse, gentle exfoliation, steam, and hydrating mask.",
    },
    {
      slug: "groom-package",
      name: "Groom Package",
      category: "Packages",
      durationMin: 90,
      priceInr: 1500,
      pointsEarned: 150,
      description: "Full ritual: bespoke haircut, beard design, charcoal facial, and head massage.",
    },
  ] satisfies SeedServiceConfig[],
} as const;
