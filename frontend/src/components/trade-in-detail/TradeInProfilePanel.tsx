import { Link } from 'react-router-dom'
import {
  Calendar,
  Car,
  Clock,
  Hash,
  MapPin,
  Tag,
  FileText,
  CheckCircle2,
  XCircle,
  ExternalLink,
  ImageOff,
  ChevronRight,
  User,
  Phone,
  Mail,
  AlertTriangle,
  Package,
} from 'lucide-react'
import { differenceInDays, parseISO } from 'date-fns'
import { cn } from '@/utils/cn'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { CollapsibleProfileSection, ProfileField } from '@/components/contact-detail/CollapsibleProfileSection'
import { TradeInStatusBadge } from '@/components/trade-ins/TradeInStatusBadge'
import { formatCurrency } from '@/lib/currency'
import { formatDate } from '@/utils/format'
import type { TradeIn, ConditionRating } from '@/types/trade-in'

interface TradeInProfilePanelProps {
  tradeIn: TradeIn
  heroImageUrl: string | null
  onEdit: () => void
  onViewGallery: () => void
  className?: string
}

const CONDITION_LABELS: Record<ConditionRating, string> = {
  EXCELLENT: 'Excellent',
  GOOD: 'Good',
  FAIR: 'Fair',
  POOR: 'Poor',
}

const CONDITION_COLORS: Record<ConditionRating, string> = {
  EXCELLENT: 'bg-green-500/10 text-green-600',
  GOOD: 'bg-blue-500/10 text-blue-600',
  FAIR: 'bg-amber-500/10 text-amber-600',
  POOR: 'bg-red-500/10 text-red-600',
}

/**
 * TradeInProfilePanel
 *
 * Left-side panel displaying trade-in profile information with collapsible sections.
 * Follows the VehicleProfilePanel pattern for consistency.
 */
export function TradeInProfilePanel({
  tradeIn,
  heroImageUrl,
  onEdit,
  onViewGallery,
  className,
}: TradeInProfilePanelProps) {
  // Calculate days since submission
  const daysSinceSubmission = tradeIn.createdAt ? differenceInDays(new Date(), parseISO(tradeIn.createdAt)) : null

  // Get primary contact
  const primaryContact = tradeIn.contacts?.find((c) => c.isPrimary)

  // Can edit when PENDING or APPRAISED
  const canEdit = ['PENDING', 'APPRAISED'].includes(tradeIn.status)

  return (
    <div className={cn('flex flex-col', className)}>
      {/* Header: Hero Image Thumbnail + Title */}
      <div className="flex flex-col items-center text-center pb-4 border-b">
        {/* Hero Image Thumbnail */}
        <button
          onClick={onViewGallery}
          className="relative w-full aspect-video rounded-lg overflow-hidden bg-muted mb-3 group cursor-pointer"
        >
          {heroImageUrl ? (
            <img
              src={heroImageUrl}
              alt={`${tradeIn.year} ${tradeIn.make} ${tradeIn.model}`}
              className="w-full h-full object-cover transition-transform group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground">
              <ImageOff className="h-8 w-8 mb-1" />
              <span className="text-xs">No image</span>
            </div>
          )}
          {/* Hover overlay */}
          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <span className="text-white text-xs font-medium flex items-center gap-1">
              View Gallery
              <ChevronRight className="h-3 w-3" />
            </span>
          </div>
          {/* Condition badge */}
          {tradeIn.overallCondition && (
            <Badge className={cn('absolute top-2 left-2 text-[10px]', CONDITION_COLORS[tradeIn.overallCondition])}>
              {CONDITION_LABELS[tradeIn.overallCondition]}
            </Badge>
          )}
          {/* Damage badge */}
          {tradeIn.hasDamage && (
            <Badge variant="destructive" className="absolute top-2 right-2 text-[10px]">
              <AlertTriangle className="h-3 w-3 mr-1" />
              Damage
            </Badge>
          )}
        </button>

        {/* Vehicle Title */}
        <h2 className="text-base font-semibold">
          {tradeIn.year} {tradeIn.make} {tradeIn.model}
        </h2>
        {tradeIn.variant && <p className="text-xs text-muted-foreground mt-0.5">{tradeIn.variant}</p>}

        {/* Status Badge */}
        <div className="mt-3">
          <TradeInStatusBadge tradeInId={tradeIn.id} status={tradeIn.status} editable={canEdit} />
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto py-2">
        {/* Quick Stats */}
        <CollapsibleProfileSection title="Quick Stats" onEdit={onEdit} defaultOpen={true}>
          <div className="space-y-2 pl-6">
            {daysSinceSubmission !== null && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Days Since Submission</span>
                <span
                  className={cn(
                    'text-xs font-medium',
                    daysSinceSubmission > 14 && 'text-destructive',
                    daysSinceSubmission > 7 && daysSinceSubmission <= 14 && 'text-orange-500'
                  )}
                >
                  {daysSinceSubmission}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Mileage</span>
              <span className="text-xs font-medium">
                {tradeIn.mileage.toLocaleString()} {tradeIn.mileageUnit}
              </span>
            </div>
            {tradeIn.hasServiceHistory && (
              <div className="flex items-center gap-1.5 text-xs text-green-600">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Service History Available</span>
              </div>
            )}
            {tradeIn.hasDamage && (
              <div className="flex items-center gap-1.5 text-xs text-destructive">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>Has Damage</span>
              </div>
            )}
          </div>
        </CollapsibleProfileSection>

        <Separator />

        {/* Valuation */}
        <CollapsibleProfileSection title="Valuation" icon={Tag} defaultOpen={true}>
          <div className="space-y-2 pl-6">
            {tradeIn.marketValue && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Market Value</span>
                <span className="text-xs text-muted-foreground">
                  {formatCurrency(tradeIn.marketValue, tradeIn.currency)}
                </span>
              </div>
            )}
            {tradeIn.offeredValue && (
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Offered</span>
                <span className="text-xs font-medium">{formatCurrency(tradeIn.offeredValue, tradeIn.currency)}</span>
              </div>
            )}
            {tradeIn.acceptedValue && (
              <>
                <Separator className="my-2" />
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Accepted</span>
                  <span className="text-sm font-semibold text-primary">
                    {formatCurrency(tradeIn.acceptedValue, tradeIn.currency)}
                  </span>
                </div>
              </>
            )}
            {!tradeIn.marketValue && !tradeIn.offeredValue && !tradeIn.acceptedValue && (
              <p className="text-xs text-muted-foreground">No valuation yet</p>
            )}
          </div>
        </CollapsibleProfileSection>

        <Separator />

        {/* Identifiers */}
        <CollapsibleProfileSection title="Identifiers" icon={Hash} defaultOpen={true}>
          <div className="space-y-3 pl-6">
            {tradeIn.registrationNo && (
              <ProfileField
                label="Registration"
                value={<span className="font-mono">{tradeIn.registrationNo}</span>}
                icon={FileText}
              />
            )}
            {tradeIn.vin && (
              <ProfileField
                label="VIN"
                value={<span className="font-mono text-[10px] break-all">{tradeIn.vin}</span>}
                icon={Car}
              />
            )}
          </div>
        </CollapsibleProfileSection>

        <Separator />

        {/* Primary Contact */}
        {primaryContact && (
          <>
            <CollapsibleProfileSection title="Contact" icon={User} defaultOpen={true}>
              <div className="space-y-2 pl-6">
                <Link
                  to={`/contacts/${primaryContact.contact.id}`}
                  className="text-sm font-medium hover:underline flex items-center gap-1"
                >
                  {primaryContact.contact.firstName} {primaryContact.contact.lastName}
                  <ExternalLink className="h-3 w-3" />
                </Link>
                {primaryContact.contact.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                    <a
                      href={`mailto:${primaryContact.contact.email}`}
                      className="text-xs text-muted-foreground hover:text-foreground"
                    >
                      {primaryContact.contact.email}
                    </a>
                  </div>
                )}
                {primaryContact.contact.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                    <a
                      href={`tel:${primaryContact.contact.phone}`}
                      className="text-xs text-muted-foreground hover:text-foreground"
                    >
                      {primaryContact.contact.phone}
                    </a>
                  </div>
                )}
                {tradeIn.contacts && tradeIn.contacts.length > 1 && (
                  <p className="text-[10px] text-muted-foreground">+{tradeIn.contacts.length - 1} other contact(s)</p>
                )}
              </div>
            </CollapsibleProfileSection>
            <Separator />
          </>
        )}

        {/* Timeline */}
        <CollapsibleProfileSection title="Timeline" icon={Calendar} defaultOpen={false}>
          <div className="space-y-3 pl-6">
            <ProfileField label="Submitted" value={formatDate(tradeIn.createdAt)} icon={Calendar} />
            {tradeIn.appraisedAt && (
              <ProfileField label="Appraised" value={formatDate(tradeIn.appraisedAt)} icon={Clock} />
            )}
            {tradeIn.convertedVehicle && <ProfileField label="Converted" value="Yes" icon={CheckCircle2} />}
          </div>
        </CollapsibleProfileSection>

        <Separator />

        {/* Branch */}
        <CollapsibleProfileSection title="Branch" icon={MapPin} defaultOpen={false}>
          <div className="pl-6">
            <div className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span className="text-sm">{tradeIn.branch.name}</span>
            </div>
            {tradeIn.branch.code && (
              <p className="text-xs text-muted-foreground mt-1 ml-5">Code: {tradeIn.branch.code}</p>
            )}
          </div>
        </CollapsibleProfileSection>

        <Separator />

        {/* Converted Vehicle Link */}
        {tradeIn.convertedVehicle && (
          <>
            <CollapsibleProfileSection title="Converted Vehicle" icon={Package} defaultOpen={true}>
              <div className="pl-6">
                <Link
                  to={`/vehicles/${tradeIn.convertedVehicle.id}`}
                  className="flex items-center gap-2 text-sm font-medium text-green-600 hover:underline"
                >
                  <Package className="h-3.5 w-3.5" />
                  Stock #{tradeIn.convertedVehicle.stockNumber}
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            </CollapsibleProfileSection>
            <Separator />
          </>
        )}

        {/* Service History */}
        <CollapsibleProfileSection title="Service History" icon={FileText} defaultOpen={false}>
          <div className="pl-6">
            <div className="flex items-center gap-2">
              {tradeIn.hasServiceHistory ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  <span className="text-sm">Available</span>
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Not available</span>
                </>
              )}
            </div>
          </div>
        </CollapsibleProfileSection>
      </div>
    </div>
  )
}
