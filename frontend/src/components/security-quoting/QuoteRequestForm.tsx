import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { CONTRACTOR_ROLE_LABELS, type ContractorRoleValue } from '@/types/assignment'
import type { QuoteRequest, UpdateQuoteRequestInput } from '@/types/quoteRequest'

const ROLES: ContractorRoleValue[] = [
  'armed_guard',
  'unarmed_guard',
  'close_protection',
  'tactical',
  'driver',
  'escort',
]

// Radix Select rejects empty-string values — use this sentinel for the "no
// role yet" choice (the parser may return null when it can't map confidently).
const NO_ROLE = '__no_role__'

function toLocalInputValue(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function fromLocalInputValue(v: string): string | null {
  if (!v) return null
  const d = new Date(v)
  if (Number.isNaN(d.getTime())) return null
  return d.toISOString()
}

interface QuoteRequestFormProps {
  initial: QuoteRequest
  submitting?: boolean
  submitLabel?: string
  onSubmit: (data: UpdateQuoteRequestInput) => void
  onCancel?: () => void
}

export function QuoteRequestForm({
  initial,
  submitting,
  submitLabel = 'Save changes',
  onSubmit,
  onCancel,
}: QuoteRequestFormProps) {
  const [clientName, setClientName] = useState(initial.clientName ?? '')
  const [clientEmail, setClientEmail] = useState(initial.clientEmail ?? '')
  const [clientPhone, setClientPhone] = useState(initial.clientPhone ?? '')
  const [personnelCount, setPersonnelCount] = useState<string>(
    initial.personnelCount?.toString() ?? ''
  )
  const [roleType, setRoleType] = useState<ContractorRoleValue | null>(initial.roleType)
  const [hours, setHours] = useState<string>(initial.hours?.toString() ?? '')
  const [startDate, setStartDate] = useState(toLocalInputValue(initial.startDate))
  const [endDate, setEndDate] = useState(toLocalInputValue(initial.endDate))
  const [location, setLocation] = useState(initial.location ?? '')
  const [notes, setNotes] = useState(initial.notes ?? '')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit({
      clientName: clientName.trim() || null,
      clientEmail: clientEmail.trim() || null,
      clientPhone: clientPhone.trim() || null,
      personnelCount: personnelCount ? Number.parseInt(personnelCount, 10) : null,
      roleType,
      hours: hours ? Number.parseInt(hours, 10) : null,
      startDate: fromLocalInputValue(startDate),
      endDate: fromLocalInputValue(endDate),
      location: location.trim() || null,
      notes: notes.trim() || null,
    })
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Client</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="clientName">Name / Company</Label>
            <Input id="clientName" value={clientName} onChange={(e) => setClientName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="clientEmail">Email</Label>
            <Input
              id="clientEmail"
              type="email"
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="clientPhone">Phone</Label>
            <Input id="clientPhone" value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} />
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Request</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="personnelCount">Personnel</Label>
            <Input
              id="personnelCount"
              type="number"
              min={1}
              value={personnelCount}
              onChange={(e) => setPersonnelCount(e.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Role</Label>
            <Select
              value={roleType ?? NO_ROLE}
              onValueChange={(v) => setRoleType(v === NO_ROLE ? null : (v as ContractorRoleValue))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_ROLE}>— Not specified</SelectItem>
                {ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {CONTRACTOR_ROLE_LABELS[r]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="hours">Hours (per shift)</Label>
            <Input
              id="hours"
              type="number"
              min={1}
              value={hours}
              onChange={(e) => setHours(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="startDate">Start</Label>
            <Input
              id="startDate"
              type="datetime-local"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="endDate">End</Label>
            <Input
              id="endDate"
              type="datetime-local"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-3">
            <Label htmlFor="location">Location</Label>
            <Input id="location" value={location} onChange={(e) => setLocation(e.target.value)} />
          </div>
          <div className="space-y-1.5 sm:col-span-3">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
      </section>

      <div className="flex items-center justify-end gap-2 pt-2">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Saving…' : submitLabel}
        </Button>
      </div>
    </form>
  )
}
