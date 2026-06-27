import { useState } from 'react'
import { Wand2 } from 'lucide-react'
import { toast } from 'sonner'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useParseEmail } from '@/hooks/api/useQuoteRequests'
import { CONTRACTOR_ROLE_LABELS } from '@/types/assignment'
import { cn } from '@/utils/cn'

const SAMPLE =
  'Hi NSA, this is Lindiwe at Sandton Mall (lindiwe.mahlangu@sandtonmall.co.za, 011-555-0123). We need 4 armed guards for our flagship store this Saturday 23 May, 12-hour shift starting 08:00. Please quote.'

// Inline parser sandbox used during the demo + sales conversations. Lives at
// /security/quote-requests/test-parser. Paste an arbitrary message, see the
// structured fields Claude extracts. Successful parses persist as
// QuoteRequest rows (status='parsed') so Nick can navigate to the detail
// page immediately.
export function TestParserPanel() {
  const [text, setText] = useState(SAMPLE)
  const parse = useParseEmail()
  const navigate = useNavigate()

  const submit = () => {
    parse.mutate(
      { text },
      {
        onSuccess: (qr) => {
          const summary = qr.roleType
            ? `${qr.personnelCount ?? '?'} × ${CONTRACTOR_ROLE_LABELS[qr.roleType]}`
            : 'No role mapped'
          toast.success(`Parsed: ${summary} · ${qr.location ?? 'no location'} (${Math.round((qr.aiConfidence ?? 0) * 100)}% confidence)`)
        },
        onError: (err) => {
          const message =
            err && typeof err === 'object' && 'response' in err
              ? ((err as { response?: { data?: { message?: string } } }).response?.data?.message ??
                'Parse failed')
              : 'Parse failed'
          toast.error(message)
        },
      }
    )
  }

  const result = parse.data

  return (
    <div className="space-y-4">
      <div className="rounded-lg border bg-card p-4">
        <h3 className="mb-2 text-sm font-semibold">Test parser</h3>
        <p className="mb-3 text-xs text-muted-foreground">
          Paste any inbound enquiry text. Claude maps it to the structured quote-request schema and
          writes a row in <code className="font-mono text-[11px]">parsed</code> status — the same
          path the inbox &quot;Parse for Quote&quot; button takes.
        </p>
        <div className="space-y-2">
          <Label htmlFor="parser-text">Inbound text</Label>
          <Textarea
            id="parser-text"
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste an email or chat message…"
          />
        </div>
        <div className="mt-3 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => setText(SAMPLE)} disabled={parse.isPending}>
            Reset to sample
          </Button>
          <Button onClick={submit} disabled={!text.trim() || parse.isPending}>
            <Wand2 className="mr-1.5 h-4 w-4" />
            {parse.isPending ? 'Parsing…' : 'Parse'}
          </Button>
        </div>
      </div>

      {result && (
        <div className="space-y-3 rounded-lg border bg-card p-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold">Result</h4>
            <Button size="sm" variant="outline" onClick={() => navigate(`/security/quote-requests/${result.id}`)}>
              Open detail page →
            </Button>
          </div>
          <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            <FieldRow label="Client" value={result.clientName} />
            <FieldRow label="Email" value={result.clientEmail} />
            <FieldRow label="Phone" value={result.clientPhone} />
            <FieldRow
              label="Role"
              value={result.roleType ? CONTRACTOR_ROLE_LABELS[result.roleType] : null}
            />
            <FieldRow label="Personnel" value={result.personnelCount?.toString() ?? null} />
            <FieldRow label="Hours per shift" value={result.hours?.toString() ?? null} />
            <FieldRow
              label="Start"
              value={result.startDate ? new Date(result.startDate).toLocaleString('en-GB') : null}
            />
            <FieldRow
              label="End"
              value={result.endDate ? new Date(result.endDate).toLocaleString('en-GB') : null}
            />
            <FieldRow label="Location" value={result.location} />
            <FieldRow
              label="Confidence"
              value={result.aiConfidence !== null ? `${Math.round(result.aiConfidence * 100)}%` : null}
            />
          </dl>
          {result.notes && (
            <div className="rounded border-l-2 border-muted px-3 py-2 text-xs text-muted-foreground">
              <span className="font-semibold">Notes:</span> {result.notes}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function FieldRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex items-start gap-2">
      <dt className="w-28 shrink-0 text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className={cn('flex-1 truncate text-sm', value ? '' : 'text-muted-foreground/60')}>
        {value ?? '— not extracted —'}
      </dd>
    </div>
  )
}
