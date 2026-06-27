import { useState, useEffect, useCallback } from 'react'
import { X, ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react'
import { Button } from './button'
import { cn } from '@/lib/utils'

interface LightboxImage {
  url: string
  alt?: string
  caption?: string
}

interface LightboxProps {
  images: LightboxImage[]
  initialIndex?: number
  open: boolean
  onClose: () => void
}

export function Lightbox({ images, initialIndex = 0, open, onClose }: LightboxProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex)
  const [zoom, setZoom] = useState(1)

  useEffect(() => {
    setCurrentIndex(initialIndex)
    setZoom(1)
  }, [initialIndex, open])

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!open) return
      switch (e.key) {
        case 'Escape':
          onClose()
          break
        case 'ArrowLeft':
          setCurrentIndex((i) => (i > 0 ? i - 1 : images.length - 1))
          setZoom(1)
          break
        case 'ArrowRight':
          setCurrentIndex((i) => (i < images.length - 1 ? i + 1 : 0))
          setZoom(1)
          break
      }
    },
    [open, images.length, onClose]
  )

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  if (!open || images.length === 0) return null

  const currentImage = images[currentIndex]

  const goToPrev = () => {
    setCurrentIndex((i) => (i > 0 ? i - 1 : images.length - 1))
    setZoom(1)
  }

  const goToNext = () => {
    setCurrentIndex((i) => (i < images.length - 1 ? i + 1 : 0))
    setZoom(1)
  }

  const toggleZoom = () => {
    setZoom((z) => (z === 1 ? 2 : 1))
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex flex-col" onClick={onClose}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 text-white">
        <span className="text-sm">
          {currentIndex + 1} / {images.length}
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/20"
            onClick={(e) => {
              e.stopPropagation()
              toggleZoom()
            }}
          >
            {zoom === 1 ? <ZoomIn className="h-5 w-5" /> : <ZoomOut className="h-5 w-5" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-white/20"
            onClick={(e) => {
              e.stopPropagation()
              onClose()
            }}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Image */}
      <div className="flex-1 flex items-center justify-center overflow-auto" onClick={(e) => e.stopPropagation()}>
        <img
          src={currentImage.url}
          alt={currentImage.alt || ''}
          className={cn('max-w-full max-h-full object-contain transition-transform', zoom === 2 && 'cursor-zoom-out')}
          style={{ transform: `scale(${zoom})` }}
          onClick={toggleZoom}
        />
      </div>

      {/* Caption */}
      {currentImage.caption && <div className="p-4 text-center text-white text-sm">{currentImage.caption}</div>}

      {/* Navigation */}
      {images.length > 1 && (
        <>
          <Button
            variant="ghost"
            size="icon"
            className="absolute left-4 top-1/2 -translate-y-1/2 text-white hover:bg-white/20 h-12 w-12"
            onClick={(e) => {
              e.stopPropagation()
              goToPrev()
            }}
          >
            <ChevronLeft className="h-8 w-8" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-4 top-1/2 -translate-y-1/2 text-white hover:bg-white/20 h-12 w-12"
            onClick={(e) => {
              e.stopPropagation()
              goToNext()
            }}
          >
            <ChevronRight className="h-8 w-8" />
          </Button>
        </>
      )}

      {/* Thumbnails */}
      {images.length > 1 && (
        <div className="flex justify-center gap-2 p-4 overflow-x-auto">
          {images.map((img, index) => (
            <button
              key={index}
              className={cn(
                'w-16 h-16 rounded overflow-hidden border-2 flex-shrink-0 transition-all',
                index === currentIndex ? 'border-white' : 'border-transparent opacity-60 hover:opacity-100'
              )}
              onClick={(e) => {
                e.stopPropagation()
                setCurrentIndex(index)
                setZoom(1)
              }}
            >
              <img src={img.url} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
