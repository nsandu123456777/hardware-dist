import { memo } from 'react'
import { Handle, Position } from '@xyflow/react'
import { GitBranch, Loader2, Check, X, Pencil } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface ConditionNodeData {
  label: string
  condition?: string
  config?: Record<string, unknown>
  status?: 'pending' | 'running' | 'completed' | 'failed' | 'skipped'
  conditionMet?: boolean
  stepNumber?: number
  editable?: boolean
  onClick?: () => void
}

const formatOperator = (operator: string) => {
  switch (operator) {
    case 'equals':
      return '='
    case 'not_equals':
      return '≠'
    case 'greater_than':
      return '>'
    case 'less_than':
      return '<'
    case 'greater_than_or_equals':
      return '≥'
    case 'less_than_or_equals':
      return '≤'
    case 'contains':
      return 'contains'
    case 'not_contains':
      return 'not contains'
    case 'is_empty':
      return 'is empty'
    case 'is_not_empty':
      return 'is not empty'
    default:
      return operator
  }
}

const getStatusStyles = (status?: string) => {
  switch (status) {
    case 'running':
      return 'ring-2 ring-amber-500 ring-offset-2 ring-offset-white dark:ring-offset-gray-900'
    case 'completed':
      return 'ring-2 ring-green-500 ring-offset-2 ring-offset-white dark:ring-offset-gray-900'
    case 'failed':
      return 'ring-2 ring-red-500 ring-offset-2 ring-offset-white dark:ring-offset-gray-900'
    default:
      return ''
  }
}

export const ConditionNode = memo(({ data }: { data: ConditionNodeData }) => {
  const statusStyles = getStatusStyles(data.status)
  const isEditable = data.editable && data.onClick

  const getConditionText = () => {
    if (data.condition) return data.condition
    const config = data.config as { rules?: Array<{ field: string; operator: string; value?: unknown }> } | undefined
    if (config?.rules?.[0]) {
      const rule = config.rules[0]
      return `${rule.field} ${formatOperator(rule.operator)} ${rule.value ?? ''}`
    }
    return 'If condition'
  }

  const conditionText = getConditionText()

  return (
    <div className="group relative flex flex-col items-center">
      <Handle
        type="target"
        position={Position.Top}
        id="default"
        className="!h-3 !w-3 !border-2 !border-amber-300 !bg-amber-500"
      />

      <div
        className={cn('relative transition-transform', statusStyles, isEditable && 'cursor-pointer hover:scale-105')}
        style={{ width: 100, height: 100 }}
        onClick={data.onClick}
      >
        <div
          className={cn(
            'absolute inset-0 rotate-45 border-2 border-amber-400 bg-gradient-to-br from-amber-50 to-amber-100 shadow-lg transition-all dark:from-amber-900/30 dark:to-amber-800/30',
            isEditable && 'group-hover:border-amber-500 group-hover:from-amber-100 group-hover:to-amber-200'
          )}
          style={{ margin: 10 }}
        />

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {data.stepNumber && (
            <div className="absolute -top-1 left-1/2 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white">
              {data.stepNumber}
            </div>
          )}

          {isEditable && (
            <div className="absolute -right-2 -top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-amber-400 bg-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 dark:bg-gray-800">
              <Pencil className="h-3 w-3 text-amber-600" />
            </div>
          )}

          <div className="mb-1 rounded-lg bg-amber-500/20 p-2">
            {data.status === 'running' ? (
              <Loader2 className="h-5 w-5 animate-spin text-amber-600" />
            ) : data.status === 'completed' ? (
              <Check className="h-5 w-5 text-green-600" />
            ) : data.status === 'failed' ? (
              <X className="h-5 w-5 text-red-600" />
            ) : (
              <GitBranch className="h-5 w-5 text-amber-600" />
            )}
          </div>

          <p className="max-w-[80px] truncate px-1 text-center text-[10px] font-medium text-amber-700 dark:text-amber-400">
            {data.label}
          </p>
        </div>
      </div>

      <p className="mt-1 max-w-[120px] truncate text-center text-[9px] text-muted-foreground">{conditionText}</p>

      {data.status === 'completed' && data.conditionMet !== undefined && (
        <div
          className={cn(
            'mt-1 rounded px-2 py-0.5 text-[10px] font-medium',
            data.conditionMet
              ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
              : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
          )}
        >
          {data.conditionMet ? 'True' : 'False'}
        </div>
      )}

      <Handle
        type="source"
        position={Position.Bottom}
        id="true"
        className="!h-3 !w-3 !border-2 !border-green-300 !bg-green-500"
        style={{ left: '25%' }}
      />

      <Handle
        type="source"
        position={Position.Bottom}
        id="false"
        className="!h-3 !w-3 !border-2 !border-red-300 !bg-red-500"
        style={{ left: '75%' }}
      />
    </div>
  )
})

ConditionNode.displayName = 'ConditionNode'
