/**
 * Color utility functions for the Zorah CRM frontend.
 *
 * These functions handle color conversions between hex and HSL formats,
 * which is required for integrating with shadcn/ui's HSL-based CSS variables.
 *
 * @module utils/colors
 */

/**
 * Represents an HSL color value
 */
export interface HSLColor {
  h: number // Hue: 0-360
  s: number // Saturation: 0-100
  l: number // Lightness: 0-100
}

/**
 * Represents an RGB color value
 */
export interface RGBColor {
  r: number // Red: 0-255
  g: number // Green: 0-255
  b: number // Blue: 0-255
}

/**
 * Validates a hex color string.
 *
 * @param hex - The hex color string to validate
 * @returns True if the hex string is valid
 *
 * @example
 * isValidHex('#1f8a4c') // true
 * isValidHex('#fff') // true
 * isValidHex('invalid') // false
 */
export function isValidHex(hex: string): boolean {
  return /^#([A-Fa-f0-9]{3}|[A-Fa-f0-9]{6})$/.test(hex)
}

/**
 * Normalizes a hex color to 6-digit format.
 *
 * @param hex - The hex color string (3 or 6 digit)
 * @returns 6-digit hex color
 *
 * @example
 * normalizeHex('#fff') // '#ffffff'
 * normalizeHex('#1f8a4c') // '#1f8a4c'
 */
export function normalizeHex(hex: string): string {
  if (!isValidHex(hex)) {
    throw new Error(`Invalid hex color: ${hex}`)
  }

  // Expand 3-digit hex to 6-digit
  if (hex.length === 4) {
    const r = hex[1]
    const g = hex[2]
    const b = hex[3]
    return `#${r}${r}${g}${g}${b}${b}`
  }

  return hex.toLowerCase()
}

/**
 * Converts a hex color to RGB.
 *
 * @param hex - The hex color string
 * @returns RGB color object
 *
 * @example
 * hexToRgb('#1f8a4c') // { r: 31, g: 138, b: 76 }
 */
export function hexToRgb(hex: string): RGBColor {
  const normalized = normalizeHex(hex)
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(normalized)

  if (!result) {
    throw new Error(`Invalid hex color: ${hex}`)
  }

  return {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16),
  }
}

/**
 * Converts RGB to HSL.
 *
 * @param rgb - The RGB color object
 * @returns HSL color object
 *
 * @example
 * rgbToHsl({ r: 31, g: 138, b: 76 }) // { h: 145, s: 63, l: 33 }
 */
export function rgbToHsl(rgb: RGBColor): HSLColor {
  const r = rgb.r / 255
  const g = rgb.g / 255
  const b = rgb.b / 255

  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2

  let h = 0
  let s = 0

  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)

    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6
        break
      case g:
        h = ((b - r) / d + 2) / 6
        break
      case b:
        h = ((r - g) / d + 4) / 6
        break
    }
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  }
}

/**
 * Converts a hex color to HSL.
 *
 * @param hex - The hex color string
 * @returns HSL color object
 *
 * @example
 * hexToHsl('#1f8a4c') // { h: 145, s: 63, l: 33 }
 */
export function hexToHsl(hex: string): HSLColor {
  const rgb = hexToRgb(hex)
  return rgbToHsl(rgb)
}

/**
 * Converts HSL to a CSS variable string format used by shadcn/ui.
 *
 * shadcn/ui uses the format "H S% L%" without the "hsl()" wrapper.
 *
 * @param hsl - The HSL color object
 * @returns CSS variable string (e.g., "145 63% 33%")
 *
 * @example
 * hslToCssVar({ h: 145, s: 63, l: 33 }) // "145 63% 33%"
 */
export function hslToCssVar(hsl: HSLColor): string {
  return `${hsl.h} ${hsl.s}% ${hsl.l}%`
}

/**
 * Converts a hex color to a CSS variable string format used by shadcn/ui.
 *
 * This is the main utility for converting user-selected hex colors
 * to the format required by shadcn/ui's HSL-based CSS variables.
 *
 * @param hex - The hex color string
 * @returns CSS variable string (e.g., "145 63% 33%")
 *
 * @example
 * hexToCssVar('#1f8a4c') // "145 63% 33%"
 */
export function hexToCssVar(hex: string): string {
  const hsl = hexToHsl(hex)
  return hslToCssVar(hsl)
}

/**
 * Converts HSL to RGB.
 *
 * @param hsl - The HSL color object
 * @returns RGB color object
 */
export function hslToRgb(hsl: HSLColor): RGBColor {
  const h = hsl.h / 360
  const s = hsl.s / 100
  const l = hsl.l / 100

  let r: number, g: number, b: number

  if (s === 0) {
    r = g = b = l
  } else {
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1
      if (t > 1) t -= 1
      if (t < 1 / 6) return p + (q - p) * 6 * t
      if (t < 1 / 2) return q
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
      return p
    }

    const q = l < 0.5 ? l * (1 + s) : l + s - l * s
    const p = 2 * l - q
    r = hue2rgb(p, q, h + 1 / 3)
    g = hue2rgb(p, q, h)
    b = hue2rgb(p, q, h - 1 / 3)
  }

  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255),
  }
}

/**
 * Converts RGB to hex.
 *
 * @param rgb - The RGB color object
 * @returns Hex color string
 *
 * @example
 * rgbToHex({ r: 31, g: 138, b: 76 }) // '#1f8a4c'
 */
export function rgbToHex(rgb: RGBColor): string {
  const toHex = (n: number) => {
    const hex = Math.max(0, Math.min(255, n)).toString(16)
    return hex.length === 1 ? '0' + hex : hex
  }
  return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`
}

/**
 * Converts HSL to hex.
 *
 * @param hsl - The HSL color object
 * @returns Hex color string
 *
 * @example
 * hslToHex({ h: 145, s: 63, l: 33 }) // '#1f8a4c'
 */
export function hslToHex(hsl: HSLColor): string {
  const rgb = hslToRgb(hsl)
  return rgbToHex(rgb)
}

/**
 * Parses a CSS variable string to HSL.
 *
 * @param cssVar - The CSS variable string (e.g., "145 63% 33%")
 * @returns HSL color object or null if invalid
 *
 * @example
 * parseCssVar("145 63% 33%") // { h: 145, s: 63, l: 33 }
 */
export function parseCssVar(cssVar: string): HSLColor | null {
  const match = cssVar.match(/^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/)
  if (!match) return null

  return {
    h: parseFloat(match[1]),
    s: parseFloat(match[2]),
    l: parseFloat(match[3]),
  }
}

/**
 * Converts a CSS variable string to hex.
 *
 * @param cssVar - The CSS variable string (e.g., "145 63% 33%")
 * @returns Hex color string or null if invalid
 *
 * @example
 * cssVarToHex("145 63% 33%") // '#1f8a4c'
 */
export function cssVarToHex(cssVar: string): string | null {
  const hsl = parseCssVar(cssVar)
  if (!hsl) return null
  return hslToHex(hsl)
}

/**
 * Accent color preset definition.
 */
export interface AccentPreset {
  name: string
  hex: string
  cssVar: string
}

/**
 * Preset accent colors for the application.
 * These are designed to work well with the default shadcn/ui theme.
 */
export const ACCENT_PRESETS: AccentPreset[] = [
  { name: 'Emerald', hex: '#10b981', cssVar: '160 84% 39%' },
  { name: 'Blue', hex: '#3b82f6', cssVar: '217 91% 60%' },
  { name: 'Purple', hex: '#8b5cf6', cssVar: '258 90% 66%' },
  { name: 'Rose', hex: '#f43f5e', cssVar: '350 89% 60%' },
  { name: 'Amber', hex: '#f59e0b', cssVar: '38 92% 50%' },
]

/**
 * Gets the text color (white or black) that provides best contrast
 * against a given background color.
 *
 * Uses the WCAG relative luminance formula.
 *
 * @param hex - The background color hex string
 * @returns '#ffffff' or '#000000'
 *
 * @example
 * getContrastColor('#1f8a4c') // '#ffffff'
 * getContrastColor('#f5f5f5') // '#000000'
 */
export function getContrastColor(hex: string): '#ffffff' | '#000000' {
  const rgb = hexToRgb(hex)
  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255
  return luminance > 0.5 ? '#000000' : '#ffffff'
}

// =============================================================================
// Default Accent Colors - SINGLE SOURCE OF TRUTH
// =============================================================================
// These values are the canonical defaults for the application.
// globals.css should use matching HSL values for initial render.
// AccentColorProvider applies these dynamically after authentication.
// =============================================================================

/**
 * Default accent color for standard CRM tenants.
 * Emerald green - matches the first preset.
 */
export const DEFAULT_ACCENT_HEX = '#1d4ed8'

/**
 * Default accent color CSS variable (HSL format without hsl() wrapper).
 * Must match DEFAULT_ACCENT_HEX. Used in globals.css for initial render.
 */
export const DEFAULT_ACCENT_CSS_VAR = '224 76% 48%'

/**
 * Default accent color for automotive tenants.
 * True red that works well for automotive CRM branding.
 */
export const AUTOMOTIVE_ACCENT_HEX = '#dc2626'

/**
 * Automotive accent color CSS variable (HSL format).
 * Must match AUTOMOTIVE_ACCENT_HEX.
 */
export const AUTOMOTIVE_ACCENT_CSS_VAR = '0 84% 50%'

/**
 * Default booking page brand color (Zorah green).
 */
export const DEFAULT_BRAND_COLOR = '#3da44a'

/**
 * Generates CSS custom property overrides for applying a brand color.
 *
 * Use this to scope a brand color to a specific container element.
 * All descendant elements using `text-primary`, `bg-primary`, etc.
 * will inherit the custom brand color instead of the app default.
 *
 * @param hexColor - The hex color to use as the primary color
 * @returns React.CSSProperties object with CSS custom properties, or undefined if invalid
 *
 * @example
 * // In a React component
 * <div style={getBrandColorStyles('#3b82f6')}>
 *   <Button className="bg-primary">Uses blue!</Button>
 * </div>
 */
export function getBrandColorStyles(hexColor: string | undefined | null): React.CSSProperties | undefined {
  if (!hexColor || !isValidHex(hexColor)) {
    return undefined
  }

  const cssVar = hexToCssVar(hexColor)
  const contrastColor = getContrastColor(hexColor)
  const contrastCssVar = contrastColor === '#ffffff' ? '0 0% 100%' : '0 0% 0%'

  return {
    '--primary': cssVar,
    '--primary-foreground': contrastCssVar,
    '--ring': cssVar,
  } as React.CSSProperties
}

/**
 * Applies an accent color to the document's CSS custom properties.
 * This updates the shadcn/ui primary colors, accent colors, sidebar colors, and brand variables.
 * Automatically adapts for light/dark mode.
 *
 * @param hexColor - The hex color to apply (e.g., '#10b981')
 *
 * @example
 * applyAccentToDOM('#3b82f6') // Apply blue accent
 * applyAccentToDOM('#10b981') // Apply default green accent
 */
export function applyAccentToDOM(hexColor: string): void {
  if (!isValidHex(hexColor)) {
    hexColor = DEFAULT_ACCENT_HEX
  }

  const hsl = hexToHsl(hexColor)
  const cssVar = hslToCssVar(hsl)
  const contrastColor = getContrastColor(hexColor)
  const contrastCssVar = contrastColor === '#ffffff' ? '0 0% 100%' : '0 0% 0%'

  // Detect dark mode
  const isDarkMode = document.documentElement.classList.contains('dark')

  // Create accent colors for hover states (buttons, dropdowns, etc.)
  // Light mode: very light tinted background, dark text matching the accent hue
  // Dark mode: dark tinted background, lighter text
  const accentHsl = isDarkMode
    ? { h: hsl.h, s: Math.round(hsl.s * 0.25), l: 18 }
    : { h: hsl.h, s: Math.round(hsl.s * 0.35), l: 95 }
  const accentCssVar = hslToCssVar(accentHsl)

  // Accent foreground: darker in light mode, lighter in dark mode
  const accentFgHsl = isDarkMode
    ? { h: hsl.h, s: Math.round(hsl.s * 0.8), l: 70 }
    : { h: hsl.h, s: hsl.s, l: Math.max(hsl.l - 10, 30) }
  const accentFgCssVar = hslToCssVar(accentFgHsl)

  // Primary color adjustments for dark mode (slightly brighter)
  const primaryHsl = isDarkMode ? { h: hsl.h, s: Math.min(hsl.s + 5, 100), l: Math.min(hsl.l + 10, 70) } : hsl
  const primaryCssVar = hslToCssVar(primaryHsl)
  const primaryContrastCssVar = isDarkMode ? '240 10% 6%' : contrastCssVar

  const root = document.documentElement

  // Update primary colors (used by shadcn/ui)
  root.style.setProperty('--primary', primaryCssVar)
  root.style.setProperty('--primary-foreground', primaryContrastCssVar)

  // Update accent colors (used for hover states in buttons, dropdowns, etc.)
  root.style.setProperty('--accent', accentCssVar)
  root.style.setProperty('--accent-foreground', accentFgCssVar)

  // Update ring colors (focus outlines)
  root.style.setProperty('--ring', primaryCssVar)

  // Update sidebar colors (use same accent values for consistency)
  root.style.setProperty('--sidebar-primary', primaryCssVar)
  root.style.setProperty('--sidebar-primary-foreground', primaryContrastCssVar)
  root.style.setProperty('--sidebar-accent', accentCssVar)
  root.style.setProperty('--sidebar-accent-foreground', accentFgCssVar)
  root.style.setProperty('--sidebar-ring', primaryCssVar)

  // Also set brand variables for explicit use
  root.style.setProperty('--brand', cssVar)
  root.style.setProperty('--brand-foreground', contrastCssVar)
}

// =============================================================================
// Public Booking Page Theme System
// =============================================================================

/**
 * Background theme configuration for public booking pages.
 * Isolated from the app's theme system to prevent inheritance issues.
 */
export type BookingBackgroundTheme = 'light' | 'dark' | 'grey' | 'slate' | 'warm' | 'blue'

export interface BookingThemeConfig {
  background: string // Background color hex
  foreground: string // Primary text color
  mutedForeground: string // Secondary text color
  cardBackground: string // Card/container background
  border: string // Border color
  isDark: boolean // Whether this is a dark theme (for contrast calculations)
}

/**
 * Theme configurations for public booking pages.
 * These are completely isolated from the app's theme system.
 */
export const BOOKING_THEME_CONFIGS: Record<BookingBackgroundTheme, BookingThemeConfig> = {
  light: {
    background: '#ffffff',
    foreground: '#1a1a1a',
    mutedForeground: '#6b7280',
    cardBackground: '#ffffff',
    border: '#e5e7eb',
    isDark: false,
  },
  dark: {
    background: '#1a1a1a',
    foreground: '#ffffff',
    mutedForeground: '#a1a1a1',
    cardBackground: '#262626',
    border: '#404040',
    isDark: true,
  },
  grey: {
    background: '#f5f5f5',
    foreground: '#1a1a1a',
    mutedForeground: '#6b7280',
    cardBackground: '#ffffff',
    border: '#e5e7eb',
    isDark: false,
  },
  slate: {
    background: '#f1f5f9',
    foreground: '#1e293b',
    mutedForeground: '#64748b',
    cardBackground: '#ffffff',
    border: '#e2e8f0',
    isDark: false,
  },
  warm: {
    background: '#faf8f5',
    foreground: '#292524',
    mutedForeground: '#78716c',
    cardBackground: '#ffffff',
    border: '#e7e5e4',
    isDark: false,
  },
  blue: {
    background: '#eff6ff',
    foreground: '#1e3a5f',
    mutedForeground: '#64748b',
    cardBackground: '#ffffff',
    border: '#dbeafe',
    isDark: false,
  },
}

/**
 * Generates inline styles for a public booking page based on theme and accent color.
 * This is completely isolated from the app's theme system.
 *
 * @param backgroundTheme - The background theme identifier
 * @param accentColor - Optional hex color for accent (buttons, links, highlights)
 * @returns React.CSSProperties to apply to the container element
 *
 * @example
 * <div style={getBookingPageStyles('dark', '#3da44a')}>
 *   {children}
 * </div>
 */
export function getBookingPageStyles(
  backgroundTheme: BookingBackgroundTheme = 'light',
  accentColor?: string | null
): React.CSSProperties {
  const theme = BOOKING_THEME_CONFIGS[backgroundTheme] || BOOKING_THEME_CONFIGS.light
  const validAccent = accentColor && isValidHex(accentColor) ? accentColor : DEFAULT_BRAND_COLOR
  const accentCssVar = hexToCssVar(validAccent)
  const accentContrastColor = getContrastColor(validAccent)
  const accentContrastCssVar = accentContrastColor === '#ffffff' ? '0 0% 100%' : '0 0% 0%'

  return {
    // Background and text colors
    backgroundColor: theme.background,
    color: theme.foreground,
    // CSS custom properties for descendant elements
    '--booking-background': theme.background,
    '--booking-foreground': theme.foreground,
    '--booking-muted-foreground': theme.mutedForeground,
    '--booking-card-background': theme.cardBackground,
    '--booking-border': theme.border,
    // Primary/accent color overrides (for Tailwind text-primary, bg-primary, etc.)
    '--primary': accentCssVar,
    '--primary-foreground': accentContrastCssVar,
    '--ring': accentCssVar,
  } as React.CSSProperties
}

/**
 * Gets the theme configuration for a given background theme.
 *
 * @param backgroundTheme - The background theme identifier
 * @returns The theme configuration object
 */
export function getBookingThemeConfig(backgroundTheme: BookingBackgroundTheme = 'light'): BookingThemeConfig {
  return BOOKING_THEME_CONFIGS[backgroundTheme] || BOOKING_THEME_CONFIGS.light
}
