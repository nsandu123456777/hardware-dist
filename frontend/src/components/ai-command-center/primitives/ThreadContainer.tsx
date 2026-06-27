import * as React from 'react'
import { cn } from '@/lib/utils'

interface ThreadContainerProps {
  children: React.ReactNode
  className?: string
}

export const ThreadContainer = React.forwardRef<HTMLDivElement, ThreadContainerProps>(
  ({ children, className }, ref) => {
    const containerRef = React.useRef<HTMLDivElement>(null)
    const [autoScroll, setAutoScroll] = React.useState(true)

    // Combine forwarded ref with internal ref
    React.useImperativeHandle(ref, () => containerRef.current!)

    // Auto-scroll to bottom when children change (if autoScroll is enabled)
    React.useEffect(() => {
      if (autoScroll && containerRef.current) {
        containerRef.current.scrollTop = containerRef.current.scrollHeight
      }
    }, [children, autoScroll])

    // Detect manual scroll to disable auto-scroll
    const handleScroll = React.useCallback(() => {
      if (!containerRef.current) return

      const { scrollTop, scrollHeight, clientHeight } = containerRef.current
      const isAtBottom = scrollHeight - scrollTop - clientHeight < 50
      setAutoScroll(isAtBottom)
    }, [])

    return (
      <div
        ref={containerRef}
        role="log"
        aria-live="polite"
        aria-label="Conversation messages"
        onScroll={handleScroll}
        className={cn('flex-1 overflow-y-auto p-4 space-y-4', className)}
      >
        {children}
        {/* Scroll anchor */}
        <div aria-hidden="true" />
      </div>
    )
  }
)

ThreadContainer.displayName = 'ThreadContainer'
