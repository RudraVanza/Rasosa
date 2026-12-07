export const enDictionary = {
  brand: {
    name: "Royal Cut Barbers",
    tagline: "Sharp Cuts. Sharper Style.",
  },
  nav: {
    home: "Home",
    services: "Services",
    barbers: "Barbers",
    gallery: "Gallery",
    reviews: "Reviews",
    about: "About",
    contact: "Contact",
    faq: "FAQ",
    bookNow: "Book Appointment",
    account: "My Account",
    dashboard: "Dashboard",
    signIn: "Sign In",
  },
  booking: {
    stepServices: "Select Services",
    stepBarber: "Choose Barber",
    stepDateTime: "Date & Time",
    stepConfirm: "Confirm",
    anyAvailable: "Any Available Barber",
    anyAvailableHint: "We'll pair you with our first available master barber",
    payAtShop: "Pay at Shop",
    slotTaken: "That slot was just booked by someone else. Please pick another time.",
  },
  common: {
    loading: "Loading...",
    errorGeneric: "Something went wrong. Please try again.",
    currencyPrefix: "₹",
  },
} as const;

export type TranslationDictionary = typeof enDictionary;
