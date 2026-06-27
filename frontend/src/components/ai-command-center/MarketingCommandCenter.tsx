import * as React from 'react'
import { AlertCircle, History, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ThreadContainer, MessageBubble, ComposerInput, ThinkingIndicator, PromptSuggestions } from './primitives'
import type { ComposerInputRef } from './primitives/ComposerInput'
import { CommandCenterHeader, BrandSidebar } from './layout'
import { useMessageOrchestrator, useConversationHistory, useKeyboardShortcuts } from './hooks'
import { useBrandIdentity } from '@/hooks/api/useBrands'

interface MarketingCommandCenterProps {
  initialBrandId?: string
  className?: string
}

export function MarketingCommandCenter({ initialBrandId, className }: MarketingCommandCenterProps) {
  const [selectedBrandId, setSelectedBrandId] = React.useState<string | null>(initialBrandId || null)
  const [sidebarOpen, setSidebarOpen] = React.useState(false)

  const composerRef = React.useRef<ComposerInputRef>(null)

  const { messages, isStreaming, isConnecting, error, sendMessage, cancelStream, clearMessages, retryLastMessage } =
    useMessageOrchestrator({ brandId: selectedBrandId || undefined })

  const { conversations, saveConversation, loadConversation, createNewConversation } = useConversationHistory()

  // Get brand name for suggestions
  const { data: selectedBrand } = useBrandIdentity(selectedBrandId || '')

  // Auto-save conversation when messages change
  React.useEffect(() => {
    if (messages.length > 0 && !isStreaming) {
      saveConversation(messages, selectedBrandId)
    }
  }, [messages, isStreaming, selectedBrandId, saveConversation])

  // Keyboard shortcuts
  useKeyboardShortcuts({
    onFocusComposer: () => composerRef.current?.focus(),
    onNewConversation: () => {
      clearMessages()
      createNewConversation()
    },
    onCancel: () => {
      if (isStreaming) {
        cancelStream()
      }
    },
    onToggleSidebar: () => {
      if (selectedBrandId) {
        setSidebarOpen((prev) => !prev)
      }
    },
    enabled: true,
  })

  // Focus composer after streaming ends
  React.useEffect(() => {
    if (!isStreaming) {
      setTimeout(() => {
        composerRef.current?.focus()
      }, 100)
    }
  }, [isStreaming])

  const handleSubmit = React.useCallback(
    async (content: string) => {
      await sendMessage(content)
    },
    [sendMessage]
  )

  const handlePromptSelect = React.useCallback(
    (prompt: string) => {
      handleSubmit(prompt)
    },
    [handleSubmit]
  )

  const handleBrandChange = React.useCallback((brandId: string | null) => {
    setSelectedBrandId(brandId)
    if (!brandId) {
      setSidebarOpen(false)
    }
  }, [])

  const handleLoadConversation = React.useCallback(
    (convId: string) => {
      const loadedMessages = loadConversation(convId)
      if (loadedMessages) {
        // We need to reload the page state - for now just clear and the user
        // can see the history. Full restore would require more complex state management.
        clearMessages()
        // The orchestrator doesn't support loading messages directly,
        // so we show the conversation in history for reference
      }
    },
    [loadConversation, clearMessages]
  )

  const handleNewConversation = React.useCallback(() => {
    clearMessages()
    createNewConversation()
  }, [clearMessages, createNewConversation])

  // Check if we should show thinking indicator
  const showThinking =
    isConnecting || (isStreaming && messages.length > 0 && messages[messages.length - 1]?.content === '')

  return (
    <div className={cn('flex h-full bg-background', className)}>
      {/* Main content */}
      <div className="flex flex-col flex-1 min-w-0">
        {/* Header */}
        <div className="border-b px-3 py-1.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <CommandCenterHeader
              selectedBrandId={selectedBrandId}
              onBrandChange={handleBrandChange}
              onClear={clearMessages}
              onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
              isStreaming={isStreaming}
              onCancelStream={cancelStream}
              hasMessages={messages.length > 0}
            />
          </div>

          <div className="flex items-center gap-1">
            {/* History dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8" title="Conversation history">
                  <History className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuItem onClick={handleNewConversation}>
                  <Plus className="h-4 w-4 mr-2" />
                  New conversation
                </DropdownMenuItem>
                {conversations.length > 0 && (
                  <>
                    <DropdownMenuSeparator />
                    <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Recent</div>
                    {conversations.slice(0, 5).map((conv) => (
                      <DropdownMenuItem
                        key={conv.id}
                        onClick={() => handleLoadConversation(conv.id)}
                        className="flex flex-col items-start"
                      >
                        <span className="truncate w-full text-sm">{conv.title}</span>
                        <span className="text-xs text-muted-foreground">
                          {new Date(conv.updatedAt).toLocaleDateString()}
                        </span>
                      </DropdownMenuItem>
                    ))}
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Messages */}
        <ThreadContainer className="flex-1 min-h-0">
          {messages.length === 0 ? (
            <PromptSuggestions
              brandId={selectedBrandId || undefined}
              brandName={selectedBrand?.name}
              onSelect={handlePromptSelect}
            />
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
              {showThinking && (
                <div className="flex justify-start">
                  <div className="bg-muted rounded-lg px-4 py-2.5">
                    <ThinkingIndicator />
                  </div>
                </div>
              )}
            </>
          )}
        </ThreadContainer>

        {/* Error display */}
        {error && (
          <div className="px-4 py-2 bg-destructive/10 border-t border-destructive/20 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 text-destructive text-sm">
              <AlertCircle className="h-4 w-4" />
              <span className="truncate">{error}</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={retryLastMessage}
              className="text-destructive hover:text-destructive shrink-0"
            >
              Retry
            </Button>
          </div>
        )}

        {/* Composer */}
        <div className="p-4 shrink-0">
          <ComposerInput
            ref={composerRef}
            onSubmit={handleSubmit}
            disabled={isStreaming}
            placeholder={
              selectedBrand
                ? `Ask me to create ${selectedBrand.name} branded content...`
                : 'Ask me to create images, write copy, or check brand compliance...'
            }
          />
          <div className="mt-2 text-[10px] text-muted-foreground text-center">
            <kbd className="px-1 py-0.5 rounded bg-muted text-[10px]">⌘K</kbd> focus
            {' · '}
            <kbd className="px-1 py-0.5 rounded bg-muted text-[10px]">⌘N</kbd> new
            {' · '}
            <kbd className="px-1 py-0.5 rounded bg-muted text-[10px]">Esc</kbd> cancel
          </div>
        </div>
      </div>

      {/* Brand Sidebar */}
      {selectedBrandId && (
        <BrandSidebar brandId={selectedBrandId} isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      )}
    </div>
  )
}
