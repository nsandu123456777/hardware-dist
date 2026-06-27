/**
 * PDF Font Registry Configuration
 *
 * Curated library of professional fonts for PDF generation.
 * All fonts are licensed under SIL OFL 1.1 or Apache 2.0 for commercial use.
 *
 * @module config/pdf-fonts
 */

import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Base path to fonts directory
const FONTS_DIR = path.resolve(__dirname, '../../fonts')

/**
 * Font family names - used as enum values in schema
 */
export const PDF_FONT_FAMILIES = [
  'Inter',
  'Open Sans',
  'Roboto',
  'Lato',
  'Libre Baskerville',
  'Merriweather',
  'Source Serif Pro',
  'Oswald',
] as const

export type PDFFont = (typeof PDF_FONT_FAMILIES)[number]

/**
 * Font category for UI grouping
 */
export type FontCategory = 'sans-serif' | 'serif' | 'display'

/**
 * Font weight configuration
 */
export interface FontWeight {
  weight: number
  style: 'normal' | 'italic'
  path: string
}

/**
 * Font family configuration
 */
export interface FontConfig {
  name: PDFFont
  category: FontCategory
  description: string
  weights: {
    Regular: FontWeight
    Bold: FontWeight
    Medium?: FontWeight
    SemiBold?: FontWeight
    Italic?: FontWeight
  }
}

/**
 * Font registry - metadata and paths for all available fonts
 */
export const PDF_FONTS: Record<PDFFont, FontConfig> = {
  Inter: {
    name: 'Inter',
    category: 'sans-serif',
    description: 'Modern, highly legible sans-serif',
    weights: {
      Regular: { weight: 400, style: 'normal', path: path.join(FONTS_DIR, 'Inter/Inter-Regular.ttf') },
      Medium: { weight: 500, style: 'normal', path: path.join(FONTS_DIR, 'Inter/Inter-Medium.ttf') },
      SemiBold: { weight: 600, style: 'normal', path: path.join(FONTS_DIR, 'Inter/Inter-SemiBold.ttf') },
      Bold: { weight: 700, style: 'normal', path: path.join(FONTS_DIR, 'Inter/Inter-Bold.ttf') },
    },
  },
  'Open Sans': {
    name: 'Open Sans',
    category: 'sans-serif',
    description: 'Professional humanist sans-serif',
    weights: {
      Regular: { weight: 400, style: 'normal', path: path.join(FONTS_DIR, 'OpenSans/OpenSans-Regular.ttf') },
      SemiBold: { weight: 600, style: 'normal', path: path.join(FONTS_DIR, 'OpenSans/OpenSans-SemiBold.ttf') },
      Bold: { weight: 700, style: 'normal', path: path.join(FONTS_DIR, 'OpenSans/OpenSans-Bold.ttf') },
    },
  },
  Roboto: {
    name: 'Roboto',
    category: 'sans-serif',
    description: 'Clean, geometric sans-serif',
    weights: {
      Regular: { weight: 400, style: 'normal', path: path.join(FONTS_DIR, 'Roboto/Roboto-Regular.ttf') },
      Medium: { weight: 500, style: 'normal', path: path.join(FONTS_DIR, 'Roboto/Roboto-Medium.ttf') },
      Bold: { weight: 700, style: 'normal', path: path.join(FONTS_DIR, 'Roboto/Roboto-Bold.ttf') },
    },
  },
  Lato: {
    name: 'Lato',
    category: 'sans-serif',
    description: 'Friendly, corporate sans-serif',
    weights: {
      Regular: { weight: 400, style: 'normal', path: path.join(FONTS_DIR, 'Lato/Lato-Regular.ttf') },
      Bold: { weight: 700, style: 'normal', path: path.join(FONTS_DIR, 'Lato/Lato-Bold.ttf') },
    },
  },
  'Libre Baskerville': {
    name: 'Libre Baskerville',
    category: 'serif',
    description: 'Traditional, authoritative serif',
    weights: {
      Regular: {
        weight: 400,
        style: 'normal',
        path: path.join(FONTS_DIR, 'LibreBaskerville/LibreBaskerville-Regular.ttf'),
      },
      Bold: { weight: 700, style: 'normal', path: path.join(FONTS_DIR, 'LibreBaskerville/LibreBaskerville-Bold.ttf') },
      Italic: {
        weight: 400,
        style: 'italic',
        path: path.join(FONTS_DIR, 'LibreBaskerville/LibreBaskerville-Italic.ttf'),
      },
    },
  },
  Merriweather: {
    name: 'Merriweather',
    category: 'serif',
    description: 'Readable, balanced serif',
    weights: {
      Regular: { weight: 400, style: 'normal', path: path.join(FONTS_DIR, 'Merriweather/Merriweather-Regular.ttf') },
      Bold: { weight: 700, style: 'normal', path: path.join(FONTS_DIR, 'Merriweather/Merriweather-Bold.ttf') },
    },
  },
  'Source Serif Pro': {
    name: 'Source Serif Pro',
    category: 'serif',
    description: 'Editorial, elegant serif',
    weights: {
      Regular: {
        weight: 400,
        style: 'normal',
        path: path.join(FONTS_DIR, 'SourceSerifPro/SourceSerifPro-Regular.ttf'),
      },
      SemiBold: {
        weight: 600,
        style: 'normal',
        path: path.join(FONTS_DIR, 'SourceSerifPro/SourceSerifPro-SemiBold.ttf'),
      },
      Bold: { weight: 700, style: 'normal', path: path.join(FONTS_DIR, 'SourceSerifPro/SourceSerifPro-Bold.ttf') },
    },
  },
  Oswald: {
    name: 'Oswald',
    category: 'display',
    description: 'Bold, condensed display font',
    weights: {
      Regular: { weight: 400, style: 'normal', path: path.join(FONTS_DIR, 'Oswald/Oswald-Regular.ttf') },
      Medium: { weight: 500, style: 'normal', path: path.join(FONTS_DIR, 'Oswald/Oswald-Medium.ttf') },
      Bold: { weight: 700, style: 'normal', path: path.join(FONTS_DIR, 'Oswald/Oswald-Bold.ttf') },
    },
  },
}

/**
 * Default font family for new templates
 */
export const DEFAULT_PDF_FONT: PDFFont = 'Inter'

/**
 * Get font paths for a given font family.
 * Falls back to Helvetica (built-in PDF font) if font not found.
 *
 * @param fontFamily - Font family name
 * @returns Object with regular and bold font paths/names
 */
export function getFontPaths(fontFamily: string): { regular: string; bold: string } {
  const fontConfig = PDF_FONTS[fontFamily as PDFFont]

  if (!fontConfig) {
    // Fallback to built-in Helvetica
    return { regular: 'Helvetica', bold: 'Helvetica-Bold' }
  }

  return {
    regular: fontConfig.weights.Regular.path,
    bold: fontConfig.weights.Bold.path,
  }
}

/**
 * Check if a font family is valid
 */
export function isValidFont(fontFamily: string): fontFamily is PDFFont {
  return PDF_FONT_FAMILIES.includes(fontFamily as PDFFont)
}

/**
 * Get fonts grouped by category for UI display
 */
export function getFontsByCategory(): Record<FontCategory, FontConfig[]> {
  const grouped: Record<FontCategory, FontConfig[]> = {
    'sans-serif': [],
    serif: [],
    display: [],
  }

  for (const font of Object.values(PDF_FONTS)) {
    grouped[font.category].push(font)
  }

  return grouped
}
