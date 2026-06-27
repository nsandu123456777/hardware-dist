import {
  Car,
  Sparkles,
  ArrowLeftRight,
  ShieldCheck,
  Wrench,
  FileText,
  Package,
  Users,
  Percent,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/utils/cn'
import type { LineItemType } from '@/types/api'
import { LINE_ITEM_TYPE_CONFIG } from '@/types/api'

const iconMap: Record<string, LucideIcon> = {
  Car,
  Sparkles,
  ArrowLeftRight,
  ShieldCheck,
  Wrench,
  FileText,
  Package,
  Users,
  Percent,
}

interface LineItemTypeIconProps {
  type: LineItemType
  className?: string
  showLabel?: boolean
}

export function LineItemTypeIcon({ type, className, showLabel = false }: LineItemTypeIconProps): JSX.Element {
  const config = LINE_ITEM_TYPE_CONFIG[type]
  const IconComponent = iconMap[config.icon] || FileText

  return (
    <span className={cn('inline-flex items-center gap-1', className)}>
      <IconComponent className={cn('h-3.5 w-3.5', config.color)} />
      {showLabel && <span className="text-xs text-muted-foreground">{config.label}</span>}
    </span>
  )
}
