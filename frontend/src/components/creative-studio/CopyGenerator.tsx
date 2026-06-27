/**
 * Copy Generator Component
 * Generate AI marketing copy with brand context
 */

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useGenerateCopy, type GenerateCopyRequest, type CopyVariation } from '@/hooks/api/useAIGeneration'
import { useBrandIdentities } from '@/hooks/api/useBrands'
import type { BrandIdentity } from '@/types/brand'
import { Loader2, FileText, Copy, RefreshCw, Sparkles, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

interface CopyGeneratorProps {
  onCopyGenerated?: (variations: CopyVariation[], generationId: string) => void
  initialBrandId?: string
  className?: string
}

export function CopyGenerator({ onCopyGenerated, initialBrandId, className }: CopyGeneratorProps) {
  const [prompt, setPrompt] = useState('')
  const [context, setContext] = useState('')
  const [format, setFormat] = useState<GenerateCopyRequest['format']>('plain')
  const [length, setLength] = useState<GenerateCopyRequest['length']>('medium')
  const [variations, setVariations] = useState(1)
  const [brandId, setBrandId] = useState(initialBrandId || '')
  const [generatedVariations, setGeneratedVariations] = useState<CopyVariation[]>([])
  const [lastGenerationId, setLastGenerationId] = useState<string | null>(null)
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)

  const { data: brandsData } = useBrandIdentities({ limit: 100 })
  const brands: BrandIdentity[] = brandsData?.brands || []

  const generateMutation = useGenerateCopy()

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast.error('Please enter a prompt')
      return
    }

    try {
      const result = await generateMutation.mutateAsync({
        prompt,
        context: context || undefined,
        format,
        length,
        variations,
        brandId: brandId || undefined,
      })

      setGeneratedVariations(result.variations)
      setLastGenerationId(result.generationId)
      onCopyGenerated?.(result.variations, result.generationId)

      const brandScoreMsg = result.brandScore ? ` Brand score: ${result.brandScore}%` : ''
      toast.success('Copy generated', {
        description: `Generated ${result.variations.length} variation(s). Cost: $${result.cost.toFixed(4)}${brandScoreMsg}`,
      })
    } catch (error) {
      toast.error('Generation failed', {
        description: error instanceof Error ? error.message : 'An error occurred',
      })
    }
  }

  const handleCopy = async (content: string, index: number) => {
    try {
      await navigator.clipboard.writeText(content)
      setCopiedIndex(index)
      setTimeout(() => setCopiedIndex(null), 2000)
      toast.success('Copied to clipboard')
    } catch {
      toast.error('Failed to copy')
    }
  }

  return (
    <div className={cn('space-y-4', className)}>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Sparkles className="h-4 w-4" />
            Generate Copy
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Prompt */}
          <div className="space-y-1.5">
            <Label className="text-xs">Prompt *</Label>
            <Textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the copy you want to generate..."
              className="min-h-[80px] text-xs"
            />
          </div>

          {/* Context */}
          <div className="space-y-1.5">
            <Label className="text-xs">Additional Context</Label>
            <Textarea
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Product details, target audience, key benefits..."
              className="min-h-[60px] text-xs"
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

            {/* Format */}
            <div className="space-y-1.5">
              <Label className="text-xs">Output Format</Label>
              <Select value={format} onValueChange={(v) => setFormat(v as GenerateCopyRequest['format'])}>
                <SelectTrigger className="h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="plain">Plain Text</SelectItem>
                  <SelectItem value="html">HTML</SelectItem>
                  <SelectItem value="markdown">Markdown</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Length */}
            <div className="space-y-1.5">
              <Label className="text-xs">Length</Label>
              <Select value={length} onValueChange={(v) => setLength(v as GenerateCopyRequest['length'])}>
                <SelectTrigger className="h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="short">Short (50-100 words)</SelectItem>
                  <SelectItem value="medium">Medium (150-250 words)</SelectItem>
                  <SelectItem value="long">Long (300-500 words)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Variations */}
            <div className="space-y-1.5">
              <Label className="text-xs">Variations</Label>
              <Select value={String(variations)} onValueChange={(v) => setVariations(Number(v))}>
                <SelectTrigger className="h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 variation</SelectItem>
                  <SelectItem value="2">2 variations</SelectItem>
                  <SelectItem value="3">3 variations</SelectItem>
                  <SelectItem value="4">4 variations</SelectItem>
                  <SelectItem value="5">5 variations</SelectItem>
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
                <FileText className="mr-2 h-3 w-3" />
                Generate Copy
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Generated Variations */}
      {generatedVariations.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center justify-between">
              <span>Generated Copy</span>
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
          <CardContent className="space-y-4">
            {generatedVariations.map((variation, index) => (
              <div key={index} className="border rounded-lg p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium">Variation {index + 1}</span>
                    <Badge variant="secondary" className="text-xs">
                      {variation.format}
                    </Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleCopy(variation.content, index)}
                    className="h-7"
                  >
                    {copiedIndex === index ? (
                      <>
                        <CheckCircle2 className="h-3 w-3 mr-1 text-green-500" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3 mr-1" />
                        Copy
                      </>
                    )}
                  </Button>
                </div>
                <div className="text-xs text-muted-foreground whitespace-pre-wrap bg-muted/50 rounded p-3">
                  {variation.content}
                </div>
              </div>
            ))}
            {lastGenerationId && <p className="text-xs text-muted-foreground">Generation ID: {lastGenerationId}</p>}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
