/**
 * Brand Asset Picker Component
 * Modal for selecting brand assets (images) for campaigns/social posts
 */

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { useBrandAssets, useBrandIdentities } from '@/hooks/api/useBrands'
import type { BrandAsset, BrandAssetType } from '@/types/brand'
import { Search, Image, Loader2, Check } from 'lucide-react'
import { cn } from '@/lib/utils'

interface BrandAssetPickerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelect: (asset: BrandAsset) => void
  selectedAssetId?: string
  filterTypes?: BrandAssetType[]
}

export function BrandAssetPicker({
  open,
  onOpenChange,
  onSelect,
  selectedAssetId,
  filterTypes = ['logo', 'image', 'icon'],
}: BrandAssetPickerProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedBrand, setSelectedBrand] = useState<string>('all')
  const [localSelectedAsset, setLocalSelectedAsset] = useState<BrandAsset | null>(null)

  // Queries
  const { data: brandsData } = useBrandIdentities({ limit: 100 })
  const { data: assetsData, isLoading } = useBrandAssets({
    search: searchQuery || undefined,
    brandId: selectedBrand !== 'all' ? selectedBrand : undefined,
    type: filterTypes.length === 1 ? filterTypes[0] : undefined,
  })

  const brands = brandsData?.brands || []
  const assets = (assetsData?.assets || []).filter((a) => filterTypes.includes(a.type))

  const handleConfirm = () => {
    if (localSelectedAsset) {
      onSelect(localSelectedAsset)
      onOpenChange(false)
      setLocalSelectedAsset(null)
    }
  }

  const handleAssetClick = (asset: BrandAsset) => {
    setLocalSelectedAsset(asset)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Select Image from Brand Assets</DialogTitle>
          <DialogDescription>Choose an image from your brand library to use in your campaign.</DialogDescription>
        </DialogHeader>

        {/* Filters */}
        <div className="flex items-center gap-3 py-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search assets..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8 pl-8 text-xs"
            />
          </div>

          <Select value={selectedBrand} onValueChange={setSelectedBrand}>
            <SelectTrigger className="h-8 w-40 text-xs">
              <SelectValue placeholder="All brands" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All brands</SelectItem>
              {brands.map((brand) => (
                <SelectItem key={brand.id} value={brand.id}>
                  {brand.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Asset Grid */}
        <div className="flex-1 overflow-y-auto min-h-[300px]">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : assets.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Image className="h-12 w-12 text-muted-foreground/50 mb-4" />
              <h3 className="text-sm font-medium">No images found</h3>
              <p className="text-xs text-muted-foreground mt-1">
                Upload images to your Brand Hub first, then select them here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 p-1">
              {assets.map((asset) => {
                const isSelected = localSelectedAsset?.id === asset.id || selectedAssetId === asset.id
                return (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => handleAssetClick(asset)}
                    className={cn(
                      'relative rounded-lg border bg-card overflow-hidden hover:border-primary/50 transition-colors focus:outline-none focus:ring-2 focus:ring-primary',
                      isSelected && 'border-primary ring-2 ring-primary'
                    )}
                  >
                    {/* Thumbnail */}
                    <div className="aspect-square bg-muted flex items-center justify-center p-2">
                      {asset.fileUrl ? (
                        <img
                          src={asset.thumbnailUrl || asset.fileUrl}
                          alt={asset.name}
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : (
                        <Image className="h-8 w-8 text-muted-foreground" />
                      )}
                    </div>

                    {/* Selection indicator */}
                    {isSelected && (
                      <div className="absolute top-1 right-1 h-5 w-5 rounded-full bg-primary flex items-center justify-center">
                        <Check className="h-3 w-3 text-primary-foreground" />
                      </div>
                    )}

                    {/* Info */}
                    <div className="p-1.5">
                      <p className="text-[10px] font-medium truncate" title={asset.name}>
                        {asset.name}
                      </p>
                      {asset.category && (
                        <Badge variant="secondary" className="h-3.5 px-1 text-[9px] mt-0.5">
                          {asset.category}
                        </Badge>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <DialogFooter className="pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleConfirm} disabled={!localSelectedAsset}>
            Select Image
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
