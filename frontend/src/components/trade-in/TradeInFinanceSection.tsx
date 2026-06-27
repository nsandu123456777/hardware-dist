import { useState } from 'react'
import {
  Banknote,
  Building2,
  Phone,
  Mail,
  FileCheck,
  Clock,
  CheckCircle2,
  AlertCircle,
  Send,
  Download,
  Edit2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DatePicker } from '@/components/ui/date-picker'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Switch } from '@/components/ui/switch'
import { DataListItem } from '@/components/ui/data-list'
import { formatCurrency, formatDate } from '@/utils/format'
import { cn } from '@/utils/cn'
import type { TradeIn, TradeInSettlementMethod, TradeInClearanceStatus } from '@/types/trade-in'
import {
  useUpdateFinanceInfo,
  useUpdateSettlementInfo,
  useRequestClearance,
  useReceiveClearance,
  useCompleteClearance,
} from '@/hooks/api/useTradeIns'

interface TradeInFinanceSectionProps {
  tradeIn: TradeIn
  onUpdate?: () => void
}

const SETTLEMENT_METHODS: { value: TradeInSettlementMethod; label: string }[] = [
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'CHEQUE', label: 'Cheque' },
  { value: 'CASH', label: 'Cash' },
  { value: 'OFFSET_AGAINST_PURCHASE', label: 'Offset Against Purchase' },
]

const CLEARANCE_STATUS_CONFIG: Record<TradeInClearanceStatus, { label: string; color: string; icon: typeof Clock }> = {
  NOT_REQUIRED: { label: 'Not Required', color: 'bg-muted', icon: CheckCircle2 },
  PENDING_REQUEST: { label: 'Pending Request', color: 'bg-yellow-500/10 text-yellow-600', icon: Clock },
  REQUESTED: { label: 'Requested', color: 'bg-blue-500/10 text-blue-600', icon: Send },
  RECEIVED: { label: 'Received', color: 'bg-green-500/10 text-green-600', icon: Download },
  CLEARED: { label: 'Cleared', color: 'bg-green-500', icon: CheckCircle2 },
}

function getSettlementMethodLabel(method: TradeInSettlementMethod | null): string {
  if (!method) return ''
  return SETTLEMENT_METHODS.find((m) => m.value === method)?.label ?? method
}

// Reusable collapsible section header
interface SectionHeaderProps {
  icon: React.ReactNode
  title: string
  badge?: React.ReactNode
  isOpen: boolean
}

function SectionHeader({ icon, title, badge, isOpen }: SectionHeaderProps): React.ReactElement {
  return (
    <div className="flex items-center justify-between w-full">
      <div className="flex items-center gap-2">
        {icon}
        <span className="text-xs font-medium">{title}</span>
        {badge}
      </div>
      {isOpen ? (
        <ChevronUp className="h-4 w-4 text-muted-foreground" />
      ) : (
        <ChevronDown className="h-4 w-4 text-muted-foreground" />
      )}
    </div>
  )
}

// Form field wrapper for consistent styling
interface FormFieldProps {
  label: string
  children: React.ReactNode
  className?: string
}

function FormField({ label, children, className }: FormFieldProps): React.ReactElement {
  return (
    <div className={className}>
      <Label className="text-[10px] text-muted-foreground">{label}</Label>
      {children}
    </div>
  )
}

export function TradeInFinanceSection({ tradeIn, onUpdate }: TradeInFinanceSectionProps): React.ReactElement {
  const [isEditing, setIsEditing] = useState(false)
  const [financeOpen, setFinanceOpen] = useState(tradeIn.hasOutstandingFinance)
  const [settlementOpen, setSettlementOpen] = useState(!!tradeIn.settlementAmount)

  // Finance form state
  const [financeForm, setFinanceForm] = useState({
    hasFinance: tradeIn.hasOutstandingFinance,
    amount: tradeIn.outstandingFinanceAmount?.toString() ?? '',
    lienHolder: tradeIn.lienHolderName ?? '',
    phone: tradeIn.lienHolderPhone ?? '',
    email: tradeIn.lienHolderEmail ?? '',
    account: tradeIn.lienHolderAccountNo ?? '',
  })

  // Settlement form state
  const [settlementForm, setSettlementForm] = useState({
    amount: tradeIn.settlementAmount?.toString() ?? '',
    date: tradeIn.settlementDate?.split('T')[0] ?? '',
    method: tradeIn.settlementMethod ?? ('' as TradeInSettlementMethod | ''),
    reference: tradeIn.settlementReference ?? '',
    notes: tradeIn.settlementNotes ?? '',
  })

  const updateFinance = useUpdateFinanceInfo()
  const updateSettlement = useUpdateSettlementInfo()
  const requestClearance = useRequestClearance()
  const receiveClearance = useReceiveClearance()
  const completeClearance = useCompleteClearance()

  const clearanceConfig = CLEARANCE_STATUS_CONFIG[tradeIn.clearanceStatus]
  const ClearanceIcon = clearanceConfig.icon

  async function handleSaveFinance(): Promise<void> {
    const { hasFinance, amount, lienHolder, phone, email, account } = financeForm
    await updateFinance.mutateAsync({
      id: tradeIn.id,
      data: {
        hasOutstandingFinance: hasFinance,
        outstandingFinanceAmount: hasFinance && amount ? parseFloat(amount) : null,
        lienHolderName: hasFinance ? lienHolder || null : null,
        lienHolderPhone: hasFinance ? phone || null : null,
        lienHolderEmail: hasFinance ? email || null : null,
        lienHolderAccountNo: hasFinance ? account || null : null,
      },
    })
    onUpdate?.()
  }

  async function handleSaveSettlement(): Promise<void> {
    const { amount, date, method, reference, notes } = settlementForm
    await updateSettlement.mutateAsync({
      id: tradeIn.id,
      data: {
        settlementAmount: amount ? parseFloat(amount) : null,
        settlementDate: date || null,
        settlementMethod: method || null,
        settlementReference: reference || null,
        settlementNotes: notes || null,
      },
    })
    onUpdate?.()
  }

  async function handleClearanceAction(action: 'request' | 'receive' | 'complete'): Promise<void> {
    switch (action) {
      case 'request':
        await requestClearance.mutateAsync({ id: tradeIn.id })
        break
      case 'receive':
        await receiveClearance.mutateAsync({ id: tradeIn.id })
        break
      case 'complete':
        await completeClearance.mutateAsync(tradeIn.id)
        break
    }
    onUpdate?.()
  }

  function renderFinanceIcon(): React.ReactElement {
    if (tradeIn.hasOutstandingFinance) {
      return <AlertCircle className="h-4 w-4 text-orange-500" />
    }
    return <CheckCircle2 className="h-4 w-4 text-green-500" />
  }

  function renderClearanceButton(): React.ReactElement | null {
    const { clearanceStatus } = tradeIn

    if (clearanceStatus === 'PENDING_REQUEST') {
      return (
        <Button
          size="sm"
          variant="outline"
          className="h-7 text-xs flex-1"
          onClick={() => handleClearanceAction('request')}
          disabled={requestClearance.isPending}
        >
          <Send className="h-3 w-3 mr-1" />
          {requestClearance.isPending ? 'Requesting...' : 'Request Clearance'}
        </Button>
      )
    }

    if (clearanceStatus === 'REQUESTED') {
      return (
        <Button
          size="sm"
          variant="outline"
          className="h-7 text-xs flex-1"
          onClick={() => handleClearanceAction('receive')}
          disabled={receiveClearance.isPending}
        >
          <Download className="h-3 w-3 mr-1" />
          {receiveClearance.isPending ? 'Marking...' : 'Mark Received'}
        </Button>
      )
    }

    if (clearanceStatus === 'RECEIVED') {
      return (
        <Button
          size="sm"
          className="h-7 text-xs flex-1"
          onClick={() => handleClearanceAction('complete')}
          disabled={completeClearance.isPending}
        >
          <CheckCircle2 className="h-3 w-3 mr-1" />
          {completeClearance.isPending ? 'Completing...' : 'Complete Clearance'}
        </Button>
      )
    }

    return null
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Banknote className="h-4 w-4" />
            Finance & Settlement
          </CardTitle>
          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setIsEditing(!isEditing)}>
            <Edit2 className="h-3 w-3 mr-1" />
            {isEditing ? 'Done' : 'Edit'}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Outstanding Finance Section */}
        <Collapsible open={financeOpen} onOpenChange={setFinanceOpen}>
          <CollapsibleTrigger className="flex items-center justify-between w-full p-2 rounded-lg hover:bg-muted/50 transition-colors">
            <SectionHeader
              icon={renderFinanceIcon()}
              title="Outstanding Finance"
              badge={
                tradeIn.hasOutstandingFinance && tradeIn.outstandingFinanceAmount ? (
                  <Badge variant="outline" className="text-[10px]">
                    {formatCurrency(tradeIn.outstandingFinanceAmount)}
                  </Badge>
                ) : undefined
              }
              isOpen={financeOpen}
            />
          </CollapsibleTrigger>

          <CollapsibleContent className="pt-3 space-y-3">
            {isEditing ? (
              <FinanceEditForm
                form={financeForm}
                onChange={setFinanceForm}
                onSave={handleSaveFinance}
                isPending={updateFinance.isPending}
              />
            ) : (
              <FinanceDisplayView tradeIn={tradeIn} />
            )}
          </CollapsibleContent>
        </Collapsible>

        {/* Clearance Status */}
        {tradeIn.hasOutstandingFinance && (
          <div className="p-3 rounded-lg bg-muted/30 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileCheck className="h-4 w-4" />
                <span className="text-xs font-medium">Clearance Status</span>
              </div>
              <Badge className={cn('text-[10px]', clearanceConfig.color)}>
                <ClearanceIcon className="h-3 w-3 mr-1" />
                {clearanceConfig.label}
              </Badge>
            </div>

            {tradeIn.clearanceRequestedAt && (
              <p className="text-[10px] text-muted-foreground">Requested: {formatDate(tradeIn.clearanceRequestedAt)}</p>
            )}
            {tradeIn.clearanceReceivedAt && (
              <p className="text-[10px] text-muted-foreground">Received: {formatDate(tradeIn.clearanceReceivedAt)}</p>
            )}

            <div className="flex gap-2 pt-1">{renderClearanceButton()}</div>
          </div>
        )}

        {/* Settlement Section */}
        <Collapsible open={settlementOpen} onOpenChange={setSettlementOpen}>
          <CollapsibleTrigger className="flex items-center justify-between w-full p-2 rounded-lg hover:bg-muted/50 transition-colors">
            <SectionHeader
              icon={<Banknote className="h-4 w-4" />}
              title="Settlement"
              badge={
                tradeIn.settlementAmount ? (
                  <Badge variant="outline" className="text-[10px]">
                    {formatCurrency(tradeIn.settlementAmount)}
                  </Badge>
                ) : undefined
              }
              isOpen={settlementOpen}
            />
          </CollapsibleTrigger>

          <CollapsibleContent className="pt-3 space-y-3">
            {isEditing ? (
              <SettlementEditForm
                form={settlementForm}
                onChange={setSettlementForm}
                onSave={handleSaveSettlement}
                isPending={updateSettlement.isPending}
              />
            ) : (
              <SettlementDisplayView tradeIn={tradeIn} />
            )}
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  )
}

// Finance Edit Form Sub-component
interface FinanceFormState {
  hasFinance: boolean
  amount: string
  lienHolder: string
  phone: string
  email: string
  account: string
}

interface FinanceEditFormProps {
  form: FinanceFormState
  onChange: (form: FinanceFormState) => void
  onSave: () => void
  isPending: boolean
}

function FinanceEditForm({ form, onChange, onSave, isPending }: FinanceEditFormProps): React.ReactElement {
  function updateField<K extends keyof FinanceFormState>(key: K, value: FinanceFormState[K]): void {
    onChange({ ...form, [key]: value })
  }

  return (
    <>
      <div className="flex items-center justify-between">
        <Label htmlFor="hasFinance" className="text-xs">
          Has Outstanding Finance
        </Label>
        <Switch
          id="hasFinance"
          checked={form.hasFinance}
          onCheckedChange={(checked) => updateField('hasFinance', checked)}
        />
      </div>

      {form.hasFinance && (
        <div className="space-y-3 pl-2 border-l-2 border-orange-200">
          <div className="grid grid-cols-2 gap-2">
            <FormField label="Amount Owed">
              <Input
                type="number"
                value={form.amount}
                onChange={(e) => updateField('amount', e.target.value)}
                placeholder="0.00"
                className="h-7 text-xs"
              />
            </FormField>
            <FormField label="Account No.">
              <Input
                value={form.account}
                onChange={(e) => updateField('account', e.target.value)}
                placeholder="Account number"
                className="h-7 text-xs"
              />
            </FormField>
          </div>
          <FormField label="Lien Holder / Bank">
            <Input
              value={form.lienHolder}
              onChange={(e) => updateField('lienHolder', e.target.value)}
              placeholder="Bank name"
              className="h-7 text-xs"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-2">
            <FormField label="Phone">
              <Input
                value={form.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                placeholder="Phone"
                className="h-7 text-xs"
              />
            </FormField>
            <FormField label="Email">
              <Input
                type="email"
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
                placeholder="Email"
                className="h-7 text-xs"
              />
            </FormField>
          </div>
          <Button size="sm" className="h-7 text-xs w-full" onClick={onSave} disabled={isPending}>
            {isPending ? 'Saving...' : 'Save Finance Info'}
          </Button>
        </div>
      )}

      {!form.hasFinance && (
        <Button size="sm" variant="outline" className="h-7 text-xs w-full" onClick={onSave} disabled={isPending}>
          {isPending ? 'Saving...' : 'Confirm No Finance'}
        </Button>
      )}
    </>
  )
}

// Finance Display View Sub-component
function FinanceDisplayView({ tradeIn }: { tradeIn: TradeIn }): React.ReactElement {
  if (!tradeIn.hasOutstandingFinance) {
    return <p className="text-xs text-muted-foreground">No outstanding finance on this vehicle.</p>
  }

  return (
    <div className="space-y-2 text-xs">
      {tradeIn.outstandingFinanceAmount && (
        <DataListItem
          label="Amount Owed"
          value={<span className="text-orange-600">{formatCurrency(tradeIn.outstandingFinanceAmount)}</span>}
        />
      )}
      {tradeIn.lienHolderName && (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Building2 className="h-3 w-3" />
          <span>{tradeIn.lienHolderName}</span>
        </div>
      )}
      {tradeIn.lienHolderPhone && (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Phone className="h-3 w-3" />
          <span>{tradeIn.lienHolderPhone}</span>
        </div>
      )}
      {tradeIn.lienHolderEmail && (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Mail className="h-3 w-3" />
          <span>{tradeIn.lienHolderEmail}</span>
        </div>
      )}
    </div>
  )
}

// Settlement Edit Form Sub-component
interface SettlementFormState {
  amount: string
  date: string
  method: TradeInSettlementMethod | ''
  reference: string
  notes: string
}

interface SettlementEditFormProps {
  form: SettlementFormState
  onChange: (form: SettlementFormState) => void
  onSave: () => void
  isPending: boolean
}

function SettlementEditForm({ form, onChange, onSave, isPending }: SettlementEditFormProps): React.ReactElement {
  function updateField<K extends keyof SettlementFormState>(key: K, value: SettlementFormState[K]): void {
    onChange({ ...form, [key]: value })
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <FormField label="Settlement Amount">
          <Input
            type="number"
            value={form.amount}
            onChange={(e) => updateField('amount', e.target.value)}
            placeholder="0.00"
            className="h-7 text-xs"
          />
        </FormField>
        <FormField label="Date">
          <DatePicker
            value={form.date}
            onChange={(date) => updateField('date', date || '')}
            placeholder="Select date"
            className="h-7 text-xs"
          />
        </FormField>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <FormField label="Method">
          <Select value={form.method} onValueChange={(v) => updateField('method', v as TradeInSettlementMethod)}>
            <SelectTrigger className="h-7 text-xs">
              <SelectValue placeholder="Select method" />
            </SelectTrigger>
            <SelectContent>
              {SETTLEMENT_METHODS.map((m) => (
                <SelectItem key={m.value} value={m.value} className="text-xs">
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField label="Reference">
          <Input
            value={form.reference}
            onChange={(e) => updateField('reference', e.target.value)}
            placeholder="Ref #"
            className="h-7 text-xs"
          />
        </FormField>
      </div>
      <FormField label="Notes">
        <Textarea
          value={form.notes}
          onChange={(e) => updateField('notes', e.target.value)}
          placeholder="Settlement notes..."
          className="text-xs min-h-[60px]"
        />
      </FormField>
      <Button size="sm" className="h-7 text-xs w-full" onClick={onSave} disabled={isPending}>
        {isPending ? 'Saving...' : 'Save Settlement Info'}
      </Button>
    </div>
  )
}

// Settlement Display View Sub-component
function SettlementDisplayView({ tradeIn }: { tradeIn: TradeIn }): React.ReactElement {
  if (!tradeIn.settlementAmount) {
    return <p className="text-xs text-muted-foreground">No settlement recorded yet.</p>
  }

  return (
    <div className="space-y-2 text-xs">
      <DataListItem label="Amount" value={formatCurrency(tradeIn.settlementAmount)} />
      {tradeIn.settlementDate && <DataListItem label="Date" value={formatDate(tradeIn.settlementDate)} />}
      {tradeIn.settlementMethod && (
        <DataListItem label="Method" value={getSettlementMethodLabel(tradeIn.settlementMethod)} />
      )}
      {tradeIn.settlementReference && (
        <DataListItem label="Reference" value={<span className="font-mono">{tradeIn.settlementReference}</span>} />
      )}
      {tradeIn.settlementNotes && <p className="text-muted-foreground pt-1 border-t">{tradeIn.settlementNotes}</p>}
    </div>
  )
}
