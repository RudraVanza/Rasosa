import { SHOP_CONFIG } from "@/config/shop";

export function buildLocalBusinessJsonLd(baseUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "BarberShop",
    name: SHOP_CONFIG.name,
    description: `${SHOP_CONFIG.tagline} Precision haircuts, sculpted beards, hot-towel shaves, and modern grooming rituals.`,
    url: baseUrl,
    telephone: SHOP_CONFIG.phone,
    email: SHOP_CONFIG.email,
    priceRange: "₹150 - ₹1500",
    currenciesAccepted: SHOP_CONFIG.currency,
    paymentAccepted: "Cash, UPI, Card (Pay at Shop)",
    address: {
      "@type": "PostalAddress",
      streetAddress: "14, Heritage Arcade, C.G. Road, Navrangpura",
      addressLocality: "Ahmedabad",
      addressRegion: "GJ",
      postalCode: "380009",
      addressCountry: "IN",
    },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
        ],
        opens: "10:00",
        closes: "21:00",
      },
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Sunday"],
        opens: "11:00",
        closes: "18:00",
      },
    ],
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Grooming Services",
      itemListElement: SHOP_CONFIG.services.map((service) => ({
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          name: service.name,
          description: service.description,
        },
        price: service.priceInr,
        priceCurrency: SHOP_CONFIG.currency,
      })),
    },
  };
}
