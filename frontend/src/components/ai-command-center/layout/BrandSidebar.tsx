import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useBrandIdentity } from '@/hooks/api/useBrands'

interface BrandSidebarProps {
  brandId: string
  isOpen: boolean
  onClose: () => void
  className?: string
}

export function BrandSidebar({ brandId, isOpen, onClose, className }: BrandSidebarProps) {
  const { data: brand, isLoading } = useBrandIdentity(brandId)

  if (!isOpen) return null

  return (
    <div className={cn('w-72 border-l bg-muted/20 flex flex-col shrink-0', className)}>
      {/* Header */}
      <div className="p-3 border-b flex items-center justify-between">
        <h2 className="text-xs font-semibold">Brand Guidelines</h2>
        <Button variant="ghost" size="icon" onClick={onClose} className="h-7 w-7">
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="p-3 space-y-4">
          <Skeleton className="h-4 w-24" />
          <div className="flex gap-2">
            <Skeleton className="h-8 w-8 rounded" />
            <Skeleton className="h-8 w-8 rounded" />
            <Skeleton className="h-8 w-8 rounded" />
          </div>
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : brand ? (
        <div className="p-3 space-y-4 overflow-y-auto flex-1">
          {/* Brand Name */}
          <div>
            <p className="text-sm font-medium">{brand.name}</p>
            {brand.isDefault && (
              <Badge variant="secondary" className="text-[10px] mt-1">
                Default
              </Badge>
            )}
          </div>

          {/* Colors */}
          {brand.colors && (
            <div>
              <h3 className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-2">Colors</h3>
              <div className="flex flex-wrap gap-2">
                {brand.colors.primary && <ColorSwatch color={brand.colors.primary} label="Primary" />}
                {brand.colors.secondary && <ColorSwatch color={brand.colors.secondary} label="Secondary" />}
                {brand.colors.accent && <ColorSwatch color={brand.colors.accent} label="Accent" />}
              </div>
            </div>
          )}

          {/* Voice & Tone */}
          {brand.voice?.tone && brand.voice.tone.length > 0 && (
            <div>
              <h3 className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-2">
                Voice & Tone
              </h3>
              <div className="flex flex-wrap gap-1">
                {brand.voice.tone.map((tone, i) => (
                  <Badge key={i} variant="outline" className="text-[10px]">
                    {tone}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Personality */}
          {brand.voice?.personality && brand.voice.personality.length > 0 && (
            <div>
              <h3 className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-2">
                Personality
              </h3>
              <div className="flex flex-wrap gap-1">
                {brand.voice.personality.map((trait, i) => (
                  <Badge key={i} variant="secondary" className="text-[10px]">
                    {trait}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Do Use */}
          {brand.voice?.doUse && brand.voice.doUse.length > 0 && (
            <div>
              <h3 className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-2">Do Use</h3>
              <ul className="space-y-1">
                {brand.voice.doUse.slice(0, 5).map((item, i) => (
                  <li key={i} className="text-xs text-muted-foreground flex items-start gap-1.5">
                    <span className="text-green-500 mt-0.5">+</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Don't Use */}
          {brand.voice?.dontUse && brand.voice.dontUse.length > 0 && (
            <div>
              <h3 className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-2">Avoid</h3>
              <ul className="space-y-1">
                {brand.voice.dontUse.slice(0, 5).map((item, i) => (
                  <li key={i} className="text-xs text-muted-foreground flex items-start gap-1.5">
                    <span className="text-red-500 mt-0.5">-</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Taglines */}
          {brand.voice?.taglines && brand.voice.taglines.length > 0 && (
            <div>
              <h3 className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-2">Taglines</h3>
              <ul className="space-y-1">
                {brand.voice.taglines.map((tagline, i) => (
                  <li key={i} className="text-xs italic text-muted-foreground">
                    "{tagline}"
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Typography */}
          {brand.typography && (brand.typography.headingFont || brand.typography.bodyFont) && (
            <div>
              <h3 className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-2">Typography</h3>
              <div className="text-xs text-muted-foreground space-y-1">
                {brand.typography.headingFont && <p>Headings: {brand.typography.headingFont}</p>}
                {brand.typography.bodyFont && <p>Body: {brand.typography.bodyFont}</p>}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="p-3 text-sm text-muted-foreground">Brand not found</div>
      )}
    </div>
  )
}

function ColorSwatch({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div
        className="h-8 w-8 rounded border shadow-sm"
        style={{ backgroundColor: color }}
        title={`${label}: ${color}`}
      />
      <span className="text-[9px] text-muted-foreground">{label}</span>
    </div>
  )
}
