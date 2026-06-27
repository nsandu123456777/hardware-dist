/**
 * DSRManagement.tsx - Data Subject Request Management UI
 *
 * Full workflow UI for managing POPIA Data Subject Requests:
 * - Request list with filtering and pagination
 * - Status-based workflow management
 * - Identity verification process
 * - Request completion workflows
 * - Metrics overview
 * - Request creation
 */

import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { format, formatDistanceToNow, isPast } from 'date-fns'
import {
  FileText,
  Search,
  Plus,
  Clock,
  CheckCircle,
  XCircle,
  AlertTriangle,
  User,
  Phone,
  ShieldCheck,
  Eye,
  Edit3,
  Trash2,
  Download,
  ChevronDown,
  Loader2,
  RefreshCw,
  AlertCircle,
  Ban,
  Archive,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { KPICard } from '@/components/dashboard'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import { cn } from '@/utils/cn'
import { useContacts } from '@/hooks/api/useContacts'
import { useTeamMembers } from '@/hooks/api/useTeamMembers'
import {
  useDSRList,
  useDSRDetail,
  useDSRMetrics,
  useCreateDSR,
  useUpdateDSR,
  useVerifyDSRIdentity,
  useCompleteDSRAccess,
  useCompleteDSRRectification,
  useCompleteDSRDeletion,
  useRejectDSR,
  type DataSubjectRequest,
  type DSRType,
  type DSRStatus,
  type DSRPriority,
} from '@/hooks/api/usePOPIACompliance'
import { getErrorMessage } from '@/utils/errors'

// Request type labels and icons
const REQUEST_TYPE_CONFIG: Record<DSRType, { label: string; icon: typeof FileText; color: string }> = {
  access: { label: 'Access', icon: Eye, color: 'text-blue-500' },
  rectification: { label: 'Rectification', icon: Edit3, color: 'text-amber-500' },
  deletion: { label: 'Deletion', icon: Trash2, color: 'text-red-500' },
  portability: { label: 'Portability', icon: Download, color: 'text-purple-500' },
  restriction: { label: 'Restriction', icon: Ban, color: 'text-orange-500' },
  objection: { label: 'Objection', icon: AlertCircle, color: 'text-rose-500' },
}

// Status labels and badges
const STATUS_CONFIG: Record<
  DSRStatus,
  { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; icon: typeof Clock }
> = {
  pending: { label: 'Pending', variant: 'secondary', icon: Clock },
  verifying: { label: 'Verifying', variant: 'outline', icon: ShieldCheck },
  processing: { label: 'Processing', variant: 'default', icon: RefreshCw },
  completed: { label: 'Completed', variant: 'default', icon: CheckCircle },
  rejected: { label: 'Rejected', variant: 'destructive', icon: XCircle },
  cancelled: { label: 'Cancelled', variant: 'outline', icon: Archive },
}

const PRIORITY_CONFIG: Record<DSRPriority, { label: string; color: string }> = {
  low: { label: 'Low', color: 'text-gray-500' },
  normal: { label: 'Normal', color: 'text-blue-500' },
  high: { label: 'High', color: 'text-amber-500' },
  urgent: { label: 'Urgent', color: 'text-red-500' },
}

interface DSRManagementProps {
  className?: string
}

export function DSRManagement({ className }: DSRManagementProps) {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'processing' | 'overdue'>('all')
  const [statusFilter, setStatusFilter] = useState<DSRStatus | 'all'>('all')
  const [typeFilter, setTypeFilter] = useState<DSRType | 'all'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [page, setPage] = useState(1)
  const [selectedDSR, setSelectedDSR] = useState<DataSubjectRequest | null>(null)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [showDetailDialog, setShowDetailDialog] = useState(false)

  // Determine filter params based on active tab
  const filterParams = useMemo(() => {
    const params: {
      status?: DSRStatus
      overdueOnly?: boolean
      page: number
      limit: number
    } = {
      page,
      limit: 20,
    }

    if (activeTab === 'pending') {
      params.status = 'pending'
    } else if (activeTab === 'processing') {
      params.status = 'processing'
    } else if (activeTab === 'overdue') {
      params.overdueOnly = true
    } else if (statusFilter !== 'all') {
      params.status = statusFilter
    }

    return params
  }, [activeTab, statusFilter, page])

  // Fetch data
  const { data: metricsData, isLoading: metricsLoading } = useDSRMetrics()
  const { data: listData, isLoading: listLoading, refetch } = useDSRList(filterParams)

  // Filter by search query and type locally
  const filteredRequests = useMemo(() => {
    if (!listData?.data) return []
    let filtered = listData.data

    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(
        (r) =>
          r.contact.firstName.toLowerCase().includes(query) ||
          r.contact.lastName.toLowerCase().includes(query) ||
          r.contact.email?.toLowerCase().includes(query) ||
          r.id.toLowerCase().includes(query)
      )
    }

    if (typeFilter !== 'all') {
      filtered = filtered.filter((r) => r.requestType === typeFilter)
    }

    return filtered
  }, [listData?.data, searchQuery, typeFilter])

  const handleViewDetail = (dsr: DataSubjectRequest) => {
    setSelectedDSR(dsr)
    setShowDetailDialog(true)
  }

  return (
    <div className={cn('space-y-6', className)}>
      {/* Metrics Overview */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {metricsLoading ? (
          <>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-lg border bg-card p-4">
                <Skeleton className="h-4 w-24 mb-2" />
                <Skeleton className="h-8 w-16" />
              </div>
            ))}
          </>
        ) : (
          <>
            <KPICard title="Total Requests" value={metricsData?.total ?? 0} icon={FileText} iconColor="text-primary" />
            <KPICard title="Pending" value={metricsData?.pending ?? 0} icon={Clock} iconColor="text-amber-500" />
            <KPICard
              title="Overdue"
              value={metricsData?.overdue ?? 0}
              icon={AlertTriangle}
              iconColor="text-red-500"
              className={
                metricsData && metricsData.overdue > 0
                  ? 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/20'
                  : ''
              }
            />
            <KPICard
              title="Completed (30d)"
              value={metricsData?.completedLast30Days ?? 0}
              icon={CheckCircle}
              iconColor="text-green-500"
            />
          </>
        )}
      </div>

      {/* Filters and Actions */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <Tabs
          value={activeTab}
          onValueChange={(v) => {
            setActiveTab(v as typeof activeTab)
            setPage(1)
          }}
        >
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="pending">
              Pending
              {metricsData && metricsData.pending > 0 && (
                <Badge variant="secondary" className="ml-2">
                  {metricsData.pending}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="processing">Processing</TabsTrigger>
            <TabsTrigger value="overdue">
              Overdue
              {metricsData && metricsData.overdue > 0 && (
                <Badge variant="destructive" className="ml-2">
                  {metricsData.overdue}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex items-center gap-2">
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search requests..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          {activeTab === 'all' && (
            <>
              <Select
                value={statusFilter}
                onValueChange={(v) => {
                  setStatusFilter(v as typeof statusFilter)
                  setPage(1)
                }}
              >
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  {Object.entries(STATUS_CONFIG).map(([key, config]) => (
                    <SelectItem key={key} value={key}>
                      {config.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select
                value={typeFilter}
                onValueChange={(v) => {
                  setTypeFilter(v as typeof typeFilter)
                  setPage(1)
                }}
              >
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  {Object.entries(REQUEST_TYPE_CONFIG).map(([key, config]) => (
                    <SelectItem key={key} value={key}>
                      {config.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </>
          )}

          <Button onClick={() => setShowCreateDialog(true)}>
            <Plus className="mr-2 h-4 w-4" />
            New Request
          </Button>
        </div>
      </div>

      {/* Requests Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Contact</TableHead>
                <TableHead>Request Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Requested</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {listLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell>
                      <Skeleton className="h-4 w-32" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-20" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-20" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-16" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-24" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-24" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-20" />
                    </TableCell>
                  </TableRow>
                ))
              ) : filteredRequests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                    No data subject requests found
                  </TableCell>
                </TableRow>
              ) : (
                filteredRequests.map((dsr) => (
                  <DSRTableRow
                    key={dsr.id}
                    dsr={dsr}
                    onView={() => handleViewDetail(dsr)}
                    onNavigateToContact={() => navigate(`/contacts/${dsr.contactId}`)}
                  />
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>

        {/* Pagination */}
        {listData && listData.meta.totalPages > 1 && (
          <div className="flex items-center justify-between border-t px-4 py-3">
            <div className="text-sm text-muted-foreground">
              Showing {(page - 1) * 20 + 1} to {Math.min(page * 20, listData.meta.total)} of {listData.meta.total}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page === listData.meta.totalPages}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Create Dialog */}
      <CreateDSRDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onSuccess={() => {
          setShowCreateDialog(false)
          refetch()
        }}
      />

      {/* Detail Dialog */}
      {selectedDSR && (
        <DSRDetailDialog
          dsr={selectedDSR}
          open={showDetailDialog}
          onOpenChange={setShowDetailDialog}
          onUpdate={() => {
            refetch()
          }}
        />
      )}
    </div>
  )
}

// ============================================================================
// SUBCOMPONENTS
// ============================================================================

interface DSRTableRowProps {
  dsr: DataSubjectRequest
  onView: () => void
  onNavigateToContact: () => void
}

function DSRTableRow({ dsr, onView, onNavigateToContact }: DSRTableRowProps) {
  const typeConfig = REQUEST_TYPE_CONFIG[dsr.requestType]
  const statusConfig = STATUS_CONFIG[dsr.status]
  const priorityConfig = PRIORITY_CONFIG[dsr.priority]
  const TypeIcon = typeConfig.icon
  const StatusIcon = statusConfig.icon
  const isOverdue =
    dsr.isOverdue ||
    (dsr.status !== 'completed' &&
      dsr.status !== 'rejected' &&
      dsr.status !== 'cancelled' &&
      isPast(new Date(dsr.dueAt)))

  return (
    <TableRow className={cn(isOverdue && 'bg-red-50 dark:bg-red-950/20')}>
      <TableCell>
        <button onClick={onNavigateToContact} className="flex items-center gap-2 text-left hover:underline">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-sm font-medium">
            {dsr.contact.firstName[0]}
            {dsr.contact.lastName[0]}
          </div>
          <div>
            <div className="font-medium">
              {dsr.contact.firstName} {dsr.contact.lastName}
            </div>
            <div className="text-xs text-muted-foreground">{dsr.contact.email || 'No email'}</div>
          </div>
        </button>
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <TypeIcon className={cn('h-4 w-4', typeConfig.color)} />
          <span>{typeConfig.label}</span>
        </div>
      </TableCell>
      <TableCell>
        <Badge variant={statusConfig.variant} className="gap-1">
          <StatusIcon className="h-3 w-3" />
          {statusConfig.label}
        </Badge>
      </TableCell>
      <TableCell>
        <span className={priorityConfig.color}>{priorityConfig.label}</span>
      </TableCell>
      <TableCell>
        <div className="text-sm">{format(new Date(dsr.requestedAt), 'MMM d, yyyy')}</div>
        <div className="text-xs text-muted-foreground">
          {formatDistanceToNow(new Date(dsr.requestedAt), { addSuffix: true })}
        </div>
      </TableCell>
      <TableCell>
        <div className={cn('text-sm', isOverdue && 'font-medium text-red-500')}>
          {format(new Date(dsr.dueAt), 'MMM d, yyyy')}
        </div>
        {isOverdue ? (
          <div className="flex items-center gap-1 text-xs text-red-500">
            <AlertTriangle className="h-3 w-3" />
            Overdue
          </div>
        ) : (
          <div className="text-xs text-muted-foreground">
            {dsr.daysUntilDue !== undefined && dsr.daysUntilDue > 0 ? `${dsr.daysUntilDue} days left` : 'Due today'}
          </div>
        )}
      </TableCell>
      <TableCell className="text-right">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm">
              Actions <ChevronDown className="ml-1 h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onView}>
              <Eye className="mr-2 h-4 w-4" />
              View Details
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onNavigateToContact}>
              <User className="mr-2 h-4 w-4" />
              View Contact
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {dsr.status === 'pending' && (
              <DropdownMenuItem onClick={onView}>
                <ShieldCheck className="mr-2 h-4 w-4" />
                Verify Identity
              </DropdownMenuItem>
            )}
            {(dsr.status === 'verifying' || dsr.status === 'processing') && (
              <DropdownMenuItem onClick={onView}>
                <CheckCircle className="mr-2 h-4 w-4" />
                Complete Request
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  )
}

// ============================================================================
// CREATE DSR DIALOG
// ============================================================================

interface CreateDSRDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

function CreateDSRDialog({ open, onOpenChange, onSuccess }: CreateDSRDialogProps) {
  const [contactSearch, setContactSearch] = useState('')
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null)
  const [requestType, setRequestType] = useState<DSRType>('access')
  const [priority, setPriority] = useState<DSRPriority>('normal')
  const [requestSource, setRequestSource] = useState('email')
  const [internalNotes, setInternalNotes] = useState('')

  const createDSR = useCreateDSR()

  const { data: contactsData, isLoading: contactsLoading } = useContacts({
    search: contactSearch,
    limit: 10,
  })

  const selectedContact = contactsData?.data.find((c) => c.id === selectedContactId)

  const handleSubmit = async () => {
    if (!selectedContactId) {
      toast.error('Please select a contact')
      return
    }

    try {
      await createDSR.mutateAsync({
        contactId: selectedContactId,
        requestType,
        requestSource,
        priority,
        internalNotes: internalNotes || undefined,
      })
      toast.success('Data Subject Request created')
      onSuccess()
      // Reset form
      setSelectedContactId(null)
      setContactSearch('')
      setRequestType('access')
      setPriority('normal')
      setRequestSource('email')
      setInternalNotes('')
    } catch (error) {
      toast.error(getErrorMessage(error, 'An error occurred'))
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Create Data Subject Request</DialogTitle>
          <DialogDescription>
            Record a new POPIA data subject request. The request will be tracked and must be fulfilled within 30 days.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Contact Search */}
          <div className="space-y-2">
            <Label>Contact *</Label>
            {selectedContact ? (
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted font-medium">
                    {selectedContact.firstName[0]}
                    {selectedContact.lastName[0]}
                  </div>
                  <div>
                    <div className="font-medium">
                      {selectedContact.firstName} {selectedContact.lastName}
                    </div>
                    <div className="text-sm text-muted-foreground">{selectedContact.email || 'No email'}</div>
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setSelectedContactId(null)}>
                  Change
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search contacts..."
                    value={contactSearch}
                    onChange={(e) => setContactSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
                {contactSearch && (
                  <div className="max-h-48 space-y-1 overflow-auto rounded-lg border p-2">
                    {contactsLoading ? (
                      <div className="flex items-center justify-center py-4">
                        <Loader2 className="h-4 w-4 animate-spin" />
                      </div>
                    ) : contactsData?.data.length === 0 ? (
                      <div className="py-4 text-center text-sm text-muted-foreground">No contacts found</div>
                    ) : (
                      contactsData?.data.map((contact) => (
                        <button
                          key={contact.id}
                          onClick={() => {
                            setSelectedContactId(contact.id)
                            setContactSearch('')
                          }}
                          className="flex w-full items-center gap-3 rounded-md p-2 text-left hover:bg-muted"
                        >
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-sm font-medium">
                            {contact.firstName[0]}
                            {contact.lastName[0]}
                          </div>
                          <div>
                            <div className="text-sm font-medium">
                              {contact.firstName} {contact.lastName}
                            </div>
                            <div className="text-xs text-muted-foreground">{contact.email || 'No email'}</div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Request Type */}
          <div className="space-y-2">
            <Label>Request Type *</Label>
            <Select value={requestType} onValueChange={(v) => setRequestType(v as DSRType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(REQUEST_TYPE_CONFIG).map(([key, config]) => {
                  const Icon = config.icon
                  return (
                    <SelectItem key={key} value={key}>
                      <div className="flex items-center gap-2">
                        <Icon className={cn('h-4 w-4', config.color)} />
                        {config.label}
                      </div>
                    </SelectItem>
                  )
                })}
              </SelectContent>
            </Select>
          </div>

          {/* Request Source */}
          <div className="space-y-2">
            <Label>Request Source *</Label>
            <Select value={requestSource} onValueChange={setRequestSource}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="email">Email</SelectItem>
                <SelectItem value="phone">Phone</SelectItem>
                <SelectItem value="in_person">In Person</SelectItem>
                <SelectItem value="written">Written Letter</SelectItem>
                <SelectItem value="website_form">Website Form</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Priority */}
          <div className="space-y-2">
            <Label>Priority</Label>
            <Select value={priority} onValueChange={(v) => setPriority(v as DSRPriority)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(PRIORITY_CONFIG).map(([key, config]) => (
                  <SelectItem key={key} value={key}>
                    <span className={config.color}>{config.label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Internal Notes */}
          <div className="space-y-2">
            <Label>Internal Notes</Label>
            <Textarea
              placeholder="Add any internal notes about this request..."
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={createDSR.isPending || !selectedContactId}>
            {createDSR.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Create Request
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ============================================================================
// DSR DETAIL DIALOG
// ============================================================================

interface DSRDetailDialogProps {
  dsr: DataSubjectRequest
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdate: () => void
}

function DSRDetailDialog({ dsr, open, onOpenChange, onUpdate }: DSRDetailDialogProps) {
  const [showVerifyDialog, setShowVerifyDialog] = useState(false)
  const [showCompleteDialog, setShowCompleteDialog] = useState(false)
  const [showRejectDialog, setShowRejectDialog] = useState(false)
  const [editingNotes, setEditingNotes] = useState(false)
  const [notes, setNotes] = useState(dsr.internalNotes || '')
  const [assignedTo, setAssignedTo] = useState<string>(dsr.assignedTo || '')

  const { data: detailData, refetch } = useDSRDetail(dsr.id, open)
  const { data: teamMembersData } = useTeamMembers()
  const updateDSR = useUpdateDSR()

  const currentDSR = detailData || dsr
  const typeConfig = REQUEST_TYPE_CONFIG[currentDSR.requestType]
  const statusConfig = STATUS_CONFIG[currentDSR.status]
  const TypeIcon = typeConfig.icon
  const isOverdue =
    currentDSR.isOverdue ||
    (currentDSR.status !== 'completed' &&
      currentDSR.status !== 'rejected' &&
      currentDSR.status !== 'cancelled' &&
      isPast(new Date(currentDSR.dueAt)))

  const handleSaveNotes = async () => {
    try {
      await updateDSR.mutateAsync({
        id: currentDSR.id,
        internalNotes: notes,
      })
      setEditingNotes(false)
      refetch()
      onUpdate()
      toast.success('Notes saved')
    } catch (error) {
      toast.error(getErrorMessage(error, 'An error occurred'))
    }
  }

  const handleAssign = async (userId: string) => {
    try {
      await updateDSR.mutateAsync({
        id: currentDSR.id,
        assignedTo: userId || null,
      })
      setAssignedTo(userId)
      refetch()
      onUpdate()
      toast.success('Assignee updated')
    } catch (error) {
      toast.error(getErrorMessage(error, 'An error occurred'))
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className={cn('rounded-lg p-2 bg-muted')}>
                <TypeIcon className={cn('h-5 w-5', typeConfig.color)} />
              </div>
              <div>
                <DialogTitle>{typeConfig.label} Request</DialogTitle>
                <DialogDescription>Request ID: {currentDSR.id.slice(0, 8)}</DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Left Column - Request Info */}
            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Contact</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted font-medium">
                      {currentDSR.contact.firstName[0]}
                      {currentDSR.contact.lastName[0]}
                    </div>
                    <div>
                      <div className="font-medium">
                        {currentDSR.contact.firstName} {currentDSR.contact.lastName}
                      </div>
                      <div className="text-sm text-muted-foreground">{currentDSR.contact.email || 'No email'}</div>
                    </div>
                  </div>
                  {currentDSR.contact.phone && (
                    <div className="mt-2 flex items-center gap-2 text-sm">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      {currentDSR.contact.phone}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Status</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Current Status</span>
                    <Badge variant={statusConfig.variant}>{statusConfig.label}</Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Priority</span>
                    <span className={PRIORITY_CONFIG[currentDSR.priority].color}>
                      {PRIORITY_CONFIG[currentDSR.priority].label}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Identity Verified</span>
                    <Badge variant={currentDSR.identityVerified ? 'default' : 'secondary'}>
                      {currentDSR.identityVerified ? 'Yes' : 'No'}
                    </Badge>
                  </div>
                  {isOverdue && (
                    <div className="flex items-center gap-2 text-red-500">
                      <AlertTriangle className="h-4 w-4" />
                      <span className="text-sm font-medium">Overdue</span>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Timeline</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Requested</span>
                    <span>{format(new Date(currentDSR.requestedAt), 'PPp')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Due Date</span>
                    <span className={isOverdue ? 'text-red-500 font-medium' : ''}>
                      {format(new Date(currentDSR.dueAt), 'PP')}
                    </span>
                  </div>
                  {currentDSR.completedAt && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Completed</span>
                      <span>{format(new Date(currentDSR.completedAt), 'PPp')}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Source</span>
                    <span className="capitalize">{currentDSR.requestSource.replace('_', ' ')}</span>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right Column - Actions & Notes */}
            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Assignment</CardTitle>
                </CardHeader>
                <CardContent>
                  <Select value={assignedTo} onValueChange={handleAssign}>
                    <SelectTrigger>
                      <SelectValue placeholder="Unassigned" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Unassigned</SelectItem>
                      {teamMembersData?.members.map((member) => (
                        <SelectItem key={member.user.id} value={member.user.id}>
                          {member.user.firstName} {member.user.lastName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium">Internal Notes</CardTitle>
                  {!editingNotes && (
                    <Button variant="ghost" size="sm" onClick={() => setEditingNotes(true)}>
                      <Edit3 className="h-4 w-4" />
                    </Button>
                  )}
                </CardHeader>
                <CardContent>
                  {editingNotes ? (
                    <div className="space-y-2">
                      <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} />
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => setEditingNotes(false)}>
                          Cancel
                        </Button>
                        <Button size="sm" onClick={handleSaveNotes} disabled={updateDSR.isPending}>
                          {updateDSR.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          Save
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">{currentDSR.internalNotes || 'No notes added'}</p>
                  )}
                </CardContent>
              </Card>

              {/* Action Buttons Based on Status */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Actions</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {currentDSR.status === 'pending' && !currentDSR.identityVerified && (
                    <Button className="w-full" onClick={() => setShowVerifyDialog(true)}>
                      <ShieldCheck className="mr-2 h-4 w-4" />
                      Verify Identity
                    </Button>
                  )}
                  {(currentDSR.status === 'pending' ||
                    currentDSR.status === 'verifying' ||
                    currentDSR.status === 'processing') && (
                    <>
                      <Button className="w-full" variant="default" onClick={() => setShowCompleteDialog(true)}>
                        <CheckCircle className="mr-2 h-4 w-4" />
                        Complete Request
                      </Button>
                      <Button className="w-full" variant="destructive" onClick={() => setShowRejectDialog(true)}>
                        <XCircle className="mr-2 h-4 w-4" />
                        Reject Request
                      </Button>
                    </>
                  )}
                  {currentDSR.status === 'completed' && currentDSR.exportUrl && (
                    <Button className="w-full" variant="outline" asChild>
                      <a href={currentDSR.exportUrl} target="_blank" rel="noopener noreferrer">
                        <Download className="mr-2 h-4 w-4" />
                        Download Export
                      </a>
                    </Button>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Verify Identity Dialog */}
      <VerifyIdentityDialog
        dsr={currentDSR}
        open={showVerifyDialog}
        onOpenChange={setShowVerifyDialog}
        onSuccess={() => {
          setShowVerifyDialog(false)
          refetch()
          onUpdate()
        }}
      />

      {/* Complete Request Dialog */}
      <CompleteRequestDialog
        dsr={currentDSR}
        open={showCompleteDialog}
        onOpenChange={setShowCompleteDialog}
        onSuccess={() => {
          setShowCompleteDialog(false)
          refetch()
          onUpdate()
        }}
      />

      {/* Reject Request Dialog */}
      <RejectRequestDialog
        dsr={currentDSR}
        open={showRejectDialog}
        onOpenChange={setShowRejectDialog}
        onSuccess={() => {
          setShowRejectDialog(false)
          refetch()
          onUpdate()
          onOpenChange(false)
        }}
      />
    </>
  )
}

// ============================================================================
// WORKFLOW DIALOGS
// ============================================================================

interface VerifyIdentityDialogProps {
  dsr: DataSubjectRequest
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

function VerifyIdentityDialog({ dsr, open, onOpenChange, onSuccess }: VerifyIdentityDialogProps) {
  const [verificationMethod, setVerificationMethod] = useState('id_document')
  const verifyIdentity = useVerifyDSRIdentity()

  const handleVerify = async () => {
    try {
      await verifyIdentity.mutateAsync({
        id: dsr.id,
        verificationMethod,
      })
      toast.success('Identity verified successfully')
      onSuccess()
    } catch (error) {
      toast.error(getErrorMessage(error, 'An error occurred'))
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Verify Identity</AlertDialogTitle>
          <AlertDialogDescription>
            Verify the identity of the data subject before processing this request. POPIA requires reasonable steps to
            verify identity.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Verification Method</Label>
            <Select value={verificationMethod} onValueChange={setVerificationMethod}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="id_document">ID Document Verification</SelectItem>
                <SelectItem value="email_confirmation">Email Confirmation</SelectItem>
                <SelectItem value="phone_verification">Phone Verification</SelectItem>
                <SelectItem value="in_person">In-Person Verification</SelectItem>
                <SelectItem value="security_questions">Security Questions</SelectItem>
                <SelectItem value="existing_account">Existing Account Login</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleVerify} disabled={verifyIdentity.isPending}>
            {verifyIdentity.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Confirm Verification
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

interface CompleteRequestDialogProps {
  dsr: DataSubjectRequest
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

function CompleteRequestDialog({ dsr, open, onOpenChange, onSuccess }: CompleteRequestDialogProps) {
  const [responseNotes, setResponseNotes] = useState('')
  const [exportFormat, setExportFormat] = useState<'json' | 'csv' | 'pdf'>('csv')

  const completeAccess = useCompleteDSRAccess()
  const completeRectification = useCompleteDSRRectification()
  const completeDeletion = useCompleteDSRDeletion()

  const handleComplete = async () => {
    try {
      if (dsr.requestType === 'access' || dsr.requestType === 'portability') {
        // Generate export and complete
        await completeAccess.mutateAsync({
          id: dsr.id,
          exportFormat,
          exportUrl: `/api/compliance/dsr/${dsr.id}/export`,
          exportExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days
          responseNotes: responseNotes || undefined,
        })
      } else if (dsr.requestType === 'rectification') {
        await completeRectification.mutateAsync({
          id: dsr.id,
          rectificationDetails: {},
          responseNotes: responseNotes || undefined,
        })
      } else if (dsr.requestType === 'deletion') {
        await completeDeletion.mutateAsync({
          id: dsr.id,
          deletionScope: {
            contacts: true,
            deals: false,
            activities: true,
          },
          responseNotes: responseNotes || undefined,
        })
      }
      toast.success('Request completed successfully')
      onSuccess()
    } catch (error) {
      toast.error(getErrorMessage(error, 'An error occurred'))
    }
  }

  const isPending = completeAccess.isPending || completeRectification.isPending || completeDeletion.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Complete {REQUEST_TYPE_CONFIG[dsr.requestType].label} Request</DialogTitle>
          <DialogDescription>Mark this request as completed. This action cannot be undone.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {(dsr.requestType === 'access' || dsr.requestType === 'portability') && (
            <div className="space-y-2">
              <Label>Export Format</Label>
              <Select value={exportFormat} onValueChange={(v) => setExportFormat(v as typeof exportFormat)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="csv">CSV (Spreadsheet)</SelectItem>
                  <SelectItem value="json">JSON (Machine-readable)</SelectItem>
                  <SelectItem value="pdf">PDF (Human-readable)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                The data export will be generated and made available for download.
              </p>
            </div>
          )}

          {dsr.requestType === 'deletion' && (
            <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-5 w-5 text-destructive" />
                <div>
                  <p className="font-medium text-destructive">Warning: Irreversible Action</p>
                  <p className="text-sm text-muted-foreground">
                    Completing this deletion request will permanently anonymize or delete the contact's personal data.
                    This cannot be undone.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label>Response Notes</Label>
            <Textarea
              placeholder="Add any notes about how this request was fulfilled..."
              value={responseNotes}
              onChange={(e) => setResponseNotes(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleComplete} disabled={isPending}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Complete Request
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

interface RejectRequestDialogProps {
  dsr: DataSubjectRequest
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

function RejectRequestDialog({ dsr, open, onOpenChange, onSuccess }: RejectRequestDialogProps) {
  const [reason, setReason] = useState('')
  const rejectDSR = useRejectDSR()

  const handleReject = async () => {
    if (!reason.trim()) {
      toast.error('Please provide a rejection reason')
      return
    }

    try {
      await rejectDSR.mutateAsync({
        id: dsr.id,
        rejectionReason: reason,
      })
      toast.success('Request rejected')
      onSuccess()
    } catch (error) {
      toast.error(getErrorMessage(error, 'An error occurred'))
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reject Request</AlertDialogTitle>
          <AlertDialogDescription>
            Please provide a valid reason for rejecting this data subject request. POPIA allows rejection only in
            specific circumstances.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Rejection Reason *</Label>
            <Textarea
              placeholder="E.g., Unable to verify identity, Request is manifestly unfounded, etc."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
            />
          </div>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleReject}
            disabled={rejectDSR.isPending || !reason.trim()}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {rejectDSR.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Reject Request
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
