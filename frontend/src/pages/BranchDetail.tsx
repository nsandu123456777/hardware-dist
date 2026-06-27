import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  ArrowLeft,
  Building2,
  Edit,
  ExternalLink,
  Loader2,
  Mail,
  MapPin,
  MoreHorizontal,
  Phone,
  Trash2,
  Users,
} from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageLoader } from '@/components/ui/page-loader'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { DataList, DataListItem } from '@/components/ui/data-list'
import { useBranch, useDeleteBranch } from '@/hooks/api/useBranches'
import { BranchFormDialog } from '@/components/branches'
import { BranchStaffList } from '@/components/branches/BranchStaffList'
import { toast } from 'sonner'

export default function BranchDetail(): React.ReactElement {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)

  const { data: branch, isLoading } = useBranch(id || '')
  const deleteMutation = useDeleteBranch()

  async function handleDelete(): Promise<void> {
    if (!branch) return
    try {
      await deleteMutation.mutateAsync(branch.id)
      toast.success('Branch deleted')
      navigate('/branches')
    } catch {
      toast.error('Failed to delete branch')
    }
  }

  if (isLoading) return <PageLoader />

  if (!branch) {
    return (
      <PageContainer>
        <div className="text-center py-12">
          <p className="text-sm text-muted-foreground">Branch not found</p>
          <Button variant="link" size="sm" asChild className="mt-2">
            <Link to="/branches">Back to branches</Link>
          </Button>
        </div>
      </PageContainer>
    )
  }

  // Format full address
  const addressParts = [branch.address, branch.city, branch.province, branch.postalCode, branch.country].filter(Boolean)
  const hasAddress = addressParts.length > 0

  return (
    <PageContainer className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <Button variant="ghost" size="icon" asChild className="h-7 w-7 shrink-0">
            <Link to="/branches">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold">{branch.name}</h1>
            <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
              <span className="font-mono">{branch.code}</span>
              <span>·</span>
              <Badge variant={branch.isActive ? 'default' : 'secondary'} className="text-[10px] px-1.5 py-0">
                {branch.isActive ? 'Active' : 'Inactive'}
              </Badge>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" onClick={() => setEditDialogOpen(true)}>
            <Edit className="h-3.5 w-3.5 mr-1.5" />
            Edit
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className="h-7 w-7">
                <MoreHorizontal className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setEditDialogOpen(true)}>
                <Edit className="h-3.5 w-3.5 mr-2" />
                Edit Branch
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setDeleteDialogOpen(true)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5 mr-2" />
                Delete Branch
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left Column - Staff (takes more space) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-lg border p-4 space-y-3">
            <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Staff Members</h3>
            <BranchStaffList branchId={branch.id} />
          </div>

          {/* Description */}
          {branch.description && (
            <div className="rounded-lg border p-4 space-y-2">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Description</h3>
              <p className="text-xs whitespace-pre-wrap">{branch.description}</p>
            </div>
          )}
        </div>

        {/* Right Sidebar */}
        <div className="space-y-4">
          {/* Location */}
          {hasAddress && (
            <div className="rounded-lg border p-4 space-y-3">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Location</h3>
              <div className="flex items-start gap-2">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                <div className="text-xs space-y-0.5">
                  {branch.address && <div>{branch.address}</div>}
                  {(branch.city || branch.province || branch.postalCode) && (
                    <div>
                      {branch.city}
                      {branch.province && `, ${branch.province}`}
                      {branch.postalCode && ` ${branch.postalCode}`}
                    </div>
                  )}
                  {branch.country && <div className="text-muted-foreground">{branch.country}</div>}
                </div>
              </div>
            </div>
          )}

          {/* Contact */}
          {(branch.phone || branch.email) && (
            <div className="rounded-lg border p-4 space-y-3">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Contact</h3>
              <DataList>
                {branch.phone && (
                  <DataListItem label="Phone" value={branch.phone} icon={<Phone className="h-3.5 w-3.5" />} />
                )}
                {branch.email && (
                  <DataListItem label="Email" value={branch.email} icon={<Mail className="h-3.5 w-3.5" />} />
                )}
              </DataList>
            </div>
          )}

          {/* Manager */}
          {branch.manager && (
            <div className="rounded-lg border p-4 space-y-3">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Manager</h3>
              <div className="flex items-center gap-2">
                <Users className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <Link
                  to={`/users/${branch.manager.id}`}
                  className="text-xs inline-flex items-center gap-1 text-primary hover:underline"
                >
                  {branch.manager.firstName} {branch.manager.lastName}
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            </div>
          )}

          {/* Brands */}
          {branch.brands && branch.brands.length > 0 && (
            <div className="rounded-lg border p-4 space-y-3">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Brands</h3>
              <div className="flex flex-wrap gap-1.5">
                {branch.brands.map((brand) => (
                  <Badge key={brand} variant="outline" className="text-xs">
                    {brand}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Settings */}
          <div className="rounded-lg border p-4 space-y-3">
            <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Settings</h3>
            <DataList>
              <DataListItem
                label="Status"
                value={
                  <Badge variant={branch.isActive ? 'default' : 'secondary'} className="text-xs">
                    {branch.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                }
                icon={<Building2 className="h-3.5 w-3.5" />}
              />
              {branch.timezone && <DataListItem label="Timezone" value={branch.timezone} />}
            </DataList>
          </div>
        </div>
      </div>

      {/* Edit Dialog */}
      <BranchFormDialog open={editDialogOpen} onOpenChange={setEditDialogOpen} branch={branch} />

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Branch</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this branch? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="text-sm text-muted-foreground">
            <p className="font-medium text-foreground">{branch.name}</p>
            <p className="font-mono text-xs">{branch.code}</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleteMutation.isPending}>
              {deleteMutation.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  )
}
