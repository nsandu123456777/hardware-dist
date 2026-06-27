/**
 * Inbox Composer Components
 *
 * Exports for the message composer including attachments and rich text editing.
 */

// Types
export * from './types'

// Channel configuration
export * from './channelConfig'

// Hooks
export { useAttachments, formatValidationError } from './useAttachments'
export type { UseAttachmentsOptions, UseAttachmentsReturn } from './useAttachments'

// Components
export { AttachmentPreview } from './AttachmentPreview'
export { AttachmentZone } from './AttachmentZone'
export { RichTextEditor, htmlToPlainText, type Editor } from './RichTextEditor'
export { EditorToolbar } from './EditorToolbar'
export { MentionList, type MentionItem, type MentionListRef } from './MentionList'
export { createMentionExtension, type MentionSuggestionOptions } from './MentionExtension'
export { SendButton } from './SendButton'
export { ScheduleSendButton } from './ScheduleSendButton'
