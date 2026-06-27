/**
 * Brand Hub Panel Component
 * Main panel for brand identity management
 */

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from 'sonner'
import {
  useBrandIdentities,
  useCreateBrandIdentity,
  useUpdateBrandIdentity,
  useDeleteBrandIdentity,
} from '@/hooks/api/useBrands'
import { BrandCard } from './BrandCard'
import { BrandIdentityForm } from './BrandIdentityForm'
import { BrandAssetLibrary } from './BrandAssetLibrary'
import type { BrandIdentity, CreateBrandIdentityInput } from '@/types/brand'
import { Plus, Search, Palette, Image, Loader2 } from 'lucide-react'

export function BrandHubPanel() {
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState('identities')
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [editingBrand, setEditingBrand] = useState<BrandIdentity | null>(null)
  const [deletingBrand, setDeletingBrand] = useState<BrandIdentity | null>(null)

  // Queries
  const { data, isLoading } = useBrandIdentities({ search: searchQuery || undefined })
  const brands = data?.brands || []

  // Mutations
  const createMutation = useCreateBrandIdentity()
  const updateMutation = useUpdateBrandIdentity()
  const deleteMutation = useDeleteBrandIdentity()

  const handleCreate = async (data: CreateBrandIdentityInput) => {
    try {
      await createMutation.mutateAsync(data)
      setIsCreateDialogOpen(false)
      toast.success('Brand created', {
        description: `${data.name} has been created successfully.`,
      })
    } catch (_error) {
      toast.error('Error', {
        description: 'Failed to create brand. Please try again.',
      })
    }
  }

  const handleUpdate = async (data: CreateBrandIdentityInput) => {
    if (!editingBrand) return

    try {
      await updateMutation.mutateAsync({ id: editingBrand.id, data })
      setEditingBrand(null)
      toast.success('Brand updated', {
        description: `${data.name} has been updated successfully.`,
      })
    } catch (_error) {
      toast.error('Error', {
        description: 'Failed to update brand. Please try again.',
      })
    }
  }

  const handleDelete = async () => {
    if (!deletingBrand) return

    try {
      await deleteMutation.mutateAsync(deletingBrand.id)
      setDeletingBrand(null)
      toast.success('Brand deleted', {
        description: `${deletingBrand.name} has been deleted.`,
      })
    } catch (_error) {
      toast.error('Error', {
        description: 'Failed to delete brand. It may be in use by templates or campaigns.',
      })
    }
  }

  const handleSetDefault = async (brand: BrandIdentity) => {
    try {
      await updateMutation.mutateAsync({
        id: brand.id,
        data: { isDefault: true },
      })
      toast.success('Default brand updated', {
        description: `${brand.name} is now the default brand.`,
      })
    } catch (_error) {
      toast.error('Error', {
        description: 'Failed to set default brand.',
      })
    }
  }

  return (
    <div className="space-y-4">
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="flex items-center justify-between">
          <TabsList>
            <TabsTrigger value="identities" className="gap-1.5">
              <Palette className="h-3.5 w-3.5" />
              Brand Identities
            </TabsTrigger>
            <TabsTrigger value="assets" className="gap-1.5">
              <Image className="h-3.5 w-3.5" />
              Asset Library
            </TabsTrigger>
          </TabsList>

          {activeTab === 'identities' && (
            <Button size="sm" onClick={() => setIsCreateDialogOpen(true)}>
              <Plus className="h-3.5 w-3.5 mr-1.5" />
              New Brand
            </Button>
          )}
        </div>

        <TabsContent value="identities" className="space-y-4">
          {/* Search */}
          <div className="relative w-64">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search brands..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8 pl-8 text-xs"
            />
          </div>

          {/* Brand Grid */}
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : brands.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Palette className="h-12 w-12 text-muted-foreground/50 mb-4" />
              <h3 className="text-sm font-medium">No brand identities yet</h3>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                Create your first brand identity to define colors, logos, voice, and more for your marketing materials.
              </p>
              <Button size="sm" className="mt-4" onClick={() => setIsCreateDialogOpen(true)}>
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Create Brand
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {brands.map((brand) => (
                <BrandCard
                  key={brand.id}
                  brand={brand}
                  onEdit={setEditingBrand}
                  onDelete={setDeletingBrand}
                  onSetDefault={handleSetDefault}
                />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="assets">
          <BrandAssetLibrary />
        </TabsContent>
      </Tabs>

      {/* Create Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Brand Identity</DialogTitle>
            <DialogDescription>Define your brand's visual identity, voice, and compliance settings.</DialogDescription>
          </DialogHeader>
          <BrandIdentityForm onSubmit={handleCreate} isSubmitting={createMutation.isPending} />
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editingBrand} onOpenChange={() => setEditingBrand(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Brand Identity</DialogTitle>
            <DialogDescription>Update your brand's visual identity, voice, and compliance settings.</DialogDescription>
          </DialogHeader>
          {editingBrand && (
            <BrandIdentityForm brand={editingBrand} onSubmit={handleUpdate} isSubmitting={updateMutation.isPending} />
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deletingBrand} onOpenChange={() => setDeletingBrand(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Brand Identity</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingBrand?.name}"? This action cannot be undone. All associated
              assets will also be deleted.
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
