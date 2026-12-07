"use client";

import { motion, useReducedMotion } from "framer-motion";
import { type ReactNode } from "react";
import { MOTION_DURATION, MOTION_EASING } from "@/config/motion";

/**
 * Route transition wrapper in Next.js App Router.
 * Animates opacity + subtle Y transform only so routes enter smoothly without flash.
 */
export default function Template({ children }: { children: ReactNode }) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={{ opacity: 0, y: reduceMotion ? 0 : 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: MOTION_DURATION.fast, ease: MOTION_EASING.luxury }}
    >
      {children}
    </motion.div>
  );
}
