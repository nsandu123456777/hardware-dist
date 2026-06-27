/**
 * AI Agent Chat Component
 * Conversational interface for the AI marketing assistant
 */

import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useSendAgentMessage, useConversation, useStreamAgentMessage, type AgentMessage } from '@/hooks/api/useAIAgent'
import { useBrandIdentities } from '@/hooks/api/useBrands'
import type { BrandIdentity } from '@/types/brand'
import {
  Send,
  Loader2,
  Bot,
  User,
  Sparkles,
  Image as ImageIcon,
  FileText,
  CheckCircle2,
  XCircle,
  MessageSquare,
  FolderHeart,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { SaveToBrandHubDialog } from './SaveToBrandHubDialog'

interface AIAgentChatProps {
  initialBrandId?: string
  initialConversationId?: string
  className?: string
  enableStreaming?: boolean
}

interface ChatMessage extends AgentMessage {
  isLoading?: boolean
}

interface ImageToSave {
  url: string
  width?: number
  height?: number
  generationId?: string
}

export function AIAgentChat({
  initialBrandId,
  initialConversationId,
  className,
  enableStreaming = true,
}: AIAgentChatProps) {
  const [brandId, setBrandId] = useState(initialBrandId || '')
  const [conversationId, setConversationId] = useState<string | null>(initialConversationId || null)
  const [inputValue, setInputValue] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [imageToSave, setImageToSave] = useState<ImageToSave | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const { data: brandsData } = useBrandIdentities({ limit: 100 })
  const brands: BrandIdentity[] = brandsData?.brands || []

  const { data: existingConversation } = useConversation(conversationId)
  const sendMutation = useSendAgentMessage()
  const streamHook = useStreamAgentMessage()

  // Load existing conversation messages
  useEffect(() => {
    if (existingConversation?.messages) {
      setMessages(existingConversation.messages)
    }
  }, [existingConversation])

  // Scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  const handleSend = async () => {
    const message = inputValue.trim()
    if (!message || sendMutation.isPending || streamHook.isStreaming) return

    // Add user message to UI
    const userMessage: ChatMessage = {
      role: 'user',
      content: message,
      timestamp: new Date(),
    }
    setMessages((prev) => [...prev, userMessage])
    setInputValue('')

    if (enableStreaming) {
      // Add streaming message placeholder
      const streamingMessage: ChatMessage = {
        role: 'assistant',
        content: '',
        timestamp: new Date(),
        isLoading: true,
      }
      setMessages((prev) => [...prev, streamingMessage])

      // Stream the response
      await streamHook.streamMessage(
        {
          message,
          brandId: brandId || undefined,
          conversationId: conversationId || undefined,
        },
        {
          onText: (content) => {
            setMessages((prev) => {
              const newMessages = [...prev]
              const lastMessage = newMessages[newMessages.length - 1]
              if (lastMessage && lastMessage.role === 'assistant') {
                lastMessage.content += content
                lastMessage.isLoading = false
              }
              return [...newMessages]
            })
          },
          onToolStart: (_name) => {
            // Tool execution started - could show indicator in future
          },
          onToolResult: (name, result) => {
            setMessages((prev) => {
              const newMessages = [...prev]
              const lastMessage = newMessages[newMessages.length - 1]
              if (lastMessage && lastMessage.role === 'assistant') {
                if (!lastMessage.toolCalls) {
                  lastMessage.toolCalls = []
                }
                lastMessage.toolCalls.push({
                  name,
                  arguments: {},
                  result,
                })
              }
              return [...newMessages]
            })
          },
          onComplete: (newConversationId) => {
            if (!conversationId) {
              setConversationId(newConversationId)
            }
          },
          onError: (error) => {
            setMessages((prev) => prev.filter((m) => !m.isLoading))
            toast.error('Failed to send message', {
              description: error,
            })
          },
        }
      )
    } else {
      // Use non-streaming fallback
      const loadingMessage: ChatMessage = {
        role: 'assistant',
        content: '',
        timestamp: new Date(),
        isLoading: true,
      }
      setMessages((prev) => [...prev, loadingMessage])

      try {
        const result = await sendMutation.mutateAsync({
          message,
          brandId: brandId || undefined,
          conversationId: conversationId || undefined,
        })

        // Update conversation ID if new
        if (!conversationId) {
          setConversationId(result.conversationId)
        }

        // Replace loading message with actual response
        setMessages((prev) => {
          const newMessages = prev.filter((m) => !m.isLoading)
          return [
            ...newMessages,
            {
              role: 'assistant',
              content: result.response,
              timestamp: new Date(),
              toolCalls: result.toolResults?.map((tr) => ({
                name: tr.name,
                arguments: {},
                result: tr.result,
              })),
            },
          ]
        })
      } catch (error) {
        // Remove loading message and show error
        setMessages((prev) => prev.filter((m) => !m.isLoading))
        toast.error('Failed to send message', {
          description: error instanceof Error ? error.message : 'An error occurred',
        })
      }
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const renderToolResult = (toolCall: NonNullable<AgentMessage['toolCalls']>[number]) => {
    const result = toolCall.result as Record<string, unknown>
    const isSuccess = result?.success === true

    return (
      <div
        key={toolCall.name}
        className={cn(
          'text-xs p-2 rounded border mt-2',
          isSuccess ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
        )}
      >
        <div className="flex items-center gap-1 font-medium">
          {isSuccess ? (
            <CheckCircle2 className="h-3 w-3 text-green-600" />
          ) : (
            <XCircle className="h-3 w-3 text-red-600" />
          )}
          <span className="capitalize">{toolCall.name.replace(/_/g, ' ')}</span>
        </div>

        {/* Show generated images */}
        {toolCall.name === 'generate_images' &&
          isSuccess &&
          (result as { images?: Array<{ url: string; width?: number; height?: number }> }).images && (
            <div className="grid grid-cols-2 gap-2 mt-2">
              {(
                result as { images: Array<{ url: string; width?: number; height?: number }>; generationId?: string }
              ).images.map((img, i) => (
                <div key={i} className="relative group">
                  <img src={img.url} alt={`Generated ${i + 1}`} className="rounded border w-full" />
                  <button
                    onClick={() =>
                      setImageToSave({
                        url: img.url,
                        width: img.width,
                        height: img.height,
                        generationId: (result as { generationId?: string }).generationId,
                      })
                    }
                    className="absolute bottom-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity bg-black/70 hover:bg-black/90 text-white text-[10px] px-1.5 py-0.5 rounded flex items-center gap-1"
                    title="Save to Brand Hub"
                  >
                    <FolderHeart className="h-3 w-3" />
                    Save
                  </button>
                </div>
              ))}
            </div>
          )}

        {/* Show generated copy */}
        {toolCall.name === 'generate_copy' &&
          isSuccess &&
          (result as { variations?: Array<{ content: string }> }).variations && (
            <div className="mt-2 space-y-2">
              {(result as { variations: Array<{ content: string }> }).variations.map((v, i) => (
                <div key={i} className="bg-white p-2 rounded border text-xs">
                  {v.content}
                </div>
              ))}
            </div>
          )}

        {/* Show subject lines */}
        {toolCall.name === 'generate_subject_lines' &&
          isSuccess &&
          (result as { subjectLines?: string[] }).subjectLines && (
            <ul className="mt-2 space-y-1">
              {(result as { subjectLines: string[] }).subjectLines.map((line, i) => (
                <li key={i} className="bg-white p-1 rounded border">
                  {line}
                </li>
              ))}
            </ul>
          )}

        {/* Show vehicle description */}
        {toolCall.name === 'generate_vehicle_description' &&
          isSuccess &&
          (result as { description?: string }).description && (
            <div className="mt-2 bg-white p-2 rounded border">{(result as { description: string }).description}</div>
          )}

        {/* Show brand compliance */}
        {toolCall.name === 'check_brand_compliance' && isSuccess && (
          <div className="mt-2">
            <div className="flex items-center gap-2">
              <span>Score: {(result as { score?: number }).score}%</span>
              <span
                className={cn(
                  'px-1.5 py-0.5 rounded text-xs',
                  (result as { passed?: boolean }).passed ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                )}
              >
                {(result as { passed?: boolean }).passed ? 'Passed' : 'Failed'}
              </span>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <Card className={cn('flex flex-col h-[600px]', className)}>
      <CardHeader className="pb-3 border-b">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <Bot className="h-4 w-4" />
            AI Marketing Assistant
          </CardTitle>
          <Select value={brandId || 'none'} onValueChange={(v) => setBrandId(v === 'none' ? '' : v)}>
            <SelectTrigger className="w-48 h-8">
              <SelectValue placeholder="Select brand context" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No brand</SelectItem>
              {brands.map((brand) => (
                <SelectItem key={brand.id} value={brand.id}>
                  {brand.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col p-0">
        {/* Messages Area */}
        <ScrollArea className="flex-1 p-4" ref={scrollRef}>
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground">
              <Sparkles className="h-12 w-12 mb-4 opacity-50" />
              <h3 className="font-medium mb-2">How can I help you today?</h3>
              <p className="text-xs max-w-sm">
                I can help you generate images, write marketing copy, create email subject lines, and more. Try asking
                me to:
              </p>
              <div className="mt-4 space-y-2 text-xs">
                <button
                  onClick={() => setInputValue('Generate a hero image for our new SUV lineup')}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-muted hover:bg-muted/80"
                >
                  <ImageIcon className="h-3 w-3" />
                  Generate a hero image
                </button>
                <button
                  onClick={() => setInputValue('Write email copy for our winter sale promotion')}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-muted hover:bg-muted/80"
                >
                  <FileText className="h-3 w-3" />
                  Write marketing copy
                </button>
                <button
                  onClick={() => setInputValue('Create 5 subject lines for our monthly newsletter')}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-muted hover:bg-muted/80"
                >
                  <MessageSquare className="h-3 w-3" />
                  Create subject lines
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((msg, index) => (
                <div key={index} className={cn('flex gap-3', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                  {msg.role === 'assistant' && (
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <Bot className="h-4 w-4 text-primary" />
                    </div>
                  )}
                  <div
                    className={cn(
                      'max-w-[80%] rounded-lg px-4 py-2',
                      msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted'
                    )}
                  >
                    {msg.isLoading && !msg.content ? (
                      <div className="flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span className="text-sm">Thinking...</span>
                      </div>
                    ) : (
                      <>
                        <p className="text-sm whitespace-pre-wrap">
                          {msg.content}
                          {streamHook.isStreaming && msg.role === 'assistant' && (
                            <span className="inline-block w-1.5 h-4 bg-current ml-1 animate-pulse" />
                          )}
                        </p>
                        {msg.toolCalls && msg.toolCalls.length > 0 && (
                          <div className="mt-2">{msg.toolCalls.map(renderToolResult)}</div>
                        )}
                      </>
                    )}
                  </div>
                  {msg.role === 'user' && (
                    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>

        {/* Input Area */}
        <div className="p-4 border-t">
          <div className="flex gap-2">
            <Input
              ref={inputRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask me to generate images, write copy, or check brand compliance..."
              className="h-10"
              disabled={sendMutation.isPending || streamHook.isStreaming}
            />
            <Button
              onClick={handleSend}
              disabled={!inputValue.trim() || sendMutation.isPending || streamHook.isStreaming}
              className="h-10 px-4"
            >
              {sendMutation.isPending || streamHook.isStreaming ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
          {brandId && (
            <p className="text-xs text-muted-foreground mt-2">
              Using brand context: <span className="font-medium">{brands.find((b) => b.id === brandId)?.name}</span>
            </p>
          )}
        </div>
      </CardContent>

      {/* Save to Brand Hub Dialog */}
      <SaveToBrandHubDialog
        open={!!imageToSave}
        onOpenChange={(open) => !open && setImageToSave(null)}
        imageUrl={imageToSave?.url || ''}
        imageWidth={imageToSave?.width}
        imageHeight={imageToSave?.height}
        generationId={imageToSave?.generationId}
        initialBrandId={brandId || undefined}
      />
    </Card>
  )
}
