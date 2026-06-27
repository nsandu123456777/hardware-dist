/**
 * Channel Message Attachments Component
 *
 * Renders attachments for team channel messages with:
 * - Image grid with lightbox preview
 * - Video thumbnails with play indicator
 * - File cards with icons and download
 * - Consistent styling with inbox attachments
 */

import { useState, useMemo } from 'react'
import { Download, FileText, Image as ImageIcon, Film, Music, File, Play, ExternalLink } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Lightbox } from '@/components/ui/lightbox'
import type { MessageAttachment } from '@/types/team-channels'

interface ChannelMessageAttachmentsProps {
  attachments: MessageAttachment[]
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

export function ChannelMessageAttachments({ attachments }: ChannelMessageAttachmentsProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(0)

  // Separate by content type
  const images = useMemo(() => attachments.filter((att) => isImageType(att.contentType)), [attachments])
  const videos = useMemo(() => attachments.filter((att) => isVideoType(att.contentType)), [attachments])
  const files = useMemo(
    () => attachments.filter((att) => !isImageType(att.contentType) && !isVideoType(att.contentType)),
    [attachments]
  )

  // Lightbox images
  const lightboxImages = useMemo(
    () =>
      images.map((img) => ({
        url: img.url,
        alt: img.name,
        caption: img.name,
      })),
    [images]
  )

  const handleImageClick = (index: number) => {
    setLightboxIndex(index)
    setLightboxOpen(true)
  }

  if (!attachments || attachments.length === 0) return null

  return (
    <>
      <div className="mt-2 space-y-2">
        {/* Image Grid - clickable for lightbox */}
        {images.length > 0 && (
          <div className={cn('grid gap-2', images.length === 1 ? 'grid-cols-1' : 'grid-cols-2')}>
            {images.map((attachment, index) => (
              <button
                key={`img-${index}`}
                type="button"
                onClick={() => handleImageClick(index)}
                className="block rounded-lg overflow-hidden hover:opacity-90 transition-opacity focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
              >
                <img
                  src={attachment.url}
                  alt={attachment.name}
                  className={cn('w-full object-cover', images.length === 1 ? 'max-h-64' : 'h-32', 'bg-muted')}
                  loading="lazy"
                />
              </button>
            ))}
          </div>
        )}

        {/* Video Files - with play icon overlay */}
        {videos.map((attachment, index) => (
          <a
            key={`video-${index}`}
            href={attachment.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center gap-3 p-2.5 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
          >
            <div className="relative flex items-center justify-center w-12 h-12 rounded-lg bg-slate-200 dark:bg-slate-700 shrink-0 overflow-hidden">
              <Film className="h-5 w-5 text-muted-foreground" />
              <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                <Play className="h-4 w-4 text-white fill-white" />
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{attachment.name}</p>
              <p className="text-xs text-muted-foreground">{formatFileSize(attachment.size)}</p>
            </div>
            <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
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
              className="group flex items-center gap-3 p-2.5 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
            >
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10 shrink-0">
                <FileIcon className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{attachment.name}</p>
                <p className="text-xs text-muted-foreground">{formatFileSize(attachment.size)}</p>
              </div>
              <Download className="h-4 w-4 shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
            </a>
          )
        })}
      </div>

      {/* Lightbox for images */}
      <Lightbox
        images={lightboxImages}
        initialIndex={lightboxIndex}
        open={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
      />
    </>
  )
}
