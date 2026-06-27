/**
 * Font Utilities
 *
 * Shared utilities for font loading and CSS font-family mapping.
 * Used by FontSelector and preview components to ensure fonts
 * are loaded and applied consistently.
 *
 * @module utils/fonts
 */

import { useEffect } from 'react'
import type { PDFFont } from '@/types/branding'

/**
 * Google Fonts CSS URL for loading all available PDF fonts.
 * Includes regular and bold weights for each font family.
 */
export const GOOGLE_FONTS_CSS =
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;700&family=Lato:wght@400;700&family=Libre+Baskerville:wght@400;700&family=Merriweather:wght@400;700&family=Open+Sans:wght@400;700&family=Oswald:wght@400;700&family=Roboto:wght@400;700&family=Source+Serif+Pro:wght@400;700&display=swap'

/**
 * Map of font names to their CSS font-family values.
 * Includes fallback fonts for each category.
 */
const FONT_FAMILY_MAP: Record<PDFFont, string> = {
  Inter: "'Inter', sans-serif",
  'Open Sans': "'Open Sans', sans-serif",
  Roboto: "'Roboto', sans-serif",
  Lato: "'Lato', sans-serif",
  'Libre Baskerville': "'Libre Baskerville', serif",
  Merriweather: "'Merriweather', serif",
  'Source Serif Pro': "'Source Serif Pro', serif",
  Oswald: "'Oswald', sans-serif",
}

/**
 * Get the CSS font-family value for a PDFFont name.
 * Returns a fallback if the font is not found.
 */
export function getFontFamilyCSS(fontName: PDFFont | undefined): string {
  if (!fontName) return FONT_FAMILY_MAP.Inter
  return FONT_FAMILY_MAP[fontName] || FONT_FAMILY_MAP.Inter
}

/**
 * Hook to load Google Fonts CSS for font preview.
 * Only loads once - subsequent calls are no-ops.
 * Safe to call from multiple components.
 */
export function useGoogleFonts(): void {
  useEffect(() => {
    // Check if already loaded
    const existingLink = document.querySelector(`link[href="${GOOGLE_FONTS_CSS}"]`)
    if (existingLink) return

    // Create and append link element
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = GOOGLE_FONTS_CSS
    document.head.appendChild(link)

    // Cleanup not needed - we want fonts to persist
  }, [])
}
