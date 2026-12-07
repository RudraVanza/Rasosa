import { HeroSection } from "@/components/sections/HeroSection";
import { StatsStrip } from "@/components/sections/StatsStrip";
import { CraftSection } from "@/components/sections/CraftSection";
import { ServicesShowcase } from "@/components/sections/ServicesShowcase";
import { BarbersShowcase } from "@/components/sections/BarbersShowcase";
import { GallerySection } from "@/components/sections/GallerySection";
import { TestimonialsCarousel } from "@/components/sections/TestimonialsCarousel";
import { BookingCtaBanner } from "@/components/sections/BookingCtaBanner";

export default function HomePage() {
  return (
    <main>
      <HeroSection />
      <StatsStrip />
      <CraftSection />
      <ServicesShowcase limit={4} />
      <BarbersShowcase />
      <GallerySection compact />
      <TestimonialsCarousel />
      <BookingCtaBanner />
    </main>
  );
}
