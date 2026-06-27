/**
 * CollapsibleSection Component
 *
 * Reusable collapsible section for the contact panel.
 */

import { useState } from 'react'
import { ChevronRight, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'

interface CollapsibleSectionProps {
  title: string
  count?: number
  defaultOpen?: boolean
  onAdd?: () => void
  children: React.ReactNode
}

export function CollapsibleSection({ title, count, defaultOpen = false, onAdd, children }: CollapsibleSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen)

  return (
    <div className="border-b">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full items-center justify-between px-4 py-2.5 hover:bg-muted/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <ChevronRight className={cn('h-4 w-4 text-muted-foreground transition-transform', isOpen && 'rotate-90')} />
          <span className="text-sm font-medium">{title}</span>
          {count !== undefined && count > 0 && <span className="text-xs text-muted-foreground">({count})</span>}
        </div>
        {onAdd && (
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0"
            onClick={(e) => {
              e.stopPropagation()
              onAdd()
            }}
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
        )}
      </button>
      {isOpen && <div className="px-4 pb-3">{children}</div>}
    </div>
  )
}
