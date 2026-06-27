import * as React from 'react'
import { Plus, X } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from './button'

export interface FABAction {
  icon: React.ElementType
  label: string
  description?: string
  onClick: () => void
  disabled?: boolean
}

interface FloatingActionButtonProps {
  actions: FABAction[]
  className?: string
}

/**
 * FloatingActionButton (FAB) component
 *
 * A floating action button that expands to show a menu of quick actions.
 * Positioned fixed at bottom-right of the viewport.
 */
export function FloatingActionButton({ actions, className }: FloatingActionButtonProps) {
  const [isOpen, setIsOpen] = React.useState(false)
  const containerRef = React.useRef<HTMLDivElement>(null)

  // Close menu when clicking outside
  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  // Close menu on escape key
  React.useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('keydown', handleEscape)
      return () => document.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen])

  const handleActionClick = (action: FABAction) => {
    if (!action.disabled) {
      action.onClick()
      setIsOpen(false)
    }
  }

  return (
    <div ref={containerRef} className={cn('fixed bottom-6 right-6 z-50 flex flex-col items-end gap-2', className)}>
      {/* Action Menu */}
      <div
        className={cn(
          'flex flex-col gap-1 transition-all duration-200 ease-out origin-bottom-right',
          isOpen ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 translate-y-2 pointer-events-none'
        )}
      >
        <div className="rounded-lg border bg-popover p-1.5 shadow-lg">
          {actions.map((action, index) => {
            const Icon = action.icon
            return (
              <button
                key={index}
                onClick={() => handleActionClick(action)}
                disabled={action.disabled}
                className={cn(
                  'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors',
                  'hover:bg-accent hover:text-accent-foreground',
                  'focus:bg-accent focus:text-accent-foreground focus:outline-none',
                  action.disabled && 'opacity-50 cursor-not-allowed'
                )}
              >
                <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="flex flex-col">
                  <span className="font-medium">{action.label}</span>
                  {action.description && <span className="text-xs text-muted-foreground">{action.description}</span>}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Main FAB Button */}
      <Button
        size="icon"
        className={cn('h-12 w-12 rounded-full shadow-lg transition-transform duration-200', isOpen && 'rotate-45')}
        onClick={() => setIsOpen(!isOpen)}
        aria-label={isOpen ? 'Close menu' : 'Open quick actions'}
        aria-expanded={isOpen}
      >
        {isOpen ? <X className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
      </Button>
    </div>
  )
}
