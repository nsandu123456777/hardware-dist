/**
 * Subject Line Generator Component
 * Generate email subject lines with brand context
 */

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useGenerateSubjectLines } from '@/hooks/api/useAIGeneration'
import { useBrandIdentities } from '@/hooks/api/useBrands'
import type { BrandIdentity } from '@/types/brand'
import { Loader2, Mail, Copy, RefreshCw, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

interface SubjectLineGeneratorProps {
  onSubjectSelected?: (subject: string) => void
  initialBrandId?: string
  className?: string
}

export function SubjectLineGenerator({ onSubjectSelected, initialBrandId, className }: SubjectLineGeneratorProps) {
  const [context, setContext] = useState('')
  const [count, setCount] = useState(5)
  const [brandId, setBrandId] = useState(initialBrandId || '')
  const [subjectLines, setSubjectLines] = useState<string[]>([])
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)

  const { data: brandsData } = useBrandIdentities({ limit: 100 })
  const brands: BrandIdentity[] = brandsData?.brands || []

  const generateMutation = useGenerateSubjectLines()

  const handleGenerate = async () => {
    if (!context.trim()) {
      toast.error('Please describe your email')
      return
    }

    try {
      const result = await generateMutation.mutateAsync({
        context,
        count,
        brandId: brandId || undefined,
      })

      setSubjectLines(result.subjectLines)
      toast.success(`Generated ${result.subjectLines.length} subject lines`)
    } catch (error) {
      toast.error('Generation failed', {
        description: error instanceof Error ? error.message : 'An error occurred',
      })
    }
  }

  const handleCopy = async (subject: string, index: number) => {
    try {
      await navigator.clipboard.writeText(subject)
      setCopiedIndex(index)
      setTimeout(() => setCopiedIndex(null), 2000)
      toast.success('Copied to clipboard')
    } catch {
      toast.error('Failed to copy')
    }
  }

  const handleSelect = (subject: string) => {
    onSubjectSelected?.(subject)
    toast.success('Subject line selected')
  }

  return (
    <div className={cn('space-y-4', className)}>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Mail className="h-4 w-4" />
            Generate Subject Lines
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Context */}
          <div className="space-y-1.5">
            <Label className="text-xs">Email Description *</Label>
            <Textarea
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Describe your email campaign, offer, or message..."
              className="min-h-[80px] text-xs"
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

            {/* Count */}
            <div className="space-y-1.5">
              <Label className="text-xs">Number of Options</Label>
              <Select value={String(count)} onValueChange={(v) => setCount(Number(v))}>
                <SelectTrigger className="h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="3">3 options</SelectItem>
                  <SelectItem value="5">5 options</SelectItem>
                  <SelectItem value="7">7 options</SelectItem>
                  <SelectItem value="10">10 options</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Button
            onClick={handleGenerate}
            disabled={generateMutation.isPending || !context.trim()}
            className="w-full h-8"
          >
            {generateMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Mail className="mr-2 h-3 w-3" />
                Generate Subject Lines
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Generated Subject Lines */}
      {subjectLines.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center justify-between">
              <span>Subject Lines</span>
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
          <CardContent className="space-y-2">
            {subjectLines.map((subject, index) => (
              <div
                key={index}
                className="flex items-center justify-between p-2 border rounded hover:bg-muted/50 transition-colors"
              >
                <span className="text-xs flex-1">{subject}</span>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="sm" onClick={() => handleCopy(subject, index)} className="h-6 px-2">
                    {copiedIndex === index ? (
                      <CheckCircle2 className="h-3 w-3 text-green-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </Button>
                  {onSubjectSelected && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleSelect(subject)}
                      className="h-6 px-2 text-xs"
                    >
                      Use
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
