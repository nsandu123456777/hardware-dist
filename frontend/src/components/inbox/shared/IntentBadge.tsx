/* eslint-disable react-refresh/only-export-components -- Exports getIntentPriority/shouldShowIntentBadge helpers alongside component */
/**
 * IntentBadge Component
 *
 * Displays a visual badge indicating the AI-classified intent of a conversation.
 * Only shown for high-priority automotive intents.
 */

import { Car, Flame, AlertTriangle, Calendar, Banknote, Repeat, MessageSquare, Wrench, Package } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

// Intent configuration with icons, colors, and labels
const INTENT_CONFIG: Record<
  string,
  {
    icon: React.ElementType
    color: string
    bgColor: string
    label: string
    shortLabel: string
    priority: number
  }
> = {
  READY_TO_BUY: {
    icon: Flame,
    color: 'text-red-600 dark:text-red-400',
    bgColor: 'bg-red-100 dark:bg-red-900/30',
    label: 'Ready to Buy - High Intent',
    shortLabel: 'Hot',
    priority: 1,
  },
  COMPLAINT: {
    icon: AlertTriangle,
    color: 'text-amber-600 dark:text-amber-400',
    bgColor: 'bg-amber-100 dark:bg-amber-900/30',
    label: 'Complaint - Requires Attention',
    shortLabel: 'Complaint',
    priority: 2,
  },
  NEGOTIATION: {
    icon: MessageSquare,
    color: 'text-orange-600 dark:text-orange-400',
    bgColor: 'bg-orange-100 dark:bg-orange-900/30',
    label: 'Negotiating - Active Deal',
    shortLabel: 'Negotiating',
    priority: 3,
  },
  TEST_DRIVE_REQUEST: {
    icon: Calendar,
    color: 'text-green-600 dark:text-green-400',
    bgColor: 'bg-green-100 dark:bg-green-900/30',
    label: 'Test Drive Request',
    shortLabel: 'Test Drive',
    priority: 4,
  },
  FINANCE_INQUIRY: {
    icon: Banknote,
    color: 'text-purple-600 dark:text-purple-400',
    bgColor: 'bg-purple-100 dark:bg-purple-900/30',
    label: 'Finance Inquiry',
    shortLabel: 'Finance',
    priority: 5,
  },
  TRADE_IN_INQUIRY: {
    icon: Repeat,
    color: 'text-teal-600 dark:text-teal-400',
    bgColor: 'bg-teal-100 dark:bg-teal-900/30',
    label: 'Trade-in Inquiry',
    shortLabel: 'Trade-in',
    priority: 6,
  },
  VEHICLE_INQUIRY: {
    icon: Car,
    color: 'text-blue-600 dark:text-blue-400',
    bgColor: 'bg-blue-100 dark:bg-blue-900/30',
    label: 'Vehicle Inquiry',
    shortLabel: 'Inquiry',
    priority: 7,
  },
  PRICE_INQUIRY: {
    icon: Banknote,
    color: 'text-indigo-600 dark:text-indigo-400',
    bgColor: 'bg-indigo-100 dark:bg-indigo-900/30',
    label: 'Price Inquiry',
    shortLabel: 'Price',
    priority: 8,
  },
  SERVICE_INQUIRY: {
    icon: Wrench,
    color: 'text-gray-600 dark:text-gray-400',
    bgColor: 'bg-gray-100 dark:bg-gray-800/50',
    label: 'Service Inquiry',
    shortLabel: 'Service',
    priority: 9,
  },
  PARTS_INQUIRY: {
    icon: Package,
    color: 'text-gray-600 dark:text-gray-400',
    bgColor: 'bg-gray-100 dark:bg-gray-800/50',
    label: 'Parts Inquiry',
    shortLabel: 'Parts',
    priority: 10,
  },
}

// Intents that should NOT show a badge (too generic)
const HIDDEN_INTENTS = ['GENERAL_INQUIRY', 'FOLLOW_UP', 'AVAILABILITY_INQUIRY', 'OTHER']

interface IntentBadgeProps {
  intent: string | null | undefined
  confidence?: number | null
  showLabel?: boolean
  size?: 'sm' | 'md'
  className?: string
}

export function IntentBadge({ intent, confidence, showLabel = false, size = 'sm', className }: IntentBadgeProps) {
  // Don't render for null/undefined or hidden intents
  if (!intent || HIDDEN_INTENTS.includes(intent)) {
    return null
  }

  const config = INTENT_CONFIG[intent]

  // Fallback for unknown intents
  if (!config) {
    return null
  }

  const Icon = config.icon
  const iconSize = size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'
  const textSize = size === 'sm' ? 'text-[10px]' : 'text-xs'
  const padding = showLabel ? 'px-1.5 py-0.5' : 'p-1'

  const badge = (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full font-medium',
        config.bgColor,
        config.color,
        padding,
        textSize,
        className
      )}
    >
      <Icon className={iconSize} />
      {showLabel && <span>{config.shortLabel}</span>}
    </span>
  )

  // Wrap in tooltip when not showing label
  if (!showLabel) {
    return (
      <TooltipProvider delayDuration={300}>
        <Tooltip>
          <TooltipTrigger asChild>{badge}</TooltipTrigger>
          <TooltipContent side="top" className="text-xs">
            <p className="font-medium">{config.label}</p>
            {confidence !== null && confidence !== undefined && (
              <p className="text-muted-foreground">Confidence: {Math.round(confidence * 100)}%</p>
            )}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    )
  }

  return badge
}

/**
 * Get intent priority for sorting (lower is higher priority)
 */
export function getIntentPriority(intent: string | null | undefined): number {
  if (!intent) return 999
  return INTENT_CONFIG[intent]?.priority ?? 999
}

/**
 * Check if an intent should be displayed as a badge
 */
export function shouldShowIntentBadge(intent: string | null | undefined): boolean {
  if (!intent) return false
  if (HIDDEN_INTENTS.includes(intent)) return false
  return !!INTENT_CONFIG[intent]
}
