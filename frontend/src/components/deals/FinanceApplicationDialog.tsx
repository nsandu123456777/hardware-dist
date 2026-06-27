import { useState, useEffect } from 'react'
import { Loader2, Send, Check, X, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-errors'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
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
import { Switch } from '@/components/ui/switch'
import {
  useFinanceApplication,
  useCreateFinanceApplication,
  useUpdateFinanceApplication,
  useUpdateFinanceApplicationStatus,
  useDeleteFinanceApplication,
  useFinanceProviders,
} from '@/hooks/api/useFinanceApplications'
import type {
  FinanceType,
  FinanceApplicationStatus,
  CreateFinanceApplicationInput,
  UpdateFinanceApplicationInput,
} from '@/types/finance-application'
import { FINANCE_TYPE_LABELS, FINANCE_STATUS_LABELS, LOAN_TERMS } from '@/types/finance-application'

interface FinanceApplicationDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  dealId: string
  applicationId: string | null
  vehiclePrice: number
}

type FormData = Omit<CreateFinanceApplicationInput, 'dealId'>

const initialFormData: FormData = {
  financeType: 'INSTALMENT',
  provider: '',
  vehiclePrice: 0,
  depositAmount: undefined,
  depositPercent: undefined,
  loanTermMonths: 60,
  interestRate: undefined,
  balloonPercent: undefined,
  balloonAmount: undefined,
  monthlyPayment: undefined,
  totalRepayment: undefined,
  notes: undefined,
}

export function FinanceApplicationDialog({
  open,
  onOpenChange,
  dealId,
  applicationId,
  vehiclePrice,
}: FinanceApplicationDialogProps) {
  const [formData, setFormData] = useState<FormData>({
    ...initialFormData,
    vehiclePrice,
  })
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)

  // Fetch existing application if editing
  const { data: existingApplication, isLoading: loadingExisting } = useFinanceApplication(applicationId || undefined)

  // Fetch providers list
  const { data: providers } = useFinanceProviders()

  // Mutations
  const createMutation = useCreateFinanceApplication()
  const updateMutation = useUpdateFinanceApplication()
  const statusMutation = useUpdateFinanceApplicationStatus()
  const deleteMutation = useDeleteFinanceApplication()

  const isEditing = !!applicationId
  const isLoading = loadingExisting || createMutation.isPending || updateMutation.isPending
  const currentStatus = existingApplication?.status
  const canEdit = !currentStatus || !['SELECTED', 'CANCELLED'].includes(currentStatus)
  const canSubmit = currentStatus === 'DRAFT'
  const canApprove = currentStatus === 'SUBMITTED'
  const canSelect = currentStatus === 'APPROVED'
  const canDelete = currentStatus && !['SELECTED'].includes(currentStatus)

  // Populate form when editing
  useEffect(() => {
    if (existingApplication) {
      setFormData({
        financeType: existingApplication.financeType,
        provider: existingApplication.provider,
        applicationRef: existingApplication.applicationRef || undefined,
        vehiclePrice: existingApplication.vehiclePrice,
        depositAmount: existingApplication.depositAmount || undefined,
        depositPercent: existingApplication.depositPercent || undefined,
        loanTermMonths: existingApplication.loanTermMonths || undefined,
        interestRate: existingApplication.interestRate || undefined,
        balloonPercent: existingApplication.balloonPercent || undefined,
        balloonAmount: existingApplication.balloonAmount || undefined,
        monthlyPayment: existingApplication.monthlyPayment || undefined,
        totalRepayment: existingApplication.totalRepayment || undefined,
        gfvMileageLimit: existingApplication.gfvMileageLimit || undefined,
        rtoIncludesInsurance: existingApplication.rtoIncludesInsurance || undefined,
        rtoIncludesTracker: existingApplication.rtoIncludesTracker || undefined,
        rtoBuyoutAmount: existingApplication.rtoBuyoutAmount || undefined,
        notes: existingApplication.notes || undefined,
      })
    } else {
      setFormData({ ...initialFormData, vehiclePrice })
    }
  }, [existingApplication, vehiclePrice])

  // Calculate deposit amount when percent changes
  const handleDepositPercentChange = (percent: number | undefined) => {
    const amount = percent ? (formData.vehiclePrice * percent) / 100 : undefined
    setFormData({ ...formData, depositPercent: percent, depositAmount: amount })
  }

  // Calculate balloon amount when percent changes
  const handleBalloonPercentChange = (percent: number | undefined) => {
    const amount = percent ? (formData.vehiclePrice * percent) / 100 : undefined
    setFormData({ ...formData, balloonPercent: percent, balloonAmount: amount })
  }

  const handleSubmit = async () => {
    if (!formData.provider) {
      toast.error('Please select a finance provider')
      return
    }

    if (formData.financeType !== 'CASH' && !formData.loanTermMonths) {
      toast.error('Please select a loan term')
      return
    }

    try {
      if (isEditing && applicationId) {
        await updateMutation.mutateAsync({
          id: applicationId,
          data: formData as UpdateFinanceApplicationInput,
        })
        toast.success('Finance application updated')
      } else {
        await createMutation.mutateAsync({
          ...formData,
          dealId,
        } as CreateFinanceApplicationInput)
        toast.success('Finance application created')
      }
      onOpenChange(false)
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to save finance application'))
    }
  }

  const handleStatusChange = async (newStatus: FinanceApplicationStatus) => {
    if (!applicationId) return

    try {
      await statusMutation.mutateAsync({
        id: applicationId,
        data: {
          status: newStatus,
          interestRate: formData.interestRate,
          monthlyPayment: formData.monthlyPayment,
          totalRepayment: formData.totalRepayment,
        },
      })
      toast.success(`Application ${FINANCE_STATUS_LABELS[newStatus].toLowerCase()}`)
      onOpenChange(false)
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to update status'))
    }
  }

  const handleDelete = async () => {
    if (!applicationId) return

    try {
      await deleteMutation.mutateAsync({ id: applicationId, dealId })
      toast.success('Finance application deleted')
      setDeleteConfirmOpen(false)
      onOpenChange(false)
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to delete'))
    }
  }

  const showBalloonFields = ['BALLOON', 'GFV'].includes(formData.financeType)
  const showGFVFields = formData.financeType === 'GFV'
  const showRTOFields = formData.financeType === 'RENT_TO_OWN'
  const showLoanFields = formData.financeType !== 'CASH'

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle>{isEditing ? 'Edit Finance Application' : 'New Finance Application'}</DialogTitle>
              {currentStatus && (
                <Badge variant={currentStatus === 'APPROVED' ? 'default' : 'secondary'}>
                  {FINANCE_STATUS_LABELS[currentStatus]}
                </Badge>
              )}
            </div>
          </DialogHeader>

          {loadingExisting ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-4 py-4">
              {/* Finance Type */}
              <div className="space-y-2">
                <Label>Finance Type</Label>
                <Select
                  value={formData.financeType}
                  onValueChange={(value: FinanceType) => setFormData({ ...formData, financeType: value })}
                  disabled={!canEdit}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(FINANCE_TYPE_LABELS).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Provider */}
              <div className="space-y-2">
                <Label>Finance Provider *</Label>
                <Select
                  value={formData.provider}
                  onValueChange={(value) => setFormData({ ...formData, provider: value })}
                  disabled={!canEdit}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select provider" />
                  </SelectTrigger>
                  <SelectContent>
                    {(providers || []).map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Application Reference */}
              <div className="space-y-2">
                <Label>Application Reference</Label>
                <Input
                  placeholder="Bank reference number"
                  value={formData.applicationRef || ''}
                  onChange={(e) => setFormData({ ...formData, applicationRef: e.target.value || undefined })}
                  disabled={!canEdit}
                />
              </div>

              <Separator />

              {/* Vehicle Price */}
              <div className="space-y-2">
                <Label>Vehicle Price</Label>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">R</span>
                  <Input
                    type="number"
                    value={formData.vehiclePrice}
                    onChange={(e) => setFormData({ ...formData, vehiclePrice: parseFloat(e.target.value) || 0 })}
                    disabled={!canEdit}
                  />
                </div>
              </div>

              {/* Deposit */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Deposit %</Label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    placeholder="0"
                    value={formData.depositPercent || ''}
                    onChange={(e) =>
                      handleDepositPercentChange(e.target.value ? parseFloat(e.target.value) : undefined)
                    }
                    disabled={!canEdit}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Deposit Amount</Label>
                  <Input
                    type="number"
                    min={0}
                    placeholder="0"
                    value={formData.depositAmount || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        depositAmount: e.target.value ? parseFloat(e.target.value) : undefined,
                      })
                    }
                    disabled={!canEdit}
                  />
                </div>
              </div>

              {/* Loan Fields */}
              {showLoanFields && (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Loan Term (months)</Label>
                      <Select
                        value={formData.loanTermMonths?.toString() || ''}
                        onValueChange={(value) => setFormData({ ...formData, loanTermMonths: parseInt(value) })}
                        disabled={!canEdit}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select term" />
                        </SelectTrigger>
                        <SelectContent>
                          {LOAN_TERMS.map((term) => (
                            <SelectItem key={term} value={term.toString()}>
                              {term} months ({Math.round(term / 12)} years)
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Interest Rate %</Label>
                      <Input
                        type="number"
                        step="0.25"
                        min={0}
                        max={100}
                        placeholder="e.g., 11.75"
                        value={formData.interestRate || ''}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            interestRate: e.target.value ? parseFloat(e.target.value) : undefined,
                          })
                        }
                        disabled={!canEdit}
                      />
                    </div>
                  </div>

                  {/* Balloon/Residual */}
                  {showBalloonFields && (
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Balloon/Residual %</Label>
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          placeholder="e.g., 30"
                          value={formData.balloonPercent || ''}
                          onChange={(e) =>
                            handleBalloonPercentChange(e.target.value ? parseFloat(e.target.value) : undefined)
                          }
                          disabled={!canEdit}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Balloon Amount</Label>
                        <Input
                          type="number"
                          min={0}
                          value={formData.balloonAmount || ''}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              balloonAmount: e.target.value ? parseFloat(e.target.value) : undefined,
                            })
                          }
                          disabled
                        />
                      </div>
                    </div>
                  )}

                  {/* GFV Fields */}
                  {showGFVFields && (
                    <div className="space-y-2">
                      <Label>GFV Mileage Limit (km)</Label>
                      <Input
                        type="number"
                        placeholder="e.g., 20000"
                        value={formData.gfvMileageLimit || ''}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            gfvMileageLimit: e.target.value ? parseInt(e.target.value) : undefined,
                          })
                        }
                        disabled={!canEdit}
                      />
                      <p className="text-xs text-muted-foreground">Annual mileage limit for GFV guarantee</p>
                    </div>
                  )}

                  {/* RTO Fields */}
                  {showRTOFields && (
                    <>
                      <div className="flex items-center justify-between">
                        <Label>Includes Insurance</Label>
                        <Switch
                          checked={formData.rtoIncludesInsurance || false}
                          onCheckedChange={(checked) => setFormData({ ...formData, rtoIncludesInsurance: checked })}
                          disabled={!canEdit}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <Label>Includes Tracker</Label>
                        <Switch
                          checked={formData.rtoIncludesTracker || false}
                          onCheckedChange={(checked) => setFormData({ ...formData, rtoIncludesTracker: checked })}
                          disabled={!canEdit}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Buyout Amount</Label>
                        <Input
                          type="number"
                          min={0}
                          value={formData.rtoBuyoutAmount || ''}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              rtoBuyoutAmount: e.target.value ? parseFloat(e.target.value) : undefined,
                            })
                          }
                          disabled={!canEdit}
                        />
                      </div>
                    </>
                  )}

                  <Separator />

                  {/* Quoted Values */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Monthly Payment</Label>
                      <Input
                        type="number"
                        min={0}
                        placeholder="From bank quote"
                        value={formData.monthlyPayment || ''}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            monthlyPayment: e.target.value ? parseFloat(e.target.value) : undefined,
                          })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Total Repayment</Label>
                      <Input
                        type="number"
                        min={0}
                        placeholder="Total amount"
                        value={formData.totalRepayment || ''}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            totalRepayment: e.target.value ? parseFloat(e.target.value) : undefined,
                          })
                        }
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Notes */}
              <div className="space-y-2">
                <Label>Notes</Label>
                <Textarea
                  placeholder="Internal notes..."
                  value={formData.notes || ''}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value || undefined })}
                  rows={2}
                />
              </div>

              {/* Decline Reason (if declined) */}
              {existingApplication?.declineReason && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                  <p className="text-sm font-medium text-red-700 dark:text-red-400">Decline Reason</p>
                  <p className="text-sm text-red-600 dark:text-red-400">{existingApplication.declineReason}</p>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="flex-col sm:flex-row gap-2">
            {/* Left side actions */}
            <div className="flex gap-2 mr-auto">
              {canDelete && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDeleteConfirmOpen(true)}
                  disabled={deleteMutation.isPending}
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  Delete
                </Button>
              )}
            </div>

            {/* Right side actions */}
            <div className="flex gap-2">
              {canSubmit && (
                <Button
                  variant="outline"
                  onClick={() => handleStatusChange('SUBMITTED')}
                  disabled={statusMutation.isPending}
                >
                  <Send className="h-4 w-4 mr-1" />
                  Submit
                </Button>
              )}

              {canApprove && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => handleStatusChange('DECLINED')}
                    disabled={statusMutation.isPending}
                  >
                    <X className="h-4 w-4 mr-1" />
                    Decline
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleStatusChange('APPROVED')}
                    disabled={statusMutation.isPending}
                  >
                    <Check className="h-4 w-4 mr-1" />
                    Approve
                  </Button>
                </>
              )}

              {canSelect && (
                <Button onClick={() => handleStatusChange('SELECTED')} disabled={statusMutation.isPending}>
                  <Check className="h-4 w-4 mr-1" />
                  Select This Quote
                </Button>
              )}

              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>

              {canEdit && (
                <Button onClick={handleSubmit} disabled={isLoading}>
                  {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  {isEditing ? 'Update' : 'Create'}
                </Button>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Finance Application</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this finance application? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
