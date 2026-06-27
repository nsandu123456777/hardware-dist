import * as React from 'react'
import { cn } from '@/lib/utils'
import { ThreadContainer, MessageBubble, ComposerInput, ThinkingIndicator } from './primitives'
import { useMessageReducer, generateId } from './hooks'

interface CommandCenterDemoProps {
  className?: string
}

/**
 * Demo component for testing Phase 1 primitives.
 * Simulates streaming responses without actual backend connection.
 * Will be replaced by MarketingCommandCenter in Phase 3.
 */
export function CommandCenterDemo({ className }: CommandCenterDemoProps) {
  const { messages, dispatch } = useMessageReducer()
  const [isStreaming, setIsStreaming] = React.useState(false)

  const simulateStreaming = React.useCallback(
    async (userMessage: string) => {
      // Create assistant message
      const assistantId = generateId()
      dispatch({ type: 'ADD_ASSISTANT_MESSAGE', payload: { id: assistantId } })
      setIsStreaming(true)

      // Simulate streaming response
      const responses = [
        `I received your message: "${userMessage}"\n\n`,
        'Let me help you with that. ',
        'Here are some options:\n\n',
        '1. **Generate Images** - Create promotional visuals\n',
        '2. **Write Copy** - Craft marketing content\n',
        '3. **Subject Lines** - Generate email subject lines\n',
        '4. **Brand Check** - Verify brand compliance\n\n',
        'What would you like to do?',
      ]

      for (const chunk of responses) {
        await new Promise((resolve) => setTimeout(resolve, 100 + Math.random() * 150))
        dispatch({ type: 'APPEND_CONTENT', payload: { id: assistantId, content: chunk } })
      }

      dispatch({ type: 'SET_STREAMING', payload: { id: assistantId, isStreaming: false } })
      setIsStreaming(false)
    },
    [dispatch]
  )

  const handleSubmit = React.useCallback(
    (content: string) => {
      dispatch({ type: 'ADD_USER_MESSAGE', payload: { content } })
      simulateStreaming(content)
    },
    [dispatch, simulateStreaming]
  )

  const handleClear = React.useCallback(() => {
    dispatch({ type: 'CLEAR_MESSAGES' })
  }, [dispatch])

  return (
    <div className={cn('flex flex-col h-full bg-background', className)}>
      {/* Header */}
      <header className="border-b px-4 py-3 flex items-center justify-between">
        <h1 className="text-sm font-semibold">AI Command Center Demo</h1>
        <button onClick={handleClear} className="text-xs text-muted-foreground hover:text-foreground">
          Clear
        </button>
      </header>

      {/* Messages */}
      <ThreadContainer className="flex-1">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-8">
            <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
              <span className="text-2xl">✨</span>
            </div>
            <h2 className="text-lg font-medium mb-2">AI Marketing Assistant</h2>
            <p className="text-sm text-muted-foreground max-w-md">
              Generate images, write copy, create subject lines, and check brand compliance. Type a message to get
              started.
            </p>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                role={msg.role}
                content={msg.content}
                isStreaming={msg.isStreaming}
                toolResults={msg.toolResults}
                timestamp={msg.timestamp}
              />
            ))}
            {isStreaming && messages[messages.length - 1]?.content === '' && (
              <div className="flex justify-start">
                <div className="bg-muted rounded-lg px-4 py-2.5">
                  <ThinkingIndicator />
                </div>
              </div>
            )}
          </>
        )}
      </ThreadContainer>

      {/* Composer */}
      <div className="border-t p-4">
        <ComposerInput
          onSubmit={handleSubmit}
          disabled={isStreaming}
          placeholder="Ask me to create images, write copy, or check brand compliance..."
        />
      </div>
    </div>
  )
}
