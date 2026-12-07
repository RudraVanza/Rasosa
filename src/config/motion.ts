/**
 * Centralized motion tokens for Royal Cut Barbers.
 * Rule: Animate only `transform` and `opacity`. Keep UI durations 200-600ms.
 */
export const MOTION_EASING = {
  /** Primary smooth deceleration for UI reveals and page transitions */
  luxury: [0.22, 1, 0.36, 1] as const,
  /** Crisp snappy response for micro-interactions and buttons */
  snap: [0.2, 0, 0, 1] as const,
  /** Gentle symmetric curve for ambient/hover shifts */
  smooth: [0.4, 0, 0.2, 1] as const,
  /** GSAP string equivalent of luxury ease */
  gsapLuxury: "power3.out",
} as const;

export const MOTION_DURATION = {
  instant: 0.18,
  fast: 0.24,
  base: 0.4,
  slow: 0.56,
  hero: 0.9,
} as const;

export const MOTION_SPRING = {
  tactile: { type: "spring" as const, stiffness: 420, damping: 32, mass: 0.8 },
  gentle: { type: "spring" as const, stiffness: 260, damping: 28, mass: 1 },
};

export const VIEWPORT_ONCE = {
  once: true,
  amount: 0.2,
} as const;
