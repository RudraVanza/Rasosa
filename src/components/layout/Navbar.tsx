"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
} from "framer-motion";
import { Menu, Moon, Scissors, Sun, User, X } from "lucide-react";
import { SHOP_CONFIG } from "@/config/shop";
import { MOTION_DURATION, MOTION_EASING } from "@/config/motion";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useTheme } from "@/components/ui/ThemeProvider";
import { ActionButton } from "@/components/ui/Button";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/services", label: "Services" },
  { href: "/barbers", label: "Barbers" },
  { href: "/gallery", label: "Gallery" },
  { href: "/reviews", label: "Reviews" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
  { href: "/faq", label: "FAQ" },
] as const;

export function Navbar() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { scrollY } = useScroll();
  const [hidden, setHidden] = useState(false);
  const [elevated, setElevated] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return;

    const supabase = createSupabaseBrowserClient();
    supabase.auth.getUser().then(({ data }) => {
      setSignedIn(Boolean(data.user));
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session?.user));
    });

    return () => subscription.unsubscribe();
  }, []);

  useMotionValueEvent(scrollY, "change", (latest) => {
    const previous = scrollY.getPrevious() ?? 0;
    setElevated(latest > 24);
    if (latest > 120 && latest > previous && !mobileOpen) {
      setHidden(true);
    } else {
      setHidden(false);
    }
  });

  return (
    <>
      <motion.header
        animate={{ y: hidden ? "-100%" : "0%" }}
        transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASING.luxury }}
        className={cn(
          "fixed inset-x-0 top-0 z-40 transition-colors duration-300",
          elevated
            ? "border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/90 backdrop-blur-md"
            : "bg-transparent"
        )}
      >
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="group flex items-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-gold)]"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-gold)] bg-[var(--bg-elevated)] text-[var(--accent-gold)] transition-transform duration-300 group-hover:rotate-12">
              <Scissors className="h-4 w-4" />
            </span>
            <div>
              <span className="font-display block text-xl font-bold tracking-wide text-[var(--text-primary)]">
                {SHOP_CONFIG.name}
              </span>
              <span className="block text-[10px] uppercase tracking-[0.22em] text-[var(--accent-gold)]">
                {SHOP_CONFIG.tagline}
              </span>
            </div>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-5 lg:flex">
            {NAV_LINKS.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative py-1 text-xs font-semibold uppercase tracking-[0.16em] transition-colors",
                    isActive
                      ? "text-[var(--accent-gold)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  )}
                >
                  {item.label}
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{
                        duration: MOTION_DURATION.fast,
                        ease: MOTION_EASING.luxury,
                      }}
                      className="absolute inset-x-0 -bottom-0.5 h-[2px] bg-[var(--accent-gold)]"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-gold)] hover:text-[var(--accent-gold)]"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            {signedIn && <NotificationBell />}

            <Link
              href={signedIn ? "/account" : "/login"}
              aria-label={signedIn ? "My Account" : "Sign In"}
              className="hidden h-10 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)] transition-colors hover:border-[var(--border-gold)] hover:text-[var(--accent-gold)] sm:inline-flex"
            >
              <User className="h-3.5 w-3.5" />
              {signedIn ? "Account" : "Sign In"}
            </Link>

            <div className="hidden sm:block">
              <ActionButton href="/book" size="sm">
                Book Now
              </ActionButton>
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </motion.header>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: MOTION_DURATION.fast }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileOpen(false)}
          >
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: "0%" }}
              exit={{ x: "100%" }}
              transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASING.luxury }}
              onClick={(e) => e.stopPropagation()}
              className="ml-auto flex h-full w-80 max-w-[85vw] flex-col justify-between border-l border-[var(--border-subtle)] bg-[var(--bg-primary)] p-6"
            >
              <div>
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
                  <span className="font-display text-lg font-bold text-[var(--accent-gold)]">
                    {SHOP_CONFIG.name}
                  </span>
                  <button
                    type="button"
                    aria-label="Close menu"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-full p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <nav aria-label="Mobile navigation" className="mt-6 flex flex-col gap-2">
                  {NAV_LINKS.map((item, idx) => {
                    const isActive = pathname === item.href;
                    return (
                      <motion.div
                        key={item.href}
                        initial={{ opacity: 0, x: 18 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          delay: 0.04 * idx,
                          duration: MOTION_DURATION.fast,
                          ease: MOTION_EASING.luxury,
                        }}
                      >
                        <Link
                          href={item.href}
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            "block rounded-lg px-4 py-3 text-sm font-semibold uppercase tracking-[0.16em] transition-colors",
                            isActive
                              ? "bg-[var(--accent-gold)]/15 text-[var(--accent-gold)]"
                              : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                          )}
                        >
                          {item.label}
                        </Link>
                      </motion.div>
                    );
                  })}
                </nav>
              </div>

              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-5">
                <ActionButton
                  href={signedIn ? "/account" : "/login"}
                  variant="outline"
                  className="w-full"
                >
                  {signedIn ? "My Account" : "Sign In"}
                </ActionButton>
                <ActionButton href="/book" className="w-full">
                  Book Appointment
                </ActionButton>
                <p className="text-center text-xs text-[var(--text-muted)]">
                  Mon–Sat 10:00–21:00 · Sun 11:00–18:00
                </p>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
