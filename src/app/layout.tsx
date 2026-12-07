import type { Metadata } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import { SHOP_CONFIG } from "@/config/shop";
import { ThemeProvider } from "@/components/ui/ThemeProvider";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { ScrollProgressBar } from "@/components/motion/ScrollProgressBar";
import { CustomCursor } from "@/components/motion/CustomCursor";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { FloatingActions } from "@/components/layout/FloatingActions";
import { ServiceWorkerRegister } from "@/components/layout/ServiceWorkerRegister";
import { LocalBusinessJsonLd } from "@/components/seo/LocalBusinessJsonLd";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-cormorant",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://royalcutbarbers.in";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${SHOP_CONFIG.name} | ${SHOP_CONFIG.tagline}`,
    template: `%s | ${SHOP_CONFIG.name}`,
  },
  description:
    "Precision haircuts, sculpted beards, hot-towel shaves, and modern grooming rituals in Ahmedabad.",
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: siteUrl,
    siteName: SHOP_CONFIG.name,
    title: `${SHOP_CONFIG.name} | ${SHOP_CONFIG.tagline}`,
    description:
      "Book bespoke haircuts, beard sculpting, and grooming rituals online at Royal Cut Barbers.",
  },
  twitter: {
    card: "summary_large_image",
    title: `${SHOP_CONFIG.name} | ${SHOP_CONFIG.tagline}`,
    description:
      "Precision haircuts, sculpted beards, and hot-towel shaves in Ahmedabad.",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: SHOP_CONFIG.name,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${cormorant.variable} ${jakarta.variable}`}>
      <body className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] antialiased">
        <LocalBusinessJsonLd />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-full focus:bg-[var(--accent-gold)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[var(--accent-contrast)]"
        >
          Skip to main content
        </a>
        <ThemeProvider>
          <ToastProvider>
            <MotionProvider>
              <ScrollProgressBar />
              <CustomCursor />
              <Navbar />
              <div id="main-content" tabIndex={-1} className="min-h-screen pt-20 outline-none">
                {children}
              </div>
              <Footer />
              <FloatingActions />
              <ServiceWorkerRegister />
            </MotionProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
