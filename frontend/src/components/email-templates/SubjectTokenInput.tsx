/**
 * SubjectTokenInput Component
 *
 * Text input with a button to insert personalization tokens.
 * Used for email subject lines that need dynamic content.
 *
 * @module components/email-templates/SubjectTokenInput
 */

import { useRef, useCallback } from 'react'
import { Braces } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { TokenList } from './TokenList'
import type { TemplatePersonalizationToken } from '@/types/email-template'

export interface SubjectTokenInputProps {
  /** Current value */
  value: string
  /** Callback when value changes */
  onChange: (value: string) => void
  /** Placeholder text */
  placeholder?: string
  /** Input ID for label association */
  id?: string
  /** Disable the input */
  disabled?: boolean
}

/**
 * SubjectTokenInput provides a text input with token insertion.
 *
 * @example
 * ```tsx
 * <SubjectTokenInput
 *   value={subject}
 *   onChange={setSubject}
 *   placeholder="Enter email subject..."
 * />
 * ```
 */
export function SubjectTokenInput({ value, onChange, placeholder, id, disabled = false }: SubjectTokenInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  const handleInsertToken = useCallback(
    (token: TemplatePersonalizationToken) => {
      const input = inputRef.current
      if (!input) {
        // Fallback: append to end
        onChange(`${value}{{${token.token}}}`)
        return
      }

      const start = input.selectionStart || 0
      const end = input.selectionEnd || 0
      const before = value.substring(0, start)
      const after = value.substring(end)
      const tokenText = `{{${token.token}}}`
      const newValue = `${before}${tokenText}${after}`

      onChange(newValue)

      // Restore cursor position after the inserted token
      setTimeout(() => {
        const newPosition = start + tokenText.length
        input.focus()
        input.setSelectionRange(newPosition, newPosition)
      }, 0)
    },
    [value, onChange]
  )

  return (
    <div className="flex gap-2">
      <Input
        ref={inputRef}
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className="flex-1"
      />
      <Popover>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={disabled}
            aria-label="Insert personalization field"
          >
            <Braces className="h-4 w-4" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-0" align="end">
          <div className="px-3 py-2 border-b">
            <p className="text-sm font-medium">Insert Field</p>
            <p className="text-xs text-muted-foreground">Add dynamic content to subject</p>
          </div>
          <div className="max-h-64 overflow-y-auto">
            <TokenList onSelect={handleInsertToken} />
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}

export default SubjectTokenInput
