import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Mail,
  Plus,
  Search,
  MoreHorizontal,
  Eye,
  Pencil,
  Trash2,
  Pause,
  Play,
  Loader2,
  Send,
  Clock,
  CheckCircle2,
  XCircle,
  LayoutTemplate,
} from 'lucide-react'
import { toast } from 'sonner'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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
  useCampaigns,
  useDeleteCampaign,
  usePauseCampaign,
  useResumeCampaign,
  type CampaignStatus,
} from '@/hooks/api/useCampaigns'
import { formatDate } from '@/utils/format'
import type { Campaign } from '@/types/campaign'

const STATUS_CONFIG: Record<
  CampaignStatus,
  { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; icon: React.ElementType }
> = {
  draft: {
    label: 'Draft',
    variant: 'secondary',
    icon: Mail,
  },
  scheduled: {
    label: 'Scheduled',
    variant: 'outline',
    icon: Clock,
  },
  sending: {
    label: 'Sending',
    variant: 'default',
    icon: Send,
  },
  completed: {
    label: 'Completed',
    variant: 'default',
    icon: CheckCircle2,
  },
  paused: {
    label: 'Paused',
    variant: 'secondary',
    icon: Pause,
  },
  failed: {
    label: 'Failed',
    variant: 'destructive',
    icon: XCircle,
  },
}

const STATUS_FILTERS = [
  { value: 'all', label: 'All Status' },
  { value: 'draft', label: 'Draft' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'sending', label: 'Sending' },
  { value: 'completed', label: 'Completed' },
  { value: 'paused', label: 'Paused' },
  { value: 'failed', label: 'Failed' },
]

export default function Campaigns() {
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [campaignToDelete, setCampaignToDelete] = useState<Campaign | null>(null)

  // API queries
  const { data, isLoading } = useCampaigns({
    search: searchQuery || undefined,
    status: statusFilter !== 'all' ? (statusFilter as CampaignStatus) : undefined,
  })
  const campaigns = data?.campaigns || []
  const deleteCampaign = useDeleteCampaign()
  const pauseCampaign = usePauseCampaign()
  const resumeCampaign = useResumeCampaign()

  const handleCreateNew = () => {
    navigate('/campaigns/new')
  }

  const handleViewDetails = (campaign: Campaign) => {
    navigate(`/campaigns/${campaign.id}`)
  }

  const handlePause = async (campaign: Campaign) => {
    try {
      await pauseCampaign.mutateAsync(campaign.id)
      toast.success('Campaign paused')
    } catch (error) {
      toast.error('Failed to pause campaign')
      console.error('Pause error:', error)
    }
  }

  const handleResume = async (campaign: Campaign) => {
    try {
      await resumeCampaign.mutateAsync(campaign.id)
      toast.success('Campaign resumed')
    } catch (error) {
      toast.error('Failed to resume campaign')
      console.error('Resume error:', error)
    }
  }

  const handleDeleteClick = (campaign: Campaign) => {
    setCampaignToDelete(campaign)
    setDeleteDialogOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (!campaignToDelete) return

    try {
      await deleteCampaign.mutateAsync(campaignToDelete.id)
      toast.success('Campaign deleted successfully')
      setDeleteDialogOpen(false)
      setCampaignToDelete(null)
    } catch (error) {
      toast.error('Failed to delete campaign')
      console.error('Delete error:', error)
    }
  }

  const getDeliveryRate = (campaign: Campaign) => {
    if (campaign.sentCount === 0) return 0
    return Math.round((campaign.deliveredCount / campaign.sentCount) * 100)
  }

  const getOpenRate = (campaign: Campaign) => {
    if (campaign.deliveredCount === 0) return 0
    return Math.round((campaign.openedCount / campaign.deliveredCount) * 100)
  }

  return (
    <>
      <PageContainer className="space-y-6">
        <PageTitle
          title="Campaigns"
          description="Manage and track your email marketing campaigns"
          actions={
            <>
              <Button variant="outline" onClick={() => navigate('/campaigns/templates')}>
                <LayoutTemplate className="mr-2 h-4 w-4" />
                Templates
              </Button>
              <Button onClick={handleCreateNew}>
                <Plus className="mr-2 h-4 w-4" />
                Create Campaign
              </Button>
            </>
          }
        />
        <div className="space-y-4">
          {/* Search and Filters */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search campaigns..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                {STATUS_FILTERS.map((status) => (
                  <SelectItem key={status.value} value={status.value}>
                    {status.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Campaigns List */}
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : campaigns.length === 0 ? (
            <EmptyState
              icon={Mail}
              title={searchQuery || statusFilter !== 'all' ? 'No campaigns found' : 'No campaigns yet'}
              description={
                searchQuery || statusFilter !== 'all'
                  ? 'Try adjusting your search or filters'
                  : 'Create your first campaign to start sending emails'
              }
              action={
                !searchQuery && statusFilter === 'all'
                  ? {
                      label: 'Create Campaign',
                      onClick: handleCreateNew,
                    }
                  : undefined
              }
            />
          ) : (
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Campaign</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Recipients</TableHead>
                    <TableHead>Sent</TableHead>
                    <TableHead>Delivered</TableHead>
                    <TableHead>Opened</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="w-[50px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {campaigns.map((campaign) => {
                    const config = STATUS_CONFIG[campaign.status as CampaignStatus]
                    const Icon = config.icon
                    return (
                      <TableRow
                        key={campaign.id}
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => handleViewDetails(campaign)}
                      >
                        <TableCell>
                          <div>
                            <div className="font-medium">{campaign.name}</div>
                            {campaign.template && (
                              <div className="text-xs text-muted-foreground mt-0.5">{campaign.template.name}</div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={config.variant} className="gap-1">
                            <Icon className="h-3 w-3" />
                            {config.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-medium">{campaign.totalRecipients.toLocaleString()}</TableCell>
                        <TableCell>{campaign.sentCount.toLocaleString()}</TableCell>
                        <TableCell>
                          <div>
                            {campaign.deliveredCount.toLocaleString()}
                            {campaign.sentCount > 0 && (
                              <span className="ml-1 text-xs text-muted-foreground">({getDeliveryRate(campaign)}%)</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>
                            {campaign.openedCount.toLocaleString()}
                            {campaign.deliveredCount > 0 && (
                              <span className="ml-1 text-xs text-muted-foreground">({getOpenRate(campaign)}%)</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{formatDate(campaign.createdAt)}</TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreHorizontal className="h-4 w-4" />
                                <span className="sr-only">Open menu</span>
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => handleViewDetails(campaign)}>
                                <Eye className="h-3.5 w-3.5" />
                                View Details
                              </DropdownMenuItem>
                              {/* Edit option for draft and scheduled campaigns */}
                              {(campaign.status === 'draft' || campaign.status === 'scheduled') && (
                                <DropdownMenuItem onClick={() => navigate(`/campaigns/${campaign.id}/edit`)}>
                                  <Pencil className="h-3.5 w-3.5" />
                                  Edit
                                </DropdownMenuItem>
                              )}
                              {campaign.status === 'sending' && (
                                <DropdownMenuItem onClick={() => handlePause(campaign)}>
                                  <Pause className="h-3.5 w-3.5" />
                                  Pause
                                </DropdownMenuItem>
                              )}
                              {campaign.status === 'paused' && (
                                <DropdownMenuItem onClick={() => handleResume(campaign)}>
                                  <Play className="h-3.5 w-3.5" />
                                  Resume
                                </DropdownMenuItem>
                              )}
                              {(campaign.status === 'draft' || campaign.status === 'failed') && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onClick={() => handleDeleteClick(campaign)}
                                    className="text-destructive focus:text-destructive"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    Delete
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </PageContainer>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Campaign</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{campaignToDelete?.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
