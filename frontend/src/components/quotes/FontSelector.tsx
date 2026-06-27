/**
 * Font Selector Component
 *
 * A dropdown selector for choosing PDF fonts, grouped by category.
 * Uses Google Fonts CSS for font preview in the dropdown.
 *
 * @module components/quotes/FontSelector
 */

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/utils/cn'
import { useGoogleFonts, getFontFamilyCSS } from '@/utils/fonts'
import { DEFAULT_PDF_FONT, getFontsByCategory, type PDFFont } from '@/types/branding'

/**
 * Props for FontSelector component
 */
export interface FontSelectorProps {
  /** Currently selected font */
  value?: PDFFont
  /** Callback when font selection changes */
  onChange: (font: PDFFont) => void
  /** Optional label to display above the selector */
  label?: string
  /** Additional CSS classes for the trigger */
  className?: string
  /** Disabled state */
  disabled?: boolean
}

/**
 * Font selector dropdown with categorized font options.
 * Renders font names in their actual typeface for preview.
 */
export function FontSelector({
  value = DEFAULT_PDF_FONT,
  onChange,
  label = 'Font',
  className,
  disabled = false,
}: FontSelectorProps) {
  // Load Google Fonts for preview
  useGoogleFonts()

  const fontsByCategory = getFontsByCategory()

  return (
    <div className="space-y-1.5">
      {label && <label className="text-xs font-medium text-muted-foreground">{label}</label>}
      <Select value={value} onValueChange={(val) => onChange(val as PDFFont)} disabled={disabled}>
        <SelectTrigger className={cn('w-full', className)}>
          <SelectValue placeholder="Select a font">
            <span style={{ fontFamily: getFontFamilyCSS(value) }}>{value}</span>
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {/* Sans-serif fonts */}
          <SelectGroup>
            <SelectLabel className="text-[10px] uppercase tracking-wider text-muted-foreground/70">
              Sans-serif
            </SelectLabel>
            {fontsByCategory['sans-serif'].map((font) => (
              <SelectItem key={font.name} value={font.name} className="py-2">
                <div className="flex flex-col gap-0.5">
                  <span style={{ fontFamily: getFontFamilyCSS(font.name) }} className="text-sm">
                    {font.name}
                  </span>
                  <span className="text-[10px] text-muted-foreground">{font.description}</span>
                </div>
              </SelectItem>
            ))}
          </SelectGroup>

          <SelectSeparator />

          {/* Serif fonts */}
          <SelectGroup>
            <SelectLabel className="text-[10px] uppercase tracking-wider text-muted-foreground/70">Serif</SelectLabel>
            {fontsByCategory['serif'].map((font) => (
              <SelectItem key={font.name} value={font.name} className="py-2">
                <div className="flex flex-col gap-0.5">
                  <span style={{ fontFamily: getFontFamilyCSS(font.name) }} className="text-sm">
                    {font.name}
                  </span>
                  <span className="text-[10px] text-muted-foreground">{font.description}</span>
                </div>
              </SelectItem>
            ))}
          </SelectGroup>

          <SelectSeparator />

          {/* Display fonts */}
          <SelectGroup>
            <SelectLabel className="text-[10px] uppercase tracking-wider text-muted-foreground/70">Display</SelectLabel>
            {fontsByCategory['display'].map((font) => (
              <SelectItem key={font.name} value={font.name} className="py-2">
                <div className="flex flex-col gap-0.5">
                  <span style={{ fontFamily: getFontFamilyCSS(font.name) }} className="text-sm">
                    {font.name}
                  </span>
                  <span className="text-[10px] text-muted-foreground">{font.description}</span>
                </div>
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  )
}

export default FontSelector
