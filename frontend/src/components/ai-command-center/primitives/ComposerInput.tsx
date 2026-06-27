import * as React from 'react'
import { cn } from '@/lib/utils'
import { SendButton } from '@/components/inbox/Composer'

export interface ComposerInputRef {
  focus: () => void
  blur: () => void
}

interface ComposerInputProps {
  onSubmit: (message: string) => void
  disabled?: boolean
  placeholder?: string
  className?: string
}

export const ComposerInput = React.forwardRef<ComposerInputRef, ComposerInputProps>(function ComposerInput(
  { onSubmit, disabled = false, placeholder = 'Type a message...', className },
  ref
) {
  const [value, setValue] = React.useState('')
  const textareaRef = React.useRef<HTMLTextAreaElement>(null)

  // Expose focus/blur methods
  React.useImperativeHandle(ref, () => ({
    focus: () => textareaRef.current?.focus(),
    blur: () => textareaRef.current?.blur(),
  }))

  const handleSubmit = React.useCallback(() => {
    const trimmed = value.trim()
    if (trimmed && !disabled) {
      onSubmit(trimmed)
      setValue('')
      // Reset textarea height
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto'
      }
    }
  }, [value, disabled, onSubmit])

  const handleKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleSubmit()
      }
    },
    [handleSubmit]
  )

  const handleChange = React.useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setValue(e.target.value)
    // Auto-resize
    const textarea = e.target
    textarea.style.height = 'auto'
    textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`
  }, [])

  return (
    <div className={cn('relative', className)}>
      {/* Floating card container - ChatGPT/Claude style */}
      <div className="rounded-2xl border bg-background shadow-sm overflow-hidden">
        <div className="relative">
          <label htmlFor="composer-input" className="sr-only">
            Type your message
          </label>
          <textarea
            ref={textareaRef}
            id="composer-input"
            value={value}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder={placeholder}
            aria-label="Message input"
            aria-describedby="composer-hint"
            rows={1}
            className={cn(
              'w-full resize-none bg-transparent px-4 py-3 pr-14 text-sm',
              'placeholder:text-muted-foreground',
              'focus-visible:outline-none',
              'disabled:cursor-not-allowed disabled:opacity-50',
              'min-h-[52px] max-h-[200px]'
            )}
          />
          <span id="composer-hint" className="sr-only">
            Press Enter to send, Shift+Enter for new line
          </span>

          {/* Send button floating inside the textarea area */}
          <div className="absolute right-2 bottom-2">
            <SendButton
              onClick={handleSubmit}
              disabled={disabled || !value.trim()}
              ariaLabel="Send message"
              title="Send (Enter)"
            />
          </div>
        </div>
      </div>
    </div>
  )
})
