/* eslint-disable react-refresh/only-export-components -- Exports helper function htmlToPlainText alongside component */
/**
 * RichTextEditor Component
 *
 * Tiptap-based rich text editor for email composition.
 * Supports bold, italic, underline, lists, and links.
 */

import { useMemo, useEffect } from 'react'
import { useEditor, EditorContent, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Link from '@tiptap/extension-link'
import Underline from '@tiptap/extension-underline'
import Placeholder from '@tiptap/extension-placeholder'
import { EditorToolbar } from './EditorToolbar'
import { cn } from '@/utils/cn'

// Re-export Editor type for consumers that need programmatic access
export type { Editor } from '@tiptap/react'

interface RichTextEditorProps {
  content: string
  onChange: (html: string, text: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  onKeyDown?: (e: React.KeyboardEvent) => void
  /** If true, renders without container styling (for use in unified composer) */
  bare?: boolean
  /** Render prop for toolbar - allows parent to position toolbar elsewhere */
  renderToolbar?: (toolbar: React.ReactNode) => React.ReactNode
  /** Callback when editor is ready - provides editor instance for programmatic control */
  onEditorReady?: (editor: Editor) => void
}

export function RichTextEditor({
  content,
  onChange,
  placeholder = 'Type your message...',
  disabled = false,
  className,
  onKeyDown,
  bare = false,
  renderToolbar,
  onEditorReady,
}: RichTextEditorProps) {
  // Memoize extensions to prevent re-initialization on every render
  // This fixes the "Duplicate extension names" warning from React Strict Mode
  const extensions = useMemo(
    () => [
      StarterKit.configure({
        // Disable heading as we don't need it for emails
        heading: false,
        // Keep these enabled
        bold: {},
        italic: {},
        bulletList: {},
        orderedList: {},
        blockquote: {},
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          rel: 'noopener noreferrer',
          target: '_blank',
        },
      }),
      Placeholder.configure({
        placeholder,
      }),
    ],
    [placeholder]
  )

  const editor = useEditor({
    extensions,
    content,
    editable: !disabled,
    onUpdate: ({ editor }) => {
      const html = editor.getHTML()
      const text = editor.getText()
      onChange(html, text)
    },
    editorProps: {
      attributes: {
        class: cn(
          'prose prose-sm max-w-none min-h-[120px] p-3 focus:outline-none',
          'prose-p:my-2 prose-ul:my-2 prose-ol:my-2 prose-li:my-0',
          disabled && 'opacity-50 cursor-not-allowed'
        ),
      },
      handleKeyDown: (_view, event) => {
        // Forward key events to parent for Cmd+Enter handling
        if (onKeyDown) {
          const syntheticEvent = {
            key: event.key,
            metaKey: event.metaKey,
            ctrlKey: event.ctrlKey,
            preventDefault: () => event.preventDefault(),
          } as React.KeyboardEvent
          onKeyDown(syntheticEvent)
        }
        return false
      },
    },
  })

  // Clear editor when content prop is reset to empty (after sending message)
  useEffect(() => {
    if (editor && content === '' && editor.getText().trim() !== '') {
      editor.commands.clearContent()
    }
  }, [editor, content])

  // Notify parent when editor is ready for programmatic access
  useEffect(() => {
    if (editor && onEditorReady) {
      onEditorReady(editor)
    }
  }, [editor, onEditorReady])

  if (!editor) {
    if (bare) {
      return <div className={cn('min-h-[80px] animate-pulse', className)} />
    }
    return (
      <div className={cn('border rounded-md bg-background', className)}>
        <div className="h-10 border-b bg-muted/30 animate-pulse" />
        <div className="min-h-[120px] p-3 animate-pulse" />
      </div>
    )
  }

  const toolbar = <EditorToolbar editor={editor} disabled={disabled} />

  // Bare mode: just the editor content, toolbar handled by renderToolbar or omitted
  if (bare) {
    return (
      <>
        {renderToolbar ? renderToolbar(toolbar) : toolbar}
        <EditorContent editor={editor} className={className} />
      </>
    )
  }

  // Default mode: full container with border
  return (
    <div className={cn('border rounded-md bg-background overflow-hidden', className)}>
      {toolbar}
      <EditorContent editor={editor} />
    </div>
  )
}

/**
 * Get plain text from HTML content
 */
export function htmlToPlainText(html: string): string {
  const div = document.createElement('div')
  div.innerHTML = html
  return div.textContent || div.innerText || ''
}
