/**
 * Brand Asset Library Component
 * Grid view of brand assets with filtering
 */

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { toast } from 'sonner'
import {
  useBrandAssets,
  useBrandIdentities,
  useAssetCategories,
  useCreateBrandAsset,
  useDeleteBrandAsset,
} from '@/hooks/api/useBrands'
import type { BrandAsset, BrandAssetType, CreateBrandAssetInput } from '@/types/brand'
import {
  Plus,
  Search,
  Image,
  FileText,
  Video,
  File,
  Trash2,
  Download,
  Eye,
  Loader2,
  MoreHorizontal,
} from 'lucide-react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

const assetTypeIcons: Record<BrandAssetType, React.ReactNode> = {
  logo: <Image className="h-8 w-8" />,
  image: <Image className="h-8 w-8" />,
  icon: <Image className="h-8 w-8" />,
  document: <FileText className="h-8 w-8" />,
  template: <File className="h-8 w-8" />,
  video: <Video className="h-8 w-8" />,
}

const assetTypes: BrandAssetType[] = ['logo', 'image', 'icon', 'document', 'template', 'video']

interface AssetCardProps {
  asset: BrandAsset
  onDelete: (asset: BrandAsset) => void
  onPreview: (asset: BrandAsset) => void
}

function AssetCard({ asset, onDelete, onPreview }: AssetCardProps) {
  const isImage = ['logo', 'image', 'icon'].includes(asset.type)

  return (
    <div className="group relative rounded-lg border bg-card overflow-hidden hover:border-primary/50 transition-colors">
      {/* Thumbnail */}
      <div
        className={cn('aspect-square bg-muted flex items-center justify-center cursor-pointer', isImage && 'p-2')}
        onClick={() => onPreview(asset)}
      >
        {isImage && asset.fileUrl ? (
          <img
            src={asset.thumbnailUrl || asset.fileUrl}
            alt={asset.name}
            className="max-h-full max-w-full object-contain"
          />
        ) : (
          <div className="text-muted-foreground">{assetTypeIcons[asset.type]}</div>
        )}
      </div>

      {/* Info */}
      <div className="p-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium truncate" title={asset.name}>
              {asset.name}
            </p>
            <div className="flex items-center gap-1 mt-0.5">
              <Badge variant="outline" className="h-4 px-1 text-[10px]">
                {asset.type}
              </Badge>
              {asset.category && (
                <Badge variant="secondary" className="h-4 px-1 text-[10px]">
                  {asset.category}
                </Badge>
              )}
            </div>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <MoreHorizontal className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-32">
              <DropdownMenuItem onClick={() => onPreview(asset)}>
                <Eye className="mr-2 h-3 w-3" />
                Preview
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a href={asset.fileUrl} download target="_blank" rel="noopener noreferrer">
                  <Download className="mr-2 h-3 w-3" />
                  Download
                </a>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onDelete(asset)} className="text-destructive focus:text-destructive">
                <Trash2 className="mr-2 h-3 w-3" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* File info */}
        {asset.fileSize && (
          <p className="text-[10px] text-muted-foreground mt-1">{(asset.fileSize / 1024).toFixed(1)} KB</p>
        )}
      </div>
    </div>
  )
}

export function BrandAssetLibrary() {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedBrand, setSelectedBrand] = useState<string>('all')
  const [selectedType, setSelectedType] = useState<string>('all')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false)
  const [previewAsset, setPreviewAsset] = useState<BrandAsset | null>(null)
  const [deletingAsset, setDeletingAsset] = useState<BrandAsset | null>(null)

  // Upload form state
  const [uploadForm, setUploadForm] = useState({
    name: '',
    brandId: '',
    type: 'image' as BrandAssetType,
    category: '',
    fileUrl: '',
    tags: '',
  })

  // Queries
  const { data: brandsData } = useBrandIdentities({ limit: 100 })
  const { data: categoriesData } = useAssetCategories()
  const { data: assetsData, isLoading } = useBrandAssets({
    search: searchQuery || undefined,
    brandId: selectedBrand !== 'all' ? selectedBrand : undefined,
    type: selectedType !== 'all' ? (selectedType as BrandAssetType) : undefined,
    category: selectedCategory !== 'all' ? selectedCategory : undefined,
  })

  const brands = brandsData?.brands || []
  const categories = categoriesData || []
  const assets = assetsData?.assets || []

  // Mutations
  const createMutation = useCreateBrandAsset()
  const deleteMutation = useDeleteBrandAsset()

  const handleUpload = async () => {
    if (!uploadForm.name || !uploadForm.brandId || !uploadForm.fileUrl) {
      toast.error('Missing fields', {
        description: 'Please fill in all required fields.',
      })
      return
    }

    try {
      const data: CreateBrandAssetInput = {
        name: uploadForm.name,
        brandId: uploadForm.brandId,
        type: uploadForm.type,
        category: uploadForm.category || 'General',
        fileUrl: uploadForm.fileUrl,
        tags: uploadForm.tags
          ? uploadForm.tags
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean)
          : [],
      }

      await createMutation.mutateAsync(data)
      setIsUploadDialogOpen(false)
      setUploadForm({
        name: '',
        brandId: '',
        type: 'image',
        category: '',
        fileUrl: '',
        tags: '',
      })
      toast.success('Asset uploaded', {
        description: 'The asset has been added to your library.',
      })
    } catch (_error) {
      toast.error('Error', {
        description: 'Failed to upload asset. Please try again.',
      })
    }
  }

  const handleDelete = async () => {
    if (!deletingAsset) return

    try {
      await deleteMutation.mutateAsync(deletingAsset.id)
      setDeletingAsset(null)
      toast.success('Asset deleted', {
        description: 'The asset has been removed from your library.',
      })
    } catch (_error) {
      toast.error('Error', {
        description: 'Failed to delete asset.',
      })
    }
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative w-48">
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

        <Select value={selectedType} onValueChange={setSelectedType}>
          <SelectTrigger className="h-8 w-32 text-xs">
            <SelectValue placeholder="All types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {assetTypes.map((type) => (
              <SelectItem key={type} value={type}>
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {categories.length > 0 && (
          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger className="h-8 w-32 text-xs">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <div className="flex-1" />

        <Button size="sm" onClick={() => setIsUploadDialogOpen(true)}>
          <Plus className="h-3.5 w-3.5 mr-1.5" />
          Upload Asset
        </Button>
      </div>

      {/* Asset Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : assets.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Image className="h-12 w-12 text-muted-foreground/50 mb-4" />
          <h3 className="text-sm font-medium">No assets yet</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm">
            Upload logos, images, documents, and other brand assets to build your library.
          </p>
          <Button size="sm" className="mt-4" onClick={() => setIsUploadDialogOpen(true)}>
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            Upload Asset
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {assets.map((asset) => (
            <AssetCard key={asset.id} asset={asset} onDelete={setDeletingAsset} onPreview={setPreviewAsset} />
          ))}
        </div>
      )}

      {/* Upload Dialog */}
      <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Upload Asset</DialogTitle>
            <DialogDescription>Add a new asset to your brand library.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Asset Name *</Label>
              <Input
                value={uploadForm.name}
                onChange={(e) => setUploadForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g., Company Logo"
                className="h-8"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Brand *</Label>
              <Select value={uploadForm.brandId} onValueChange={(v) => setUploadForm((f) => ({ ...f, brandId: v }))}>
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
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Type</Label>
                <Select
                  value={uploadForm.type}
                  onValueChange={(v) => setUploadForm((f) => ({ ...f, type: v as BrandAssetType }))}
                >
                  <SelectTrigger className="h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {assetTypes.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type.charAt(0).toUpperCase() + type.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Category</Label>
                <Input
                  value={uploadForm.category}
                  onChange={(e) => setUploadForm((f) => ({ ...f, category: e.target.value }))}
                  placeholder="e.g., Social Media"
                  className="h-8"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">File URL *</Label>
              <Input
                value={uploadForm.fileUrl}
                onChange={(e) => setUploadForm((f) => ({ ...f, fileUrl: e.target.value }))}
                placeholder="https://..."
                className="h-8"
              />
              <p className="text-[10px] text-muted-foreground">
                Enter the URL of the asset. Upload to your storage first.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Tags (comma-separated)</Label>
              <Input
                value={uploadForm.tags}
                onChange={(e) => setUploadForm((f) => ({ ...f, tags: e.target.value }))}
                placeholder="e.g., primary, header, social"
                className="h-8"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setIsUploadDialogOpen(false)}>
                Cancel
              </Button>
              <Button size="sm" onClick={handleUpload} disabled={createMutation.isPending}>
                {createMutation.isPending && <Loader2 className="mr-2 h-3 w-3 animate-spin" />}
                Upload
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={!!previewAsset} onOpenChange={() => setPreviewAsset(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{previewAsset?.name}</DialogTitle>
          </DialogHeader>
          {previewAsset && (
            <div className="space-y-4">
              {['logo', 'image', 'icon'].includes(previewAsset.type) ? (
                <div className="flex justify-center p-4 bg-muted rounded-lg">
                  <img
                    src={previewAsset.fileUrl}
                    alt={previewAsset.name}
                    className="max-h-[60vh] max-w-full object-contain"
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 bg-muted rounded-lg">
                  {assetTypeIcons[previewAsset.type]}
                  <p className="text-sm mt-2">{previewAsset.mimeType || 'File'}</p>
                </div>
              )}

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{previewAsset.type}</Badge>
                  {previewAsset.category && <Badge variant="secondary">{previewAsset.category}</Badge>}
                </div>
                <Button asChild size="sm" variant="outline">
                  <a href={previewAsset.fileUrl} download target="_blank" rel="noopener noreferrer">
                    <Download className="mr-2 h-3.5 w-3.5" />
                    Download
                  </a>
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deletingAsset} onOpenChange={() => setDeletingAsset(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Asset</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingAsset?.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">
              {deleteMutation.isPending && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
