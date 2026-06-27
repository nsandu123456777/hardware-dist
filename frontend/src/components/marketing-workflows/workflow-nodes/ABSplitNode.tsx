import { memo } from 'react'
import { Handle, Position } from '@xyflow/react'
import { SplitSquareVertical, Loader2, Check, X, Pencil } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface ABSplitNodeData {
  label: string
  variants?: Array<{
    id: string
    name: string
    weight: number
  }>
  config?: Record<string, unknown>
  status?: 'pending' | 'running' | 'completed' | 'failed' | 'skipped'
  selectedVariant?: string
  stepNumber?: number
  editable?: boolean
  onClick?: () => void
}

const getStatusStyles = (status?: string) => {
  switch (status) {
    case 'running':
      return 'ring-2 ring-pink-500 ring-offset-2 ring-offset-white dark:ring-offset-gray-900'
    case 'completed':
      return 'ring-2 ring-green-500 ring-offset-2 ring-offset-white dark:ring-offset-gray-900'
    case 'failed':
      return 'ring-2 ring-red-500 ring-offset-2 ring-offset-white dark:ring-offset-gray-900'
    default:
      return ''
  }
}

export const ABSplitNode = memo(({ data }: { data: ABSplitNodeData }) => {
  const statusStyles = getStatusStyles(data.status)
  const isEditable = data.editable && data.onClick
  const variants = data.variants || (data.config as { variants?: ABSplitNodeData['variants'] })?.variants || []

  return (
    <div className="group relative flex flex-col items-center">
      <Handle
        type="target"
        position={Position.Top}
        id="default"
        className="!h-3 !w-3 !border-2 !border-pink-300 !bg-pink-500"
      />

      <div
        className={cn(
          'min-w-[200px] rounded-xl border-2 border-pink-400/50 bg-white p-3 shadow-lg shadow-pink-500/10 transition-all dark:bg-gray-800',
          statusStyles,
          isEditable &&
            'cursor-pointer group-hover:ring-2 group-hover:ring-primary/50 group-hover:ring-offset-2 group-hover:ring-offset-white dark:group-hover:ring-offset-gray-900'
        )}
        onClick={data.onClick}
      >
        <div className="flex items-center gap-3">
          {data.stepNumber && (
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-pink-500/10 text-xs font-bold text-pink-700 dark:text-pink-400">
              {data.stepNumber}
            </div>
          )}

          <div className="rounded-lg bg-pink-500/10 p-2">
            {data.status === 'running' ? (
              <Loader2 className="h-4 w-4 animate-spin text-pink-600" />
            ) : data.status === 'completed' ? (
              <Check className="h-4 w-4 text-green-500" />
            ) : data.status === 'failed' ? (
              <X className="h-4 w-4 text-red-500" />
            ) : (
              <SplitSquareVertical className="h-4 w-4 text-pink-600" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">{data.label}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{variants.length} variants</p>
          </div>
        </div>

        {variants.length > 0 && (
          <div className="mt-2 flex gap-1">
            {variants.map((variant) => (
              <div
                key={variant.id}
                className={cn(
                  'flex-1 rounded px-2 py-1 text-center text-[10px]',
                  data.selectedVariant === variant.id
                    ? 'bg-pink-500 text-white'
                    : 'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400'
                )}
              >
                {variant.name} ({variant.weight}%)
              </div>
            ))}
          </div>
        )}
      </div>

      {isEditable && (
        <div className="absolute -right-1 -top-1 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-primary opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
          <Pencil className="h-3 w-3 text-white" />
        </div>
      )}

      {/* Variant output handles */}
      {variants.map((variant, index) => (
        <Handle
          key={variant.id}
          type="source"
          position={Position.Bottom}
          id={variant.id}
          className="!h-3 !w-3 !border-2 !border-pink-300 !bg-pink-500"
          style={{ left: `${((index + 1) / (variants.length + 1)) * 100}%` }}
        />
      ))}

      {/* Default output if no variants */}
      {variants.length === 0 && (
        <Handle
          type="source"
          position={Position.Bottom}
          id="default"
          className="!h-3 !w-3 !border-2 !border-pink-300 !bg-pink-500"
        />
      )}
    </div>
  )
})

ABSplitNode.displayName = 'ABSplitNode'
