/**
 * MessageContent Component
 *
 * Renders message content with proper handling for HTML emails.
 *
 * Rendering strategy:
 * 1. Full HTML documents (DOCTYPE/html tags) -> sandboxed iframe for complete isolation
 * 2. Simple HTML content (has HTML tags) -> DOMPurify sanitization with inline rendering
 * 3. Plain text -> simple whitespace-preserving text display
 */

import { useMemo } from 'react'
import DOMPurify from 'dompurify'
import { cn } from '@/utils/cn'
import type { Message } from '@/hooks/api/useInbox'

// DOMPurify configuration for safe HTML email rendering
const ALLOWED_TAGS = [
  'p',
  'br',
  'b',
  'i',
  'u',
  'strong',
  'em',
  'a',
  'ul',
  'ol',
  'li',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'blockquote',
  'pre',
  'code',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'span',
  'div',
  'img',
  'hr',
  'sub',
  'sup',
  'small',
  'font',
  'center',
]

const ALLOWED_ATTR = [
  'href',
  'src',
  'alt',
  'title',
  'class',
  'target',
  'rel',
  'width',
  'height',
  'align',
  'valign',
  'bgcolor',
  'color',
  'border',
  'cellpadding',
  'cellspacing',
  'colspan',
  'rowspan',
  'face',
  'size',
  'data-type',
  'data-id', // Allow data attributes for mentions
]

const FORBID_TAGS = ['script', 'style', 'iframe', 'form', 'input', 'button', 'object', 'embed']
const FORBID_ATTR = ['onerror', 'onload', 'onclick', 'onmouseover']

// Configure DOMPurify hooks once
let domPurifyConfigured = false
function configureDOMPurify() {
  if (domPurifyConfigured) return

  // Add target="_blank" and rel="noopener noreferrer" to all links for security
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A') {
      node.setAttribute('target', '_blank')
      node.setAttribute('rel', 'noopener noreferrer')
    }
    // Remove any javascript: URLs
    if (node.hasAttribute('href')) {
      const href = node.getAttribute('href')
      if (href?.startsWith('javascript:')) {
        node.removeAttribute('href')
      }
    }
  })

  domPurifyConfigured = true
}

interface MessageContentProps {
  message: Message
  isOutbound: boolean
}

export function MessageContent({ message, isOutbound }: MessageContentProps) {
  configureDOMPurify()

  const content = message.content || ''
  const isEmail = message.channel === 'email'

  // Detect content type
  const isFullHtmlDocument = useMemo(() => {
    const lowerContent = content.toLowerCase()
    return (
      lowerContent.includes('<!doctype') ||
      lowerContent.includes('<html') ||
      (lowerContent.includes('<head') && lowerContent.includes('<body'))
    )
  }, [content])

  const hasHtmlTags = useMemo(() => {
    // Check for common HTML tags that indicate HTML content
    return /<(?:p|div|span|br|table|a|img|ul|ol|h[1-6]|blockquote|strong|em|b|i)\b/i.test(content)
  }, [content])

  const sanitizedHtml = useMemo(() => {
    if (!isEmail || !hasHtmlTags || isFullHtmlDocument) return ''
    return DOMPurify.sanitize(content, {
      ALLOWED_TAGS,
      ALLOWED_ATTR,
      ALLOW_DATA_ATTR: false,
      ADD_ATTR: ['target'],
      FORBID_TAGS,
      FORBID_ATTR,
    })
  }, [content, isEmail, hasHtmlTags, isFullHtmlDocument])

  // Full HTML document: Use sandboxed iframe for complete isolation
  if (isEmail && isFullHtmlDocument) {
    return (
      <div
        className={cn(
          'email-content-frame',
          isOutbound ? 'bg-black/5 rounded-lg' : 'bg-slate-50 dark:bg-slate-800 rounded-lg'
        )}
      >
        <iframe
          srcDoc={content}
          className="w-full min-h-[300px] max-h-[600px] border-0 rounded-lg"
          sandbox="allow-popups allow-popups-to-escape-sandbox"
          title="Email content"
          style={{
            colorScheme: 'light',
            overflow: 'auto',
          }}
          onLoad={(e) => {
            // Auto-resize iframe to content height (limited due to sandbox restrictions)
            const iframe = e.target as HTMLIFrameElement
            try {
              const doc = iframe.contentDocument
              if (doc?.body) {
                const height = Math.min(Math.max(doc.body.scrollHeight, 200), 600)
                iframe.style.height = `${height}px`
              }
            } catch {
              // Cross-origin restriction, keep default height
            }
          }}
        />
      </div>
    )
  }

  // Simple HTML content: Sanitize and render inline
  if (isEmail && hasHtmlTags && sanitizedHtml) {
    return (
      <div
        className={cn(
          'prose prose-sm max-w-none [word-break:break-word] [&_a]:break-all',
          isOutbound
            ? 'prose-invert [&_a]:text-primary-foreground/80 [&_a]:underline'
            : '[&_a]:text-primary [&_a]:underline dark:prose-invert'
        )}
        dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
      />
    )
  }

  // Check if content has mentions (for private notes)
  const hasMentions = content.includes('data-type="mention"')

  // Plain text with mention support
  if (hasMentions) {
    return (
      <>
        <div
          className={cn(
            'text-sm whitespace-pre-wrap break-words [overflow-wrap:anywhere] leading-relaxed message-content',
            '[&_.mention]:bg-primary/10 [&_.mention]:rounded [&_.mention]:px-1 [&_.mention]:py-0.5',
            '[&_.mention]:text-primary [&_.mention]:font-medium'
          )}
          dangerouslySetInnerHTML={{
            __html: DOMPurify.sanitize(content, {
              ALLOWED_TAGS: ['span', 'p', 'br'],
              ALLOWED_ATTR: ['data-type', 'data-id', 'class'],
              FORBID_TAGS,
              FORBID_ATTR,
            }),
          }}
        />
      </>
    )
  }

  // Plain text: Simple whitespace-preserving display
  return <p className="text-sm whitespace-pre-wrap break-words [overflow-wrap:anywhere] leading-relaxed">{content}</p>
}
