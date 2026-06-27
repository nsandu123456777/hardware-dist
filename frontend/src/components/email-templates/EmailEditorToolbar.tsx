/**
 * EmailEditorToolbar Component
 *
 * Formatting toolbar for the email rich text editor.
 * Extends standard formatting with token insertion.
 *
 * @module components/email-templates/EmailEditorToolbar
 */

import { useCallback, useState } from 'react'
import type { Editor } from '@tiptap/react'
import { Bold, Italic, Underline, List, ListOrdered, Link, Unlink, Braces } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Input } from '@/components/ui/input'
import { cn } from '@/utils/cn'
import { TokenList } from './TokenList'
import type { TemplatePersonalizationToken } from '@/types/email-template'

interface EmailEditorToolbarProps {
  editor: Editor
  disabled?: boolean
}

interface ToolbarButtonProps {
  onClick: () => void
  isActive?: boolean
  disabled?: boolean
  ariaLabel: string
  children: React.ReactNode
}

function ToolbarButton({ onClick, isActive, disabled, ariaLabel, children }: ToolbarButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-pressed={isActive}
      className={cn('h-8 w-8 p-0', isActive && 'bg-muted text-foreground')}
    >
      {children}
    </Button>
  )
}

function ToolbarDivider() {
  return <div className="w-px h-6 bg-border mx-1" />
}

/**
 * EmailEditorToolbar provides formatting controls and token insertion.
 */
export function EmailEditorToolbar({ editor, disabled }: EmailEditorToolbarProps) {
  const [linkUrl, setLinkUrl] = useState('')
  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false)
  const [tokenPopoverOpen, setTokenPopoverOpen] = useState(false)

  const setLink = useCallback(() => {
    if (!linkUrl) {
      editor.chain().focus().unsetLink().run()
    } else {
      const url = linkUrl.match(/^https?:\/\//) ? linkUrl : `https://${linkUrl}`
      editor.chain().focus().setLink({ href: url }).run()
    }
    setLinkUrl('')
    setLinkPopoverOpen(false)
  }, [editor, linkUrl])

  const openLinkPopover = useCallback(() => {
    const previousUrl = editor.getAttributes('link').href || ''
    setLinkUrl(previousUrl)
    setLinkPopoverOpen(true)
  }, [editor])

  const handleInsertToken = useCallback(
    (token: TemplatePersonalizationToken) => {
      editor.chain().focus().insertToken({ id: token.token, label: token.label }).run()
      setTokenPopoverOpen(false)
    },
    [editor]
  )

  return (
    <div className="flex items-center gap-0.5 p-1 border-b bg-muted/30">
      {/* Text formatting */}
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleBold().run()}
        isActive={editor.isActive('bold')}
        disabled={disabled}
        ariaLabel="Bold"
      >
        <Bold className="h-4 w-4" />
      </ToolbarButton>

      <ToolbarButton
        onClick={() => editor.chain().focus().toggleItalic().run()}
        isActive={editor.isActive('italic')}
        disabled={disabled}
        ariaLabel="Italic"
      >
        <Italic className="h-4 w-4" />
      </ToolbarButton>

      <ToolbarButton
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        isActive={editor.isActive('underline')}
        disabled={disabled}
        ariaLabel="Underline"
      >
        <Underline className="h-4 w-4" />
      </ToolbarButton>

      <ToolbarDivider />

      {/* Lists */}
      <ToolbarButton
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        isActive={editor.isActive('bulletList')}
        disabled={disabled}
        ariaLabel="Bullet list"
      >
        <List className="h-4 w-4" />
      </ToolbarButton>

      <ToolbarButton
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        isActive={editor.isActive('orderedList')}
        disabled={disabled}
        ariaLabel="Numbered list"
      >
        <ListOrdered className="h-4 w-4" />
      </ToolbarButton>

      <ToolbarDivider />

      {/* Link */}
      <Popover open={linkPopoverOpen} onOpenChange={setLinkPopoverOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={openLinkPopover}
            disabled={disabled}
            aria-label="Insert link"
            aria-pressed={editor.isActive('link')}
            className={cn('h-8 w-8 p-0', editor.isActive('link') && 'bg-muted text-foreground')}
          >
            <Link className="h-4 w-4" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80" align="start">
          <div className="flex flex-col gap-2">
            <label htmlFor="link-url" className="text-sm font-medium">
              URL
            </label>
            <div className="flex gap-2">
              <Input
                id="link-url"
                placeholder="https://example.com"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    setLink()
                  }
                }}
              />
              <Button size="sm" onClick={setLink}>
                {linkUrl ? 'Set' : 'Remove'}
              </Button>
            </div>
          </div>
        </PopoverContent>
      </Popover>

      {editor.isActive('link') && (
        <ToolbarButton
          onClick={() => editor.chain().focus().unsetLink().run()}
          disabled={disabled}
          ariaLabel="Remove link"
        >
          <Unlink className="h-4 w-4" />
        </ToolbarButton>
      )}

      <ToolbarDivider />

      {/* Insert Token */}
      <Popover open={tokenPopoverOpen} onOpenChange={setTokenPopoverOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            aria-label="Insert personalization field"
            className="h-8 gap-1.5 px-2"
          >
            <Braces className="h-4 w-4" />
            <span className="text-xs">Insert Field</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-0" align="start">
          <div className="px-3 py-2 border-b">
            <p className="text-sm font-medium">Personalization Fields</p>
            <p className="text-xs text-muted-foreground">Insert dynamic content</p>
          </div>
          <div className="max-h-64 overflow-y-auto">
            <TokenList onSelect={handleInsertToken} />
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}

export default EmailEditorToolbar
