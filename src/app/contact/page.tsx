import type { Metadata } from "next";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { SHOP_CONFIG } from "@/config/shop";
import { ContactForm } from "@/components/sections/ContactForm";

export const metadata: Metadata = {
  title: "Contact & Location",
  description:
    "Visit Royal Cut Barbers on C.G. Road, Ahmedabad, view working hours, or send an inquiry.",
};

export default function ContactPage() {
  return (
    <main>
      <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[var(--accent-gold)]">
            Get in Touch
          </p>
          <h1 className="font-display mt-3 text-4xl font-bold sm:text-6xl">
            Visit &amp; Contact Us
          </h1>
          <p className="mt-4 max-w-2xl text-base text-[var(--text-secondary)]">
            Questions about group groom bookings, gift cards, or hair consultations? Reach our desk directly.
          </p>
        </div>
      </section>

      <section className="py-16 lg:py-20">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6">
              <h2 className="font-display text-2xl font-semibold">Studio Details</h2>
              <ul className="mt-5 space-y-4 text-sm text-[var(--text-secondary)]">
                <li className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-gold)]" />
                  <span>{SHOP_CONFIG.address}</span>
                </li>
                <li className="flex items-center gap-3">
                  <Phone className="h-5 w-5 shrink-0 text-[var(--accent-gold)]" />
                  <a
                    href={`tel:${SHOP_CONFIG.phone.replace(/\s+/g, "")}`}
                    className="hover:text-[var(--text-primary)]"
                  >
                    {SHOP_CONFIG.phone}
                  </a>
                </li>
                <li className="flex items-center gap-3">
                  <Mail className="h-5 w-5 shrink-0 text-[var(--accent-gold)]" />
                  <a
                    href={`mailto:${SHOP_CONFIG.email}`}
                    className="hover:text-[var(--text-primary)]"
                  >
                    {SHOP_CONFIG.email}
                  </a>
                </li>
                <li className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-gold)]" />
                  <div>
                    <p>Mon – Sat: 10:00 AM – 9:00 PM</p>
                    <p>Sunday: 11:00 AM – 6:00 PM</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Lunch break: 2:00 PM – 3:00 PM
                    </p>
                  </div>
                </li>
              </ul>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-elevated)]">
              <iframe
                title="Royal Cut Barbers Location Map"
                src={SHOP_CONFIG.googleMapsEmbedUrl}
                className="h-64 w-full border-0 grayscale invert-[0.9] contrast-125"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>

          <div className="lg:col-span-7">
            <ContactForm />
          </div>
        </div>
      </section>
    </main>
  );
}
