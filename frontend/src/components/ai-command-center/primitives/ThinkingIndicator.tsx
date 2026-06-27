import { cn } from '@/lib/utils'

interface ThinkingIndicatorProps {
  className?: string
}

/**
 * Thinking indicator with bouncing dots
 *
 * To revert to original muted style, change bg-primary to bg-muted-foreground/60
 */
export function ThinkingIndicator({ className }: ThinkingIndicatorProps) {
  return (
    <div role="status" aria-label="AI is thinking" className={cn('flex items-center gap-1.5 py-2', className)}>
      <span className="sr-only">AI is generating a response</span>
      <span className="h-2 w-2 rounded-full bg-primary/80 animate-bounce [animation-delay:-0.3s]" />
      <span className="h-2 w-2 rounded-full bg-primary/60 animate-bounce [animation-delay:-0.15s]" />
      <span className="h-2 w-2 rounded-full bg-primary/40 animate-bounce" />
    </div>
  )
}
