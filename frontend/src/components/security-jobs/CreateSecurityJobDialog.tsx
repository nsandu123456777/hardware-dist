// Phase 8.3 — Multi-step "Create Job" dialog.
//
// Replaces the old isSecurity-mode CreateDealDialog. The shell holds the step
// indicator, the active step body, and the footer; per-step bodies own their
// own validation. Submit fires POST /v1/security/jobs and routes to the new
// deal detail page on the Assignments tab.

import { useState, useMemo, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useCreateSecurityJob } from '@/hooks/api'
import { getApiErrorMessage } from '@/lib/api-errors'
import { useSecurityJobForm, type Step } from './useSecurityJobForm'
import { Step1JobDetails } from './Step1JobDetails'
import { Step2Staffing } from './Step2Staffing'
import { Step3Review } from './Step3Review'

interface CreateSecurityJobDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const STEPS: { id: Step; label: string }[] = [
  { id: 1, label: 'Job details' },
  { id: 2, label: 'Staffing' },
  { id: 3, label: 'Review' },
]

function StepIndicator({ current }: { current: Step }) {
  return (
    <div className="flex items-center gap-2">
      {STEPS.map((s, idx) => {
        const isActive = s.id === current
        const isDone = s.id < current
        return (
          <div key={s.id} className="flex items-center gap-2">
            <div
              className={cn(
                'flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-medium',
                isActive && 'bg-primary text-primary-foreground',
                isDone && 'bg-primary/20 text-primary',
                !isActive && !isDone && 'bg-muted text-muted-foreground'
              )}
            >
              {s.id}
            </div>
            <span
              className={cn(
                'text-xs',
                isActive ? 'font-medium text-foreground' : 'text-muted-foreground'
              )}
            >
              {s.label}
            </span>
            {idx < STEPS.length - 1 && <span className="text-muted-foreground/40">·</span>}
          </div>
        )
      })}
    </div>
  )
}

export function CreateSecurityJobDialog({ open, onOpenChange }: CreateSecurityJobDialogProps) {
  const navigate = useNavigate()
  const form = useSecurityJobForm()
  const createJob = useCreateSecurityJob()
  const [submitting, setSubmitting] = useState(false)

  const isSubmittable = useMemo(() => form.step1Valid, [form.step1Valid])

  const handleSubmit = useCallback(async () => {
    const payload = form.buildPayload()
    if (!payload) {
      toast.error('Form is incomplete. Go back to step 1 and fill required fields.')
      return
    }
    setSubmitting(true)
    try {
      const result = await createJob.mutateAsync(payload)
      toast.success(
        result.slotsFilled === result.slotsRequired
          ? `Job created and staffed — ${result.stageName}`
          : `Job created — ${result.slotsRequired - result.slotsFilled} slot(s) unassigned, at ${result.stageName}`
      )
      onOpenChange(false)
      navigate(`/security/jobs/${result.dealId}?tab=assignments`)
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to create job'))
    } finally {
      setSubmitting(false)
    }
  }, [createJob, form, navigate, onOpenChange])

  // Close handler — confirm if data has been entered? Keep it simple for v1.
  const handleOpenChange = (next: boolean) => {
    if (!next && submitting) return
    onOpenChange(next)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader className="space-y-3 pb-2">
          <DialogTitle className="text-base">Create job</DialogTitle>
          <StepIndicator current={form.step} />
        </DialogHeader>

        <div className="py-2">
          {form.step === 1 && <Step1JobDetails form={form} />}
          {form.step === 2 && <Step2Staffing form={form} />}
          {form.step === 3 && <Step3Review form={form} />}
        </div>

        <footer className="flex items-center justify-between border-t pt-3 -mb-2">
          <div className="text-xs text-muted-foreground">
            {form.totalSlots > 0 && (
              <>
                {form.filledSlots} of {form.totalSlots} slots filled
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            {form.step > 1 && (
              <Button variant="ghost" size="sm" onClick={form.goBack} disabled={submitting}>
                Back
              </Button>
            )}
            {form.step < 3 && (
              <Button size="sm" onClick={form.goNext} disabled={!form.step1Valid && form.step === 1}>
                Next
              </Button>
            )}
            {form.step === 3 && (
              <Button size="sm" onClick={handleSubmit} disabled={submitting || !isSubmittable}>
                {submitting && <Loader2 className="h-3 w-3 mr-1 animate-spin" />}
                Create job
              </Button>
            )}
          </div>
        </footer>
      </DialogContent>
    </Dialog>
  )
}
