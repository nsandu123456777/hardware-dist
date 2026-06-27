import { memo } from 'react'
import { Handle, Position } from '@xyflow/react'
import {
  Mail,
  MessageSquare,
  Send,
  Sparkles,
  Database,
  Clock,
  SplitSquareVertical,
  Webhook,
  Repeat,
  Loader2,
  Check,
  X,
  Pencil,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { WorkflowNodeType } from '@/types/marketing-hub'

export interface ActionNodeData extends Record<string, unknown> {
  label: string
  actionType: WorkflowNodeType | string
  description?: string
  status?: 'pending' | 'running' | 'completed' | 'failed' | 'skipped'
  stepNumber?: number
  editable?: boolean
  onClick?: () => void
}

const getIcon = (actionType: string): LucideIcon => {
  switch (actionType) {
    case 'email':
      return Mail
    case 'sms':
      return MessageSquare
    case 'whatsapp':
      return Send
    case 'ai_generate':
      return Sparkles
    case 'crm_action':
      return Database
    case 'wait':
      return Clock
    case 'ab_split':
      return SplitSquareVertical
    case 'webhook':
      return Webhook
    case 'loop':
      return Repeat
    default:
      return Database
  }
}

const getColors = (actionType: string) => {
  switch (actionType) {
    case 'email':
      return {
        bg: 'bg-green-500/10 dark:bg-green-500/20',
        border: 'border-green-500/50',
        text: 'text-green-700 dark:text-green-400',
        icon: 'text-green-600 dark:text-green-400',
        shadow: 'shadow-green-500/10',
      }
    case 'sms':
      return {
        bg: 'bg-blue-500/10 dark:bg-blue-500/20',
        border: 'border-blue-500/50',
        text: 'text-blue-700 dark:text-blue-400',
        icon: 'text-blue-600 dark:text-blue-400',
        shadow: 'shadow-blue-500/10',
      }
    case 'whatsapp':
      return {
        bg: 'bg-emerald-500/10 dark:bg-emerald-500/20',
        border: 'border-emerald-500/50',
        text: 'text-emerald-700 dark:text-emerald-400',
        icon: 'text-emerald-600 dark:text-emerald-400',
        shadow: 'shadow-emerald-500/10',
      }
    case 'ai_generate':
      return {
        bg: 'bg-purple-500/10 dark:bg-purple-500/20',
        border: 'border-purple-500/50',
        text: 'text-purple-700 dark:text-purple-400',
        icon: 'text-purple-600 dark:text-purple-400',
        shadow: 'shadow-purple-500/10',
      }
    case 'crm_action':
      return {
        bg: 'bg-cyan-500/10 dark:bg-cyan-500/20',
        border: 'border-cyan-500/50',
        text: 'text-cyan-700 dark:text-cyan-400',
        icon: 'text-cyan-600 dark:text-cyan-400',
        shadow: 'shadow-cyan-500/10',
      }
    case 'wait':
      return {
        bg: 'bg-orange-500/10 dark:bg-orange-500/20',
        border: 'border-orange-500/50',
        text: 'text-orange-700 dark:text-orange-400',
        icon: 'text-orange-600 dark:text-orange-400',
        shadow: 'shadow-orange-500/10',
      }
    case 'ab_split':
      return {
        bg: 'bg-pink-500/10 dark:bg-pink-500/20',
        border: 'border-pink-500/50',
        text: 'text-pink-700 dark:text-pink-400',
        icon: 'text-pink-600 dark:text-pink-400',
        shadow: 'shadow-pink-500/10',
      }
    case 'webhook':
      return {
        bg: 'bg-indigo-500/10 dark:bg-indigo-500/20',
        border: 'border-indigo-500/50',
        text: 'text-indigo-700 dark:text-indigo-400',
        icon: 'text-indigo-600 dark:text-indigo-400',
        shadow: 'shadow-indigo-500/10',
      }
    default:
      return {
        bg: 'bg-slate-500/10 dark:bg-slate-500/20',
        border: 'border-slate-500/50',
        text: 'text-slate-700 dark:text-slate-400',
        icon: 'text-slate-600 dark:text-slate-400',
        shadow: 'shadow-slate-500/10',
      }
  }
}

const getStatusStyles = (status?: string) => {
  switch (status) {
    case 'running':
      return 'ring-2 ring-blue-500 ring-offset-2 ring-offset-white dark:ring-offset-gray-900'
    case 'completed':
      return 'ring-2 ring-green-500 ring-offset-2 ring-offset-white dark:ring-offset-gray-900'
    case 'failed':
      return 'ring-2 ring-red-500 ring-offset-2 ring-offset-white dark:ring-offset-gray-900'
    case 'skipped':
      return 'opacity-50'
    default:
      return ''
  }
}

export const ActionNode = memo(({ data }: { data: ActionNodeData }) => {
  const Icon = getIcon(data.actionType)
  const colors = getColors(data.actionType)
  const statusStyles = getStatusStyles(data.status)

  return (
    <div
      className={cn('group relative flex flex-col items-center', data.editable && data.onClick && 'cursor-pointer')}
      onClick={data.onClick}
    >
      <Handle
        type="target"
        position={Position.Top}
        id="default"
        className="!h-3 !w-3 !border-2 !border-border !bg-muted-foreground"
      />
      <div
        className={cn(
          'min-w-[180px] rounded-xl border-2 bg-white p-3 shadow-lg transition-all dark:bg-gray-800',
          colors.border,
          colors.shadow,
          statusStyles,
          data.editable &&
            data.onClick &&
            'group-hover:ring-2 group-hover:ring-primary/50 group-hover:ring-offset-2 group-hover:ring-offset-white dark:group-hover:ring-offset-gray-900'
        )}
      >
        <div className="flex items-center gap-3">
          {data.stepNumber && (
            <div
              className={cn(
                'flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold',
                colors.bg,
                colors.text
              )}
            >
              {data.stepNumber}
            </div>
          )}

          <div className={cn('rounded-lg p-2', colors.bg)}>
            {data.status === 'running' ? (
              <Loader2 className={cn('h-4 w-4 animate-spin', colors.icon)} />
            ) : data.status === 'completed' ? (
              <Check className="h-4 w-4 text-green-500" />
            ) : data.status === 'failed' ? (
              <X className="h-4 w-4 text-red-500" />
            ) : (
              <Icon className={cn('h-4 w-4', colors.icon)} />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">{data.label}</p>
            {data.description && <p className="mt-0.5 truncate text-xs text-muted-foreground">{data.description}</p>}
          </div>
        </div>
      </div>
      {data.editable && data.onClick && (
        <div className="absolute -right-1 -top-1 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-primary opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
          <Pencil className="h-3 w-3 text-white" />
        </div>
      )}
      <Handle
        type="source"
        position={Position.Bottom}
        id="default"
        className="!h-3 !w-3 !border-2 !border-border !bg-muted-foreground"
      />
    </div>
  )
})

ActionNode.displayName = 'ActionNode'
