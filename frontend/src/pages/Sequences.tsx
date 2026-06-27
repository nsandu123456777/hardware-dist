import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Mail,
  Plus,
  Search,
  Filter,
  MoreHorizontal,
  Play,
  Pause,
  Edit,
  Trash2,
  Users,
  Loader2,
  Clock,
} from 'lucide-react'
import { useSearch } from '@/hooks/useSearch'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { PageTitle } from '@/components/ui/page-title'
import { Input } from '@/components/ui/input'
import { PageContainer } from '@/components/layout'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import {
  useSequences,
  useCreateSequence,
  useUpdateSequence,
  useDeleteSequence,
  type Sequence,
  type SequenceStatus,
} from '@/hooks/api/useSequences'
import { useDefaultEmailConnection } from '@/hooks/api/useDefaultEmailConnection'
import { NoDefaultEmailAlert } from '@/components/sequences'

// =============================================================================
// COMPACT STYLING APPLIED - To revert, change these values back:
// - Stat cards: pt-6 → pt-4, text-2xl → text-xl, p-3 icon → p-2, h-5 w-5 → h-4 w-4
// - Sequence cards: p-6 → p-3, title default → text-sm, mt-4 → mt-2, h-4 w-4 → h-3 w-3
// - Empty state: h-12 w-12 → h-8 w-8, text-lg → text-sm
// - Dialogs: space-y-4 py-4 → space-y-3 py-3
// =============================================================================

const statusConfig: Record<SequenceStatus, { label: string; color: string; icon: React.ElementType }> = {
  active: {
    label: 'Active',
    color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
    icon: Play,
  },
  paused: {
    label: 'Paused',
    color: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
    icon: Pause,
  },
  draft: { label: 'Draft', color: 'bg-muted text-muted-foreground', icon: Edit },
}

export default function Sequences() {
  const navigate = useNavigate()
  const { query: searchQuery, debouncedQuery: debouncedSearch, setQuery: setSearchQuery } = useSearch()
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [deleteSequenceId, setDeleteSequenceId] = useState<string | null>(null)
  const [newSequenceName, setNewSequenceName] = useState('')

  // Build query params
  const queryParams: Record<string, string> = {}
  if (debouncedSearch) queryParams.search = debouncedSearch
  if (statusFilter !== 'all') queryParams.status = statusFilter

  // API hooks
  const { data: sequencesData, isLoading } = useSequences(queryParams)
  const createSequenceMutation = useCreateSequence()
  const updateSequenceMutation = useUpdateSequence()
  const deleteSequenceMutation = useDeleteSequence()
  const { defaultConnection, hasConnections, isLoading: loadingEmailConnection } = useDefaultEmailConnection()

  const sequences = sequencesData?.sequences || []
  const showEmailWarning = !loadingEmailConnection && !defaultConnection

  // Calculate stats
  const stats = {
    total: sequences.length,
    active: sequences.filter((s) => s.status === 'active').length,
    totalEnrolled: sequences.reduce((sum, s) => sum + (s._count?.enrollments || 0), 0),
    draft: sequences.filter((s) => s.status === 'draft').length,
  }

  const handleCreateSequence = async () => {
    if (!newSequenceName.trim()) return

    try {
      const sequence = await createSequenceMutation.mutateAsync({
        name: newSequenceName.trim(),
      })
      setCreateDialogOpen(false)
      setNewSequenceName('')
      toast.success('Sequence created')
      navigate(`/sequences/${sequence.id}`)
    } catch {
      toast.error('Failed to create sequence')
    }
  }

  const handleUpdateStatus = async (sequence: Sequence, newStatus: SequenceStatus) => {
    try {
      await updateSequenceMutation.mutateAsync({
        id: sequence.id,
        data: { status: newStatus },
      })
      toast.success(`Sequence ${newStatus === 'active' ? 'activated' : newStatus === 'paused' ? 'paused' : 'updated'}`)
    } catch {
      toast.error('Failed to update sequence')
    }
  }

  const handleDeleteSequence = async () => {
    if (!deleteSequenceId) return

    try {
      await deleteSequenceMutation.mutateAsync(deleteSequenceId)
      setDeleteSequenceId(null)
      toast.success('Sequence deleted')
    } catch {
      toast.error('Failed to delete sequence')
    }
  }

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-ZA', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  }

  return (
    <PageContainer className="space-y-6">
      <PageTitle
        title="Email Sequences"
        description="Automate your email outreach with multi-step sequences"
        actions={
          <Button onClick={() => setCreateDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Create Sequence
          </Button>
        }
      />

      {/* Email Warning Banner */}
      {showEmailWarning && <NoDefaultEmailAlert hasConnections={hasConnections} />}

      {/* Stats - ORIGINAL: pt-6, text-2xl, p-3 icon, h-5 w-5 */}
      <div className="grid gap-3 md:grid-cols-4">
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Total Sequences</p>
                <p className="text-xl font-bold">{stats.total}</p>
              </div>
              <div className="rounded-full bg-primary/10 p-2">
                <Mail className="h-4 w-4 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Active</p>
                <p className="text-xl font-bold">{stats.active}</p>
              </div>
              <div className="rounded-full bg-green-100 p-2 dark:bg-green-900/30">
                <Play className="h-4 w-4 text-green-600 dark:text-green-400" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Total Enrolled</p>
                <p className="text-xl font-bold">{stats.totalEnrolled}</p>
              </div>
              <div className="rounded-full bg-blue-100 p-2 dark:bg-blue-900/30">
                <Users className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Drafts</p>
                <p className="text-xl font-bold">{stats.draft}</p>
              </div>
              <div className="rounded-full bg-muted p-2">
                <Edit className="h-4 w-4 text-muted-foreground" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search sequences..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[150px]">
              <Filter className="mr-2 h-4 w-4" />
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="paused">Paused</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Sequences Grid - ORIGINAL: gap-4, py-12, h-12 w-12, text-lg, p-6, mt-4, h-4 w-4, text-sm */}
      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {sequences.length === 0 ? (
            <div className="col-span-full flex flex-col items-center justify-center rounded-lg border border-dashed py-8">
              <Mail className="h-8 w-8 text-muted-foreground" />
              <h3 className="mt-3 text-sm font-semibold">No sequences found</h3>
              <p className="text-xs text-muted-foreground">Create your first sequence to start automating</p>
              <Button className="mt-3" size="sm" onClick={() => setCreateDialogOpen(true)}>
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Create Sequence
              </Button>
            </div>
          ) : (
            sequences.map((sequence) => {
              const statusInfo = statusConfig[sequence.status]
              const StatusIcon = statusInfo.icon
              return (
                <Card
                  key={sequence.id}
                  className="cursor-pointer transition-all hover:border-primary hover:shadow-md"
                  onClick={() => navigate(`/sequences/${sequence.id}`)}
                >
                  <CardContent className="p-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h3 className="text-sm font-semibold truncate">{sequence.name}</h3>
                          <Badge className={cn('gap-0.5 text-[10px] shrink-0', statusInfo.color)}>
                            <StatusIcon className="h-2.5 w-2.5" />
                            {statusInfo.label}
                          </Badge>
                        </div>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0">
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation()
                              navigate(`/sequences/${sequence.id}`)
                            }}
                          >
                            <Edit className="mr-2 h-3.5 w-3.5" />
                            Edit
                          </DropdownMenuItem>
                          {sequence.status === 'active' ? (
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation()
                                handleUpdateStatus(sequence, 'paused')
                              }}
                            >
                              <Pause className="mr-2 h-3.5 w-3.5" />
                              Pause
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation()
                                handleUpdateStatus(sequence, 'active')
                              }}
                            >
                              <Play className="mr-2 h-3.5 w-3.5" />
                              {sequence.status === 'paused' ? 'Resume' : 'Activate'}
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation()
                              setDeleteSequenceId(sequence.id)
                            }}
                            className="text-destructive focus:text-destructive"
                          >
                            <Trash2 className="mr-2 h-3.5 w-3.5" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Mail className="h-3 w-3" />
                        {sequence.steps?.length || 0} steps
                      </div>
                      <div className="flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        {sequence._count?.enrollments || 0} enrolled
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        Updated {formatDate(sequence.updatedAt)}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })
          )}
        </div>
      )}

      {/* Create Sequence Dialog - ORIGINAL: space-y-4 py-4, space-y-2 */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">Create New Sequence</DialogTitle>
            <DialogDescription className="text-xs">
              Create a new email sequence to automate your outreach
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Sequence Name</Label>
              <Input
                placeholder="e.g., New Lead Nurturing"
                value={newSequenceName}
                onChange={(e) => setNewSequenceName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newSequenceName.trim()) {
                    handleCreateSequence()
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleCreateSequence}
              disabled={!newSequenceName.trim() || createSequenceMutation.isPending}
            >
              {createSequenceMutation.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Create Sequence
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog - ORIGINAL: default sizing */}
      <AlertDialog open={!!deleteSequenceId} onOpenChange={(open) => !open && setDeleteSequenceId(null)}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">Delete Sequence</AlertDialogTitle>
            <AlertDialogDescription className="text-xs">
              Are you sure you want to delete this sequence? This action cannot be undone. All enrolled contacts will be
              removed from the sequence.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-8 text-xs">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteSequence}
              className="h-8 text-xs bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteSequenceMutation.isPending && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  )
}
