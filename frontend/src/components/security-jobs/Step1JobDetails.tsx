// Phase 8.3 — Step 1: Job Details.
//
// Compact, dense, Linear-style. Single column, tight spacing. No card chrome
// inside the dialog — the dialog itself is the card.

import { useState, useMemo } from 'react'
import { Check, ChevronsUpDown, Plus, Trash2, UserPlus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { DateTimePicker } from '@/components/ui/date-picker'
import { cn } from '@/lib/utils'
import { useContacts } from '@/hooks/api'
import type { Contact } from '@/types/api'
import type { ContractorRole } from '@/hooks/api/useSecurityJobs'
import type { SecurityJobForm } from './useSecurityJobForm'

const ROLE_OPTIONS: { value: ContractorRole; label: string }[] = [
  { value: 'armed_guard', label: 'Armed guard' },
  { value: 'unarmed_guard', label: 'Unarmed guard' },
  { value: 'close_protection', label: 'Close protection' },
  { value: 'tactical', label: 'Tactical operator' },
  { value: 'driver', label: 'Driver' },
  { value: 'escort', label: 'Escort vehicle operator' },
]

function ClientPicker({ form }: { form: SecurityJobForm }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [mode, setMode] = useState<'pick' | 'inline'>(form.inlineClient ? 'inline' : 'pick')

  const { data: contactsData } = useContacts(
    { contactType: 'client', search: search || undefined, limit: 25 },
    { enabled: mode === 'pick' }
  )
  const contacts = useMemo<Contact[]>(() => contactsData?.data ?? [], [contactsData?.data])

  // Render selected client name from cache if we have one
  const selectedContact = contacts.find((c) => c.id === form.clientContactId)
  const selectedLabel = selectedContact
    ? [selectedContact.firstName, selectedContact.lastName].filter(Boolean).join(' ') || selectedContact.email
    : null

  if (mode === 'inline') {
    const c = form.inlineClient ?? { firstName: '', lastName: '', email: '', phone: '' }
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label className="text-xs font-medium text-muted-foreground">New client</Label>
          <button
            type="button"
            onClick={() => {
              form.setInlineClient(null)
              setMode('pick')
            }}
            className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
          >
            <X className="h-3 w-3" /> pick existing
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Input
            value={c.firstName}
            onChange={(e) => form.setInlineClient({ ...c, firstName: e.target.value })}
            placeholder="First name *"
            className="h-8 text-sm"
          />
          <Input
            value={c.lastName}
            onChange={(e) => form.setInlineClient({ ...c, lastName: e.target.value })}
            placeholder="Last name"
            className="h-8 text-sm"
          />
          <Input
            type="email"
            value={c.email}
            onChange={(e) => form.setInlineClient({ ...c, email: e.target.value })}
            placeholder="Email"
            className="h-8 text-sm"
          />
          <Input
            value={c.phone}
            onChange={(e) => form.setInlineClient({ ...c, phone: e.target.value })}
            placeholder="Phone"
            className="h-8 text-sm"
          />
        </div>
        {form.step1Errors.client && <p className="text-xs text-destructive">{form.step1Errors.client}</p>}
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-xs font-medium text-muted-foreground">Client</Label>
        <button
          type="button"
          onClick={() => {
            form.setClientContactId(null)
            form.setInlineClient({ firstName: '', lastName: '', email: '', phone: '' })
            setMode('inline')
          }}
          className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
        >
          <UserPlus className="h-3 w-3" /> create new
        </button>
      </div>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="h-8 w-full justify-between px-3 text-sm font-normal"
          >
            <span className={cn(!selectedLabel && 'text-muted-foreground')}>
              {selectedLabel || 'Select a client…'}
            </span>
            <ChevronsUpDown className="h-3.5 w-3.5 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-0">
          <Command shouldFilter={false}>
            <CommandInput placeholder="Search clients…" value={search} onValueChange={setSearch} />
            <CommandList>
              <CommandEmpty>No clients found.</CommandEmpty>
              <CommandGroup>
                {contacts.map((c) => {
                  const label = [c.firstName, c.lastName].filter(Boolean).join(' ') || c.email || c.id
                  return (
                    <CommandItem
                      key={c.id}
                      value={c.id}
                      onSelect={() => {
                        form.setClientContactId(c.id)
                        form.setInlineClient(null)
                        setOpen(false)
                      }}
                      className="text-sm"
                    >
                      <Check
                        className={cn(
                          'mr-2 h-3.5 w-3.5',
                          c.id === form.clientContactId ? 'opacity-100' : 'opacity-0'
                        )}
                      />
                      <span className="truncate">{label}</span>
                      {c.email && (
                        <span className="ml-auto text-xs text-muted-foreground truncate">{c.email}</span>
                      )}
                    </CommandItem>
                  )
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {form.step1Errors.client && <p className="text-xs text-destructive">{form.step1Errors.client}</p>}
    </div>
  )
}

function PersonnelTable({ form }: { form: SecurityJobForm }) {
  const usedRoles = new Set(form.personnel.map((p) => p.role))
  const availableRoles = ROLE_OPTIONS.filter((r) => !usedRoles.has(r.value))

  const addRow = () => {
    if (availableRoles.length === 0) return
    form.setPersonnel([
      ...form.personnel,
      { role: availableRoles[0].value, count: 1, hoursOverride: null },
    ])
  }
  const removeRow = (idx: number) => {
    form.setPersonnel(form.personnel.filter((_, i) => i !== idx))
  }
  const updateRow = (idx: number, patch: Partial<(typeof form.personnel)[number]>) => {
    form.setPersonnel(form.personnel.map((p, i) => (i === idx ? { ...p, ...patch } : p)))
  }
  const toggleHoursOverride = (idx: number) => {
    const p = form.personnel[idx]
    updateRow(idx, { hoursOverride: p.hoursOverride === null ? form.hoursDerived ?? 12 : null })
  }

  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">Personnel</Label>
      <div className="rounded-md border divide-y">
        {form.personnel.map((p, idx) => (
          <div key={idx} className="flex items-center gap-2 px-2 py-1.5">
            <div className="flex-1">
              <Select value={p.role} onValueChange={(v) => updateRow(idx, { role: v as ContractorRole })}>
                <SelectTrigger className="h-7 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLE_OPTIONS.map((r) => (
                    <SelectItem
                      key={r.value}
                      value={r.value}
                      disabled={r.value !== p.role && usedRoles.has(r.value)}
                    >
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <span className="text-xs text-muted-foreground">×</span>
            <Input
              type="number"
              min={1}
              max={50}
              value={p.count}
              onChange={(e) => updateRow(idx, { count: Math.max(1, Number(e.target.value) || 1) })}
              className="h-7 w-16 text-sm"
            />
            <button
              type="button"
              onClick={() => toggleHoursOverride(idx)}
              title="Override billed hours for this role"
              className={cn(
                'text-xs px-1.5 py-0.5 rounded border',
                p.hoursOverride !== null
                  ? 'bg-accent border-accent-foreground/20'
                  : 'border-transparent text-muted-foreground hover:bg-muted'
              )}
            >
              {p.hoursOverride !== null ? `${p.hoursOverride}h` : 'adjust'}
            </button>
            {p.hoursOverride !== null && (
              <Input
                type="number"
                min={1}
                max={720}
                value={p.hoursOverride}
                onChange={(e) =>
                  updateRow(idx, { hoursOverride: Math.max(1, Number(e.target.value) || 1) })
                }
                className="h-7 w-16 text-sm"
              />
            )}
            <button
              type="button"
              onClick={() => removeRow(idx)}
              disabled={form.personnel.length === 1}
              className="text-muted-foreground hover:text-destructive disabled:opacity-30"
              title="Remove row"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={addRow}
        disabled={availableRoles.length === 0}
        className="h-7 text-xs"
      >
        <Plus className="h-3 w-3 mr-1" /> Add role
      </Button>
      {form.step1Errors.personnel && (
        <p className="text-xs text-destructive">{form.step1Errors.personnel}</p>
      )}
    </div>
  )
}

export function Step1JobDetails({ form }: { form: SecurityJobForm }) {
  return (
    <div className="space-y-4">
      <ClientPicker form={form} />

      <div className="space-y-1.5">
        <Label className="text-xs font-medium text-muted-foreground">Job title</Label>
        <Input
          value={form.title}
          onChange={(e) => form.setTitle(e.target.value)}
          placeholder="e.g. Acme Gala — 4× armed guard"
          className="h-8 text-sm"
        />
        {form.step1Errors.title && <p className="text-xs text-destructive">{form.step1Errors.title}</p>}
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-medium text-muted-foreground">Site / location</Label>
        <Input
          value={form.siteLocation}
          onChange={(e) => form.setSiteLocation(e.target.value)}
          placeholder="e.g. Sandton Convention Centre"
          className="h-8 text-sm"
        />
        {form.step1Errors.siteLocation && (
          <p className="text-xs text-destructive">{form.step1Errors.siteLocation}</p>
        )}
      </div>

      {/* Custom DateTimePicker (calendar + time) instead of <input type="datetime-local">
          — the native control has no picker on macOS Safari and silently rejects
          values that aren't already in YYYY-MM-DDTHH:mm format, which made the form
          unfillable for some users. DateTimePicker writes ISO strings directly. */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-muted-foreground">Start</Label>
          <DateTimePicker
            value={form.startAt || null}
            onChange={(iso) => form.setStartAt(iso ?? '')}
            placeholder="Pick start date + time"
            className="h-8 text-sm"
          />
          {form.step1Errors.startAt && <p className="text-xs text-destructive">{form.step1Errors.startAt}</p>}
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-muted-foreground">End</Label>
          <DateTimePicker
            value={form.endAt || null}
            onChange={(iso) => form.setEndAt(iso ?? '')}
            placeholder="Pick end date + time"
            className="h-8 text-sm"
          />
          {form.step1Errors.endAt && <p className="text-xs text-destructive">{form.step1Errors.endAt}</p>}
        </div>
      </div>

      <PersonnelTable form={form} />

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-muted-foreground">
            Estimated value <span className="text-muted-foreground/70">(ZAR, optional)</span>
          </Label>
          <Input
            type="number"
            min={0}
            value={form.estimatedValue}
            onChange={(e) => form.setEstimatedValue(e.target.value)}
            placeholder="Auto from rate card"
            className="h-8 text-sm"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-muted-foreground">
            Derived hours <span className="text-muted-foreground/70">(from date range)</span>
          </Label>
          <Input
            type="number"
            value={form.hoursDerived ?? ''}
            readOnly
            placeholder="—"
            className="h-8 text-sm bg-muted/50"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs font-medium text-muted-foreground">
          Notes <span className="text-muted-foreground/70">(optional)</span>
        </Label>
        <Textarea
          value={form.notes}
          onChange={(e) => form.setNotes(e.target.value)}
          rows={3}
          className="text-sm"
          placeholder="Operational notes, access info, special requirements…"
        />
      </div>
    </div>
  )
}
