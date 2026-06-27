/**
 * MessageAttachments Component
 *
 * Renders attachments for a message (images, files, videos).
 * Clean design matching the gradient message bubbles.
 */

import { Download, FileText, Image as ImageIcon, Film, Music, File } from 'lucide-react'
import { cn } from '@/utils/cn'
import type { MessageAttachment } from '@/hooks/api/useInbox'

interface MessageAttachmentsProps {
  attachments: MessageAttachment[]
  isOutbound: boolean
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
}

function getFileIcon(contentType: string) {
  if (contentType.startsWith('image/')) return ImageIcon
  if (contentType.startsWith('video/')) return Film
  if (contentType.startsWith('audio/')) return Music
  if (contentType === 'application/pdf') return FileText
  return File
}

function isImageType(contentType: string): boolean {
  return contentType.startsWith('image/')
}

function isVideoType(contentType: string): boolean {
  return contentType.startsWith('video/')
}

export function MessageAttachments({ attachments, isOutbound }: MessageAttachmentsProps) {
  if (!attachments || attachments.length === 0) return null

  // Separate images from other files for grid layout
  const images = attachments.filter((att) => isImageType(att.contentType))
  const videos = attachments.filter((att) => isVideoType(att.contentType))
  const files = attachments.filter((att) => !isImageType(att.contentType) && !isVideoType(att.contentType))

  // File card styles
  const fileCardStyles = cn(
    'flex items-center gap-3 p-2.5 rounded-xl transition-colors',
    isOutbound
      ? 'bg-black/10 hover:bg-black/15'
      : 'bg-slate-100 dark:bg-slate-700/50 hover:bg-slate-200 dark:hover:bg-slate-700'
  )

  const iconContainerStyles = cn(
    'flex items-center justify-center w-9 h-9 rounded-lg shrink-0',
    isOutbound ? 'bg-black/10' : 'bg-white dark:bg-slate-600 text-primary'
  )

  return (
    <div className="mt-3 space-y-2">
      {/* Image Grid */}
      {images.length > 0 && (
        <div className={cn('grid gap-2', images.length === 1 ? 'grid-cols-1' : 'grid-cols-2')}>
          {images.map((attachment, index) => (
            <a
              key={index}
              href={attachment.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block rounded-xl overflow-hidden hover:opacity-90 transition-opacity"
            >
              <img
                src={attachment.thumbUrl || attachment.url}
                alt={attachment.name}
                className="w-full h-auto max-h-48 object-cover"
                loading="lazy"
              />
            </a>
          ))}
        </div>
      )}

      {/* Video Files */}
      {videos.map((attachment, index) => (
        <a
          key={`video-${index}`}
          href={attachment.url}
          target="_blank"
          rel="noopener noreferrer"
          className={fileCardStyles}
        >
          <div className={iconContainerStyles}>
            <Film className="h-4 w-4" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{attachment.name}</p>
            <p className={cn('text-xs', isOutbound ? 'opacity-70' : 'text-slate-500 dark:text-slate-400')}>
              {formatFileSize(attachment.size)}
            </p>
          </div>
          <Download className={cn('h-4 w-4 shrink-0', isOutbound ? 'opacity-70' : 'text-slate-400')} />
        </a>
      ))}

      {/* Other Files */}
      {files.map((attachment, index) => {
        const FileIcon = getFileIcon(attachment.contentType)
        return (
          <a
            key={`file-${index}`}
            href={attachment.url}
            target="_blank"
            rel="noopener noreferrer"
            className={fileCardStyles}
          >
            <div className={iconContainerStyles}>
              <FileIcon className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{attachment.name}</p>
              <p className={cn('text-xs', isOutbound ? 'opacity-70' : 'text-slate-500 dark:text-slate-400')}>
                {formatFileSize(attachment.size)}
              </p>
            </div>
            <Download className={cn('h-4 w-4 shrink-0', isOutbound ? 'opacity-70' : 'text-slate-400')} />
          </a>
        )
      })}
    </div>
  )
}
