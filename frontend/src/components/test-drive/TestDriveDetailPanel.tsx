import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { format, parseISO, isPast } from 'date-fns'
import {
  Calendar,
  Clock,
  User,
  Mail,
  Phone,
  Car,
  MessageSquare,
  XCircle,
  CheckCircle,
  AlertTriangle,
  Loader2,
  Briefcase,
  CreditCard,
  FileText,
  ShieldCheck,
  UserCog,
  Check,
  ChevronsUpDown,
  UserX,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'
import { cn } from '@/utils/cn'
import type { TestDrive, MarketingSource } from '@/types/test-drive'
import { TEST_DRIVE_STATUS_COLORS, TEST_DRIVE_STATUS_LABELS } from '@/types/test-drive'
import { getMarketingSourceLabel } from '@/hooks/api/usePublicTestDriveBooking'
import type { TeamMember } from '@/hooks/api/useTeamMembers'

interface TestDriveDetailPanelProps {
  testDrive: TestDrive | null
  open: boolean
  onClose: () => void
  onCancel: (testDrive: TestDrive) => void
  onMarkComplete: (testDrive: TestDrive) => Promise<void>
  onMarkNoShow: (testDrive: TestDrive) => Promise<void>
  onAssignSalesRep: (testDrive: TestDrive, salesRepId: string | null) => Promise<void>
  onMessageGuest: (testDrive: TestDrive) => void
  teamMembers: TeamMember[]
  currentUserId?: string
  isUpdating?: boolean
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-ZA', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString('en-ZA', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function getInitials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()
}

function getPurchaseTimelineLabel(value: string | undefined): string {
  const labels: Record<string, string> = {
    browsing: 'Just browsing',
    within_week: 'Within a week',
    within_month: 'Within a month',
    within_3_months: 'Within 3 months',
    not_sure: 'Not sure yet',
  }
  return value ? labels[value] || value : 'Not specified'
}

function getFinancingLabel(value: string | undefined): string {
  const labels: Record<string, string> = {
    cash: 'Cash purchase',
    finance: 'Vehicle finance',
    lease: 'Lease',
    undecided: 'Undecided',
  }
  return value ? labels[value] || value : 'Not specified'
}

// Sales Rep Selector Component (inline, adapted from AssigneeSelector)
function SalesRepSelector({
  currentSalesRepId,
  currentSalesRep,
  teamMembers,
  currentUserId,
  onAssign,
  isUpdating = false,
}: {
  currentSalesRepId: string | null
  currentSalesRep: TestDrive['salesRep']
  teamMembers: TeamMember[]
  currentUserId?: string
  onAssign: (userId: string | null) => void
  isUpdating?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const filteredMembers = useMemo(() => {
    if (!searchQuery.trim()) return teamMembers
    const query = searchQuery.toLowerCase()
    return teamMembers.filter((m) => {
      const fullName = `${m.user.firstName} ${m.user.lastName}`.toLowerCase()
      const email = m.user.email.toLowerCase()
      return fullName.includes(query) || email.includes(query)
    })
  }, [teamMembers, searchQuery])

  const isAssignedToMe = currentSalesRepId === currentUserId
  const isUnassigned = !currentSalesRepId

  const handleSelect = (userId: string | null) => {
    onAssign(userId)
    setOpen(false)
    setSearchQuery('')
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between"
          disabled={isUpdating}
        >
          {currentSalesRep ? (
            <div className="flex items-center gap-2">
              <Avatar className="h-5 w-5">
                <AvatarFallback className="text-[10px]">
                  {getInitials(currentSalesRep.firstName, currentSalesRep.lastName)}
                </AvatarFallback>
              </Avatar>
              <span className="truncate">
                {isAssignedToMe ? 'Me' : `${currentSalesRep.firstName} ${currentSalesRep.lastName}`}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-muted-foreground">
              <User className="h-4 w-4" />
              <span>Unassigned</span>
            </div>
          )}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[280px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Search team members..." value={searchQuery} onValueChange={setSearchQuery} />
          <CommandList>
            <CommandEmpty>
              <div className="flex flex-col items-center gap-2 py-4 text-muted-foreground">
                <User className="h-8 w-8 opacity-50" />
                <span className="text-sm">No team members found</span>
              </div>
            </CommandEmpty>

            {isUnassigned && currentUserId && (
              <>
                <CommandGroup>
                  <CommandItem onSelect={() => handleSelect(currentUserId)} className="flex items-center gap-2 py-2">
                    <User className="h-4 w-4 text-primary" />
                    <span className="font-medium text-primary">Assign to me</span>
                  </CommandItem>
                </CommandGroup>
                <CommandSeparator />
              </>
            )}

            <CommandGroup heading="Team Members">
              {filteredMembers.map((member) => (
                <CommandItem
                  key={member.user.id}
                  value={member.user.id}
                  onSelect={() => handleSelect(member.user.id)}
                  className="flex items-center gap-2 py-2"
                >
                  <Avatar className="h-7 w-7">
                    <AvatarFallback className="text-xs">
                      {getInitials(member.user.firstName, member.user.lastName)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="font-medium truncate">
                      {member.user.id === currentUserId ? 'Me' : `${member.user.firstName} ${member.user.lastName}`}
                    </span>
                    <span className="text-xs text-muted-foreground truncate">{member.user.email}</span>
                  </div>
                  <Check
                    className={cn(
                      'ml-auto h-4 w-4 shrink-0',
                      currentSalesRepId === member.user.id ? 'opacity-100' : 'opacity-0'
                    )}
                  />
                </CommandItem>
              ))}
            </CommandGroup>

            {!isUnassigned && (
              <>
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem
                    onSelect={() => handleSelect(null)}
                    className="flex items-center gap-2 py-2 text-muted-foreground"
                  >
                    <UserX className="h-4 w-4" />
                    <span>Unassign</span>
                  </CommandItem>
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

export function TestDriveDetailPanel({
  testDrive,
  open,
  onClose,
  onCancel,
  onMarkComplete,
  onMarkNoShow,
  onAssignSalesRep,
  onMessageGuest,
  teamMembers,
  currentUserId,
  isUpdating = false,
}: TestDriveDetailPanelProps) {
  const [pendingAction, setPendingAction] = useState<'complete' | 'no_show' | null>(null)

  if (!testDrive) return null

  const isPastDue = isPast(parseISO(testDrive.endTime))
  const canTakeAction = testDrive.status === 'SCHEDULED'
  const canCancel = canTakeAction
  const canComplete = canTakeAction && isPastDue
  const canMarkNoShow = canTakeAction && isPastDue

  const handleMarkComplete = async () => {
    setPendingAction('complete')
    await onMarkComplete(testDrive)
    setPendingAction(null)
  }

  const handleMarkNoShow = async () => {
    setPendingAction('no_show')
    await onMarkNoShow(testDrive)
    setPendingAction(null)
  }

  const handleAssignSalesRep = async (salesRepId: string | null) => {
    await onAssignSalesRep(testDrive, salesRepId)
  }

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent className="sm:max-w-md overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Car className="h-5 w-5 text-muted-foreground" />
            <span className="truncate">
              {testDrive.vehicle
                ? `${testDrive.vehicle.year} ${testDrive.vehicle.make} ${testDrive.vehicle.model}`
                : 'Test Drive'}
            </span>
            <Badge className={cn('shrink-0', TEST_DRIVE_STATUS_COLORS[testDrive.status])}>
              {TEST_DRIVE_STATUS_LABELS[testDrive.status]}
            </Badge>
          </SheetTitle>
          <SheetDescription>{formatDate(testDrive.startTime)}</SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Time & Duration */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-muted-foreground">Time & Duration</h4>
            <div className="flex items-center gap-3">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span>
                {formatTime(testDrive.startTime)} - {formatTime(testDrive.endTime)}
              </span>
              <span className="text-muted-foreground">({testDrive.duration} min)</span>
            </div>
          </div>

          <Separator />

          {/* Vehicle Details */}
          {testDrive.vehicle && (
            <>
              <div className="space-y-3">
                <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Car className="h-4 w-4" />
                  Vehicle
                </h4>
                <Link
                  to={`/vehicles/${testDrive.vehicleId}`}
                  className="flex items-center gap-3 rounded-lg border p-3 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/30">
                    <Car className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {testDrive.vehicle.year} {testDrive.vehicle.make} {testDrive.vehicle.model}
                    </p>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      {testDrive.vehicle.variant && <span>{testDrive.vehicle.variant}</span>}
                      {testDrive.vehicle.exteriorColor && (
                        <>
                          {testDrive.vehicle.variant && <span>·</span>}
                          <span>{testDrive.vehicle.exteriorColor}</span>
                        </>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground font-mono">Stock: {testDrive.vehicle.stockNumber}</p>
                  </div>
                </Link>
              </div>
              <Separator />
            </>
          )}

          {/* Guest Info */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-muted-foreground">Guest</h4>
            <div className="rounded-lg border p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                  <User className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium">{testDrive.guestName}</p>
                  {testDrive.contact && (
                    <Link to={`/contacts/${testDrive.contact.id}`} className="text-sm text-primary hover:underline">
                      View Contact
                    </Link>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <a href={`mailto:${testDrive.guestEmail}`} className="text-primary hover:underline">
                    {testDrive.guestEmail}
                  </a>
                </div>
                {testDrive.guestPhone && (
                  <div className="flex items-center gap-2 text-sm">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <a href={`tel:${testDrive.guestPhone}`} className="text-primary hover:underline">
                      {testDrive.guestPhone}
                    </a>
                  </div>
                )}
              </div>

              {/* Message Button */}
              {testDrive.contact && (
                <Button variant="outline" size="sm" className="w-full" onClick={() => onMessageGuest(testDrive)}>
                  <MessageSquare className="mr-2 h-4 w-4" />
                  Send Message
                </Button>
              )}
            </div>
          </div>

          <Separator />

          {/* Sales Rep Assignment */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <UserCog className="h-4 w-4" />
              Assigned Sales Rep
            </h4>
            <SalesRepSelector
              currentSalesRepId={testDrive.salesRepId}
              currentSalesRep={testDrive.salesRep}
              teamMembers={teamMembers}
              currentUserId={currentUserId}
              onAssign={handleAssignSalesRep}
              isUpdating={isUpdating}
            />
          </div>

          {/* Linked Deal */}
          {testDrive.deal && (
            <>
              <Separator />
              <div className="space-y-3">
                <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Briefcase className="h-4 w-4" />
                  Deal
                </h4>
                <Link
                  to={`/deals/${testDrive.deal.id}`}
                  className="flex items-center gap-3 rounded-lg border p-3 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30">
                    <Briefcase className="h-4 w-4 text-green-600 dark:text-green-400" />
                  </div>
                  <span className="font-medium">{testDrive.deal.name}</span>
                </Link>
              </div>
            </>
          )}

          {/* Driver License Info */}
          {(testDrive.licenseNumber || testDrive.licenseExpiry) && (
            <>
              <Separator />
              <div className="space-y-3">
                <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <CreditCard className="h-4 w-4" />
                  Driver's License
                </h4>
                <div className="rounded-lg border p-3 space-y-2 text-sm">
                  {testDrive.licenseNumber && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">License Number</span>
                      <span className="font-mono">{testDrive.licenseNumber}</span>
                    </div>
                  )}
                  {testDrive.licenseCode && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">License Code</span>
                      <span>{testDrive.licenseCode}</span>
                    </div>
                  )}
                  {testDrive.licenseExpiry && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Expiry Date</span>
                      <span>{format(parseISO(testDrive.licenseExpiry), 'dd MMM yyyy')}</span>
                    </div>
                  )}
                  {testDrive.isLearnerLicense && (
                    <Badge variant="outline" className="mt-1">
                      Learner License
                    </Badge>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Indemnity Status */}
          {testDrive.indemnityAccepted && (
            <>
              <Separator />
              <div className="space-y-3">
                <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4" />
                  Indemnity
                </h4>
                <div className="flex items-center gap-2 rounded-lg bg-green-50 dark:bg-green-900/20 p-3 text-sm">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <span className="text-green-700 dark:text-green-400">
                    Accepted{' '}
                    {testDrive.indemnityAcceptedAt &&
                      `on ${format(parseISO(testDrive.indemnityAcceptedAt), 'dd MMM yyyy')}`}
                  </span>
                </div>
              </div>
            </>
          )}

          {/* Survey Responses */}
          {testDrive.surveyResponses && (
            <>
              <Separator />
              <div className="space-y-3">
                <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Pre-Drive Survey
                </h4>
                <div className="rounded-lg border p-3 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Purchase Timeline</span>
                    <span>{getPurchaseTimelineLabel(testDrive.surveyResponses.purchaseTimeline)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Financing</span>
                    <span>{getFinancingLabel(testDrive.surveyResponses.financingPreference)}</span>
                  </div>
                  {testDrive.surveyResponses.hasTradeIn !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Has Trade-In</span>
                      <span>{testDrive.surveyResponses.hasTradeIn ? 'Yes' : 'No'}</span>
                    </div>
                  )}
                  {testDrive.surveyResponses.tradeInDetails && (
                    <div className="pt-2 border-t">
                      <span className="text-muted-foreground">Trade-In Vehicle</span>
                      <p className="mt-1">
                        {testDrive.surveyResponses.tradeInDetails.year} {testDrive.surveyResponses.tradeInDetails.make}{' '}
                        {testDrive.surveyResponses.tradeInDetails.model}
                      </p>
                    </div>
                  )}
                  {/* Marketing attribution - show new field if available, fallback to legacy */}
                  {(testDrive.marketingSource || testDrive.surveyResponses.howDidYouHear) && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">How did you hear about us?</span>
                      <span>
                        {testDrive.marketingSource
                          ? testDrive.marketingSource === 'OTHER' && testDrive.marketingSourceOther
                            ? `Other: ${testDrive.marketingSourceOther}`
                            : getMarketingSourceLabel(testDrive.marketingSource as MarketingSource)
                          : testDrive.surveyResponses.howDidYouHear}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Marketing Source (when no survey responses) */}
          {!testDrive.surveyResponses && testDrive.marketingSource && (
            <>
              <Separator />
              <div className="space-y-3">
                <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Marketing Attribution
                </h4>
                <div className="rounded-lg border p-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">How did you hear about us?</span>
                    <span>
                      {testDrive.marketingSource === 'OTHER' && testDrive.marketingSourceOther
                        ? `Other: ${testDrive.marketingSourceOther}`
                        : getMarketingSourceLabel(testDrive.marketingSource as MarketingSource)}
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Guest Notes */}
          {testDrive.guestNotes && (
            <>
              <Separator />
              <div className="space-y-3">
                <h4 className="text-sm font-medium text-muted-foreground">Notes from Guest</h4>
                <div className="rounded-lg bg-muted/50 p-3">
                  <p className="text-sm whitespace-pre-wrap">{testDrive.guestNotes}</p>
                </div>
              </div>
            </>
          )}

          {/* Internal Notes */}
          {testDrive.internalNotes && (
            <>
              <Separator />
              <div className="space-y-3">
                <h4 className="text-sm font-medium text-muted-foreground">Internal Notes</h4>
                <div className="rounded-lg bg-muted/50 p-3">
                  <p className="text-sm whitespace-pre-wrap">{testDrive.internalNotes}</p>
                </div>
              </div>
            </>
          )}

          {/* Outcome */}
          {testDrive.outcome && (
            <>
              <Separator />
              <div className="space-y-3">
                <h4 className="text-sm font-medium text-muted-foreground">Outcome</h4>
                <div className="rounded-lg bg-muted/50 p-3">
                  <p className="text-sm whitespace-pre-wrap">{testDrive.outcome}</p>
                </div>
              </div>
            </>
          )}

          {/* Cancellation Info */}
          {testDrive.status === 'CANCELLED' && (
            <>
              <Separator />
              <div className="space-y-3">
                <h4 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-destructive" />
                  Cancelled
                </h4>
                <div className="rounded-lg bg-destructive/10 p-3 space-y-1">
                  {testDrive.cancelledAt && <p className="text-sm">Cancelled on {formatDate(testDrive.cancelledAt)}</p>}
                  {testDrive.cancellationReason && (
                    <p className="text-sm text-muted-foreground">Reason: {testDrive.cancellationReason}</p>
                  )}
                </div>
              </div>
            </>
          )}

          <Separator />

          {/* Actions */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-muted-foreground">Actions</h4>
            <div className="flex flex-col gap-2">
              {canComplete && (
                <Button variant="outline" onClick={handleMarkComplete} disabled={isUpdating}>
                  {pendingAction === 'complete' ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle className="mr-2 h-4 w-4 text-green-500" />
                  )}
                  Mark as Completed
                </Button>
              )}
              {canMarkNoShow && (
                <Button variant="outline" onClick={handleMarkNoShow} disabled={isUpdating}>
                  {pendingAction === 'no_show' ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <AlertTriangle className="mr-2 h-4 w-4 text-yellow-500" />
                  )}
                  Mark as No Show
                </Button>
              )}
              {canCancel && (
                <Button
                  variant="outline"
                  className="text-destructive hover:text-destructive"
                  onClick={() => onCancel(testDrive)}
                  disabled={isUpdating}
                >
                  <XCircle className="mr-2 h-4 w-4" />
                  Cancel Test Drive
                </Button>
              )}
            </div>
          </div>

          {/* Booking Info */}
          {testDrive.bookedViaPublicLink && (
            <>
              <Separator />
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="h-4 w-4" />
                <span>Booked via public link</span>
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
