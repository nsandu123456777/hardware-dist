import { cn } from '@/lib/utils'
import { StreamingText } from './StreamingText'
import { ToolResultRenderer } from '../tools'

export interface ToolResult {
  id: string
  name: string
  result: unknown
  status: 'pending' | 'complete' | 'error'
  error?: string
}

interface MessageBubbleProps {
  role: 'user' | 'assistant'
  content: string
  isStreaming?: boolean
  toolResults?: ToolResult[]
  timestamp?: Date
  onToolRegenerate?: (toolId: string) => void
  className?: string
}

/**
 * Message bubble styles using theme-aware colors
 */

// User bubble: gradient with shadow, flat corner on speech side
const userBubbleStyles = [
  'bg-gradient-to-br from-primary to-primary/90',
  'text-primary-foreground',
  'rounded-2xl rounded-tr-md', // Flat top-right corner (speech direction)
  'shadow-lg shadow-primary/20',
]

// Assistant bubble: solid background, flat corner on speech side
const assistantBubbleStyles = [
  'bg-muted',
  'text-foreground',
  'rounded-2xl rounded-tl-md', // Flat top-left corner (speech direction)
  'shadow-sm',
]

export function MessageBubble({
  role,
  content,
  isStreaming = false,
  toolResults,
  timestamp,
  onToolRegenerate,
  className,
}: MessageBubbleProps) {
  const isUser = role === 'user'

  return (
    <article
      role="article"
      aria-label={`${role} message`}
      className={cn('flex w-full', isUser ? 'justify-end' : 'justify-start', className)}
    >
      <div className={cn('max-w-[80%] px-4 py-2.5', isUser ? userBubbleStyles : assistantBubbleStyles)}>
        {isUser ? (
          <p className="text-sm whitespace-pre-wrap break-words">{content}</p>
        ) : (
          <StreamingText content={content} isStreaming={isStreaming} className="text-sm" />
        )}

        {/* Tool results rendered with interactive UI components */}
        {toolResults && toolResults.length > 0 && (
          <div className="mt-3 space-y-2">
            {toolResults.map((tool) => (
              <ToolResultRenderer
                key={tool.id}
                toolName={tool.name}
                result={tool.result}
                status={tool.status}
                error={tool.error}
                onRegenerate={onToolRegenerate ? () => onToolRegenerate(tool.id) : undefined}
              />
            ))}
          </div>
        )}

        {timestamp && (
          <time
            dateTime={timestamp.toISOString()}
            className={cn('block mt-1 text-xs', isUser ? 'text-primary-foreground/70' : 'text-muted-foreground')}
          >
            {timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </time>
        )}
      </div>
    </article>
  )
}
