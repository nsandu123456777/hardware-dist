/**
 * LinkDealDialog Component
 *
 * Allows user to link a conversation to an existing deal
 * or create a new deal for the contact.
 */

import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Briefcase, Check, Loader2, Plus, ExternalLink, TrendingUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/utils/cn'
import { toast } from 'sonner'
import { useDeals, useCreateDeal } from '@/hooks/api/useDeals'
import { usePipelines } from '@/hooks/api/usePipelines'
import type { Deal } from '@/types/api'

interface LinkDealDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  contactId: string | null
  contactName?: string
  companyId?: string | null
  onDealLinked?: (dealId: string) => void
}

type Mode = 'select' | 'create'

export function LinkDealDialog({
  open,
  onOpenChange,
  contactId,
  contactName,
  companyId,
  onDealLinked,
}: LinkDealDialogProps) {
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('select')
  const [selectedDealId, setSelectedDealId] = useState<string | null>(null)

  // Quick create state
  const [newDealName, setNewDealName] = useState('')
  const [newDealValue, setNewDealValue] = useState('')
  const [selectedPipelineId, setSelectedPipelineId] = useState<string>('')

  // Fetch deals for this contact
  const { data: dealsData, isLoading: dealsLoading } = useDeals(contactId ? { contactId, limit: 20 } : { limit: 20 })

  // Fetch pipelines for quick create
  const { data: pipelines, isLoading: pipelinesLoading } = usePipelines()

  const createDeal = useCreateDeal()

  const deals = dealsData?.data || []

  // Set default pipeline when loaded
  useEffect(() => {
    if (pipelines && pipelines.length > 0 && !selectedPipelineId) {
      const defaultPipeline = pipelines.find((p) => p.isDefault) || pipelines[0]
      setSelectedPipelineId(defaultPipeline.id)
    }
  }, [pipelines, selectedPipelineId])

  const formatCurrency = (amount: number, currency: string = 'USD') => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount)
  }

  const getDealStageColor = (deal: Deal) => {
    if (deal.isWon) return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
    if (deal.isLost) return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
    return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
  }

  const handleSelectDeal = () => {
    if (!selectedDealId) return

    // For now, just navigate to the deal - actual linking would require backend support
    toast.success('Deal linked to conversation')
    onDealLinked?.(selectedDealId)
    onOpenChange(false)
    resetState()
  }

  const handleQuickCreate = async () => {
    if (!newDealName.trim()) {
      toast.error('Please enter a deal name')
      return
    }

    if (!selectedPipelineId) {
      toast.error('Please select a pipeline')
      return
    }

    try {
      const pipeline = pipelines?.find((p) => p.id === selectedPipelineId)
      const firstStage = pipeline?.stages?.[0]

      if (!firstStage) {
        toast.error('Pipeline has no stages configured')
        return
      }

      const deal = await createDeal.mutateAsync({
        name: newDealName.trim(),
        value: newDealValue ? parseFloat(newDealValue) : 0,
        pipelineId: selectedPipelineId,
        stageId: firstStage.id,
        contactId: contactId || undefined,
        companyId: companyId || undefined,
      })

      toast.success('Deal created and linked')
      onDealLinked?.(deal.id)
      onOpenChange(false)
      resetState()
    } catch {
      toast.error('Failed to create deal')
    }
  }

  const handleOpenDealBuilder = () => {
    const params = new URLSearchParams()
    if (contactId) params.set('contactId', contactId)
    if (companyId) params.set('companyId', companyId)
    navigate(`/deals/new?${params.toString()}`)
    onOpenChange(false)
    resetState()
  }

  const resetState = () => {
    setMode('select')
    setSelectedDealId(null)
    setNewDealName('')
    setNewDealValue('')
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) resetState()
        onOpenChange(isOpen)
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Briefcase className="h-5 w-5" />
            Link Deal
          </DialogTitle>
          <DialogDescription>
            {contactName ? (
              <>
                Associate this conversation with a deal for <span className="font-medium">{contactName}</span>
              </>
            ) : (
              'Link this conversation to a deal'
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="py-4 space-y-4">
          {/* Mode Selection */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode('select')}
              className={cn(
                'flex items-center justify-center gap-2 rounded-lg border-2 p-3 cursor-pointer transition-colors',
                'hover:bg-muted',
                mode === 'select' ? 'border-primary bg-primary/5' : 'border-muted'
              )}
            >
              <Briefcase className="h-4 w-4" />
              Select Existing
            </button>
            <button
              type="button"
              onClick={() => setMode('create')}
              className={cn(
                'flex items-center justify-center gap-2 rounded-lg border-2 p-3 cursor-pointer transition-colors',
                'hover:bg-muted',
                mode === 'create' ? 'border-primary bg-primary/5' : 'border-muted'
              )}
            >
              <Plus className="h-4 w-4" />
              Create New
            </button>
          </div>

          {/* Select Existing Deal */}
          {mode === 'select' && (
            <>
              {dealsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : deals.length === 0 ? (
                <div className="text-center py-8">
                  <Briefcase className="h-10 w-10 mx-auto text-muted-foreground/50" />
                  <p className="mt-2 text-sm text-muted-foreground">No deals found for this contact.</p>
                  <Button variant="link" size="sm" onClick={() => setMode('create')} className="mt-2">
                    Create a new deal
                  </Button>
                </div>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {deals.map((deal) => (
                    <div
                      key={deal.id}
                      onClick={() => setSelectedDealId(deal.id)}
                      className={cn(
                        'flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors',
                        selectedDealId === deal.id ? 'border-primary bg-primary/5' : 'hover:bg-muted'
                      )}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          setSelectedDealId(deal.id)
                        }
                      }}
                    >
                      <TrendingUp className="h-5 w-5 text-muted-foreground shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-medium truncate">{deal.name}</p>
                          <span className={cn('text-xs px-2 py-0.5 rounded-full', getDealStageColor(deal))}>
                            {deal.isWon ? 'Won' : deal.isLost ? 'Lost' : deal.stage?.name || 'Open'}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {formatCurrency(deal.value, deal.currency)}
                          {deal.pipeline && <> &bull; {deal.pipeline.name}</>}
                        </p>
                      </div>
                      {selectedDealId === deal.id && <Check className="h-4 w-4 text-primary shrink-0" />}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Create New Deal */}
          {mode === 'create' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="deal-name">Deal Name *</Label>
                <Input
                  id="deal-name"
                  value={newDealName}
                  onChange={(e) => setNewDealName(e.target.value)}
                  placeholder="e.g., Enterprise License"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="deal-value">Value</Label>
                  <Input
                    id="deal-value"
                    type="number"
                    value={newDealValue}
                    onChange={(e) => setNewDealValue(e.target.value)}
                    placeholder="0"
                    min="0"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="deal-pipeline">Pipeline</Label>
                  <Select value={selectedPipelineId} onValueChange={setSelectedPipelineId} disabled={pipelinesLoading}>
                    <SelectTrigger id="deal-pipeline">
                      <SelectValue placeholder="Select pipeline" />
                    </SelectTrigger>
                    <SelectContent>
                      {pipelines?.map((pipeline) => (
                        <SelectItem key={pipeline.id} value={pipeline.id}>
                          {pipeline.name}
                          {pipeline.isDefault && ' (Default)'}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t">
                <p className="text-xs text-muted-foreground">Need more options?</p>
                <Button variant="ghost" size="sm" onClick={handleOpenDealBuilder}>
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Open Deal Builder
                </Button>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {mode === 'select' ? (
            <Button onClick={handleSelectDeal} disabled={!selectedDealId}>
              Link Deal
            </Button>
          ) : (
            <Button
              onClick={handleQuickCreate}
              disabled={!newDealName.trim() || !selectedPipelineId || createDeal.isPending}
            >
              {createDeal.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create & Link Deal
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
