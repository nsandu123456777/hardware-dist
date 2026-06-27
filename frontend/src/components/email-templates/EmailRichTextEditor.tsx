/* eslint-disable react-refresh/only-export-components -- Exports helper function emailHtmlToPlainText alongside component */
/**
 * EmailRichTextEditor Component
 *
 * TipTap-based rich text editor for email templates.
 * Supports formatting (bold, italic, etc.) and personalization tokens.
 *
 * @module components/email-templates/EmailRichTextEditor
 */

import { useMemo, useEffect } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Link from '@tiptap/extension-link'
import Underline from '@tiptap/extension-underline'
import Placeholder from '@tiptap/extension-placeholder'
import { cn } from '@/utils/cn'
import { EmailEditorToolbar } from './EmailEditorToolbar'
import { TokenExtension, convertTokensToMustache, convertMustacheToTokens } from './TokenExtension'
import { PERSONALIZATION_TOKENS } from '@/types/email-template'

export interface EmailRichTextEditorProps {
  /** Initial HTML content (with {{tokens}}) */
  content: string
  /** Callback when content changes - provides email-ready HTML with {{tokens}} */
  onChange: (html: string) => void
  /** Placeholder text */
  placeholder?: string
  /** Disable editing */
  disabled?: boolean
  /** Additional CSS classes */
  className?: string
  /** Minimum height for the editor */
  minHeight?: string
}

// Build token map for converting {{token}} to editor spans
const TOKEN_MAP = new Map<string, string>(PERSONALIZATION_TOKENS.map((t) => [t.token, t.label]))

/**
 * EmailRichTextEditor provides a WYSIWYG editing experience for email templates.
 *
 * Features:
 * - Rich text formatting (bold, italic, underline, lists, links)
 * - Personalization token insertion as visual chips
 * - Converts between editor format and email-ready {{token}} format
 *
 * @example
 * ```tsx
 * <EmailRichTextEditor
 *   content="<p>Hi {{firstName}},</p><p>Welcome!</p>"
 *   onChange={(html) => setHtml(html)}
 *   placeholder="Start typing your email..."
 * />
 * ```
 */
export function EmailRichTextEditor({
  content,
  onChange,
  placeholder = 'Start typing your email...',
  disabled = false,
  className,
  minHeight = '200px',
}: EmailRichTextEditorProps) {
  // Convert incoming {{tokens}} to editor-compatible spans
  const initialContent = useMemo(() => {
    if (!content) return ''
    return convertMustacheToTokens(content, TOKEN_MAP)
  }, [content])

  // Memoize extensions to prevent re-initialization
  const extensions = useMemo(
    () => [
      StarterKit.configure({
        heading: false,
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
      TokenExtension,
    ],
    [placeholder]
  )

  const editor = useEditor({
    extensions,
    content: initialContent,
    editable: !disabled,
    onUpdate: ({ editor }) => {
      // Convert token spans back to {{token}} format
      const html = editor.getHTML()
      const emailHtml = convertTokensToMustache(html)
      onChange(emailHtml)
    },
    editorProps: {
      attributes: {
        class: cn(
          'prose prose-sm max-w-none p-4 focus:outline-none',
          'prose-p:my-2 prose-ul:my-2 prose-ol:my-2 prose-li:my-0',
          disabled && 'opacity-50 cursor-not-allowed'
        ),
        style: `min-height: ${minHeight}`,
      },
    },
  })

  // Update editor content when prop changes externally
  useEffect(() => {
    if (editor && content !== undefined) {
      const currentHtml = convertTokensToMustache(editor.getHTML())
      // Only update if content actually changed (avoid cursor jump)
      if (currentHtml !== content) {
        const newContent = convertMustacheToTokens(content, TOKEN_MAP)
        editor.commands.setContent(newContent)
      }
    }
  }, [editor, content])

  // Loading state
  if (!editor) {
    return (
      <div className={cn('border rounded-md bg-background', className)}>
        <div className="h-10 border-b bg-muted/30 animate-pulse" />
        <div className="p-4 animate-pulse" style={{ minHeight }} />
      </div>
    )
  }

  return (
    <div className={cn('border rounded-md bg-background overflow-hidden', className)}>
      {/* Token chip styles */}
      <style>{`
        .ProseMirror .token-chip {
          display: inline-flex;
          align-items: center;
          padding: 0 6px;
          margin: 0 1px;
          border-radius: 4px;
          background-color: hsl(var(--primary) / 0.1);
          color: hsl(var(--primary));
          font-size: 0.875rem;
          font-weight: 500;
          vertical-align: baseline;
          user-select: none;
        }
        .ProseMirror .token-chip::before {
          content: '[';
          opacity: 0.5;
          margin-right: 2px;
        }
        .ProseMirror .token-chip::after {
          content: ']';
          opacity: 0.5;
          margin-left: 2px;
        }
        .ProseMirror .token-chip:hover {
          background-color: hsl(var(--primary) / 0.15);
        }
        .ProseMirror .token-chip.ProseMirror-selectednode {
          outline: 2px solid hsl(var(--primary));
          outline-offset: 1px;
        }
      `}</style>

      <EmailEditorToolbar editor={editor} disabled={disabled} />
      <EditorContent editor={editor} />
    </div>
  )
}

/**
 * Get plain text from HTML content (strips tags and tokens)
 */
export function emailHtmlToPlainText(html: string): string {
  const div = document.createElement('div')
  div.innerHTML = html
  return div.textContent || div.innerText || ''
}

export default EmailRichTextEditor
