import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import type { Contractor, CreateContractorInput, PsiraGrade } from '@/types/contractor'

const PSIRA_GRADES: PsiraGrade[] = ['A', 'B', 'C', 'D', 'E']

interface ContractorFormProps {
  initial?: Contractor
  branches: { id: string; name: string }[]
  submitting?: boolean
  submitLabel?: string
  onSubmit: (data: CreateContractorInput) => void
  onCancel?: () => void
}

// Sentinel used by Radix Select for the "no PSIRA grade" choice — can't pass
// an empty string as a SelectItem value.
const NO_GRADE = '__no_grade__'

export function ContractorForm({
  initial,
  branches,
  submitting,
  submitLabel = 'Save',
  onSubmit,
  onCancel,
}: ContractorFormProps) {
  const [firstName, setFirstName] = useState(initial?.firstName ?? '')
  const [lastName, setLastName] = useState(initial?.lastName ?? '')
  const [email, setEmail] = useState(initial?.email ?? '')
  const [phone, setPhone] = useState(initial?.phone ?? '')
  const [mobile, setMobile] = useState(initial?.mobile ?? '')
  const [primaryBranchId, setPrimaryBranchId] = useState(initial?.primaryBranchId ?? branches[0]?.id ?? '')
  const [psiraGrade, setPsiraGrade] = useState<PsiraGrade | null>(initial?.psiraGrade ?? null)
  const [psiraNumber, setPsiraNumber] = useState(initial?.psiraNumber ?? '')
  const [firearmCompetent, setFirearmCompetent] = useState(initial?.firearmCompetent ?? false)
  const [firstAidCertified, setFirstAidCertified] = useState(initial?.firstAidCertified ?? false)
  const [defensiveDriving, setDefensiveDriving] = useState(initial?.defensiveDriving ?? false)
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [active, setActive] = useState(initial?.active ?? true)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim() || null,
      phone: phone.trim() || null,
      mobile: mobile.trim() || null,
      primaryBranchId: primaryBranchId || null,
      psiraGrade,
      psiraNumber: psiraNumber.trim() || null,
      firearmCompetent,
      firstAidCertified,
      defensiveDriving,
      notes: notes.trim() || null,
      active,
    })
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Identity</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="firstName">First name</Label>
            <Input id="firstName" required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lastName">Last name</Label>
            <Input id="lastName" required value={lastName} onChange={(e) => setLastName(e.target.value)} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+27 11 ..." />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mobile">Mobile</Label>
            <Input id="mobile" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="+27 82 ..." />
          </div>
          {branches.length > 0 && (
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Primary site</Label>
              <Select value={primaryBranchId} onValueChange={setPrimaryBranchId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a site" />
                </SelectTrigger>
                <SelectContent>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Certifications</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>PSIRA grade</Label>
            <Select
              value={psiraGrade ?? NO_GRADE}
              onValueChange={(v) => setPsiraGrade(v === NO_GRADE ? null : (v as PsiraGrade))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_GRADE}>— Not registered</SelectItem>
                {PSIRA_GRADES.map((g) => (
                  <SelectItem key={g} value={g}>
                    Grade {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="psiraNumber">PSIRA number</Label>
            <Input id="psiraNumber" value={psiraNumber} onChange={(e) => setPsiraNumber(e.target.value)} />
          </div>
        </div>
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={firearmCompetent}
              onCheckedChange={(v) => setFirearmCompetent(v === true)}
            />
            <span>Firearm competent</span>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={firstAidCertified}
              onCheckedChange={(v) => setFirstAidCertified(v === true)}
            />
            <span>First aid certified</span>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={defensiveDriving}
              onCheckedChange={(v) => setDefensiveDriving(v === true)}
            />
            <span>Defensive driving</span>
          </label>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Status</h3>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={active} onCheckedChange={(v) => setActive(v === true)} />
          <span>Active (on roster)</span>
        </label>
        <div className="space-y-1.5">
          <Label htmlFor="notes">Notes</Label>
          <Textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={4}
            placeholder="Shift preferences, current assignment, training notes..."
          />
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
