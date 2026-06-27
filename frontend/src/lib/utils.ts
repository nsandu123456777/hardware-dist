import { clsx, type ClassValue } from 'clsx'

/**
 * Utility for combining class names
 * Used by shadcn/ui components for conditional styling
 */
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs)
}
