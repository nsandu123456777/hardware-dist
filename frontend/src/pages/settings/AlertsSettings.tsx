import { useState } from 'react'
import { Plus, Trash2, Loader2, Play } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import {
  useAlertRules,
  useCreateAlertRule,
  useUpdateAlertRule,
  useDeleteAlertRule,
  useEvaluateAlerts,
} from '@/hooks/api'
import type { AlertTriggerType } from '@/types/alert'
import { TRIGGER_LABELS } from '@/types/alert'

const TRIGGERS = Object.keys(TRIGGER_LABELS) as AlertTriggerType[]

export default function AlertsSettings() {
  useDocumentTitle('Alert rules')
  const { data: rules, isLoading } = useAlertRules()
  const update = useUpdateAlertRule()
  const remove = useDeleteAlertRule()
  const evaluate = useEvaluateAlerts()
  const [addOpen, setAddOpen] = useState(false)

  return (
    <PageContainer className="space-y-6">
      <PageTitle
        title="Alert rules"
        description="Configure which time-sensitive events create notifications"
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => evaluate.mutate()} disabled={evaluate.isPending}>
              {evaluate.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Play className="mr-2 h-4 w-4" />}
              Run now
            </Button>
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add rule
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Name</th>
                <th className="px-4 py-2.5 font-medium">Trigger</th>
                <th className="px-4 py-2.5 font-medium">Threshold</th>
                <th className="px-4 py-2.5 font-medium">Channels</th>
                <th className="px-4 py-2.5 font-medium">Enabled</th>
                <th className="px-4 py-2.5"></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(rules ?? []).map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-medium">{r.name}</td>
                  <td className="px-4 py-3 text-muted-foreground">{TRIGGER_LABELS[r.triggerType]}</td>
                  <td className="px-4 py-3 tabular-nums text-muted-foreground">
                    {r.triggerThresholdDays !== null ? `${r.triggerThresholdDays}d` : '—'}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{r.channels.join(', ') || '—'}</td>
                  <td className="px-4 py-3">
                    <Switch
                      checked={r.enabled}
                      onCheckedChange={(v) => update.mutate({ id: r.id, data: { enabled: v } })}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                      onClick={() => remove.mutate(r.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </td>
                </tr>
              ))}
              {(rules ?? []).length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                    No alert rules yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <AddRuleDialog open={addOpen} onOpenChange={setAddOpen} />
    </PageContainer>
  )
}

function AddRuleDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const create = useCreateAlertRule()
  const [name, setName] = useState('')
  const [triggerType, setTriggerType] = useState<AlertTriggerType>('expiry_30d')
  const [days, setDays] = useState('30')
  const [emailChannel, setEmailChannel] = useState(true)

  const submit = () => {
    if (!name.trim()) return
    create.mutate(
      {
        name: name.trim(),
        triggerType,
        triggerThresholdDays: days ? Number(days) : null,
        channels: emailChannel ? ['email', 'in_app'] : ['in_app'],
      },
      {
        onSuccess: () => {
          setName('')
          onOpenChange(false)
        },
      }
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add alert rule</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Medical expiring within 30 days" />
          </div>
          <div className="space-y-1.5">
            <Label>Trigger</Label>
            <select
              value={triggerType}
              onChange={(e) => setTriggerType(e.target.value as AlertTriggerType)}
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
            >
              {TRIGGERS.map((t) => (
                <option key={t} value={t}>
                  {TRIGGER_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Threshold (days)</Label>
            <Input type="number" value={days} onChange={(e) => setDays(e.target.value)} />
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={emailChannel} onCheckedChange={setEmailChannel} />
            <span className="text-sm">Also send email (logged only in demo)</span>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={!name.trim() || create.isPending}>
            {create.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Add rule
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
