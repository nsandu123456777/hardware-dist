/**
 * Image Generator Component
 * Generate AI images with brand context
 */

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useGenerateImages, type GenerateImagesRequest, type GeneratedImage } from '@/hooks/api/useAIGeneration'
import { useBrandIdentities } from '@/hooks/api/useBrands'
import type { BrandIdentity } from '@/types/brand'
import { Loader2, ImageIcon, Download, RefreshCw, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

interface ImageGeneratorProps {
  onImageGenerated?: (images: GeneratedImage[], generationId: string) => void
  initialBrandId?: string
  className?: string
}

export function ImageGenerator({ onImageGenerated, initialBrandId, className }: ImageGeneratorProps) {
  const [prompt, setPrompt] = useState('')
  const [negativePrompt, setNegativePrompt] = useState('')
  const [aspectRatio, setAspectRatio] = useState<GenerateImagesRequest['aspectRatio']>('1:1')
  const [numberOfImages, setNumberOfImages] = useState(1)
  const [style, setStyle] = useState('')
  const [brandId, setBrandId] = useState(initialBrandId || '')
  const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([])
  const [lastGenerationId, setLastGenerationId] = useState<string | null>(null)

  const { data: brandsData } = useBrandIdentities({ limit: 100 })
  const brands: BrandIdentity[] = brandsData?.brands || []

  const generateMutation = useGenerateImages()

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast.error('Please enter a prompt')
      return
    }

    try {
      const result = await generateMutation.mutateAsync({
        prompt,
        negativePrompt: negativePrompt || undefined,
        aspectRatio,
        numberOfImages,
        style: style || undefined,
        brandId: brandId || undefined,
      })

      setGeneratedImages(result.images)
      setLastGenerationId(result.generationId)
      onImageGenerated?.(result.images, result.generationId)

      toast.success('Images generated', {
        description: `Generated ${result.images.length} image(s). Cost: $${result.cost.toFixed(4)}`,
      })
    } catch (error) {
      toast.error('Generation failed', {
        description: error instanceof Error ? error.message : 'An error occurred',
      })
    }
  }

  const handleDownload = async (image: GeneratedImage, index: number) => {
    try {
      const link = document.createElement('a')
      link.href = image.url
      link.download = `generated-image-${index + 1}.png`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } catch {
      toast.error('Download failed')
    }
  }

  return (
    <div className={cn('space-y-4', className)}>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Sparkles className="h-4 w-4" />
            Generate Images
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Prompt */}
          <div className="space-y-1.5">
            <Label className="text-xs">Prompt *</Label>
            <Textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the image you want to generate..."
              className="min-h-[80px] text-xs"
            />
          </div>

          {/* Negative Prompt */}
          <div className="space-y-1.5">
            <Label className="text-xs">Negative Prompt</Label>
            <Input
              value={negativePrompt}
              onChange={(e) => setNegativePrompt(e.target.value)}
              placeholder="Things to avoid in the image..."
              className="h-8 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Brand */}
            <div className="space-y-1.5">
              <Label className="text-xs">Brand Context</Label>
              <Select value={brandId || 'none'} onValueChange={(v) => setBrandId(v === 'none' ? '' : v)}>
                <SelectTrigger className="h-8">
                  <SelectValue placeholder="Select brand (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No brand</SelectItem>
                  {brands.map((brand) => (
                    <SelectItem key={brand.id} value={brand.id}>
                      {brand.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Aspect Ratio */}
            <div className="space-y-1.5">
              <Label className="text-xs">Aspect Ratio</Label>
              <Select
                value={aspectRatio}
                onValueChange={(v) => setAspectRatio(v as GenerateImagesRequest['aspectRatio'])}
              >
                <SelectTrigger className="h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1:1">Square (1:1)</SelectItem>
                  <SelectItem value="16:9">Landscape (16:9)</SelectItem>
                  <SelectItem value="9:16">Portrait (9:16)</SelectItem>
                  <SelectItem value="4:3">Standard (4:3)</SelectItem>
                  <SelectItem value="3:4">Portrait (3:4)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Number of Images */}
            <div className="space-y-1.5">
              <Label className="text-xs">Number of Images</Label>
              <Select value={String(numberOfImages)} onValueChange={(v) => setNumberOfImages(Number(v))}>
                <SelectTrigger className="h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 image</SelectItem>
                  <SelectItem value="2">2 images</SelectItem>
                  <SelectItem value="3">3 images</SelectItem>
                  <SelectItem value="4">4 images</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Style */}
            <div className="space-y-1.5">
              <Label className="text-xs">Style</Label>
              <Select value={style || 'default'} onValueChange={(v) => setStyle(v === 'default' ? '' : v)}>
                <SelectTrigger className="h-8">
                  <SelectValue placeholder="Default" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="default">Default</SelectItem>
                  <SelectItem value="photorealistic">Photorealistic</SelectItem>
                  <SelectItem value="illustration">Illustration</SelectItem>
                  <SelectItem value="digital art">Digital Art</SelectItem>
                  <SelectItem value="watercolor">Watercolor</SelectItem>
                  <SelectItem value="minimalist">Minimalist</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Button
            onClick={handleGenerate}
            disabled={generateMutation.isPending || !prompt.trim()}
            className="w-full h-8"
          >
            {generateMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <ImageIcon className="mr-2 h-3 w-3" />
                Generate Images
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Generated Images Grid */}
      {generatedImages.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center justify-between">
              <span>Generated Images</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleGenerate}
                disabled={generateMutation.isPending}
                className="h-7"
              >
                <RefreshCw className="h-3 w-3 mr-1" />
                Regenerate
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              {generatedImages.map((image, index) => (
                <div key={index} className="relative group">
                  <img
                    src={image.url}
                    alt={`Generated image ${index + 1}`}
                    className="w-full rounded-lg border bg-muted"
                  />
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center">
                    <Button variant="secondary" size="sm" onClick={() => handleDownload(image, index)} className="h-7">
                      <Download className="h-3 w-3 mr-1" />
                      Download
                    </Button>
                  </div>
                  <div className="absolute bottom-2 left-2 text-xs text-white bg-black/50 px-2 py-1 rounded">
                    {image.width}x{image.height}
                  </div>
                </div>
              ))}
            </div>
            {lastGenerationId && (
              <p className="text-xs text-muted-foreground mt-2">Generation ID: {lastGenerationId}</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
