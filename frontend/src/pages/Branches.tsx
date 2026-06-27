import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Building2, Edit, MapPin, MoreHorizontal, Plus, Trash2, Users } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { SearchInput } from '@/components/ui/search-input'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, ClickableTableRow } from '@/components/ui/table'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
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
import { PageLoader } from '@/components/ui/page-loader'
import { Pagination } from '@/components/ui/pagination'
import { EmptyState } from '@/components/ui/empty-state'
import { useBranches, useDeleteBranch } from '@/hooks/api/useBranches'
import { useBranchAccess } from '@/hooks/useBranchAccess'
import { BranchFormDialog } from '@/components/branches'
import { toast } from 'sonner'
import { useSearch } from '@/hooks/useSearch'
import type { Branch } from '@/types/branch'

export default function Branches(): React.ReactElement {
  const [searchParams, setSearchParams] = useSearchParams()
  const {
    query: searchQuery,
    debouncedQuery: debouncedSearch,
    setQuery: setSearchQuery,
  } = useSearch({ syncToUrl: true })
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editBranch, setEditBranch] = useState<Branch | null>(null)
  const [deleteBranch, setDeleteBranch] = useState<Branch | null>(null)

  const page = parseInt(searchParams.get('page') || '1')
  const limit = parseInt(searchParams.get('limit') || '20')

  const { data, isLoading } = useBranches({ page, limit, search: debouncedSearch || undefined })
  const deleteMutation = useDeleteBranch()
  const { canManageBranches } = useBranchAccess()

  const branches = data?.data || []
  const pagination = data?.pagination

  function handlePageChange(newPage: number): void {
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      newParams.set('page', newPage.toString())
      return newParams
    })
  }

  async function handleDelete(): Promise<void> {
    if (!deleteBranch) return
    try {
      await deleteMutation.mutateAsync(deleteBranch.id)
      toast.success('Branch deleted')
      setDeleteBranch(null)
    } catch {
      toast.error('Failed to delete branch')
    }
  }

  if (isLoading) return <PageLoader />

  return (
    <PageContainer>
      <PageTitle
        title="Branches"
        description="Manage dealership locations"
        actions={
          canManageBranches ? (
            <Button onClick={() => setCreateDialogOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Add Branch
            </Button>
          ) : null
        }
      />

      {/* Search */}
      <div className="flex gap-2 mb-6">
        <SearchInput
          placeholder="Search branches..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          containerClassName="flex-1 max-w-sm"
        />
      </div>

      {/* Table */}
      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Branch</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Manager</TableHead>
              <TableHead>Staff</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {branches.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6}>
                  <EmptyState
                    icon={Building2}
                    title="No branches found"
                    description={
                      debouncedSearch ? 'Try adjusting your search terms' : 'Create your first branch to get started'
                    }
                    action={
                      canManageBranches && !debouncedSearch
                        ? {
                            label: 'Add Branch',
                            onClick: () => setCreateDialogOpen(true),
                          }
                        : undefined
                    }
                    size="sm"
                  />
                </TableCell>
              </TableRow>
            ) : (
              branches.map((branch) => (
                <ClickableTableRow key={branch.id} to={`/branches/${branch.id}`}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                      <div>
                        <div className="font-medium">{branch.name}</div>
                        <div className="text-sm text-muted-foreground">{branch.code}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    {branch.city && (
                      <div className="flex items-center gap-1 text-sm">
                        <MapPin className="h-3 w-3" />
                        {branch.city}
                        {branch.province && `, ${branch.province}`}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    {branch.manager ? (
                      `${branch.manager.firstName} ${branch.manager.lastName}`
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1 text-xs">
                      <Users className="h-3.5 w-3.5 text-muted-foreground" />
                      {branch.staffCount ?? 0}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={branch.isActive ? 'default' : 'secondary'}>
                      {branch.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    {canManageBranches && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-7 w-7">
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setEditBranch(branch)}>
                            <Edit className="h-3.5 w-3.5 mr-2" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setDeleteBranch(branch)} className="text-destructive">
                            <Trash2 className="h-3.5 w-3.5 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TableCell>
                </ClickableTableRow>
              ))
            )}
          </TableBody>
        </Table>

        {pagination && pagination.totalPages > 1 && (
          <div className="border-t px-4 py-3">
            <Pagination
              currentPage={pagination.page}
              totalPages={pagination.totalPages}
              onPageChange={handlePageChange}
            />
          </div>
        )}
      </div>

      {/* Create/Edit Dialog */}
      <BranchFormDialog
        open={createDialogOpen || !!editBranch}
        onOpenChange={(open) => {
          if (!open) {
            setCreateDialogOpen(false)
            setEditBranch(null)
          }
        }}
        branch={editBranch}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteBranch} onOpenChange={(open) => !open && setDeleteBranch(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Branch</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deleteBranch?.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  )
}
