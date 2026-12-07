import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { SHOP_CONFIG } from "@/config/shop";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amountInr: number): string {
  return `${SHOP_CONFIG.currencySymbol}${amountInr.toLocaleString("en-IN")}`;
}
