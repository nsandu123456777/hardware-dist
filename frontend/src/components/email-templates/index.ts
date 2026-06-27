/**
 * Email template components
 *
 * @module components/email-templates
 */

// Preview
export { EmailPreview } from './EmailPreview'

// Rich Text Editor
export { EmailRichTextEditor, emailHtmlToPlainText } from './EmailRichTextEditor'
export type { EmailRichTextEditorProps } from './EmailRichTextEditor'

// Editor Components
export { EmailEditorToolbar } from './EmailEditorToolbar'
export { TokenList } from './TokenList'
export type { TokenListProps } from './TokenList'

// Brand Components
export { BrandSelector } from './BrandSelector'
export type { BrandSelectorProps } from './BrandSelector'
export { BrandPreviewCard } from './BrandPreviewCard'
export type { BrandPreviewCardProps } from './BrandPreviewCard'
export { SubjectTokenInput } from './SubjectTokenInput'
export type { SubjectTokenInputProps } from './SubjectTokenInput'

// Token Extension
export { TokenExtension, convertTokensToMustache, convertMustacheToTokens } from './TokenExtension'
export type { TokenAttributes } from './TokenExtension'

// Types
export type { EmailPreviewProps, EmailBranding, EmailSampleData } from './types'
export { DEFAULT_EMAIL_BRANDING, DEFAULT_SAMPLE_DATA } from './types'
