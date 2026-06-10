import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function normalizePublication(input: string): string {
  if (!input) return "";
  // Match Java Normalization class logic:
  // Unicode NFD + diacritics removal + lowercase + non-word removal
  return input
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Remove diacritics
    .toLowerCase()
    .replace(/[^\w]+/g, "") // Remove non-word characters [^a-zA-Z_0-9]
    .trim();
}

