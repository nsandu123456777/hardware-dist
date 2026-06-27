import { memo } from 'react'
import { Handle, Position } from '@xyflow/react'
import { Play, Clock, Zap, Users, Lightbulb, Webhook, Pencil } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { TriggerType } from '@/types/marketing-hub'

interface StartNodeData {
  triggerType?: TriggerType
  triggerConfig?: Record<string, unknown>
  editable?: boolean
  onClick?: () => void
}

interface StartNodeProps {
  data: StartNodeData
}

export const StartNode = memo(({ data }: StartNodeProps) => {
  const { triggerType, triggerConfig, editable, onClick } = data || {}

  const getTriggerDisplay = () => {
    switch (triggerType) {
      case 'schedule':
        return {
          icon: <Clock className="h-5 w-5 text-white" />,
          gradient: 'from-violet-500 to-purple-600',
          shadow: 'shadow-violet-500/30',
          border: 'border-violet-400/50',
          textColor: 'text-violet-600 dark:text-violet-400',
          label: 'Scheduled',
        }
      case 'insight':
        return {
          icon: <Lightbulb className="h-5 w-5 text-white" />,
          gradient: 'from-amber-500 to-orange-600',
          shadow: 'shadow-amber-500/30',
          border: 'border-amber-400/50',
          textColor: 'text-amber-600 dark:text-amber-400',
          label: 'From Insight',
        }
      case 'event':
        return {
          icon: <Zap className="h-5 w-5 text-white" />,
          gradient: 'from-teal-500 to-emerald-600',
          shadow: 'shadow-teal-500/30',
          border: 'border-teal-400/50',
          textColor: 'text-teal-600 dark:text-teal-400',
          label: 'On Event',
        }
      case 'audience':
        return {
          icon: <Users className="h-5 w-5 text-white" />,
          gradient: 'from-blue-500 to-indigo-600',
          shadow: 'shadow-blue-500/30',
          border: 'border-blue-400/50',
          textColor: 'text-blue-600 dark:text-blue-400',
          label: 'Audience Entry',
        }
      case 'webhook':
        return {
          icon: <Webhook className="h-5 w-5 text-white" />,
          gradient: 'from-pink-500 to-rose-600',
          shadow: 'shadow-pink-500/30',
          border: 'border-pink-400/50',
          textColor: 'text-pink-600 dark:text-pink-400',
          label: 'Webhook',
        }
      default:
        return {
          icon: <Play className="ml-0.5 h-5 w-5 text-white" />,
          gradient: 'from-green-500 to-emerald-600',
          shadow: 'shadow-green-500/30',
          border: 'border-green-400/50',
          textColor: 'text-green-600 dark:text-green-400',
          label: 'Manual',
        }
    }
  }

  const display = getTriggerDisplay()

  const getSubtitle = () => {
    if (triggerType === 'schedule' && triggerConfig) {
      const cron = triggerConfig.cron as string
      if (cron) {
        if (cron.match(/^\d+ \d+ \* \* \*$/)) return 'Daily'
        if (cron.match(/^\d+ \* \* \* \*$/)) return 'Hourly'
        if (cron.match(/^\d+ \d+ \* \* \d$/)) return 'Weekly'
        return cron
      }
    }
    if (triggerType === 'insight' && triggerConfig) {
      return (triggerConfig.insightType as string) || 'Any insight'
    }
    if (triggerType === 'audience' && triggerConfig) {
      return (triggerConfig.audienceName as string) || 'Dynamic group'
    }
    return null
  }

  const subtitle = getSubtitle()

  return (
    <div
      className={cn('group relative flex flex-col items-center', editable && onClick && 'cursor-pointer')}
      onClick={onClick}
    >
      <div
        className={cn(
          `flex h-12 w-12 items-center justify-center rounded-full border-2 bg-gradient-to-br shadow-lg transition-transform group-hover:scale-105 ${display.gradient} ${display.shadow} ${display.border}`,
          editable &&
            onClick &&
            'group-hover:ring-2 group-hover:ring-primary/30 group-hover:ring-offset-2 group-hover:ring-offset-white dark:group-hover:ring-offset-gray-900'
        )}
      >
        {display.icon}
      </div>
      <span className={`mt-2 text-xs font-medium ${display.textColor}`}>{display.label}</span>
      {subtitle && (
        <span className="mt-0.5 max-w-[120px] truncate text-center text-[10px] text-muted-foreground">{subtitle}</span>
      )}
      {editable && onClick && (
        <div className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
          <Pencil className="h-3 w-3 text-white" />
        </div>
      )}
      <Handle
        type="source"
        position={Position.Bottom}
        id="default"
        className={`!h-3 !w-3 !border-2 !border-white/50 !bg-gradient-to-br ${display.gradient}`}
      />
    </div>
  )
})

StartNode.displayName = 'StartNode'
