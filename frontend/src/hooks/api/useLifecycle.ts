/**
 * React Query hooks for the Stage 2/3 lifecycle API (/lifecycle/*).
 * Sales-to-cash + supply-replenishment: orders, procurement, AR, accounts,
 * inventory, command centre.
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

const unwrap = async <T>(p: Promise<{ data: { data: T } }>): Promise<T> => (await p).data.data

export type OrderStatus =
  | 'draft' | 'partially_allocated' | 'allocated' | 'picking' | 'picked' | 'despatched' | 'delivered' | 'closed' | 'cancelled'

export interface OrderSummary {
  id: string; orderNumber: string; status: OrderStatus; total: number; currency: string
  accountName: string; contactId: string | null; lineCount: number; backordered: number
  createdAt: string; despatchedAt: string | null; waybillNumber: string | null
}
export interface OrderLine {
  id: string; description: string; partId: string | null; quantity: number; unitPrice: number; total: number
  quantityAllocated: number; quantityBackordered: number; quantityPicked: number; quantityDespatched: number; status: string
}
export interface OrderDetail extends OrderSummary {
  subtotal: number; taxAmount: number; lineItems: OrderLine[]
  account: { id: string; name: string; email: string | null; contactName?: string | null; deliveryAddress?: string | null; billingAddress?: string | null } | null
  sourceRfq: { subject: string; body: string } | null
  sourceQuote: { id: string; quoteNumber: string; status: string; total: number; version: number; approvalStatus: string | null } | null
  invoice: { id: string; invoiceNumber: string; status: string; total: number; amountDue: number; glPostedAt: string | null } | null
  relatedPurchaseOrders: { id: string; poNumber: string; status: string; expectedAt: string | null; supplier?: string; landedCostZar?: number }[]
  timeline: { label: string; at: string }[]
  courierName: string | null; trackingUrl: string | null; deliveredAt: string | null
}

// ── Orders ──
const lk = {
  orders: (s?: string) => ['lifecycle', 'orders', s ?? 'all'] as const,
  order: (id: string) => ['lifecycle', 'order', id] as const,
  pos: (s?: string) => ['lifecycle', 'pos', s ?? 'all'] as const,
  po: (id: string) => ['lifecycle', 'po', id] as const,
  invoices: (s?: string) => ['lifecycle', 'invoices', s ?? 'all'] as const,
  invoice: (id: string) => ['lifecycle', 'invoice', id] as const,
  suppliers: ['lifecycle', 'suppliers'] as const,
  aged: ['lifecycle', 'aged-debtor'] as const,
  kpis: ['lifecycle', 'kpis'] as const,
  stockHealth: ['lifecycle', 'stock-health'] as const,
  movements: (p?: string) => ['lifecycle', 'movements', p ?? 'all'] as const,
  feed: (id: string) => ['lifecycle', 'feed', id] as const,
}

export const useOrders = (status?: string) =>
  useQuery({ queryKey: lk.orders(status), queryFn: () => unwrap<OrderSummary[]>(api.get('/lifecycle/orders', { params: status ? { status } : {} })) })
export const useOrder = (id: string) =>
  useQuery({ queryKey: lk.order(id), queryFn: () => unwrap<OrderDetail>(api.get(`/lifecycle/orders/${id}`)), enabled: !!id })
export const usePickingList = (id: string, enabled = false) =>
  useQuery({ queryKey: ['lifecycle', 'picking', id], queryFn: () => unwrap<any>(api.get(`/lifecycle/orders/${id}/picking-list`)), enabled })

function useLifecycleMutation<V>(fn: (v: V) => Promise<unknown>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lifecycle'] })
      qc.invalidateQueries({ queryKey: ['parts'] }) // stock changed
    },
  })
}

export const useCreateOrderFromQuote = () =>
  useLifecycleMutation<{ quoteId: string }>((v) => api.post('/lifecycle/orders/from-quote', v).then((r) => r.data.data))
export const useAllocateOrder = () =>
  useLifecycleMutation<{ id: string }>(({ id }) => api.post(`/lifecycle/orders/${id}/allocate`, {}).then((r) => r.data.data))
export const useDespatchOrder = () =>
  useLifecycleMutation<{ id: string; courierName?: string; waybillNumber?: string }>(({ id, ...body }) => api.post(`/lifecycle/orders/${id}/despatch`, body).then((r) => r.data.data))
export const useGenerateInvoice = () =>
  useLifecycleMutation<{ id: string }>(({ id }) => api.post(`/lifecycle/orders/${id}/invoice`, {}).then((r) => r.data.data))

// ── Invoices / AR ──
export const useLifecycleInvoices = (status?: string) =>
  useQuery({ queryKey: lk.invoices(status), queryFn: () => unwrap<any[]>(api.get('/lifecycle/invoices', { params: status ? { status } : {} })) })
export const useLifecycleInvoice = (id: string) =>
  useQuery({ queryKey: lk.invoice(id), queryFn: () => unwrap<any>(api.get(`/lifecycle/invoices/${id}`)), enabled: !!id })
export const useAgedDebtor = () =>
  useQuery({ queryKey: lk.aged, queryFn: () => unwrap<{ buckets: Record<string, number>; accounts: any[] }>(api.get('/lifecycle/invoices/aged-debtor')) })
export const usePayInvoice = () =>
  useLifecycleMutation<{ id: string }>(({ id }) => api.post(`/lifecycle/invoices/${id}/pay`, {}).then((r) => r.data.data))

// ── Procurement ──
export const usePurchaseOrders = (status?: string) =>
  useQuery({ queryKey: lk.pos(status), queryFn: () => unwrap<any[]>(api.get('/lifecycle/purchase-orders', { params: status ? { status } : {} })) })
export const usePurchaseOrder = (id: string) =>
  useQuery({ queryKey: lk.po(id), queryFn: () => unwrap<any>(api.get(`/lifecycle/purchase-orders/${id}`)), enabled: !!id })
export const useSendPO = () =>
  useLifecycleMutation<{ id: string }>(({ id }) => api.post(`/lifecycle/purchase-orders/${id}/send`, {}).then((r) => r.data.data))
export const useReceivePO = () =>
  useLifecycleMutation<{ id: string }>(({ id }) => api.post(`/lifecycle/purchase-orders/${id}/receive`, {}).then((r) => r.data.data))
export const useSuppliers = () =>
  useQuery({ queryKey: lk.suppliers, queryFn: () => unwrap<any[]>(api.get('/lifecycle/suppliers')) })
export const useSupplier = (id: string) =>
  useQuery({ queryKey: ['lifecycle', 'supplier', id], queryFn: () => unwrap<any>(api.get(`/lifecycle/suppliers/${id}`)), enabled: !!id })

// ── Accounts ──
export type AccountState = 'lead' | 'prospect' | 'active' | 'dormant'
export interface AccountRow {
  id: string; firstName: string; lastName: string; tradingName: string | null; email: string | null
  jobTitle: string | null; territory: string | null; creditTermsDays: number | null; creditLimit: number | null
  state: AccountState; source: string | null; owner: string | null; hasWonDeal: boolean
  openQuoteValue: number; daysInPipeline: number; lastActivity: string | null; lastActivityDays: number | null; openOrders: number
}
export const useAccounts = () =>
  useQuery({ queryKey: ['lifecycle', 'accounts'], queryFn: () => unwrap<AccountRow[]>(api.get('/lifecycle/accounts')) })
export const useAccountFeed = (id: string) =>
  useQuery({ queryKey: lk.feed(id), queryFn: () => unwrap<any>(api.get(`/lifecycle/accounts/${id}/feed`)), enabled: !!id })
export const useSetAccountState = () =>
  useLifecycleMutation<{ id: string; state: AccountState }>(({ id, state }) => api.post(`/lifecycle/accounts/${id}/state`, { state }).then((r) => r.data.data))

// ── Service (mocked surface) ──
export interface ServiceTicket {
  id: string; kind: string; priority: string; account: string; subject: string
  stageIndex: number; stage: string; stages: string[]; serialNumber: string; partNumber: string; opened: string
}
export interface ServiceContract {
  id: string; contractNumber: string; title: string; account: string; contactId: string; status: string
  startDate: string; endDate: string; annualValue: number; responseTier: string; renewalInDays: number
  coveredSerials: { serialNumber: string; partNumber: string; state: string }[]; replacementObligation: string
}
export const useServiceOverview = () =>
  useQuery({ queryKey: ['lifecycle', 'service'], queryFn: () => unwrap<{ tickets: ServiceTicket[]; contracts: ServiceContract[]; renewals: ServiceContract[] }>(api.get('/lifecycle/service/overview')) })

// ── Operational intelligence ──
export interface Insight { id: string; severity: 'info' | 'warn' | 'alert'; title: string; detail: string; href?: string }
export const useInsights = () =>
  useQuery({ queryKey: ['lifecycle', 'insights'], queryFn: () => unwrap<Insight[]>(api.get('/lifecycle/insights')) })

// ── Inventory ──
export const useStockHealth = () =>
  useQuery({ queryKey: lk.stockHealth, queryFn: () => unwrap<any>(api.get('/lifecycle/stock/health')) })
export const useStockMovements = (partId?: string) =>
  useQuery({ queryKey: lk.movements(partId), queryFn: () => unwrap<any[]>(api.get('/lifecycle/stock/movements', { params: partId ? { partId } : {} })) })
export const useDraftReorderPOs = () =>
  useLifecycleMutation<{ partIds: string[] }>((v) => api.post('/lifecycle/reorder/draft-pos', v).then((r) => r.data.data))
export const usePartCommitments = (partId: string) =>
  useQuery({ queryKey: ['lifecycle', 'commitments', partId], queryFn: () => unwrap<any>(api.get(`/lifecycle/parts/${partId}/commitments`)), enabled: !!partId })

// ── Command Centre / Today ──
export const useCommandCentre = () =>
  useQuery({ queryKey: lk.kpis, queryFn: () => unwrap<any>(api.get('/lifecycle/command-centre/kpis')) })
export const useToday = () =>
  useQuery({ queryKey: ['lifecycle', 'today'], queryFn: () => unwrap<any>(api.get('/lifecycle/today')) })
