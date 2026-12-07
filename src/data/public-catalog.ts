import { SHOP_CONFIG, type SeedBarberConfig, type SeedServiceConfig } from "@/config/shop";

export interface PublicBarber extends SeedBarberConfig {
  rating: number;
  reviewCount: number;
  experienceYears: number;
  instagramHandle: string;
}

export interface CraftStep {
  number: string;
  title: string;
  subtitle: string;
  description: string;
  durationHint: string;
}

export interface GalleryPair {
  id: string;
  title: string;
  category: "Haircut" | "Beard" | "Grooming";
  barberName: string;
  beforeUrl: string;
  afterUrl: string;
  description: string;
}

export interface PublicReview {
  id: string;
  authorName: string;
  barberName: string;
  serviceName: string;
  rating: number;
  comment: string;
  dateLabel: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const PUBLIC_SERVICES: readonly SeedServiceConfig[] = SHOP_CONFIG.services;

export const PUBLIC_BARBERS: PublicBarber[] = [
  {
    ...SHOP_CONFIG.barbers[0],
    photoUrl: "/images/barbers/aman.jpg",
    rating: 4.9,
    reviewCount: 142,
    experienceYears: 9,
    instagramHandle: "@aman.royalcut",
  },
  {
    ...SHOP_CONFIG.barbers[1],
    photoUrl: "/images/barbers/rohan.jpg",
    rating: 4.9,
    reviewCount: 118,
    experienceYears: 7,
    instagramHandle: "@rohan.blade",
  },
  {
    ...SHOP_CONFIG.barbers[2],
    photoUrl: "/images/barbers/vikram.jpg",
    rating: 4.8,
    reviewCount: 76,
    experienceYears: 4,
    instagramHandle: "@vikram.cuts",
  },
];

export const CRAFT_STEPS: CraftStep[] = [
  {
    number: "01",
    title: "Tailored Consultation",
    subtitle: "Face structure, crown & lifestyle",
    description:
      "Every appointment opens with a calm one-on-one assessment of hair growth patterns, texture, and maintenance goals.",
    durationHint: "5 min",
  },
  {
    number: "02",
    title: "Precision Shear & Taper",
    subtitle: "Japanese steel & seamless fades",
    description:
      "Graduated scissor-over-comb work paired with crisp foil transitions engineered to grow out cleanly for weeks.",
    durationHint: "20 min",
  },
  {
    number: "03",
    title: "Steam & Straight Razor",
    subtitle: "Eucalyptus hot towel ritual",
    description:
      "Warm essential-oil towels open pores before an ultra-close straight-razor lineup and soothing alum finish.",
    durationHint: "10 min",
  },
  {
    number: "04",
    title: "Signature Finish",
    subtitle: "Matte clay, tonic & mirror check",
    description:
      "Blow-dry architecture, lightweight botanical styling, and practical upkeep tips so day 14 looks as sharp as day 1.",
    durationHint: "5 min",
  },
];

export const GALLERY_PAIRS: GalleryPair[] = [
  {
    id: "executive-skin-fade",
    title: "Executive Mid-Skin Fade & Crop",
    category: "Haircut",
    barberName: "Aman",
    beforeUrl: "/images/gallery/cut-1-before.jpg",
    afterUrl: "/images/gallery/cut-1-after.jpg",
    description: "Cleaned overgrown sides into a textured French crop with seamless temple fade.",
  },
  {
    id: "sculpted-royal-beard",
    title: "Boxed Beard Sculpt & Razor Line",
    category: "Beard",
    barberName: "Rohan",
    beforeUrl: "/images/gallery/beard-1-before.jpg",
    afterUrl: "/images/gallery/beard-1-after.jpg",
    description: "Balanced jaw geometry with graduated length and crisp straight-razor cheek contours.",
  },
  {
    id: "groom-ritual-makeover",
    title: "Groom Signature Transformation",
    category: "Grooming",
    barberName: "Aman",
    beforeUrl: "/images/gallery/groom-1-before.jpg",
    afterUrl: "/images/gallery/groom-1-after.jpg",
    description: "Full Haircut + Beard design + Charcoal Facial ahead of wedding reception.",
  },
  {
    id: "modern-taper-pompadour",
    title: "Low Taper & Classic Side Part",
    category: "Haircut",
    barberName: "Vikram",
    beforeUrl: "/images/gallery/cut-2-before.jpg",
    afterUrl: "/images/gallery/cut-2-after.jpg",
    description: "Natural volume restored with scissor layering and clean neck taper.",
  },
];

export const PUBLIC_REVIEWS: PublicReview[] = [
  {
    id: "rev-1",
    authorName: "Arjun Mehta",
    barberName: "Aman",
    serviceName: "Haircut + Beard",
    rating: 5,
    comment:
      "Best fade I have had in Ahmedabad. Zero rush, spotless tools, and the cut held its shape even after three weeks.",
    dateLabel: "2 days ago",
  },
  {
    id: "rev-2",
    authorName: "Karan Patel",
    barberName: "Rohan",
    serviceName: "Shave & Beard Trim",
    rating: 5,
    comment:
      "The eucalyptus hot towel shave from Rohan feels like a 5-star spa ritual. Razor lines are surgical.",
    dateLabel: "1 week ago",
  },
  {
    id: "rev-3",
    authorName: "Siddharth Shah",
    barberName: "Aman",
    serviceName: "Groom Package",
    rating: 5,
    comment:
      "Booked the Groom Package for my sangeet morning. Walked out feeling completely refreshed and camera-ready.",
    dateLabel: "2 weeks ago",
  },
  {
    id: "rev-4",
    authorName: "Devansh Desai",
    barberName: "Vikram",
    serviceName: "Haircut + Head Massage",
    rating: 5,
    comment:
      "Vikram nailed the textured crop I showed him and the warm oil head massage knocked out a week of work stress.",
    dateLabel: "3 weeks ago",
  },
  {
    id: "rev-5",
    authorName: "Nikhil Joshi",
    barberName: "Rohan",
    serviceName: "Facial & Beard Trim",
    rating: 5,
    comment:
      "Clean, warm atmosphere, great music, and right on schedule. Easy booking and reminders.",
    dateLabel: "1 month ago",
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: "faq-booking-window",
    question: "How far in advance can I book an appointment?",
    answer: `Pick any upcoming date directly on our interactive booking calendar to see live open slots (with at least ${SHOP_CONFIG.minNoticeMin / 60} hours notice before your session).`,
  },
  {
    id: "faq-cancel",
    question: "What is your cancellation or reschedule policy?",
    answer: `You can cancel or reschedule free of charge up to ${SHOP_CONFIG.cancelCutoffMin / 60} hours before your appointment using your confirmation link or account dashboard.`,
  },
  {
    id: "faq-guest",
    question: "Do I need an account to book?",
    answer:
      "No! Guests can book quickly with email OTP verification. Creating a free account lets you earn Royal Loyalty Points and unlock free services.",
  },
  {
    id: "faq-loyalty",
    question: "How do loyalty points and tiers work?",
    answer:
      "You earn points based on your services after each completed visit (Silver -> Gold at 500 lifetime pts -> Platinum at 1,500 lifetime pts). Redeem points for free beard trims, discounts, or haircuts.",
  },
  {
    id: "faq-hygiene",
    question: "What hygiene standards do you follow?",
    answer:
      "Every steel blade and comb is sanitized in hospital-grade barbicide and UV sterilizers between clients, and straight razors use a fresh single-use blade for every guest.",
  },
  {
    id: "faq-payment",
    question: "How do I pay for my appointment?",
    answer:
      "All bookings default to Pay at Shop (cash, card, or UPI at the front desk) after your grooming session is complete.",
  },
];

export const SHOP_STATS = [
  { label: "Years of Heritage Craft", value: 12, suffix: "+" },
  { label: "Sharp Cuts Delivered", value: 18500, suffix: "+" },
  { label: "Average Client Rating", value: 4.9, suffix: "★", decimals: 1 },
  { label: "Master Barbers", value: 3, suffix: "" },
] as const;
