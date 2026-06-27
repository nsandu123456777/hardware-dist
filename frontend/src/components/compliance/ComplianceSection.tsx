import { useState } from 'react'
import { Pencil, Loader2, ShieldCheck } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { COMPLIANCE_STYLE, statusFromDays, formatExpiry, daysLabel } from '@/lib/compliance'

export interface ComplianceRow {
  key: string
  label: string
  expiryAt: string | null
}

const daysUntil = (iso: string | null): number | null => {
  if (!iso) return null
  return Math.ceil((new Date(iso).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
}

function toDateInput(iso: string | null): string {
  if (!iso) return ''
  return new Date(iso).toISOString().slice(0, 10)
}

export function ComplianceSection({
  rows,
  onSave,
  saving,
}: {
  rows: ComplianceRow[]
  onSave: (key: string, iso: string | null) => void
  saving?: boolean
}) {
  const [editRow, setEditRow] = useState<ComplianceRow | null>(null)
  const [editValue, setEditValue] = useState('')

  // worst status first
  const sev: Record<string, number> = { expired: 4, action: 3, watch: 2, ok: 1, none: 0 }
  const sorted = [...rows].sort((a, b) => sev[statusFromDays(daysUntil(b.expiryAt))] - sev[statusFromDays(daysUntil(a.expiryAt))])

  const openEdit = (row: ComplianceRow) => {
    setEditRow(row)
    setEditValue(toDateInput(row.expiryAt))
  }
  const save = () => {
    if (!editRow) return
    onSave(editRow.key, editValue ? new Date(editValue).toISOString() : null)
    setEditRow(null)
  }

  return (
    <section className="rounded-lg border bg-card p-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <ShieldCheck className="h-4 w-4" />
        Compliance
      </h3>
      <div className="divide-y">
        {sorted.map((row) => {
          const days = daysUntil(row.expiryAt)
          const status = statusFromDays(days)
          const style = COMPLIANCE_STYLE[status]
          return (
            <div key={row.key} className="flex items-center gap-3 py-2 text-sm">
              <span className={`h-2 w-2 shrink-0 rounded-full ${style.dot}`} />
              <span className="w-40 shrink-0 font-medium">{row.label}</span>
              <span className="text-muted-foreground">{formatExpiry(row.expiryAt)}</span>
              <span className={`ml-auto tabular-nums ${style.text}`}>{daysLabel(days)}</span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${style.bg} ${style.text}`}>{style.label}</span>
              <button onClick={() => openEdit(row)} className="text-muted-foreground hover:text-foreground" aria-label={`Edit ${row.label}`}>
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
          )
        })}
      </div>

      <Dialog open={!!editRow} onOpenChange={(o) => !o && setEditRow(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Update {editRow?.label} expiry</DialogTitle>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label>Expiry date</Label>
            <Input type="date" value={editValue} onChange={(e) => setEditValue(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditRow(null)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
