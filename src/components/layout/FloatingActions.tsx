"use client";

import { motion } from "framer-motion";
import { MessageCircle, Phone } from "lucide-react";
import { SHOP_CONFIG } from "@/config/shop";
import { MOTION_SPRING } from "@/config/motion";

export function FloatingActions() {
  const whatsappUrl = `https://wa.me/${SHOP_CONFIG.whatsappNumber}?text=${encodeURIComponent(
    `Hi ${SHOP_CONFIG.name}, I'd like to inquire about an appointment.`
  )}`;
  const telHref = `tel:${SHOP_CONFIG.phone.replace(/\s+/g, "")}`;

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col gap-3">
      <motion.a
        href={telHref}
        aria-label={`Call ${SHOP_CONFIG.name}`}
        whileHover={{ scale: 1.07 }}
        whileTap={{ scale: 0.94 }}
        transition={MOTION_SPRING.tactile}
        className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border-gold)] bg-[var(--bg-elevated)] text-[var(--accent-gold)] shadow-xl backdrop-blur-md"
      >
        <Phone className="h-5 w-5" />
      </motion.a>

      <motion.a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp"
        whileHover={{ scale: 1.07 }}
        whileTap={{ scale: 0.94 }}
        transition={MOTION_SPRING.tactile}
        className="flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-[#0B0B0C] shadow-[0_10px_28px_-6px_rgba(37,211,102,0.55)]"
      >
        <MessageCircle className="h-5 w-5" />
      </motion.a>
    </div>
  );
}
