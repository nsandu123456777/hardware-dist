// Parse Candidate drawer — Phase R.4.
//
// Opens from the inbox header on a recruitment-workflow conversation. Two
// states:
//   1. PRE-PARSE: shows PDF attachments + a hint about cacheKey if one is
//      configured on the conversation. Operator confirms with "Parse".
//   2. POST-PARSE: shows a summary card (name, email, checklist verdict +
//      score) with two CTAs — "Go to candidate" or "Close".
//
// Cache-key behavior: for the demo we accept an explicit `cacheKey` on the
// drawer (passed through to the backend so the parser short-circuits to the
// seeded data). Currently derived from a deterministic mapping of
// conversation subject → cacheKey; falls back to live parse when nothing
// matches. Real production conversations omit cacheKey entirely.

import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FileText, Loader2, Wand2, ArrowRight, AlertCircle, CheckCircle2, FileWarning } from 'lucide-react'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-errors'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Badge } from '@/components/ui/badge'
import { useParseCandidate } from '@/hooks/api/useRecruitment'
import type { Conversation } from '@/hooks/api/useInbox'
import type { ParseCandidateResult } from '@/types/recruitment'

interface ParseCandidateDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  conversation: Conversation
}

// Demo cache mapping: legacy exact-match subjects from the R.7 seed. R.11
// also derives keys from the new "Application — {Name}" master-thread pattern
// (every seeded candidate now has a corresponding cache entry under
// candidate-{slug-of-name}). Production conversations match neither and fall
// through to live parse.
const DEMO_CACHE_KEYS: Record<string, string> = {
  'application — bertha mokoena': 'candidate-bertha-mokoena',
  'application — johan pretorius': 'candidate-johan-pretorius',
  'application — sipho dlamini': 'candidate-sipho-dlamini',
  'application — thandi zulu': 'candidate-thandi-zulu',
  'application — rashid naidoo': 'candidate-rashid-naidoo',
}

function slugifyName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

function deriveCacheKey(conversation: Conversation): string | undefined {
  const subject = conversation.subject?.trim().toLowerCase()
  if (!subject) return undefined
  // Legacy exact-match table for R.7 inbox conversation subjects.
  if (DEMO_CACHE_KEYS[subject]) return DEMO_CACHE_KEYS[subject]
  // R.11: master-thread inbound application subject — "application — {name}".
  // Strip any trailing parenthetical notes (e.g. "(please review)") so the
  // Sibusiso live-parse subject doesn't accidentally hit a cache key.
  const m = /^application\s+—\s+([^()]+?)\s*$/i.exec(subject)
  if (m) {
    const slug = slugifyName(m[1])
    if (slug) return `candidate-${slug}`
  }
  return undefined
}

interface MessageWithAttachments {
  attachments?: Array<{ key?: string; name?: string; filename?: string; contentType?: string; size?: number }>
}

function collectPdfAttachments(conversation: Conversation): Array<{ name: string; size: number | null }> {
  const out: Array<{ name: string; size: number | null }> = []
  for (const m of (conversation.messages ?? []) as unknown as MessageWithAttachments[]) {
    for (const a of m.attachments ?? []) {
      const name = a.name ?? a.filename ?? 'attachment'
      const isPdf = (a.contentType ?? '').toLowerCase() === 'application/pdf' || name.toLowerCase().endsWith('.pdf')
      if (isPdf) out.push({ name, size: typeof a.size === 'number' ? a.size : null })
    }
  }
  return out
}

function fmtSize(bytes: number | null): string {
  if (bytes === null) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function verdictTone(verdict: 'passed' | 'flagged' | 'rejected') {
  if (verdict === 'passed') return { label: 'Passed', icon: CheckCircle2, className: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' }
  if (verdict === 'flagged') return { label: 'Flagged', icon: FileWarning, className: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' }
  return { label: 'Rejected', icon: AlertCircle, className: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' }
}

export function ParseCandidateDrawer({ open, onOpenChange, conversation }: ParseCandidateDrawerProps) {
  const navigate = useNavigate()
  const parse = useParseCandidate()
  const [result, setResult] = useState<ParseCandidateResult | null>(null)

  const pdfAttachments = useMemo(() => collectPdfAttachments(conversation), [conversation])
  const cacheKey = useMemo(() => deriveCacheKey(conversation), [conversation])
  const canParse = !!cacheKey || pdfAttachments.length > 0

  const handleClose = (next: boolean) => {
    if (!next) setResult(null) // reset state between opens
    onOpenChange(next)
  }

  const handleParse = () => {
    parse.mutate(
      { conversationId: conversation.id, cacheKey },
      {
        onSuccess: (data) => {
          setResult(data)
          toast.success(`Parsed: ${data.candidate.fullName}`)
        },
        onError: (err) => {
          toast.error(getApiErrorMessage(err, 'Failed to parse conversation'))
        },
      }
    )
  }

  return (
    <Sheet open={open} onOpenChange={handleClose}>
      <SheetContent side="right" className="flex w-full flex-col sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Parse Candidate</SheetTitle>
          <SheetDescription>
            Extract a structured candidate profile from this conversation's documents and run the 12-criteria
            checklist.
          </SheetDescription>
        </SheetHeader>

        {!result ? (
          <div className="flex flex-1 flex-col gap-4 py-4">
            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Source conversation
              </h3>
              <p className="mt-1 text-sm font-medium">{conversation.subject ?? '(no subject)'}</p>
              <p className="text-xs text-muted-foreground">
                From {conversation.senderName ?? conversation.senderEmail ?? 'unknown'}
              </p>
            </section>

            <section>
              <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Documents to parse
              </h3>
              {pdfAttachments.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {cacheKey
                    ? 'No PDF attachments — using the seeded demo cache.'
                    : 'No PDF attachments found on this conversation.'}
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {pdfAttachments.map((p, idx) => (
                    <li
                      key={`${p.name}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-md border bg-muted/30 px-2.5 py-1.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        <span className="truncate text-xs">{p.name}</span>
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground">{fmtSize(p.size)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {cacheKey && (
              <div className="rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs dark:border-blue-900/40 dark:bg-blue-900/20">
                <p className="font-medium text-blue-900 dark:text-blue-200">Demo cache</p>
                <p className="mt-0.5 text-blue-800/80 dark:text-blue-200/80">
                  Returning pre-computed extraction for <code className="rounded bg-blue-100 px-1 dark:bg-blue-900/40">{cacheKey}</code> instead of calling Claude.
                </p>
              </div>
            )}
          </div>
        ) : (
          <ParseResultSummary
            result={result}
            onNavigate={() => {
              onOpenChange(false)
              navigate(`/recruitment/candidates/${result.candidate.id}`)
            }}
          />
        )}

        <SheetFooter className="border-t pt-3">
          {!result ? (
            <>
              <Button variant="ghost" onClick={() => handleClose(false)} disabled={parse.isPending}>
                Cancel
              </Button>
              <Button onClick={handleParse} disabled={!canParse || parse.isPending}>
                {parse.isPending ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Wand2 className="mr-1.5 h-4 w-4" />
                )}
                {parse.isPending ? 'Parsing…' : 'Parse'}
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" onClick={() => handleClose(false)}>
                Close
              </Button>
              <Button
                onClick={() => {
                  onOpenChange(false)
                  navigate(`/recruitment/candidates/${result.candidate.id}`)
                }}
              >
                Go to candidate
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            </>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

function ParseResultSummary({
  result,
  onNavigate,
}: {
  result: ParseCandidateResult
  onNavigate: () => void
}) {
  const tone = verdictTone(result.evaluation.verdict)
  const ToneIcon = tone.icon
  return (
    <div className="flex flex-1 flex-col gap-4 py-4">
      <div className={`flex items-center gap-2 rounded-md border px-3 py-2 ${tone.className}`}>
        <ToneIcon className="h-4 w-4 shrink-0" />
        <div className="min-w-0">
          <p className="text-sm font-semibold">{tone.label}</p>
          <p className="text-xs">
            {result.evaluation.passedCount} of {result.evaluation.totalCount} criteria met
          </p>
        </div>
      </div>

      <section>
        <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Candidate</h3>
        <dl className="space-y-1.5 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Name</dt>
            <dd className="truncate font-medium">{result.candidate.fullName}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Email</dt>
            <dd className="truncate">{result.candidate.email}</dd>
          </div>
          {result.candidate.phone && (
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Phone</dt>
              <dd>{result.candidate.phone}</dd>
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Status</dt>
            <dd>
              <Badge variant="secondary" className="text-xs">
                {result.candidate.status.replace(/_/g, ' ')}
              </Badge>
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">AI confidence</dt>
            <dd>{Math.round((result.aiConfidence ?? 0) * 100)}%</dd>
          </div>
        </dl>
      </section>

      {result.warnings.length > 0 && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs dark:border-amber-900/40 dark:bg-amber-900/20">
          <p className="font-medium text-amber-900 dark:text-amber-200">Warnings</p>
          <ul className="mt-1 list-disc pl-4 text-amber-800/80 dark:text-amber-200/80">
            {result.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <button
        type="button"
        onClick={onNavigate}
        className="rounded-md border border-dashed bg-muted/30 px-3 py-2 text-left text-xs text-muted-foreground hover:bg-muted"
      >
        Open the candidate to review the full 12-criteria checklist and approve/reject.
      </button>
    </div>
  )
}
