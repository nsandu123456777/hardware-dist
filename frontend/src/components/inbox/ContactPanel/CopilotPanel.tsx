/**
 * CopilotPanel Component
 *
 * AI assistant panel for conversation context.
 * Uses theme-aware colors for seamless integration with workspace styling.
 * Connected to the backend AI co-pilot service.
 */

import { useState, useRef, useEffect } from 'react'
import { FileText, Users, TrendingUp, MessageSquare, Lightbulb, Loader2, ArrowUp, Car, Link2 } from 'lucide-react'
import { cn } from '@/utils/cn'
import api from '@/lib/api'
import type { Conversation } from '@/hooks/api/useInbox'

interface CopilotPanelProps {
  conversation: Conversation
}

interface QuickAction {
  id: string
  label: string
  icon: React.ReactNode
  prompt: string
  action?: string // Backend action name
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}

interface SuggestedAction {
  id: string
  label: string
  description?: string
  action: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Action params vary by action type
  params?: Record<string, any>
}

interface CrossChannelInfo {
  hasOtherChannels: boolean
  channelCount: number
  channels: string[]
}

interface CopilotResponse {
  response: string
  suggestedActions?: SuggestedAction[]
  matchedVehicles?: Array<{
    id: string
    make: string
    model: string
    year: number
    stockNumber: string | null
    price: number | null
  }>
  crossChannelInfo?: CrossChannelInfo
}

const quickActions: QuickAction[] = [
  {
    id: 'summarize',
    label: 'Summarize',
    icon: <FileText className="h-3.5 w-3.5" />,
    prompt: 'Summarize this conversation',
    action: 'summarize',
  },
  {
    id: 'sentiment',
    label: 'Sentiment',
    icon: <TrendingUp className="h-3.5 w-3.5" />,
    prompt: 'What is the sentiment of this conversation?',
    action: 'sentiment',
  },
  {
    id: 'about-contact',
    label: 'About contact',
    icon: <Users className="h-3.5 w-3.5" />,
    prompt: 'Tell me about this contact',
    action: 'about_contact',
  },
  {
    id: 'suggest-reply',
    label: 'Suggest reply',
    icon: <MessageSquare className="h-3.5 w-3.5" />,
    prompt: 'Suggest a reply to this conversation',
    action: 'suggest_reply',
  },
  {
    id: 'next-steps',
    label: 'Next steps',
    icon: <Lightbulb className="h-3.5 w-3.5" />,
    prompt: 'What should be the next steps?',
    action: 'next_steps',
  },
  {
    id: 'suggest-vehicles',
    label: 'Find vehicles',
    icon: <Car className="h-3.5 w-3.5" />,
    prompt: 'Suggest vehicles that might interest this customer',
    action: 'suggest_vehicles',
  },
]

export function CopilotPanel({ conversation }: CopilotPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [suggestedActions, setSuggestedActions] = useState<SuggestedAction[]>([])
  const [crossChannelInfo, setCrossChannelInfo] = useState<CrossChannelInfo | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Hide quick actions after first message
  const hasMessages = messages.length > 0

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Reset messages when conversation changes
  useEffect(() => {
    setMessages([])
    setSuggestedActions([])
    setCrossChannelInfo(null)
  }, [conversation.id])

  const handleSend = async (prompt?: string, action?: string) => {
    const messageText = prompt || input.trim()
    if (!messageText || isLoading) return

    const userMessage = createUserMessage(messageText)
    setMessages((prev) => [...prev, userMessage])
    setInput('')
    setSuggestedActions([])
    setIsLoading(true)

    try {
      const response = await fetchCopilotResponse(messageText, action)
      const assistantMessage = createAssistantMessage(response.response)
      setMessages((prev) => [...prev, assistantMessage])

      if (response.suggestedActions && response.suggestedActions.length > 0) {
        setSuggestedActions(response.suggestedActions)
      }

      if (response.crossChannelInfo?.hasOtherChannels) {
        setCrossChannelInfo(response.crossChannelInfo)
      }
    } catch (error) {
      console.error('Copilot error:', error)
      const errorMessage = createAssistantMessage(
        "I'm having trouble connecting right now. Please try again in a moment."
      )
      setMessages((prev) => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  const createUserMessage = (content: string): ChatMessage => ({
    id: `user-${Date.now()}`,
    role: 'user',
    content,
    timestamp: new Date(),
  })

  const createAssistantMessage = (content: string): ChatMessage => ({
    id: `assistant-${Date.now()}`,
    role: 'assistant',
    content,
    timestamp: new Date(),
  })

  const fetchCopilotResponse = async (messageText: string, action?: string): Promise<CopilotResponse> => {
    if (action) {
      const res = await api.post<{ success: boolean; data: CopilotResponse }>(
        `/inbox/conversations/${conversation.id}/copilot/actions/${action}`
      )
      return res.data.data
    }

    const res = await api.post<{ success: boolean; data: CopilotResponse }>(
      `/inbox/conversations/${conversation.id}/copilot/chat`,
      { message: messageText, includeHistory: true }
    )
    return res.data.data
  }

  const handleSuggestedAction = (action: SuggestedAction) => {
    const actionHandlers: Record<string, () => void> = {
      suggest_reply: () => handleSend('Please draft a professional reply to the customer', 'suggest_reply'),
      suggest_vehicles: () => handleSend("Find vehicles matching this customer's interests", 'suggest_vehicles'),
      create_test_drive: () => handleSend(`I'd like to ${action.label.toLowerCase()}`),
      create_deal: () => handleSend(`I'd like to ${action.label.toLowerCase()}`),
    }

    const handler = actionHandlers[action.action]
    if (handler) {
      handler()
    } else {
      handleSend(action.label)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="relative flex flex-col h-full overflow-hidden bg-background">
      {/* Content container */}
      <div className="relative flex flex-col h-full">
        {/* Cross-channel indicator */}
        {crossChannelInfo && crossChannelInfo.hasOtherChannels && (
          <div className="flex items-center gap-2 px-4 py-2 bg-muted/50 border-b border-border">
            <Link2 className="h-3.5 w-3.5 text-primary" />
            <span className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground">Cross-channel context:</span>{' '}
              {crossChannelInfo.channels.map((ch) => ch.charAt(0).toUpperCase() + ch.slice(1)).join(', ')}
            </span>
          </div>
        )}

        {/* Quick Actions - centered, hidden after first message */}
        {!hasMessages && (
          <div className="flex-1 flex flex-col items-center justify-center p-6 gap-2">
            {quickActions.map((action) => (
              <button
                key={action.id}
                onClick={() => handleSend(action.prompt, action.action)}
                disabled={isLoading}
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

        {/* Chat messages area */}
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
                  <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
                </div>
              </div>
            ))}

            {/* Loading indicator */}
            {isLoading && (
              <div className="flex gap-3">
                <div className="rounded-2xl rounded-tl-md px-4 py-3 bg-muted">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:-0.3s]" />
                    <span className="w-2 h-2 bg-primary/70 rounded-full animate-bounce [animation-delay:-0.15s]" />
                    <span className="w-2 h-2 bg-primary/40 rounded-full animate-bounce" />
                  </div>
                </div>
              </div>
            )}

            {/* Suggested Actions */}
            {suggestedActions.length > 0 && !isLoading && (
              <div className="flex flex-wrap gap-2 mt-3">
                {suggestedActions.map((action) => (
                  <button
                    key={action.id}
                    onClick={() => handleSuggestedAction(action)}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium',
                      'rounded-full',
                      'bg-primary/10',
                      'text-primary',
                      'border border-primary/20',
                      'hover:bg-primary/20',
                      'transition-colors duration-200'
                    )}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}

        {/* Input area */}
        <div className="p-4 border-t bg-background">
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
              type="text"
              placeholder="Ask anything..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading}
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
              disabled={!input.trim() || isLoading}
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-full',
                'bg-primary text-primary-foreground',
                'hover:bg-primary/90',
                'disabled:opacity-50 disabled:cursor-not-allowed',
                'transition-colors duration-200'
              )}
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowUp className="h-4 w-4" strokeWidth={2.5} />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
