// Select date confirm dialog — Phase R.5.
//
// Confirming triggers 7 emails (one to the range, one per candidate) and
// flips every member to 'assessment_booked', so we require an explicit
// confirm action.

import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-errors'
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
import { useSelectDate } from '@/hooks/api/useAssessmentGroups'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  groupId: string
  groupNumber: number
  rangeName: string | null
  date: string
  memberCount: number
}

function fmtDate(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString('en-ZA', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })
}

export function SelectDateDialog({ open, onOpenChange, groupId, groupNumber, rangeName, date, memberCount }: Props) {
  const mutation = useSelectDate()

  const confirm = async () => {
    try {
      await mutation.mutateAsync({ id: groupId, selectedDate: date })
      toast.success(`Group #${groupNumber} confirmed for ${fmtDate(date)}`)
      onOpenChange(false)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to confirm date'))
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Confirm {fmtDate(date)}?</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3 text-left">
              <p>Confirming this date will:</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>
                  Send the booking confirmation email to{' '}
                  <span className="font-medium text-foreground">{rangeName ?? 'the assigned range'}</span>.
                </li>
                <li>
                  Send the assessment-scheduled email to{' '}
                  <span className="font-medium text-foreground">{memberCount} candidates</span>.
                </li>
                <li>
                  Move Group #{groupNumber} to <span className="font-medium text-foreground">confirmed</span> status.
                </li>
              </ul>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={confirm} disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            Confirm and send emails
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
