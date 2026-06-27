/**
 * Brand Card Component
 * Card display for brand identities in list view
 */

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { BrandIdentity } from '@/types/brand'
import { MoreHorizontal, Edit, Trash2, Star, Image, Mail, Megaphone } from 'lucide-react'
import { cn } from '@/lib/utils'

interface BrandCardProps {
  brand: BrandIdentity
  onEdit: (brand: BrandIdentity) => void
  onDelete: (brand: BrandIdentity) => void
  onSetDefault?: (brand: BrandIdentity) => void
}

export function BrandCard({ brand, onEdit, onDelete, onSetDefault }: BrandCardProps) {
  // Get color palette for preview
  const colors = [
    brand.colors.primary,
    brand.colors.secondary,
    brand.colors.accent,
    brand.colors.background,
    brand.colors.text,
  ].filter(Boolean)

  return (
    <div className="group relative rounded-lg border bg-card p-4 hover:border-primary/50 transition-colors">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          {/* Logo or Color Preview */}
          {brand.logos?.primary ? (
            <div className="h-10 w-10 rounded-md border overflow-hidden bg-muted flex items-center justify-center">
              <img src={brand.logos.primary} alt={brand.name} className="max-h-full max-w-full object-contain" />
            </div>
          ) : (
            <div className="h-10 w-10 rounded-md border" style={{ backgroundColor: brand.colors.primary }} />
          )}
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-medium">{brand.name}</h3>
              {brand.isDefault && (
                <Badge variant="secondary" className="h-4 px-1 text-[10px]">
                  <Star className="h-2.5 w-2.5 mr-0.5 fill-current" />
                  Default
                </Badge>
              )}
            </div>
            {brand.branch && <p className="text-[10px] text-muted-foreground">{brand.branch.name}</p>}
            {!brand.branch && <p className="text-[10px] text-muted-foreground">All branches</p>}
          </div>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuItem onClick={() => onEdit(brand)}>
              <Edit className="mr-2 h-3.5 w-3.5" />
              Edit
            </DropdownMenuItem>
            {!brand.isDefault && onSetDefault && (
              <DropdownMenuItem onClick={() => onSetDefault(brand)}>
                <Star className="mr-2 h-3.5 w-3.5" />
                Set as Default
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onDelete(brand)} className="text-destructive focus:text-destructive">
              <Trash2 className="mr-2 h-3.5 w-3.5" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Color Palette Preview */}
      <div className="mt-3 flex items-center gap-1">
        {colors.slice(0, 5).map((color, i) => (
          <div
            key={i}
            className={cn('h-4 flex-1 first:rounded-l-sm last:rounded-r-sm', i === 0 && 'min-w-[40%]')}
            style={{ backgroundColor: color }}
            title={color}
          />
        ))}
      </div>

      {/* Stats */}
      {brand._count && (
        <div className="mt-3 flex items-center gap-4 text-[10px] text-muted-foreground">
          <div className="flex items-center gap-1">
            <Image className="h-3 w-3" />
            {brand._count.brandAssets} assets
          </div>
          <div className="flex items-center gap-1">
            <Mail className="h-3 w-3" />
            {brand._count.emailTemplates} templates
          </div>
          <div className="flex items-center gap-1">
            <Megaphone className="h-3 w-3" />
            {brand._count.campaigns} campaigns
          </div>
        </div>
      )}

      {/* Voice Preview */}
      {brand.voice?.tone && brand.voice.tone.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {brand.voice.tone.slice(0, 3).map((t, i) => (
            <Badge key={i} variant="outline" className="h-4 px-1.5 text-[10px]">
              {t}
            </Badge>
          ))}
          {brand.voice.tone.length > 3 && (
            <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
              +{brand.voice.tone.length - 3}
            </Badge>
          )}
        </div>
      )}
    </div>
  )
}
