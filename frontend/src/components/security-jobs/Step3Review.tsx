// Phase 8.3 — Step 3: Review & Confirm.
//
// Read-only summary. Pricing is computed client-side using the same logic
// the backend will run on submit (personnel × derived hours × rate). The
// backend recomputes authoritatively, so this is a preview only — but the
// numbers should match exactly when nothing surprising happens.

import { useMemo } from 'react'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { useContacts, useContractors } from '@/hooks/api'
import type { Contact } from '@/types/api'
import type { Contractor } from '@/types/contractor'
import type { ContractorRole } from '@/hooks/api/useSecurityJobs'
import type { SecurityJobForm } from './useSecurityJobForm'

const ROLE_LABELS: Record<ContractorRole, string> = {
  armed_guard: 'Armed guard',
  unarmed_guard: 'Unarmed guard',
  close_protection: 'Close protection officer',
  tactical: 'Tactical operator',
  driver: 'Driver (CPO-qualified)',
  escort: 'Escort vehicle operator',
}

// Mirror of backend rate-card.config.ts. Kept inline rather than imported
// from backend/ to preserve the frontend/backend split. Update both files
// together if the rate card changes.
const RATE_CARD = {
  vatRatePercent: 15,
  roles: {
    armed_guard: { hourlyRate: 250, minimumShiftHours: 12 },
    unarmed_guard: { hourlyRate: 150, minimumShiftHours: 12 },
    close_protection: { hourlyRate: 650, minimumShiftHours: 8 },
    tactical: { hourlyRate: 850, minimumShiftHours: 12 },
    driver: { hourlyRate: 450, minimumShiftHours: 8 },
    escort: { hourlyRate: 550, minimumShiftHours: 8 },
  },
} as const

function zar(n: number): string {
  return `R${n.toLocaleString('en-ZA', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
}

function formatRange(startIso: string | null, endIso: string | null): string {
  if (!startIso || !endIso) return '—'
  const fmt = (iso: string) =>
    new Date(iso).toLocaleString('en-ZA', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
  return `${fmt(startIso)} → ${fmt(endIso)}`
}

export function Step3Review({ form }: { form: SecurityJobForm }) {
  // Resolve client display name (existing → cache, inline → state)
  const { data: contactsData } = useContacts(
    { contactType: 'client', limit: 25 },
    { enabled: !!form.clientContactId }
  )
  const clientContact = useMemo<Contact | undefined>(
    () => contactsData?.data?.find((c) => c.id === form.clientContactId),
    [contactsData?.data, form.clientContactId]
  )
  const clientName = form.inlineClient
    ? [form.inlineClient.firstName, form.inlineClient.lastName].filter(Boolean).join(' ')
    : clientContact
      ? [clientContact.firstName, clientContact.lastName].filter(Boolean).join(' ')
      : '—'

  // Map contractor names for assigned slots
  const { data: contractorsData } = useContractors({ active: true, limit: 100 })
  const contractorsById = useMemo(() => {
    const m = new Map<string, Contractor>()
    for (const c of contractorsData?.data ?? []) m.set(c.id, c)
    return m
  }, [contractorsData?.data])

  // Pricing — same algorithm as backend rate-card.service.ts. No surcharges
  // applied here for the preview (Sunday/holiday); backend will fold those in
  // on submit and the response can be compared.
  const pricing = useMemo(() => {
    const lineItems: { description: string; quantity: number; unitPrice: number; subtotal: number }[] = []
    let subtotal = 0
    form.personnel.forEach((p, idx) => {
      const role = RATE_CARD.roles[p.role]
      const derivedHours = form.hoursDerived ?? role.minimumShiftHours
      const requested = form.personnel[idx].hoursOverride ?? derivedHours
      const billedHours = Math.max(requested, role.minimumShiftHours)
      const unitPrice = role.hourlyRate * billedHours
      const lineSubtotal = unitPrice * p.count
      subtotal += lineSubtotal
      lineItems.push({
        description: `${ROLE_LABELS[p.role]}${p.count > 1 ? ` × ${p.count}` : ''} — ${billedHours}h shift @ R${role.hourlyRate}/h`,
        quantity: p.count,
        unitPrice,
        subtotal: lineSubtotal,
      })
    })
    const vat = (subtotal * RATE_CARD.vatRatePercent) / 100
    return {
      lineItems,
      subtotal: Math.round(subtotal * 100) / 100,
      vat: Math.round(vat * 100) / 100,
      total: Math.round((subtotal + vat) * 100) / 100,
    }
  }, [form.personnel, form.hoursDerived])

  const explicitValue = form.estimatedValue.trim() ? Number(form.estimatedValue) : null
  const dealValue =
    explicitValue !== null && Number.isFinite(explicitValue) ? explicitValue : pricing.subtotal

  return (
    <div className="space-y-4">
      <section className="space-y-2">
        <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Job</Label>
        <div className="rounded-md border divide-y text-sm">
          <Row label="Client" value={clientName || '—'} />
          <Row label="Title" value={form.title} />
          <Row label="Site" value={form.siteLocation} />
          <Row label="Window" value={formatRange(form.startAtIso, form.endAtIso)} />
          {form.hoursDerived !== null && (
            <Row label="Derived hours" value={`${form.hoursDerived}h`} />
          )}
          {form.notes.trim() && <Row label="Notes" value={form.notes} multiline />}
        </div>
      </section>

      <section className="space-y-2">
        <div className="flex items-baseline justify-between">
          <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Personnel
          </Label>
          <span className="text-xs text-muted-foreground">
            {form.filledSlots} of {form.totalSlots} filled
          </span>
        </div>
        <div className="rounded-md border divide-y text-sm">
          {form.personnel.map((p) => {
            const slotInfo = Array.from({ length: p.count }).map((_, i) => {
              const slot = form.slots[form.slotKey(p.role, i)]
              if (!slot?.contractorId) return { name: 'Unassigned', isOverride: false }
              const c = contractorsById.get(slot.contractorId)
              const name = c ? `${c.firstName} ${c.lastName}`.trim() : 'Unknown contractor'
              return { name, isOverride: !!slot.overrideReason.trim() }
            })
            return (
              <div key={p.role} className="px-3 py-2 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-medium">
                    {ROLE_LABELS[p.role]} × {p.count}
                  </span>
                </div>
                <ul className="space-y-0.5 text-xs">
                  {slotInfo.map((s, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <span className="text-muted-foreground w-16 shrink-0">Slot {i + 1}</span>
                      <span className={s.name === 'Unassigned' ? 'text-muted-foreground' : ''}>{s.name}</span>
                      {s.isOverride && (
                        <Badge variant="outline" className="h-4 px-1 text-[10px] border-amber-500 text-amber-700 dark:text-amber-400">
                          double-booked
                        </Badge>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </section>

      <section className="space-y-2">
        <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
          Estimated cost <span className="text-muted-foreground/70 normal-case">(client preview — server recomputes)</span>
        </Label>
        <div className="rounded-md border divide-y text-sm">
          {pricing.lineItems.map((li, i) => (
            <div key={i} className="flex items-start justify-between px-3 py-2 gap-3">
              <span className="text-xs leading-relaxed">{li.description}</span>
              <span className="tabular-nums font-medium">{zar(li.subtotal)}</span>
            </div>
          ))}
          <div className="flex items-center justify-between px-3 py-1.5 text-xs">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="tabular-nums">{zar(pricing.subtotal)}</span>
          </div>
          <div className="flex items-center justify-between px-3 py-1.5 text-xs">
            <span className="text-muted-foreground">VAT ({RATE_CARD.vatRatePercent}%)</span>
            <span className="tabular-nums">{zar(pricing.vat)}</span>
          </div>
          <div className="flex items-center justify-between px-3 py-2 font-medium">
            <span>Total</span>
            <span className="tabular-nums">{zar(pricing.total)}</span>
          </div>
        </div>
        {explicitValue !== null && Number.isFinite(explicitValue) && explicitValue !== pricing.subtotal && (
          <p className="text-xs text-muted-foreground">
            Operator-entered estimated value: {zar(explicitValue)} (overrides rate-card subtotal of{' '}
            {zar(pricing.subtotal)})
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          Deal value will be saved as <span className="font-medium tabular-nums">{zar(dealValue)}</span>
        </p>
      </section>
    </div>
  )
}

function Row({ label, value, multiline = false }: { label: string; value: string; multiline?: boolean }) {
  return (
    <div className={`flex ${multiline ? 'flex-col' : 'items-center justify-between'} gap-2 px-3 py-2`}>
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className={`text-sm ${multiline ? 'whitespace-pre-wrap' : 'text-right'}`}>{value || '—'}</span>
    </div>
  )
}
