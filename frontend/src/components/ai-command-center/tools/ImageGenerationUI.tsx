import * as React from 'react'
import { ImageIcon, Download, Copy, Maximize2, AlertCircle, FolderHeart } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ToolCard } from './ToolCard'
import { toast } from 'sonner'
import { SaveToBrandHubDialog } from '@/components/ai-agent/SaveToBrandHubDialog'

export interface ImageGenerationResult {
  images: Array<{
    url: string
    width: number
    height: number
  }>
  model: string
  promptUsed: string
  cost: number
}

interface ImageGenerationUIProps {
  result: ImageGenerationResult | null
  status: 'pending' | 'complete' | 'error'
  error?: string
  onRegenerate?: () => void
  className?: string
}

interface ImageToSave {
  url: string
  width: number
  height: number
}

export function ImageGenerationUI({ result, status, error, onRegenerate, className }: ImageGenerationUIProps) {
  const [selectedIndex, setSelectedIndex] = React.useState(0)
  const [showLightbox, setShowLightbox] = React.useState(false)
  const [imageToSave, setImageToSave] = React.useState<ImageToSave | null>(null)

  const handleDownload = React.useCallback(async (url: string, index: number) => {
    try {
      const response = await fetch(url)
      const blob = await response.blob()
      const downloadUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = downloadUrl
      a.download = `generated-image-${index + 1}.png`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(downloadUrl)
      toast.success('Image downloaded')
    } catch {
      toast.error('Failed to download image')
    }
  }, [])

  const handleCopyUrl = React.useCallback((url: string) => {
    navigator.clipboard.writeText(url)
    toast.success('URL copied to clipboard')
  }, [])

  // Pending state
  if (status === 'pending') {
    return (
      <ToolCard
        title="Generating Image"
        icon={<ImageIcon className="h-4 w-4" />}
        status="pending"
        className={className}
      >
        <div className="space-y-3">
          <div className="aspect-square max-w-[300px] rounded-lg bg-muted animate-pulse" />
          <p className="text-xs text-muted-foreground">Creating your image...</p>
        </div>
      </ToolCard>
    )
  }

  // Error state
  if (status === 'error') {
    return (
      <ToolCard
        title="Image Generation Failed"
        icon={<ImageIcon className="h-4 w-4" />}
        status="error"
        onRegenerate={onRegenerate}
        className={className}
      >
        <div className="flex items-center gap-2 text-destructive">
          <AlertCircle className="h-4 w-4" />
          <p className="text-sm">{error || 'Failed to generate image'}</p>
        </div>
      </ToolCard>
    )
  }

  // No result
  if (!result || result.images.length === 0) {
    return null
  }

  const currentImage = result.images[selectedIndex]

  return (
    <>
      <ToolCard
        title="Generated Image"
        icon={<ImageIcon className="h-4 w-4" />}
        status="complete"
        onRegenerate={onRegenerate}
        className={className}
      >
        <div className="space-y-3">
          {/* Main image */}
          <div className="relative group">
            <img
              src={currentImage.url}
              alt="Generated image"
              className="rounded-lg max-w-full max-h-[400px] object-contain mx-auto"
            />
            {/* Hover actions */}
            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-2">
              <Button
                size="icon"
                variant="secondary"
                onClick={() => handleDownload(currentImage.url, selectedIndex)}
                title="Download"
              >
                <Download className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="secondary" onClick={() => handleCopyUrl(currentImage.url)} title="Copy URL">
                <Copy className="h-4 w-4" />
              </Button>
              <Button size="icon" variant="secondary" onClick={() => setShowLightbox(true)} title="Expand">
                <Maximize2 className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="secondary"
                onClick={() => setImageToSave(currentImage)}
                title="Save to Brand Hub"
              >
                <FolderHeart className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Multiple images selector */}
          {result.images.length > 1 && (
            <div className="flex gap-2 justify-center">
              {result.images.map((img, i) => (
                <button
                  key={i}
                  onClick={() => setSelectedIndex(i)}
                  className={cn(
                    'w-12 h-12 rounded border-2 overflow-hidden',
                    i === selectedIndex ? 'border-primary' : 'border-transparent'
                  )}
                >
                  <img src={img.url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* Metadata */}
          <div className="text-xs text-muted-foreground space-y-1">
            <p>
              <span className="font-medium">Size:</span> {currentImage.width} x {currentImage.height}
            </p>
            <p>
              <span className="font-medium">Model:</span> {result.model}
            </p>
          </div>
        </div>
      </ToolCard>

      {/* Lightbox */}
      {showLightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setShowLightbox(false)}
        >
          <img
            src={currentImage.url}
            alt="Generated image"
            className="max-w-full max-h-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* Save to Brand Hub Dialog */}
      <SaveToBrandHubDialog
        open={!!imageToSave}
        onOpenChange={(open) => !open && setImageToSave(null)}
        imageUrl={imageToSave?.url || ''}
        imageWidth={imageToSave?.width}
        imageHeight={imageToSave?.height}
      />
    </>
  )
}
