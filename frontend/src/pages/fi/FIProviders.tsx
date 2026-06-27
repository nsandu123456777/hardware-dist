/**
 * F&I Providers Page
 *
 * Manage F&I (Finance & Insurance) providers - insurance companies, warranty providers, etc.
 */

import { useState } from 'react'
import {
  Plus,
  Search,
  Building2,
  MoreHorizontal,
  Trash2,
  Edit,
  ChevronDown,
  Loader2,
  Phone,
  Mail,
  Globe,
  Calendar,
  Package,
  ExternalLink,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageTitle } from '@/components/ui/page-title'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { PageContainer } from '@/components/layout'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import { Card, CardContent } from '@/components/ui/card'
import { useFIProviders, useCreateFIProvider, useUpdateFIProvider, useDeleteFIProvider } from '@/hooks/api'
import type { FIProvider, CreateFIProviderData, UpdateFIProviderData } from '@/types/fi'
import { toast } from 'sonner'

type StatusFilter = 'all' | 'active' | 'inactive'

interface ProviderFormData {
  name: string
  code: string
  contactName: string
  contactEmail: string
  contactPhone: string
  website: string
  notes: string
  chargebackWindowDays: number
  isActive: boolean
}

const defaultFormData: ProviderFormData = {
  name: '',
  code: '',
  contactName: '',
  contactEmail: '',
  contactPhone: '',
  website: '',
  notes: '',
  chargebackWindowDays: 90,
  isActive: true,
}

export default function FIProviders() {
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingProvider, setEditingProvider] = useState<FIProvider | null>(null)
  const [formData, setFormData] = useState<ProviderFormData>(defaultFormData)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [providerToDelete, setProviderToDelete] = useState<FIProvider | null>(null)

  // API queries
  const {
    data: providersData,
    isLoading,
    error,
  } = useFIProviders({
    search: searchQuery || undefined,
    isActive: statusFilter === 'all' ? undefined : statusFilter === 'active',
    limit: 100,
  })

  const createProvider = useCreateFIProvider()
  const updateProvider = useUpdateFIProvider()
  const deleteProvider = useDeleteFIProvider()

  const providers = providersData?.data || []

  // Stats
  const totalProviders = providers.length
  const activeProviders = providers.filter((p) => p.isActive).length

  const handleOpenForm = (provider?: FIProvider) => {
    if (provider) {
      setEditingProvider(provider)
      setFormData({
        name: provider.name,
        code: provider.code || '',
        contactName: provider.contactName || '',
        contactEmail: provider.contactEmail || '',
        contactPhone: provider.contactPhone || '',
        website: provider.website || '',
        notes: provider.notes || '',
        chargebackWindowDays: provider.chargebackWindowDays,
        isActive: provider.isActive,
      })
    } else {
      setEditingProvider(null)
      setFormData(defaultFormData)
    }
    setIsFormOpen(true)
  }

  const handleCloseForm = () => {
    setIsFormOpen(false)
    setEditingProvider(null)
    setFormData(defaultFormData)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const data: CreateFIProviderData | UpdateFIProviderData = {
      name: formData.name.trim(),
      code: formData.code.trim() || null,
      contactName: formData.contactName.trim() || null,
      contactEmail: formData.contactEmail.trim() || null,
      contactPhone: formData.contactPhone.trim() || null,
      website: formData.website.trim() || null,
      notes: formData.notes.trim() || null,
      chargebackWindowDays: formData.chargebackWindowDays,
      isActive: formData.isActive,
    }

    try {
      if (editingProvider) {
        await updateProvider.mutateAsync({ id: editingProvider.id, data })
        toast.success('Provider updated successfully')
      } else {
        await createProvider.mutateAsync(data as CreateFIProviderData)
        toast.success('Provider created successfully')
      }
      handleCloseForm()
    } catch (_err) {
      toast.error(editingProvider ? 'Failed to update provider' : 'Failed to create provider')
    }
  }

  const handleDeleteClick = (provider: FIProvider) => {
    setProviderToDelete(provider)
    setDeleteDialogOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (!providerToDelete) return
    try {
      await deleteProvider.mutateAsync(providerToDelete.id)
      toast.success('Provider deleted successfully')
      setDeleteDialogOpen(false)
      setProviderToDelete(null)
    } catch {
      toast.error('Failed to delete provider')
    }
  }

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex h-96 flex-col items-center justify-center">
        <Building2 className="h-12 w-12 text-muted-foreground/50" />
        <p className="mt-4 text-lg font-medium">Failed to load providers</p>
        <p className="text-sm text-muted-foreground">{error instanceof Error ? error.message : 'An error occurred'}</p>
      </div>
    )
  }

  return (
    <PageContainer className="space-y-6">
      <PageTitle
        title="F&I Providers"
        description="Manage insurance and warranty providers"
        actions={
          <Button onClick={() => handleOpenForm()} className="gap-2">
            <Plus className="h-4 w-4" />
            Add Provider
          </Button>
        }
      />

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-primary/10 p-2">
                <Building2 className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Providers</p>
                <p className="text-xl font-bold">{totalProviders}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-green-100 p-2 dark:bg-green-900/30">
                <Building2 className="h-5 w-5 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Active Providers</p>
                <p className="text-xl font-bold">{activeProviders}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap gap-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search providers..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="gap-2">
                Status: {statusFilter === 'all' ? 'All' : statusFilter}
                <ChevronDown className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={() => setStatusFilter('all')}>All</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setStatusFilter('active')}>Active</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setStatusFilter('inactive')}>Inactive</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Providers Table */}
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Provider</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Chargeback Window</TableHead>
              <TableHead>Products</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-12"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {providers.map((provider) => (
              <TableRow key={provider.id} className="hover:bg-muted/50">
                <TableCell>
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-primary/10 p-2">
                      <Building2 className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{provider.name}</p>
                      {provider.code && <p className="text-xs text-muted-foreground">{provider.code}</p>}
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="space-y-1">
                    {provider.contactName && <p className="text-sm">{provider.contactName}</p>}
                    {provider.contactEmail && (
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Mail className="h-3 w-3" />
                        <a href={`mailto:${provider.contactEmail}`} className="hover:text-primary">
                          {provider.contactEmail}
                        </a>
                      </div>
                    )}
                    {provider.contactPhone && (
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Phone className="h-3 w-3" />
                        <a href={`tel:${provider.contactPhone}`} className="hover:text-primary">
                          {provider.contactPhone}
                        </a>
                      </div>
                    )}
                    {provider.website && (
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Globe className="h-3 w-3" />
                        <a
                          href={provider.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-primary flex items-center gap-1"
                        >
                          Website <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                    {!provider.contactName && !provider.contactEmail && !provider.contactPhone && (
                      <span className="text-xs text-muted-foreground">No contact info</span>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1 text-sm">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    {provider.chargebackWindowDays} days
                  </div>
                </TableCell>
                <TableCell>
                  {provider._count?.products !== undefined ? (
                    <Badge variant="secondary" className="gap-1">
                      <Package className="h-3 w-3" />
                      {provider._count.products}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </TableCell>
                <TableCell>
                  <Badge variant={provider.isActive ? 'default' : 'secondary'}>
                    {provider.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleOpenForm(provider)}>
                        <Edit className="mr-2 h-4 w-4" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-destructive" onClick={() => handleDeleteClick(provider)}>
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Empty state */}
      {providers.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
          <Building2 className="h-12 w-12 text-muted-foreground/50" />
          <p className="mt-4 text-lg font-medium">No providers found</p>
          <p className="text-sm text-muted-foreground">
            {searchQuery || statusFilter !== 'all'
              ? 'Try adjusting your search or filters'
              : 'Get started by adding your first provider'}
          </p>
          {!searchQuery && statusFilter === 'all' && (
            <Button onClick={() => handleOpenForm()} className="mt-4 gap-2">
              <Plus className="h-4 w-4" />
              Add Provider
            </Button>
          )}
        </div>
      )}

      {/* Provider Form Dialog */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingProvider ? 'Edit Provider' : 'Add Provider'}</DialogTitle>
            <DialogDescription>
              {editingProvider ? 'Update the provider information below.' : 'Add a new F&I provider to your system.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name">Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Provider name"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="code">Code</Label>
                <Input
                  id="code"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  placeholder="Provider code"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="contactName">Contact Name</Label>
                <Input
                  id="contactName"
                  value={formData.contactName}
                  onChange={(e) => setFormData({ ...formData, contactName: e.target.value })}
                  placeholder="John Smith"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="contactEmail">Contact Email</Label>
                <Input
                  id="contactEmail"
                  type="email"
                  value={formData.contactEmail}
                  onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                  placeholder="john@provider.com"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="contactPhone">Contact Phone</Label>
                <Input
                  id="contactPhone"
                  value={formData.contactPhone}
                  onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                  placeholder="+1 555 123 4567"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="website">Website</Label>
                <Input
                  id="website"
                  type="url"
                  value={formData.website}
                  onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                  placeholder="https://provider.com"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="chargebackWindowDays">Chargeback Window (days)</Label>
              <Input
                id="chargebackWindowDays"
                type="number"
                min={0}
                max={365}
                value={formData.chargebackWindowDays}
                onChange={(e) => setFormData({ ...formData, chargebackWindowDays: parseInt(e.target.value) || 90 })}
              />
              <p className="text-xs text-muted-foreground">Number of days after sale that a chargeback can occur</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Additional notes about this provider..."
                rows={3}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <p className="text-sm font-medium">Active</p>
                <p className="text-xs text-muted-foreground">Provider is available for use</p>
              </div>
              <Switch
                checked={formData.isActive}
                onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseForm}>
                Cancel
              </Button>
              <Button type="submit" disabled={createProvider.isPending || updateProvider.isPending}>
                {(createProvider.isPending || updateProvider.isPending) && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {editingProvider ? 'Update Provider' : 'Add Provider'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Provider</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{providerToDelete?.name}"? This action cannot be undone.
              {providerToDelete?._count?.products !== undefined && providerToDelete._count.products > 0 && (
                <span className="block mt-2 text-destructive font-medium">
                  Warning: This provider has {providerToDelete._count.products} associated product(s).
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteProvider.isPending}
            >
              {deleteProvider.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  )
}
