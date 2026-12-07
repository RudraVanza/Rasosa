import Link from "next/link";
import { MapPin, Phone, Clock, Scissors } from "lucide-react";
import { SHOP_CONFIG } from "@/config/shop";

export function Footer() {
  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-4 lg:px-8">
        <div className="md:col-span-1">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-gold)] text-[var(--accent-gold)]">
              <Scissors className="h-4 w-4" />
            </span>
            <span className="font-display text-2xl font-bold text-[var(--text-primary)]">
              {SHOP_CONFIG.name}
            </span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
            {SHOP_CONFIG.tagline} Modern precision barbering rooted in classic hot-towel rituals.
          </p>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-gold)]">
            Explore
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm text-[var(--text-secondary)]">
            <li>
              <Link href="/services" className="hover:text-[var(--text-primary)]">
                Services &amp; Prices
              </Link>
            </li>
            <li>
              <Link href="/barbers" className="hover:text-[var(--text-primary)]">
                Meet the Barbers
              </Link>
            </li>
            <li>
              <Link href="/gallery" className="hover:text-[var(--text-primary)]">
                Transformation Gallery
              </Link>
            </li>
            <li>
              <Link href="/reviews" className="hover:text-[var(--text-primary)]">
                Client Reviews
              </Link>
            </li>
            <li>
              <Link href="/faq" className="hover:text-[var(--text-primary)]">
                FAQ &amp; Policies
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-gold)]">
            Working Hours
          </h3>
          <ul className="mt-4 space-y-2.5 text-sm text-[var(--text-secondary)]">
            <li className="flex items-start gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-gold)]" />
              <span>Mon – Sat: 10:00 AM – 9:00 PM</span>
            </li>
            <li className="pl-6">Sunday: 11:00 AM – 6:00 PM</li>
            <li className="pl-6 text-xs text-[var(--text-muted)]">
              Daily Lunch Break: 2:00 PM – 3:00 PM
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-gold)]">
            Visit Us
          </h3>
          <ul className="mt-4 space-y-3 text-sm text-[var(--text-secondary)]">
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-gold)]" />
              <span>{SHOP_CONFIG.address}</span>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 shrink-0 text-[var(--accent-gold)]" />
              <a
                href={`tel:${SHOP_CONFIG.phone.replace(/\s+/g, "")}`}
                className="hover:text-[var(--text-primary)]"
              >
                {SHOP_CONFIG.phone}
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[var(--border-subtle)] px-4 py-6 text-center text-xs text-[var(--text-muted)]">
        © {new Date().getFullYear()} {SHOP_CONFIG.name}. All rights reserved. Pay at Shop · Loyalty Rewards · Ahmedabad.
      </div>
    </footer>
  );
}
