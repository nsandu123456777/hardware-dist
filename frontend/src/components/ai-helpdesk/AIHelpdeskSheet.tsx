/**
 * AIHelpdeskSheet Component
 *
 * Global AI assistant panel that slides in from the right.
 * Uses theme-aware colors for seamless integration with workspace styling.
 * Features RAG capabilities for inventory, finance, and customer data.
 */

import { useState, useRef, useEffect, useCallback } from 'react'
import { Search, Calculator, Car, HelpCircle, Loader2, ArrowUp, X, Bot, RotateCcw } from 'lucide-react'
import * as SheetPrimitive from '@radix-ui/react-dialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'
import { useAIHelpdeskStore } from '@/store/ai-helpdesk'
import { useStreamHelpdeskMessage } from '@/hooks/api/useAIHelpdesk'

interface QuickAction {
  id: string
  label: string
  icon: React.ReactNode
  prompt: string
}

interface ToolResult {
  name: string
  result: unknown
}

const quickActions: QuickAction[] = [
  {
    id: 'search-inventory',
    label: 'Search inventory',
    icon: <Search className="h-3.5 w-3.5" />,
    prompt: 'What vehicles do we have in stock?',
  },
  {
    id: 'calculate-finance',
    label: 'Calculate finance',
    icon: <Calculator className="h-3.5 w-3.5" />,
    prompt: 'Help me calculate finance options',
  },
  {
    id: 'find-vehicle',
    label: 'Find a vehicle',
    icon: <Car className="h-3.5 w-3.5" />,
    prompt: 'I need help finding a specific vehicle',
  },
  {
    id: 'help',
    label: 'Help me with...',
    icon: <HelpCircle className="h-3.5 w-3.5" />,
    prompt: 'What can you help me with?',
  },
]

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  toolResults?: ToolResult[]
  isStreaming?: boolean
}

export function AIHelpdeskSheet() {
  const { isOpen, close, conversationId, setConversationId, startNewConversation } = useAIHelpdeskStore()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [pendingToolResults, setPendingToolResults] = useState<ToolResult[]>([])
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Streaming hook
  const {
    streamMessage,
    isStreaming,
    streamedText,
    reset: resetStream,
  } = useStreamHelpdeskMessage({
    onText: () => {
      // Text is handled via streamedText state
    },
    onToolStart: (_name) => {
      // Tool execution started - could show loading indicator if needed
    },
    onToolResult: (name, _id, result) => {
      setPendingToolResults((prev) => [...prev, { name, result }])
    },
    onDone: (newConversationId, toolResults) => {
      // Update conversation ID if this is a new conversation
      if (!conversationId && newConversationId) {
        setConversationId(newConversationId)
      }

      // Finalize the assistant message
      setMessages((prev) => {
        const updated = [...prev]
        const lastIdx = updated.length - 1
        if (lastIdx >= 0 && updated[lastIdx].role === 'assistant') {
          updated[lastIdx] = {
            ...updated[lastIdx],
            content: streamedText,
            isStreaming: false,
            toolResults: toolResults || pendingToolResults,
          }
        }
        return updated
      })
      setPendingToolResults([])
      resetStream()
    },
    onError: (message) => {
      console.error('Helpdesk error:', message)
      setMessages((prev) => {
        const updated = [...prev]
        const lastIdx = updated.length - 1
        if (lastIdx >= 0 && updated[lastIdx].role === 'assistant') {
          updated[lastIdx] = {
            ...updated[lastIdx],
            content: "I'm having trouble right now. Please try again.",
            isStreaming: false,
          }
        }
        return updated
      })
      resetStream()
    },
  })

  // Update streaming message content
  useEffect(() => {
    if (isStreaming && streamedText) {
      setMessages((prev) => {
        const updated = [...prev]
        const lastIdx = updated.length - 1
        if (lastIdx >= 0 && updated[lastIdx].role === 'assistant' && updated[lastIdx].isStreaming) {
          updated[lastIdx] = {
            ...updated[lastIdx],
            content: streamedText,
          }
        }
        return updated
      })
    }
  }, [isStreaming, streamedText])

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, streamedText])

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }, [isOpen])

  const handleSend = useCallback(
    async (prompt?: string) => {
      const messageText = prompt || input.trim()
      if (!messageText || isStreaming) return

      // Add user message
      const userMessage: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content: messageText,
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, userMessage])
      setInput('')

      // Add placeholder assistant message for streaming
      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: '',
        timestamp: new Date(),
        isStreaming: true,
      }
      setMessages((prev) => [...prev, assistantMessage])

      // Start streaming
      await streamMessage({
        message: messageText,
        conversationId: conversationId || undefined,
      })
    },
    [input, isStreaming, conversationId, streamMessage]
  )

  const handleNewConversation = () => {
    setMessages([])
    startNewConversation()
    resetStream()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const hasMessages = messages.length > 0

  return (
    <SheetPrimitive.Root open={isOpen} onOpenChange={(open) => !open && close()}>
      <SheetPrimitive.Portal>
        <SheetPrimitive.Overlay className="fixed inset-0 z-50 bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <SheetPrimitive.Content
          className={cn(
            'fixed z-50 bg-background shadow-lg transition ease-in-out',
            'data-[state=closed]:duration-300 data-[state=open]:duration-500',
            'data-[state=open]:animate-in data-[state=closed]:animate-out',
            'inset-y-0 right-0 h-full w-full sm:max-w-lg border-l',
            'data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right',
            'flex flex-col overflow-hidden'
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b shrink-0 bg-muted/50">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Bot className="h-4 w-4" />
              </div>
              <SheetPrimitive.Title className="text-base font-semibold">AI Assistant</SheetPrimitive.Title>
            </div>
            <div className="flex items-center gap-1">
              {hasMessages && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={handleNewConversation}
                  title="New conversation"
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              )}
              <SheetPrimitive.Close asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <X className="h-4 w-4" />
                </Button>
              </SheetPrimitive.Close>
            </div>
          </div>

          {/* Content area */}
          <div className="relative flex-1 flex flex-col overflow-hidden bg-background">
            {/* Content */}
            <div className="relative flex flex-col h-full">
              {/* Quick Actions - shown when no messages */}
              {!hasMessages && (
                <div className="flex-1 flex flex-col items-center justify-center p-6 gap-2">
                  <p className="text-sm text-muted-foreground mb-4">How can I help you today?</p>
                  {quickActions.map((action) => (
                    <button
                      key={action.id}
                      onClick={() => handleSend(action.prompt)}
                      disabled={isStreaming}
                      className={cn(
                        'inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium',
                        'rounded-full',
                        'bg-background',
                        'border border-border',
                        'text-muted-foreground',
                        'hover:bg-muted hover:text-foreground',
                        'hover:border-primary/50',
                        'transition-colors duration-200',
                        'disabled:opacity-50 disabled:cursor-not-allowed'
                      )}
                    >
                      <span className="text-primary">{action.icon}</span>
                      <span>{action.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Chat messages */}
              {hasMessages && (
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={cn('flex gap-3', message.role === 'user' ? 'flex-row-reverse' : 'flex-row')}
                    >
                      <div
                        className={cn(
                          'max-w-[85%] rounded-2xl px-4 py-3 text-sm',
                          message.role === 'user'
                            ? ['bg-primary text-primary-foreground rounded-tr-md shadow-sm']
                            : ['bg-muted text-foreground rounded-tl-md']
                        )}
                      >
                        {message.content ? (
                          <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
                        ) : message.isStreaming ? (
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:-0.3s]" />
                            <span className="w-2 h-2 bg-primary/70 rounded-full animate-bounce [animation-delay:-0.15s]" />
                            <span className="w-2 h-2 bg-primary/40 rounded-full animate-bounce" />
                          </div>
                        ) : null}

                        {/* Tool results indicator */}
                        {message.toolResults && message.toolResults.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-border/50">
                            <p className="text-xs text-muted-foreground">
                              Used: {message.toolResults.map((t) => t.name.replace(/_/g, ' ')).join(', ')}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  <div ref={messagesEndRef} />
                </div>
              )}

              {/* Input area */}
              <div className="p-4 shrink-0 border-t bg-background">
                <div
                  className={cn(
                    'flex items-center gap-2 p-1.5 pl-4',
                    'rounded-full',
                    'bg-muted/50',
                    'border border-border',
                    'focus-within:border-primary/50',
                    'transition-colors duration-200'
                  )}
                >
                  <input
                    ref={inputRef}
                    type="text"
                    placeholder="Ask anything..."
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={isStreaming}
                    className={cn(
                      'flex-1 bg-transparent border-0 outline-none focus-visible:outline-none',
                      'text-sm text-foreground',
                      'placeholder:text-muted-foreground',
                      'disabled:opacity-50'
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => handleSend()}
                    disabled={!input.trim() || isStreaming}
                    className={cn(
                      'flex h-9 w-9 items-center justify-center rounded-full',
                      'bg-primary text-primary-foreground',
                      'hover:bg-primary/90',
                      'disabled:opacity-50 disabled:cursor-not-allowed',
                      'transition-colors duration-200'
                    )}
                  >
                    {isStreaming ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ArrowUp className="h-4 w-4" strokeWidth={2.5} />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </SheetPrimitive.Content>
      </SheetPrimitive.Portal>
    </SheetPrimitive.Root>
  )
}
