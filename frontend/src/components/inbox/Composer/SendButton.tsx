/**
 * SendButton Component
 *
 * Circular glassy send button with ArrowUp icon.
 * Supports primary (default) and amber (private note) variants.
 */

import { ArrowUp, Loader2 } from 'lucide-react'
import { cn } from '@/utils/cn'

type SendButtonVariant = 'primary' | 'amber'

interface SendButtonProps {
  onClick: () => void
  disabled?: boolean
  isLoading?: boolean
  variant?: SendButtonVariant
  ariaLabel?: string
  title?: string
  className?: string
}

export function SendButton({
  onClick,
  disabled = false,
  isLoading = false,
  variant = 'primary',
  ariaLabel = 'Send message',
  title = 'Send (⌘↵)',
  className,
}: SendButtonProps) {
  const isDisabled = disabled || isLoading

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isDisabled}
      aria-label={ariaLabel}
      title={title}
      className={cn(
        'flex h-9 w-9 items-center justify-center rounded-full transition-all duration-200',
        'ring-1 ring-inset ring-white/20',
        variant === 'amber'
          ? ['bg-gradient-to-br from-amber-400 to-amber-500', 'hover:from-amber-500 hover:to-amber-600', 'text-white']
          : ['bg-gradient-to-br from-primary to-primary/90', 'text-primary-foreground'],
        isDisabled && 'opacity-50 cursor-not-allowed',
        className
      )}
    >
      {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" strokeWidth={2.5} />}
    </button>
  )
}
