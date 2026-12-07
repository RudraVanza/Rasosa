"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { type ReactNode } from "react";
import { MOTION_SPRING } from "@/config/motion";
import { cn } from "@/lib/utils";

type ButtonVariant = "primary" | "outline" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

interface BaseProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
}

interface ButtonAsButton extends BaseProps {
  href?: undefined;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
}

interface ButtonAsLink extends BaseProps {
  href: string;
  ariaLabel?: string;
}

export type ActionButtonProps = ButtonAsButton | ButtonAsLink;

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--accent-gold)] text-[var(--accent-contrast)] hover:bg-[var(--accent-gold-bright)] shadow-[0_8px_24px_-8px_rgba(200,155,84,0.55)]",
  outline:
    "border border-[var(--border-gold)] text-[var(--text-primary)] hover:bg-[var(--accent-gold)]/10",
  ghost:
    "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)]",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "px-4 py-2 text-xs tracking-wider",
  md: "px-6 py-3 text-sm tracking-wide",
  lg: "px-8 py-4 text-sm tracking-widest",
};

export function ActionButton(props: ActionButtonProps) {
  const { variant = "primary", size = "md", className, children } = props;
  const classes = cn(
    "inline-flex items-center justify-center gap-2 rounded-full font-semibold uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] disabled:pointer-events-none disabled:opacity-50",
    variantStyles[variant],
    sizeStyles[size],
    className
  );

  if ("href" in props && props.href) {
    return (
      <motion.div
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.97 }}
        transition={MOTION_SPRING.tactile}
        className="inline-block"
      >
        <Link href={props.href} aria-label={props.ariaLabel} className={classes}>
          {children}
        </Link>
      </motion.div>
    );
  }

  const { type = "button", disabled, onClick, ariaLabel } = props as ButtonAsButton;
  return (
    <motion.button
      type={type}
      disabled={disabled}
      onClick={onClick}
      aria-label={ariaLabel}
      whileHover={disabled ? undefined : { y: -2 }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      transition={MOTION_SPRING.tactile}
      className={classes}
    >
      {children}
    </motion.button>
  );
}
