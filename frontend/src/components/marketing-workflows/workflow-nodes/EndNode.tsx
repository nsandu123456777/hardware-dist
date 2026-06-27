import { memo } from 'react'
import { Handle, Position } from '@xyflow/react'
import { Square } from 'lucide-react'

export const EndNode = memo(() => {
  return (
    <div className="flex flex-col items-center">
      <Handle
        type="target"
        position={Position.Top}
        id="default"
        className="!h-3 !w-3 !border-2 !border-red-300 !bg-red-500"
      />
      <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-red-400/50 bg-gradient-to-br from-red-500 to-rose-600 shadow-lg shadow-red-500/30">
        <Square className="h-4 w-4 text-white" fill="white" />
      </div>
      <span className="mt-2 text-xs font-medium text-red-600 dark:text-red-400">End</span>
    </div>
  )
})

EndNode.displayName = 'EndNode'
