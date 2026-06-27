import { useMemo } from 'react'
import { cn } from '@/lib/utils'
import DOMPurify from 'dompurify'

interface StreamingTextProps {
  content: string
  isStreaming: boolean
  className?: string
}

/**
 * Simple markdown parser for AI responses.
 * Handles: bold, italic, headers, lists, code blocks, inline code
 */
function parseMarkdown(text: string): string {
  let html = text
    // Escape HTML entities first
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    // Code blocks (```code```) - must come before other formatting
    .replace(
      /```(\w*)\n([\s\S]*?)```/g,
      '<pre class="bg-background/50 rounded p-2 my-2 overflow-x-auto"><code class="text-xs">$2</code></pre>'
    )
    // Inline code (`code`)
    .replace(/`([^`]+)`/g, '<code class="bg-background/50 px-1 py-0.5 rounded text-xs">$1</code>')
    // Bold (**text** or __text__)
    .replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold">$1</strong>')
    .replace(/__(.+?)__/g, '<strong class="font-semibold">$1</strong>')
    // Italic (*text* or _text_) - be careful not to match inside words
    .replace(/(?<!\w)\*([^*]+)\*(?!\w)/g, '<em>$1</em>')
    .replace(/(?<!\w)_([^_]+)_(?!\w)/g, '<em>$1</em>')
    // Headers (# ## ###)
    .replace(/^### (.+)$/gm, '<h4 class="font-semibold mt-3 mb-1">$1</h4>')
    .replace(/^## (.+)$/gm, '<h3 class="font-semibold text-base mt-3 mb-1">$1</h3>')
    .replace(/^# (.+)$/gm, '<h2 class="font-semibold text-lg mt-3 mb-2">$1</h2>')
    // Unordered lists (- or *)
    .replace(/^[-*] (.+)$/gm, '<li class="ml-4 list-disc">$1</li>')
    // Ordered lists (1. 2. etc)
    .replace(/^\d+\. (.+)$/gm, '<li class="ml-4 list-decimal">$1</li>')
    // Wrap consecutive <li> in <ul> or <ol>
    .replace(/(<li class="ml-4 list-disc">[\s\S]*?<\/li>)(\n(?!<li)|\s*$)/g, '<ul class="my-1">$1</ul>$2')
    .replace(/(<li class="ml-4 list-decimal">[\s\S]*?<\/li>)(\n(?!<li)|\s*$)/g, '<ol class="my-1">$1</ol>$2')
    // Paragraphs - double newlines
    .replace(/\n\n/g, '</p><p class="mt-2">')
    // Single newlines to <br>
    .replace(/\n/g, '<br />')

  // Wrap in paragraph
  html = `<p>${html}</p>`

  // Clean up empty paragraphs
  html = html.replace(/<p><\/p>/g, '').replace(/<p>(\s*<br \/>\s*)*<\/p>/g, '')

  return html
}

// Allowed tags for AI response content
const ALLOWED_TAGS = ['p', 'br', 'strong', 'em', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'pre', 'code']

const ALLOWED_ATTR = ['class']

export function StreamingText({ content, isStreaming, className }: StreamingTextProps) {
  const sanitizedHtml = useMemo(() => {
    if (!content) return ''
    const parsed = parseMarkdown(content)
    return DOMPurify.sanitize(parsed, {
      ALLOWED_TAGS,
      ALLOWED_ATTR,
    })
  }, [content])

  return (
    <div className={cn('break-words', className)}>
      <div
        className="[&_p]:leading-relaxed [&_pre]:text-[11px] [&_code]:font-mono [&_ul]:list-inside [&_ol]:list-inside"
        dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
      />
      {isStreaming && (
        <span className="inline-block w-2 h-4 ml-0.5 bg-foreground/70 animate-pulse" aria-hidden="true" />
      )}
      {!isStreaming && content && (
        <span className="sr-only" role="status">
          Response complete
        </span>
      )}
    </div>
  )
}
