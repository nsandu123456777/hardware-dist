/**
 * EmailPreview Component
 *
 * Renders a live preview of an email template with proper styling that
 * remains consistent across light and dark modes. Uses an iframe for
 * security (to sandbox user-provided HTML) but wraps it in a fixed
 * white container that doesn't inherit theme colors.
 *
 * Key Features:
 * - Fixed white background (theme-independent)
 * - Token replacement with sample data
 * - Branding support (colors, logo, header/footer)
 * - Responsive email preview styling
 *
 * @module components/email-templates/EmailPreview
 */

import { useMemo } from 'react'
import { cn } from '@/utils/cn'
import type { EmailPreviewProps, EmailBranding, EmailSampleData } from './types'
import { DEFAULT_EMAIL_BRANDING, DEFAULT_SAMPLE_DATA } from './types'

/**
 * Replace personalization tokens with sample data.
 * Handles both {{firstName}} format and <span data-token-id="firstName"> format.
 */
function replaceTokens(html: string, sampleData: EmailSampleData): string {
  let result = html

  // First, convert any token spans to {{token}} format
  // This handles content that might come directly from the editor
  result = result.replace(/<span[^>]*data-token-id="([^"]+)"[^>]*>[^<]*<\/span>/g, '{{$1}}')

  // Then replace {{token}} with actual values
  Object.entries(sampleData).forEach(([key, value]) => {
    if (value) {
      // Match {{token}} with optional whitespace
      const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'g')
      result = result.replace(regex, value)
    }
  })

  return result
}

/**
 * Generate the complete HTML document for the iframe preview.
 * Includes base email styles and branding-aware CSS.
 */
function generatePreviewDocument(content: string, branding: EmailBranding): string {
  const primaryColor = branding.primaryColor || DEFAULT_EMAIL_BRANDING.primaryColor
  const accentColor = branding.accentColor || DEFAULT_EMAIL_BRANDING.accentColor

  // Build wrapper HTML if branding elements exist
  let wrappedContent = content

  // Add logo if provided
  if (branding.logoUrl) {
    const logoHtml = `
      <div style="text-align: center; margin-bottom: 24px;">
        <img
          src="${branding.logoUrl}"
          alt="Company Logo"
          style="max-width: 200px; max-height: 80px; height: auto;"
        />
      </div>
    `
    wrappedContent = logoHtml + wrappedContent
  }

  // Add header text if provided
  if (branding.headerText) {
    const headerHtml = `
      <div style="text-align: center; font-size: 12px; color: #666; margin-bottom: 16px; padding-bottom: 16px; border-bottom: 1px solid #eee;">
        ${branding.headerText}
      </div>
    `
    wrappedContent = headerHtml + wrappedContent
  }

  // Add footer text if provided
  if (branding.footerText) {
    const footerHtml = `
      <div style="text-align: center; font-size: 11px; color: #888; margin-top: 24px; padding-top: 16px; border-top: 1px solid #eee;">
        ${branding.footerText}
      </div>
    `
    wrappedContent = wrappedContent + footerHtml
  }

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
      /* Reset and base styles for email preview */
      * {
        box-sizing: border-box;
      }

      body {
        margin: 0;
        padding: 24px;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
        font-size: 14px;
        line-height: 1.6;
        color: #333333;
        background-color: #ffffff;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
      }

      /* Email-safe typography */
      h1, h2, h3, h4, h5, h6 {
        margin-top: 0;
        margin-bottom: 16px;
        font-weight: 600;
        line-height: 1.25;
        color: #1a1a1a;
      }

      h1 { font-size: 24px; }
      h2 { font-size: 20px; }
      h3 { font-size: 18px; }

      p {
        margin-top: 0;
        margin-bottom: 16px;
      }

      a {
        color: ${primaryColor};
        text-decoration: underline;
      }

      a:hover {
        color: ${accentColor};
      }

      /* Button styles (common in email templates) */
      .button,
      [style*="background"][style*="padding"] a {
        display: inline-block;
        padding: 12px 24px;
        background-color: ${primaryColor};
        color: #ffffff !important;
        text-decoration: none;
        border-radius: 6px;
        font-weight: 500;
      }

      /* Table reset for email layouts */
      table {
        border-collapse: collapse;
        width: 100%;
      }

      td, th {
        padding: 8px;
        text-align: left;
      }

      /* Image handling */
      img {
        max-width: 100%;
        height: auto;
        border: 0;
      }

      /* List styles */
      ul, ol {
        margin-top: 0;
        margin-bottom: 16px;
        padding-left: 24px;
      }

      li {
        margin-bottom: 8px;
      }

      /* Horizontal rule */
      hr {
        border: none;
        border-top: 1px solid #e5e5e5;
        margin: 24px 0;
      }

      /* Blockquote */
      blockquote {
        margin: 16px 0;
        padding: 12px 16px;
        border-left: 4px solid ${primaryColor};
        background-color: #f9f9f9;
        color: #555;
      }

      /* Code blocks */
      code {
        font-family: 'SF Mono', Monaco, 'Courier New', monospace;
        font-size: 13px;
        background-color: #f4f4f4;
        padding: 2px 6px;
        border-radius: 4px;
      }

      pre {
        background-color: #f4f4f4;
        padding: 16px;
        border-radius: 6px;
        overflow-x: auto;
      }

      pre code {
        background: none;
        padding: 0;
      }
    </style>
  </head>
  <body>
    ${wrappedContent || '<p style="color: #999; text-align: center;">Your email preview will appear here...</p>'}
  </body>
</html>`
}

/**
 * EmailPreview renders a sandboxed preview of an email template.
 *
 * The component uses an explicit white background that doesn't inherit
 * from the app's theme, ensuring consistent appearance in both light
 * and dark modes.
 *
 * @example
 * ```tsx
 * <EmailPreview
 *   html="<h1>Hello {{firstName}}!</h1><p>Welcome to our service.</p>"
 *   subject="Welcome to Acme Corp"
 *   branding={{
 *     primaryColor: '#2563eb',
 *     logoUrl: 'https://example.com/logo.png',
 *   }}
 * />
 * ```
 */
export function EmailPreview({
  html,
  subject,
  branding = {},
  sampleData = {},
  className,
  showSubjectHeader = false,
}: EmailPreviewProps) {
  // Merge with defaults - memoized to prevent dependency changes
  const mergedBranding = useMemo<EmailBranding>(() => ({ ...DEFAULT_EMAIL_BRANDING, ...branding }), [branding])
  const mergedSampleData = useMemo<EmailSampleData>(() => ({ ...DEFAULT_SAMPLE_DATA, ...sampleData }), [sampleData])

  // Process HTML: replace tokens with sample data
  const processedHtml = useMemo(() => {
    return replaceTokens(html, mergedSampleData)
  }, [html, mergedSampleData])

  // Generate complete iframe document
  const iframeDocument = useMemo(() => {
    return generatePreviewDocument(processedHtml, mergedBranding)
  }, [processedHtml, mergedBranding])

  // Process subject line tokens too
  const processedSubject = useMemo(() => {
    if (!subject) return ''
    return replaceTokens(subject, mergedSampleData)
  }, [subject, mergedSampleData])

  return (
    <div
      className={cn(
        // Fixed white background - does NOT inherit from theme
        'bg-white rounded-lg border border-gray-200 overflow-hidden',
        // Subtle shadow for depth
        'shadow-sm',
        className
      )}
      // Explicit inline style as fallback for bg-white
      style={{ backgroundColor: '#ffffff' }}
    >
      {/* Optional subject header */}
      {showSubjectHeader && subject && (
        <div className="px-4 py-3 border-b border-gray-200" style={{ backgroundColor: '#f9fafb' }}>
          <div className="text-xs text-gray-500 mb-1">Subject</div>
          <div className="text-sm font-medium text-gray-900 truncate">{processedSubject}</div>
        </div>
      )}

      {/* Iframe preview */}
      <iframe
        srcDoc={iframeDocument}
        className="w-full border-0"
        style={{
          height: '100%',
          minHeight: '400px',
          backgroundColor: '#ffffff',
        }}
        title="Email Preview"
        // Security: sandbox with minimal permissions
        // allow-same-origin needed for srcDoc to work properly
        sandbox="allow-same-origin"
      />
    </div>
  )
}

export default EmailPreview
