/**
 * BrandPreviewCard Component
 *
 * Displays a read-only preview of a brand identity's key elements:
 * logo, colors, header text, and footer text.
 *
 * @module components/email-templates/BrandPreviewCard
 */

import { ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'
import type { BrandIdentity } from '@/types/brand'

export interface BrandPreviewCardProps {
  /** The brand identity to preview */
  brand: BrandIdentity
  /** Link to edit brand in Brand Hub */
  onEditBrand?: () => void
  /** Additional CSS classes */
  className?: string
}

/**
 * BrandPreviewCard shows a compact read-only view of brand settings.
 *
 * @example
 * ```tsx
 * <BrandPreviewCard
 *   brand={selectedBrand}
 *   onEditBrand={() => navigate('/marketing/brand-hub')}
 * />
 * ```
 */
export function BrandPreviewCard({ brand, onEditBrand, className }: BrandPreviewCardProps) {
  // Get colors for palette display
  const colors = [brand.colors.primary, brand.colors.secondary, brand.colors.accent].filter(Boolean)

  return (
    <div className={cn('rounded-lg border bg-muted/30 p-4 space-y-3', className)}>
      {/* Logo and Name */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          {brand.logos?.primary ? (
            <div className="h-12 w-12 rounded-md border overflow-hidden bg-white flex items-center justify-center shrink-0">
              <img src={brand.logos.primary} alt={brand.name} className="max-h-full max-w-full object-contain" />
            </div>
          ) : (
            <div className="h-12 w-12 rounded-md border shrink-0" style={{ backgroundColor: brand.colors.primary }} />
          )}
          <div>
            <p className="text-sm font-medium">{brand.name}</p>
            {brand.branch ? (
              <p className="text-xs text-muted-foreground">{brand.branch.name}</p>
            ) : (
              <p className="text-xs text-muted-foreground">All branches</p>
            )}
          </div>
        </div>

        {onEditBrand && (
          <Button variant="ghost" size="sm" onClick={onEditBrand} className="h-7 px-2 text-xs text-muted-foreground">
            <ExternalLink className="h-3 w-3 mr-1" />
            Edit
          </Button>
        )}
      </div>

      {/* Color Palette */}
      {colors.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Colors</p>
          <div className="flex items-center gap-1.5">
            {colors.map((color, i) => (
              <div key={i} className="flex items-center gap-1">
                <div className="h-5 w-5 rounded border" style={{ backgroundColor: color }} />
                <span className="text-[10px] text-muted-foreground font-mono">{color}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Header Text */}
      {brand.voice?.taglines && brand.voice.taglines.length > 0 && (
        <div className="space-y-1">
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Tagline</p>
          <p className="text-xs text-muted-foreground italic">"{brand.voice.taglines[0]}"</p>
        </div>
      )}

      {/* Email Signature / Legal */}
      {(brand.emailSignature || brand.legalDisclaimer) && (
        <div className="space-y-1">
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Footer Content</p>
          <p className="text-xs text-muted-foreground line-clamp-2">{brand.emailSignature || brand.legalDisclaimer}</p>
        </div>
      )}
    </div>
  )
}

export default BrandPreviewCard
