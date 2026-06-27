// Phase 8.3 — shared state + validation for the 3-step job form.

import { useCallback, useMemo, useState } from 'react'
import type { ContractorRole, CreateJobInput } from '@/hooks/api/useSecurityJobs'

export type Step = 1 | 2 | 3

export interface PersonnelRow {
  role: ContractorRole
  count: number
  hoursOverride: number | null
}

export interface InlineClient {
  firstName: string
  lastName: string
  email: string
  phone: string
}

export interface SlotAssignment {
  contractorId: string | null
  overrideReason: string
}

/** Generate stable slot keys from personnel rows. Same role+count always
 * yields the same set of keys so we can preserve state across step
 * back-and-forth without re-keying. */
function slotKey(role: ContractorRole, slotIndex: number) {
  return `${role}::${slotIndex}`
}

export function useSecurityJobForm() {
  const [step, setStep] = useState<Step>(1)

  // Step 1
  const [clientContactId, setClientContactId] = useState<string | null>(null)
  const [inlineClient, setInlineClient] = useState<InlineClient | null>(null)
  const [title, setTitle] = useState('')
  const [siteLocation, setSiteLocation] = useState('')
  // ISO-8601 UTC strings. The DateTimePicker writes ISO directly, so we no
  // longer need a datetime-local→ISO conversion. Empty string means "unset".
  const [startAt, setStartAt] = useState('')
  const [endAt, setEndAt] = useState('')
  const [personnel, setPersonnel] = useState<PersonnelRow[]>([
    { role: 'armed_guard', count: 1, hoursOverride: null },
  ])
  const [estimatedValue, setEstimatedValue] = useState('') // ZAR string, parsed on submit
  const [notes, setNotes] = useState('')

  // Step 2
  const [overrideMode, setOverrideMode] = useState(false)
  const [slots, setSlots] = useState<Record<string, SlotAssignment>>({})

  // ----- Derived ---------------------------------------------------------

  // startAt/endAt already hold ISO strings; expose null-or-valid versions so
  // downstream code (validation, pricing preview, payload builder) doesn't
  // have to repeat the empty-string guard.
  const startAtIso = useMemo(() => {
    if (!startAt) return null
    const d = new Date(startAt)
    return Number.isNaN(d.getTime()) ? null : d.toISOString()
  }, [startAt])
  const endAtIso = useMemo(() => {
    if (!endAt) return null
    const d = new Date(endAt)
    return Number.isNaN(d.getTime()) ? null : d.toISOString()
  }, [endAt])

  const hoursDerived = useMemo(() => {
    if (!startAtIso || !endAtIso) return null
    const ms = new Date(endAtIso).getTime() - new Date(startAtIso).getTime()
    if (ms <= 0) return null
    return Math.max(1, Math.ceil(ms / (60 * 60 * 1000)))
  }, [startAtIso, endAtIso])

  const totalSlots = useMemo(
    () => personnel.reduce((sum, p) => sum + Math.max(0, p.count), 0),
    [personnel]
  )

  const filledSlots = useMemo(() => {
    return personnel.reduce((sum, p) => {
      const filled = Array.from({ length: p.count }).filter(
        (_, i) => !!slots[slotKey(p.role, i)]?.contractorId
      ).length
      return sum + filled
    }, 0)
  }, [personnel, slots])

  // ----- Validation ------------------------------------------------------

  const step1Errors = useMemo(() => {
    const errors: Record<string, string> = {}
    if (!clientContactId && !inlineClient) errors.client = 'Client is required'
    if (inlineClient && !inlineClient.firstName.trim()) errors.client = 'Client name is required'
    if (!title.trim()) errors.title = 'Job title is required'
    if (!siteLocation.trim()) errors.siteLocation = 'Site / location is required'
    if (!startAtIso) errors.startAt = 'Start date is required'
    if (!endAtIso) errors.endAt = 'End date is required'
    if (startAtIso && endAtIso && new Date(endAtIso) <= new Date(startAtIso)) {
      errors.endAt = 'End must be after start'
    }
    if (personnel.length === 0 || !personnel.some((p) => p.count > 0)) {
      errors.personnel = 'At least one personnel row with count > 0 is required'
    }
    // Validate per-row: roles must be unique (one row per role) and counts > 0
    const seenRoles = new Set<string>()
    for (const p of personnel) {
      if (p.count < 1) errors.personnel = 'Each role must have a count of 1 or more'
      if (seenRoles.has(p.role)) errors.personnel = `Duplicate role: ${p.role}`
      seenRoles.add(p.role)
    }
    return errors
  }, [clientContactId, inlineClient, title, siteLocation, startAtIso, endAtIso, personnel])

  const step1Valid = Object.keys(step1Errors).length === 0

  const step2Errors = useMemo(() => {
    const errors: Record<string, string> = {}
    // Per-slot: when overrideMode is on AND a contractor is picked AND the
    // slot is flagged as conflicting, the reason must be filled. We don't
    // know conflict state in this hook — the Step 2 component handles that.
    return errors
  }, [])

  // ----- Mutators --------------------------------------------------------

  const goNext = useCallback(() => {
    if (step === 1 && step1Valid) setStep(2)
    else if (step === 2) setStep(3)
  }, [step, step1Valid])

  const goBack = useCallback(() => {
    if (step === 2) setStep(1)
    else if (step === 3) setStep(2)
  }, [step])

  const setSlot = useCallback((role: ContractorRole, slotIndex: number, value: Partial<SlotAssignment>) => {
    setSlots((prev) => {
      const key = slotKey(role, slotIndex)
      const cur = prev[key] ?? { contractorId: null, overrideReason: '' }
      return { ...prev, [key]: { ...cur, ...value } }
    })
  }, [])

  const clearSlot = useCallback((role: ContractorRole, slotIndex: number) => {
    setSlots((prev) => {
      const next = { ...prev }
      delete next[slotKey(role, slotIndex)]
      return next
    })
  }, [])

  // ----- Build payload ---------------------------------------------------

  const buildPayload = useCallback((): CreateJobInput | null => {
    if (!step1Valid || !startAtIso || !endAtIso) return null

    const assignments = [] as CreateJobInput['assignments']
    for (const p of personnel) {
      for (let i = 0; i < p.count; i++) {
        const slot = slots[slotKey(p.role, i)]
        if (slot?.contractorId) {
          assignments.push({
            role: p.role,
            slotIndex: i,
            contractorId: slot.contractorId,
            ...(slot.overrideReason && slot.overrideReason.trim()
              ? { overrideReason: slot.overrideReason.trim() }
              : {}),
          })
        }
      }
    }

    const parsedValue = estimatedValue.trim() ? Number(estimatedValue) : null

    const inlineClientPayload =
      !clientContactId && inlineClient && inlineClient.firstName.trim()
        ? {
            firstName: inlineClient.firstName.trim(),
            lastName: inlineClient.lastName.trim() || null,
            email: inlineClient.email.trim() || null,
            phone: inlineClient.phone.trim() || null,
          }
        : undefined

    return {
      ...(clientContactId ? { clientContactId } : {}),
      ...(inlineClientPayload ? { inlineClient: inlineClientPayload } : {}),
      title: title.trim(),
      siteLocation: siteLocation.trim(),
      startAt: startAtIso,
      endAt: endAtIso,
      personnel: personnel.map((p) => ({ role: p.role, count: p.count })),
      hoursOverride: personnel.some((p) => p.hoursOverride && p.hoursOverride > 0)
        ? personnel.map((p) => (p.hoursOverride && p.hoursOverride > 0 ? p.hoursOverride : null))
        : undefined,
      ...(parsedValue !== null && Number.isFinite(parsedValue) ? { estimatedValue: parsedValue } : {}),
      notes: notes.trim() || null,
      assignments,
    }
  }, [
    step1Valid,
    startAtIso,
    endAtIso,
    clientContactId,
    inlineClient,
    title,
    siteLocation,
    personnel,
    slots,
    estimatedValue,
    notes,
  ])

  return {
    step,
    setStep,
    goNext,
    goBack,

    // Step 1 state
    clientContactId,
    setClientContactId,
    inlineClient,
    setInlineClient,
    title,
    setTitle,
    siteLocation,
    setSiteLocation,
    startAt,
    setStartAt,
    endAt,
    setEndAt,
    personnel,
    setPersonnel,
    estimatedValue,
    setEstimatedValue,
    notes,
    setNotes,

    // Step 2 state
    overrideMode,
    setOverrideMode,
    slots,
    setSlot,
    clearSlot,

    // Derived
    startAtIso,
    endAtIso,
    hoursDerived,
    totalSlots,
    filledSlots,
    step1Errors,
    step1Valid,
    step2Errors,

    slotKey,
    buildPayload,
  }
}

export type SecurityJobForm = ReturnType<typeof useSecurityJobForm>
