import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Briefcase,
  BookUser,
  Crosshair,
  FileSignature,
  FileText,
  HardHat,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { useAuthStore } from '@/store/auth'
import { useCopilotChats } from '@/store/copilotChats'
import { answerQuestion } from '@/lib/copilotAnswers'
import type { CopilotContext } from '@/lib/copilotAnswers'
import { useDashboardAnalytics, useOperationsAnalytics, usePeopleAnalytics, useComplianceAnalytics } from '@/hooks/api/useAnalytics'
import { useContractors } from '@/hooks/api/useContractors'
import { useDeals } from '@/hooks/api/useDeals'
import { useQuoteRequests } from '@/hooks/api/useQuoteRequests'
import { useFirearms } from '@/hooks/api/useFirearms'
import { useContacts } from '@/hooks/api/useContacts'
import { useInvoices } from '@/hooks/api/useInvoices'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn } from '@/utils/cn'

function greeting(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}
function timeSince(iso: string): string {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}
function chatTime(ts: number): string {
  const d = new Date(ts)
  const today = new Date()
  if (d.toDateString() === today.toDateString()) return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
}

const QUICK_CHIPS = ['Staffing summary', 'Expiring certifications', 'Firearm allocation', 'Open quote requests']
const SUGGESTIONS = [
  'Which contractors have PSIRA certifications expiring in the next 30 days?',
  "Summarise this week's active jobs and any staffing gaps.",
  'Which firearms are currently deployed, and to whom?',
  'What quote requests are awaiting review?',
]

/* Lightweight renderer for the answer text (**bold** + • bullets). */
function renderBold(s: string) {
  return s.split('**').map((p, i) => (i % 2 === 1 ? <strong key={i} className="font-semibold">{p}</strong> : <span key={i}>{p}</span>))
}
function Rich({ text }: { text: string }) {
  const lines = text.split('\n')
  return (
    <div className="space-y-1 text-sm leading-relaxed">
      {lines.map((ln, i) => {
        if (ln.trim() === '') return <div key={i} className="h-1.5" />
        if (ln.startsWith('•'))
          return (
            <div key={i} className="flex gap-2">
              <span className="text-primary">•</span>
              <span>{renderBold(ln.slice(1).trim())}</span>
            </div>
          )
        return <p key={i}>{renderBold(ln)}</p>
      })}
    </div>
  )
}

export default function Copilot() {
  useDocumentTitle('Copilot')
  const user = useAuthStore((s) => s.user)
  const { chats, activeId, newChat, setActive, addMessage, setMessageContent, deleteChat } = useCopilotChats()
  const [input, setInput] = useState('')
  const [streaming, setStreaming] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  // --- data context for grounded answers ---
  const { data: dash } = useDashboardAnalytics()
  const { data: ops } = useOperationsAnalytics()
  const { data: people } = usePeopleAnalytics()
  const { data: compliance } = useComplianceAnalytics()
  const { data: contractorsPage } = useContractors({ limit: 100, active: true })
  const { data: firearmsPage } = useFirearms({ limit: 100 })
  const { data: qrPage } = useQuoteRequests({ limit: 50, sortBy: 'createdAt', sortOrder: 'desc' })
  const { data: dealsCount } = useDeals({ limit: 1 })
  const { data: contactsCount } = useContacts({ limit: 1 })
  const { data: invoicesCount } = useInvoices({ limit: 1 })

  const ctx: CopilotContext = useMemo(
    () => ({
      dash,
      ops,
      people,
      compliance,
      contractors: contractorsPage?.data ?? [],
      firearms: firearmsPage?.data ?? [],
      quoteRequests: qrPage?.data ?? [],
      counts: {
        contractors: contractorsPage?.pagination?.total ?? 0,
        jobs: dealsCount?.pagination?.total ?? 0,
        quotes: qrPage?.pagination?.total ?? 0,
        firearms: firearmsPage?.pagination?.total ?? 0,
        contacts: contactsCount?.pagination?.total ?? 0,
        invoices: invoicesCount?.pagination?.total ?? 0,
      },
    }),
    [dash, ops, people, compliance, contractorsPage, firearmsPage, qrPage, dealsCount, contactsCount, invoicesCount]
  )

  const activeChat = chats.find((c) => c.id === activeId) ?? null
  const messages = activeChat?.messages ?? []
  const showConversation = messages.length > 0

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, streaming])
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  const pinned = chats.filter((c) => c.pinned)
  const recent = chats.filter((c) => !c.pinned).sort((a, b) => b.updatedAt - a.updatedAt)

  function send(text: string) {
    const q = text.trim()
    if (!q || streaming) return
    let chatId = activeId
    if (!chatId || !chats.find((c) => c.id === chatId)) chatId = newChat()
    addMessage(chatId, 'user', q)
    setInput('')
    const full = answerQuestion(q, ctx)
    const asstId = addMessage(chatId, 'assistant', '')
    setStreaming(true)
    // Typewriter reveal so it feels live.
    const words = full.split(' ')
    const step = Math.max(1, Math.round(words.length / 45))
    let i = 0
    const tick = () => {
      i += step
      setMessageContent(chatId as string, asstId, words.slice(0, i).join(' '))
      if (i < words.length) timer.current = setTimeout(tick, 22)
      else setStreaming(false)
    }
    timer.current = setTimeout(tick, 240)
  }

  return (
    <PageContainer className="!max-w-none">
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[240px_1fr_300px]">
        {/* Chats rail (sticky) */}
        <aside className="hidden self-start lg:sticky lg:top-4 lg:block">
          <div className="max-h-[calc(100vh-2rem)] space-y-4 overflow-y-auto rounded-xl border bg-card p-3">
            <button
              onClick={() => {
                newChat()
                setInput('')
              }}
              className="flex w-full items-center gap-2 rounded-lg bg-primary/10 px-3 py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/15"
            >
              <Plus className="h-4 w-4" /> New chat
            </button>

            {chats.length === 0 && <p className="px-1 text-xs text-muted-foreground">No chats yet. Ask something to start.</p>}
            {pinned.length > 0 && <ChatGroup label="Pinned" chats={pinned} activeId={activeId} onOpen={setActive} onDelete={deleteChat} />}
            {recent.length > 0 && <ChatGroup label="Recent" chats={recent} activeId={activeId} onOpen={setActive} onDelete={deleteChat} />}
          </div>
        </aside>

        {/* Main */}
        <main className="min-w-0">
          <div className="mb-4 flex items-center gap-2 text-sm">
            <span className="flex items-center gap-1.5 font-semibold tracking-tight">
              <Sparkles className="h-4 w-4 text-primary" /> Copilot
            </span>
            <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">AI</span>
            <span className="hidden text-muted-foreground sm:inline">· analyst across all NSA operations data</span>
          </div>

          {showConversation ? (
            <div className="space-y-5 pb-28">
              {messages.map((m) =>
                m.role === 'user' ? (
                  <div key={m.id} className="flex justify-end">
                    <div className="max-w-[80%] rounded-2xl rounded-br-md bg-primary/12 px-4 py-2.5 text-sm">{m.content}</div>
                  </div>
                ) : (
                  <div key={m.id} className="flex gap-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                      <Bot className="h-4 w-4" />
                    </span>
                    <div className="max-w-[85%] rounded-2xl rounded-tl-md border bg-card px-4 py-3">
                      {m.content === '' ? <TypingDots /> : <Rich text={m.content} />}
                    </div>
                  </div>
                )
              )}
              <div ref={bottomRef} />
            </div>
          ) : (
            <div className="space-y-6 pb-4">
              <div className="pt-8 text-center">
                <h1 className="text-3xl font-semibold tracking-tight">
                  {greeting()}, {user?.firstName ?? 'there'}
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  Ask anything. Copilot reads across jobs, contractors, quotes, firearms and compliance.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {QUICK_CHIPS.map((c) => (
                  <button
                    key={c}
                    onClick={() => send(c)}
                    className="rounded-lg border px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div>
                <h2 className="mb-2 text-sm font-medium text-muted-foreground">Suggested for you</h2>
                <div className="space-y-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => send(s)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3 text-left text-sm transition-colors hover:border-primary/40 hover:bg-accent/30"
                    >
                      <span className="flex items-center gap-3">
                        <Layers className="h-4 w-4 shrink-0 text-muted-foreground" />
                        {s}
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Ask box (sticky to viewport bottom while the chat scrolls) */}
          <div className="sticky bottom-4 z-10 mt-3 rounded-2xl border bg-card p-3 shadow-lg focus-within:border-primary/50">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  send(input)
                }
              }}
              rows={1}
              placeholder="Ask about jobs, staffing, certifications, firearms…"
              className="max-h-32 w-full resize-none bg-transparent px-2 py-1 text-sm outline-none placeholder:text-muted-foreground"
            />
            <div className="flex items-center justify-between px-1 pt-1">
              <span className="text-[11px] text-muted-foreground">Reads live platform data · read-only</span>
              <button
                onClick={() => send(input)}
                disabled={streaming || !input.trim()}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
                aria-label="Ask"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </main>

        {/* Context panel (sticky) */}
        <aside className="hidden self-start lg:sticky lg:top-4 lg:block">
          <div className="max-h-[calc(100vh-2rem)] space-y-4 overflow-y-auto pr-1 [scrollbar-width:thin]">
          <div className="rounded-xl border bg-card p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <Layers className="h-4 w-4 text-primary" /> Context
            </div>
            <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Sources</p>
            <ul className="space-y-1">
              {[
                { label: 'Contractors', value: ctx.counts.contractors, icon: HardHat, to: '/security/contractors' },
                { label: 'Jobs', value: ctx.counts.jobs, icon: Briefcase, to: '/deals' },
                { label: 'Quote requests', value: ctx.counts.quotes, icon: FileSignature, to: '/security/quote-requests' },
                { label: 'Firearms', value: ctx.counts.firearms, icon: Crosshair, to: '/firearms' },
                { label: 'Contacts', value: ctx.counts.contacts, icon: BookUser, to: '/contacts' },
                { label: 'Invoices', value: ctx.counts.invoices, icon: FileText, to: '/billing?tab=invoices' },
              ].map((s) => (
                <li key={s.label}>
                  <Link to={s.to} className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent/40">
                    <span className="flex items-center gap-2">
                      <s.icon className="h-4 w-4 text-muted-foreground" />
                      {s.label}
                    </span>
                    <span className="tabular-nums text-muted-foreground">{s.value.toLocaleString()}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link to="/knowledge" className="mt-2 flex items-center gap-1 px-2 text-xs text-primary hover:underline">
              Knowledge base <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="rounded-xl border bg-card p-4">
            <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Recent activity</p>
            <ul className="space-y-2">
              {(qrPage?.data ?? []).slice(0, 6).map((qr) => (
                <li key={qr.id}>
                  <Link to={`/security/quote-requests/${qr.id}`} className="flex items-start justify-between gap-2 text-xs transition-colors hover:text-foreground">
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">{qr.clientName ?? 'Quote request'}</span>
                    <span className="shrink-0 tabular-nums text-muted-foreground/70">{timeSince(qr.createdAt)}</span>
                  </Link>
                </li>
              ))}
              {(qrPage?.data ?? []).length === 0 && <li className="text-xs text-muted-foreground">No recent activity.</li>}
            </ul>
          </div>

          <div className="rounded-xl border bg-gradient-to-br from-card to-primary/5 p-4">
            <p className="text-sm font-medium">Knowledge base</p>
            <p className="mt-1 text-xs text-muted-foreground">Upload SOPs, contracts and policies to ground Copilot in your documents.</p>
            <Link to="/knowledge" className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90">
              <Search className="h-3.5 w-3.5" /> Open knowledge base
            </Link>
          </div>
          </div>
        </aside>
      </div>
    </PageContainer>
  )
}

function TypingDots() {
  return (
    <div className="flex items-center gap-1 py-1">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/60"
          style={{ animationDelay: `${i * 120}ms` }}
        />
      ))}
    </div>
  )
}

function ChatGroup({
  label,
  chats,
  activeId,
  onOpen,
  onDelete,
}: {
  label: string
  chats: { id: string; title: string; updatedAt: number }[]
  activeId: string | null
  onOpen: (id: string) => void
  onDelete: (id: string) => void
}) {
  return (
    <div>
      <p className="mb-1 px-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
      <ul className="space-y-0.5">
        {chats.map((c) => (
          <li key={c.id} className="group relative">
            <button
              onClick={() => onOpen(c.id)}
              className={cn(
                'flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors',
                c.id === activeId ? 'bg-accent text-foreground' : 'hover:bg-accent/40'
              )}
            >
              <span className="min-w-0 truncate">{c.title}</span>
              <span className="shrink-0 text-[10px] text-muted-foreground group-hover:hidden">{chatTime(c.updatedAt)}</span>
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation()
                onDelete(c.id)
              }}
              className="absolute right-1.5 top-1/2 hidden -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-rose-400 group-hover:block"
              aria-label="Delete chat"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
