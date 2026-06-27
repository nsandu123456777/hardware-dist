import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Inbox, Mail, Wand2 } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { CommandHeader } from '@/components/command/CommandKit'
import { TableSkeleton } from '@/components/ui/table-skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useQuoteRequests } from '@/hooks/api/useQuoteRequests'
import { QuoteRequestStatusBadge } from '@/components/security-quoting/QuoteRequestStatusBadge'
import { CONTRACTOR_ROLE_LABELS } from '@/types/assignment'
import type { QuoteRequest, QuoteRequestListParams, QuoteRequestStatusValue } from '@/types/quoteRequest'

const STATUS_FILTERS: { value: QuoteRequestStatusValue | '__all__'; label: string }[] = [
  { value: '__all__', label: 'All' },
  { value: 'parsed', label: 'Parsed by AI' },
  { value: 'reviewed', label: 'Reviewed' },
  { value: 'quoted', label: 'Quoted' },
  { value: 'rejected', label: 'Rejected' },
]

function formatDate(d: string) {
  return new Date(d).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function summariseRequest(qr: QuoteRequest): string {
  if (!qr.personnelCount && !qr.roleType) return 'Unparsed details'
  const role = qr.roleType ? CONTRACTOR_ROLE_LABELS[qr.roleType] : 'role TBC'
  const count = qr.personnelCount ? `${qr.personnelCount} ×` : '?'
  return `${count} ${role}`
}

export default function QuoteRequestsList() {
  const [params, setParams] = useState<QuoteRequestListParams>({
    page: 1,
    limit: 50,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  })

  const { data, isLoading } = useQuoteRequests(params)
  const requests = data?.data ?? []
  const total = data?.pagination?.total ?? 0

  const statusCounts = useMemo(() => {
    const out: Record<QuoteRequestStatusValue, number> = { parsed: 0, reviewed: 0, quoted: 0, rejected: 0 }
    for (const qr of requests) out[qr.status] = (out[qr.status] ?? 0) + 1
    return out
  }, [requests])

  return (
    <PageContainer className="space-y-4">
      <CommandHeader
        title="Quote requests"
        subtitle={`${total} total · AI-parsed inbound enquiries awaiting human review`}
        icon={Inbox}
        status={{ label: 'Inbox', tone: 'emerald' }}
      >
        <Button asChild variant="outline" size="sm">
          <Link to="/security/quote-requests/test-parser">
            <Wand2 className="mr-1.5 h-3.5 w-3.5" /> Test parser
          </Link>
        </Button>
      </CommandHeader>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card px-4 py-3 text-xs">
        <span className="text-muted-foreground">Status</span>
        <Select
          value={params.status ?? '__all__'}
          onValueChange={(v) =>
            setParams({ ...params, status: v === '__all__' ? undefined : (v as QuoteRequestStatusValue), page: 1 })
          }
        >
          <SelectTrigger className="h-8 w-44 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_FILTERS.map((f) => (
              <SelectItem key={f.value} value={f.value}>
                {f.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="ml-auto flex items-center gap-3 text-muted-foreground">
          <span>Parsed: {statusCounts.parsed}</span>
          <span>Reviewed: {statusCounts.reviewed}</span>
          <span>Quoted: {statusCounts.quoted}</span>
          <span>Rejected: {statusCounts.rejected}</span>
        </div>
      </div>

      {isLoading ? (
        // Table-shaped skeleton (6 cols) keeps the page steady while rows load.
        <TableSkeleton rows={8} columns={6} />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No quote requests yet"
          description={
            params.status
              ? 'No requests in this status. Clear the filter or paste a sample message in the parser.'
              : 'Inbound enquiries parsed by the AI will appear here. Try the test parser to seed one.'
          }
          action={{
            label: 'Open test parser',
            onClick: () => (window.location.href = '/security/quote-requests/test-parser'),
          }}
        />
      ) : (
        <div className="overflow-hidden rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-3 py-2 font-medium">Client</th>
                <th className="px-3 py-2 font-medium">Request</th>
                <th className="px-3 py-2 font-medium">When</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Source</th>
                <th className="px-3 py-2 font-medium">Parsed</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {requests.map((qr) => (
                <tr key={qr.id} className="transition-colors hover:bg-accent/30">
                  <td className="px-3 py-2.5">
                    <Link to={`/security/quote-requests/${qr.id}`} className="font-medium hover:underline">
                      {qr.clientName ?? 'Unknown client'}
                    </Link>
                    {qr.clientEmail && (
                      <div className="text-xs text-muted-foreground">{qr.clientEmail}</div>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <div>{summariseRequest(qr)}</div>
                    {qr.location && <div className="text-xs text-muted-foreground">{qr.location}</div>}
                  </td>
                  <td className="px-3 py-2.5 text-xs">
                    {qr.startDate ? (
                      <span className="tabular-nums">{formatDate(qr.startDate)}</span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                    {qr.hours && <span className="ml-1 text-muted-foreground">· {qr.hours}h</span>}
                  </td>
                  <td className="px-3 py-2.5">
                    <QuoteRequestStatusBadge status={qr.status} />
                  </td>
                  <td className="px-3 py-2.5 text-xs">
                    {qr.conversationId ? (
                      <Link to={`/inbox?conversationId=${qr.conversationId}`} className="inline-flex items-center gap-1 text-muted-foreground hover:underline">
                        <Mail className="h-3 w-3" /> inbox
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">paste</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-xs tabular-nums">
                    <div className="text-muted-foreground">{formatDate(qr.createdAt)}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PageContainer>
  )
}
