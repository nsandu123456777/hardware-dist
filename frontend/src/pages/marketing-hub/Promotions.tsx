/**
 * Promotions Manager Page
 * Create, manage, and approve promotional offers
 */

import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { DatePicker } from '@/components/ui/date-picker'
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Tag,
  Plus,
  Search,
  Filter,
  MoreHorizontal,
  Edit,
  Trash2,
  CheckCircle,
  XCircle,
  Pause,
  Play,
  Send,
  Percent,
  DollarSign,
  Gift,
  Car,
  Wrench,
  CreditCard,
  RefreshCw,
  Loader2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { format, formatDistanceToNow, isPast } from 'date-fns'
import {
  usePromotions,
  useCreatePromotion,
  useDeletePromotion,
  useSubmitPromotionForApproval,
  useApprovePromotion,
  useRejectPromotion,
  useActivatePromotion,
  usePausePromotion,
  useResumePromotion,
} from '@/hooks/api/useMarketingHub'
import type { Promotion, PromotionStatus, OfferType, CreatePromotionInput } from '@/types/marketing-hub'

const offerTypeIcons: Record<OfferType, React.ElementType> = {
  percentage_discount: Percent,
  fixed_discount: DollarSign,
  trade_in_bonus: Car,
  finance_special: CreditCard,
  service_package: Wrench,
  accessory_bundle: Gift,
  cash_back: DollarSign,
  loyalty_reward: Tag,
}

const offerTypeLabels: Record<OfferType, string> = {
  percentage_discount: 'Percentage Discount',
  fixed_discount: 'Fixed Discount',
  trade_in_bonus: 'Trade-In Bonus',
  finance_special: 'Finance Special',
  service_package: 'Service Package',
  accessory_bundle: 'Accessory Bundle',
  cash_back: 'Cash Back',
  loyalty_reward: 'Loyalty Reward',
}

const statusColors: Record<PromotionStatus, string> = {
  draft: 'text-gray-600 bg-gray-100',
  pending_approval: 'text-yellow-600 bg-yellow-100',
  approved: 'text-blue-600 bg-blue-100',
  active: 'text-green-600 bg-green-100',
  paused: 'text-orange-600 bg-orange-100',
  expired: 'text-gray-500 bg-gray-100',
  rejected: 'text-red-600 bg-red-100',
}

const statusLabels: Record<PromotionStatus, string> = {
  draft: 'Draft',
  pending_approval: 'Pending Approval',
  approved: 'Approved',
  active: 'Active',
  paused: 'Paused',
  expired: 'Expired',
  rejected: 'Rejected',
}

function PromotionActions({
  promotion,
  onEdit,
  onDelete,
  isLoading,
}: {
  promotion: Promotion
  onEdit: () => void
  onDelete: () => void
  isLoading: boolean
}) {
  const submitForApproval = useSubmitPromotionForApproval()
  const approve = useApprovePromotion()
  const reject = useRejectPromotion()
  const activate = useActivatePromotion()
  const pause = usePausePromotion()
  const resume = useResumePromotion()

  const [rejectDialogOpen, setRejectDialogOpen] = useState(false)
  const [rejectReason, setRejectReason] = useState('')

  const handleReject = async () => {
    await reject.mutateAsync({ id: promotion.id, reason: rejectReason })
    setRejectDialogOpen(false)
    setRejectReason('')
  }

  const isPending =
    submitForApproval.isPending ||
    approve.isPending ||
    reject.isPending ||
    activate.isPending ||
    pause.isPending ||
    resume.isPending ||
    isLoading

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" disabled={isPending}>
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={onEdit}>
            <Edit className="h-4 w-4 mr-2" />
            Edit
          </DropdownMenuItem>

          {promotion.status === 'draft' && (
            <DropdownMenuItem onClick={() => submitForApproval.mutate(promotion.id)}>
              <Send className="h-4 w-4 mr-2" />
              Submit for Approval
            </DropdownMenuItem>
          )}

          {promotion.status === 'pending_approval' && (
            <>
              <DropdownMenuItem onClick={() => approve.mutate(promotion.id)}>
                <CheckCircle className="h-4 w-4 mr-2" />
                Approve
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setRejectDialogOpen(true)}>
                <XCircle className="h-4 w-4 mr-2" />
                Reject
              </DropdownMenuItem>
            </>
          )}

          {promotion.status === 'approved' && (
            <DropdownMenuItem onClick={() => activate.mutate(promotion.id)}>
              <Play className="h-4 w-4 mr-2" />
              Activate
            </DropdownMenuItem>
          )}

          {promotion.status === 'active' && (
            <DropdownMenuItem onClick={() => pause.mutate(promotion.id)}>
              <Pause className="h-4 w-4 mr-2" />
              Pause
            </DropdownMenuItem>
          )}

          {promotion.status === 'paused' && (
            <DropdownMenuItem onClick={() => resume.mutate(promotion.id)}>
              <Play className="h-4 w-4 mr-2" />
              Resume
            </DropdownMenuItem>
          )}

          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onDelete} className="text-red-600">
            <Trash2 className="h-4 w-4 mr-2" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Promotion</DialogTitle>
            <DialogDescription>Please provide a reason for rejecting this promotion.</DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="Reason for rejection..."
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            rows={3}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleReject} disabled={!rejectReason.trim() || reject.isPending} variant="destructive">
              {reject.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function CreatePromotionDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const createPromotion = useCreatePromotion()

  const [formData, setFormData] = useState<Partial<CreatePromotionInput>>({
    name: '',
    description: '',
    offerDetails: {
      type: 'percentage_discount',
      value: 0,
      description: '',
      terms: '',
    },
    validFrom: new Date().toISOString().split('T')[0],
    validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
  })

  const handleSubmit = async () => {
    if (!formData.name || !formData.offerDetails) return

    await createPromotion.mutateAsync({
      name: formData.name,
      description: formData.description,
      offerDetails: formData.offerDetails,
      validFrom: new Date(formData.validFrom!).toISOString(),
      validUntil: new Date(formData.validUntil!).toISOString(),
    })

    onOpenChange(false)
    setFormData({
      name: '',
      description: '',
      offerDetails: {
        type: 'percentage_discount',
        value: 0,
        description: '',
        terms: '',
      },
      validFrom: new Date().toISOString().split('T')[0],
      validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Create Promotion</DialogTitle>
          <DialogDescription>Create a new promotional offer for your customers.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Promotion Name</Label>
            <Input
              placeholder="Summer Sale - 10% Off"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea
              placeholder="Brief description of the promotion..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={2}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Offer Type</Label>
              <Select
                value={formData.offerDetails?.type}
                onValueChange={(v) =>
                  setFormData({
                    ...formData,
                    offerDetails: { ...formData.offerDetails!, type: v as OfferType },
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(offerTypeLabels).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>{formData.offerDetails?.type === 'percentage_discount' ? 'Discount %' : 'Value (R)'}</Label>
              <Input
                type="number"
                placeholder="10"
                value={formData.offerDetails?.value || ''}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    offerDetails: { ...formData.offerDetails!, value: parseFloat(e.target.value) || 0 },
                  })
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Valid From</Label>
              <DatePicker
                value={formData.validFrom}
                onChange={(date) => setFormData({ ...formData, validFrom: date || '' })}
                placeholder="Select start date"
              />
            </div>

            <div className="space-y-2">
              <Label>Valid Until</Label>
              <DatePicker
                value={formData.validUntil}
                onChange={(date) => setFormData({ ...formData, validUntil: date || '' })}
                placeholder="Select end date"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Offer Details</Label>
            <Textarea
              placeholder="Detailed offer description shown to customers..."
              value={formData.offerDetails?.description}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  offerDetails: { ...formData.offerDetails!, description: e.target.value },
                })
              }
              rows={2}
            />
          </div>

          <div className="space-y-2">
            <Label>Terms & Conditions</Label>
            <Textarea
              placeholder="Legal terms and conditions..."
              value={formData.offerDetails?.terms}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  offerDetails: { ...formData.offerDetails!, terms: e.target.value },
                })
              }
              rows={2}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!formData.name || createPromotion.isPending}>
            {createPromotion.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            Create Promotion
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function PromotionCard({
  promotion,
  onEdit,
  onDelete,
}: {
  promotion: Promotion
  onEdit: () => void
  onDelete: () => void
}) {
  const TypeIcon = offerTypeIcons[promotion.type] || Tag
  const isExpired = isPast(new Date(promotion.validUntil))

  return (
    <Card className={cn(isExpired && 'opacity-60')}>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3">
            <div className={cn('p-2 rounded-lg', statusColors[promotion.status])}>
              <TypeIcon className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Badge className={cn('text-[10px]', statusColors[promotion.status])}>
                  {statusLabels[promotion.status]}
                </Badge>
                <Badge variant="outline" className="text-[10px]">
                  {offerTypeLabels[promotion.type]}
                </Badge>
              </div>
              <CardTitle>{promotion.name}</CardTitle>
              {promotion.description && (
                <CardDescription className="text-xs mt-0.5 line-clamp-1">{promotion.description}</CardDescription>
              )}
            </div>
          </div>
          <PromotionActions promotion={promotion} onEdit={onEdit} onDelete={onDelete} isLoading={false} />
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="bg-muted/50 rounded-lg p-2.5 mb-3">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-muted-foreground">Discount</span>
            <span className="font-medium">
              {promotion.discountPercent
                ? `${promotion.discountPercent}%`
                : promotion.discountValue
                  ? `R${promotion.discountValue.toLocaleString()}`
                  : '-'}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-muted-foreground">Redemptions</span>
            <span className="font-medium">
              {promotion.redemptionCount}
              {promotion.redemptionLimit && ` / ${promotion.redemptionLimit}`}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Valid</span>
            <span className="font-medium">
              {format(new Date(promotion.validFrom), 'MMM d')} - {format(new Date(promotion.validUntil), 'MMM d, yyyy')}
            </span>
          </div>
        </div>

        {promotion.sourceInsight && (
          <p className="text-[10px] text-muted-foreground mb-2">
            <span className="font-medium">Source:</span> {promotion.sourceInsight.title}
          </p>
        )}

        <div className="flex items-center justify-between text-[10px] text-muted-foreground">
          <span>Created {formatDistanceToNow(new Date(promotion.createdAt), { addSuffix: true })}</span>
          {promotion.creator && (
            <span>
              by {promotion.creator.firstName} {promotion.creator.lastName}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export default function PromotionsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const statusFilter = searchParams.get('status') as PromotionStatus | null
  const typeFilter = searchParams.get('type') as OfferType | null

  const { data, isLoading, refetch } = usePromotions({
    status: statusFilter || undefined,
    offerType: typeFilter || undefined,
    limit: 50,
  })

  const deletePromotion = useDeletePromotion()

  const handleDelete = async () => {
    if (!deleteId) return
    await deletePromotion.mutateAsync(deleteId)
    setDeleteId(null)
  }

  const updateFilter = (key: string, value: string | null) => {
    const newParams = new URLSearchParams(searchParams)
    if (value) {
      newParams.set(key, value)
    } else {
      newParams.delete(key)
    }
    setSearchParams(newParams)
  }

  const promotions = Array.isArray(data?.promotions) ? data.promotions : []
  const filteredPromotions = promotions.filter((promo) => {
    if (!search) return true
    const searchLower = search.toLowerCase()
    return promo.name.toLowerCase().includes(searchLower) || promo.description?.toLowerCase().includes(searchLower)
  })

  // Count by status for quick filters
  const statusCounts = promotions.reduce(
    (acc, promo) => {
      acc[promo.status] = (acc[promo.status] || 0) + 1
      return acc
    },
    {} as Record<PromotionStatus, number>
  )

  return (
    <PageContainer className="space-y-6">
      <PageTitle
        title="Promotions"
        description="Create and manage promotional offers"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-1.5">
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            <Button size="sm" onClick={() => setCreateDialogOpen(true)} className="gap-1.5">
              <Plus className="h-3.5 w-3.5" />
              Create Promotion
            </Button>
          </div>
        }
      />

      {/* Quick Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        <Card className="cursor-pointer hover:bg-muted/50" onClick={() => updateFilter('status', null)}>
          <CardContent className="pt-3 pb-3">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">All</p>
            <p className="text-xl font-bold">{data?.promotions?.length || 0}</p>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:bg-muted/50" onClick={() => updateFilter('status', 'active')}>
          <CardContent className="pt-3 pb-3">
            <p className="text-[10px] text-green-600 uppercase tracking-wide">Active</p>
            <p className="text-xl font-bold text-green-600">{statusCounts?.active || 0}</p>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:bg-muted/50" onClick={() => updateFilter('status', 'pending_approval')}>
          <CardContent className="pt-3 pb-3">
            <p className="text-[10px] text-yellow-600 uppercase tracking-wide">Pending</p>
            <p className="text-xl font-bold text-yellow-600">{statusCounts?.pending_approval || 0}</p>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:bg-muted/50" onClick={() => updateFilter('status', 'draft')}>
          <CardContent className="pt-3 pb-3">
            <p className="text-[10px] text-gray-600 uppercase tracking-wide">Drafts</p>
            <p className="text-xl font-bold">{statusCounts?.draft || 0}</p>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:bg-muted/50" onClick={() => updateFilter('status', 'paused')}>
          <CardContent className="pt-3 pb-3">
            <p className="text-[10px] text-orange-600 uppercase tracking-wide">Paused</p>
            <p className="text-xl font-bold text-orange-600">{statusCounts?.paused || 0}</p>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:bg-muted/50" onClick={() => updateFilter('status', 'expired')}>
          <CardContent className="pt-3 pb-3">
            <p className="text-[10px] text-gray-500 uppercase tracking-wide">Expired</p>
            <p className="text-xl font-bold text-gray-500">{statusCounts?.expired || 0}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search promotions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-8 text-xs"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="h-3.5 w-3.5 text-muted-foreground" />

          <Select value={statusFilter || 'all'} onValueChange={(v) => updateFilter('status', v === 'all' ? null : v)}>
            <SelectTrigger className="w-[140px] h-8 text-xs">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {Object.entries(statusLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={typeFilter || 'all'} onValueChange={(v) => updateFilter('type', v === 'all' ? null : v)}>
            <SelectTrigger className="w-[150px] h-8 text-xs">
              <SelectValue placeholder="Offer Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {Object.entries(offerTypeLabels).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Promotions Grid */}
      {isLoading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i}>
              <CardContent className="pt-6">
                <Skeleton className="h-32 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredPromotions?.length ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPromotions.map((promotion) => (
            <PromotionCard
              key={promotion.id}
              promotion={promotion}
              onEdit={() => {
                /* TODO: Edit dialog */
              }}
              onDelete={() => setDeleteId(promotion.id)}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-12 text-muted-foreground">
          <Tag className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p className="text-sm">No promotions found</p>
          <p className="text-xs mt-1">
            {statusFilter || typeFilter || search
              ? 'Try adjusting your filters'
              : 'Create your first promotion to get started'}
          </p>
          {!statusFilter && !typeFilter && !search && (
            <Button size="sm" className="mt-4" onClick={() => setCreateDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Create Promotion
            </Button>
          )}
        </div>
      )}

      <CreatePromotionDialog open={createDialogOpen} onOpenChange={setCreateDialogOpen} />

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Promotion</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this promotion? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deletePromotion.isPending}>
              {deletePromotion.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  )
}
