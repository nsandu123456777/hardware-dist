/**
 * SaveToBrandHubDialog Component
 * Dialog for saving AI-generated images to Brand Hub
 */

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import { useBrandIdentities, useSaveAIImageToBrandHub } from '@/hooks/api/useBrands'
import type { BrandIdentity } from '@/types/brand'
import { Loader2, ImageIcon, FolderHeart } from 'lucide-react'

interface SaveToBrandHubDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  imageUrl: string
  imageWidth?: number
  imageHeight?: number
  generationId?: string
  /** Pre-selected brand ID from AI Assistant context */
  initialBrandId?: string
}

export function SaveToBrandHubDialog({
  open,
  onOpenChange,
  imageUrl,
  imageWidth,
  imageHeight,
  generationId,
  initialBrandId,
}: SaveToBrandHubDialogProps) {
  const [name, setName] = useState('')
  const [brandId, setBrandId] = useState(initialBrandId || '')
  const [tags, setTags] = useState('')

  const { data: brandsData } = useBrandIdentities({ limit: 100 })
  const brands: BrandIdentity[] = brandsData?.brands || []
  const saveMutation = useSaveAIImageToBrandHub()

  // Update brandId when initialBrandId changes (e.g., when dialog opens with different context)
  useEffect(() => {
    if (initialBrandId) {
      setBrandId(initialBrandId)
    }
  }, [initialBrandId])

  // Reset form when dialog closes
  useEffect(() => {
    if (!open) {
      setName('')
      setTags('')
      // Keep brandId if it was initially set
      if (!initialBrandId) {
        setBrandId('')
      }
    }
  }, [open, initialBrandId])

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('Name is required')
      return
    }

    if (!brandId) {
      toast.error('Please select a brand')
      return
    }

    try {
      await saveMutation.mutateAsync({
        brandId,
        name: name.trim(),
        tags: tags
          ? tags
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean)
          : [],
        imageData: imageUrl,
        metadata: {
          width: imageWidth,
          height: imageHeight,
          generationId,
          source: 'ai-assistant',
        },
      })

      toast.success('Image saved to Brand Hub', {
        description: 'The image has been added to your brand assets.',
      })
      onOpenChange(false)
    } catch (error) {
      toast.error('Failed to save image', {
        description: error instanceof Error ? error.message : 'Please try again.',
      })
    }
  }

  const selectedBrand = brands.find((b) => b.id === brandId)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FolderHeart className="h-5 w-5" />
            Save to Brand Hub
          </DialogTitle>
          <DialogDescription>Save this AI-generated image as a brand asset for future use.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Image Preview */}
          <div className="relative rounded-lg border bg-muted p-2">
            <img src={imageUrl} alt="Preview" className="mx-auto max-h-40 rounded object-contain" />
            {imageWidth && imageHeight && (
              <div className="absolute bottom-2 right-2 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white">
                {imageWidth} x {imageHeight}
              </div>
            )}
          </div>

          {/* Name Field */}
          <div className="space-y-1.5">
            <Label htmlFor="asset-name" className="text-xs">
              Asset Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="asset-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Hero Banner, Product Shot"
              className="h-8"
              autoFocus
            />
          </div>

          {/* Brand Selector */}
          <div className="space-y-1.5">
            <Label className="text-xs">
              Brand <span className="text-destructive">*</span>
            </Label>
            <Select value={brandId} onValueChange={setBrandId}>
              <SelectTrigger className="h-8">
                <SelectValue placeholder="Select a brand" />
              </SelectTrigger>
              <SelectContent>
                {brands.map((brand) => (
                  <SelectItem key={brand.id} value={brand.id}>
                    {brand.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedBrand && (
              <p className="text-[10px] text-muted-foreground">Will be saved to: {selectedBrand.name} / ai-generated</p>
            )}
          </div>

          {/* Tags Field */}
          <div className="space-y-1.5">
            <Label htmlFor="asset-tags" className="text-xs">
              Tags <span className="text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="asset-tags"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="e.g., social, banner, campaign"
              className="h-8"
            />
            <p className="text-[10px] text-muted-foreground">Separate multiple tags with commas</p>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} disabled={saveMutation.isPending}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleSave} disabled={saveMutation.isPending || !name.trim() || !brandId}>
            {saveMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <ImageIcon className="mr-2 h-3 w-3" />
                Save to Brand Hub
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
