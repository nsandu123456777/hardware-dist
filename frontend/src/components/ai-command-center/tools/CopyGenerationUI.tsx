import * as React from 'react'
import { FileText, Copy, Check, AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ToolCard } from './ToolCard'
import { toast } from 'sonner'

export interface CopyGenerationResult {
  variations: Array<{
    content: string
    format: 'plain' | 'html' | 'markdown'
  }>
  brandScore?: number
  model: string
  tokensUsed: number
  cost: number
}

interface CopyGenerationUIProps {
  result: CopyGenerationResult | null
  status: 'pending' | 'complete' | 'error'
  error?: string
  onRegenerate?: () => void
  className?: string
}

export function CopyGenerationUI({ result, status, error, onRegenerate, className }: CopyGenerationUIProps) {
  const [selectedIndex, setSelectedIndex] = React.useState(0)
  const [copied, setCopied] = React.useState(false)

  const handleCopy = React.useCallback((content: string) => {
    navigator.clipboard.writeText(content)
    setCopied(true)
    toast.success('Copied to clipboard')
    setTimeout(() => setCopied(false), 2000)
  }, [])

  const getBrandScoreColor = (score: number) => {
    if (score >= 80) return 'bg-green-500/10 text-green-600 border-green-500/30'
    if (score >= 50) return 'bg-yellow-500/10 text-yellow-600 border-yellow-500/30'
    return 'bg-red-500/10 text-red-600 border-red-500/30'
  }

  // Pending state
  if (status === 'pending') {
    return (
      <ToolCard title="Writing Copy" icon={<FileText className="h-4 w-4" />} status="pending" className={className}>
        <div className="space-y-2">
          <div className="h-4 w-full rounded bg-muted animate-pulse" />
          <div className="h-4 w-3/4 rounded bg-muted animate-pulse" />
          <div className="h-4 w-5/6 rounded bg-muted animate-pulse" />
          <div className="h-4 w-2/3 rounded bg-muted animate-pulse" />
          <p className="text-xs text-muted-foreground mt-3">Crafting your copy...</p>
        </div>
      </ToolCard>
    )
  }

  // Error state
  if (status === 'error') {
    return (
      <ToolCard
        title="Copy Generation Failed"
        icon={<FileText className="h-4 w-4" />}
        status="error"
        onRegenerate={onRegenerate}
        className={className}
      >
        <div className="flex items-center gap-2 text-destructive">
          <AlertCircle className="h-4 w-4" />
          <p className="text-sm">{error || 'Failed to generate copy'}</p>
        </div>
      </ToolCard>
    )
  }

  // No result
  if (!result || result.variations.length === 0) {
    return null
  }

  const currentVariation = result.variations[selectedIndex]

  return (
    <ToolCard
      title="Generated Copy"
      icon={<FileText className="h-4 w-4" />}
      status="complete"
      onRegenerate={onRegenerate}
      className={className}
    >
      <div className="space-y-3">
        {/* Brand score badge */}
        {result.brandScore !== undefined && (
          <div className="flex items-center gap-2">
            <Badge variant="outline" className={cn('text-xs', getBrandScoreColor(result.brandScore))}>
              Brand Score: {result.brandScore}%
            </Badge>
          </div>
        )}

        {/* Variation tabs */}
        {result.variations.length > 1 && (
          <div className="flex gap-1 border-b">
            {result.variations.map((_, i) => (
              <button
                key={i}
                onClick={() => setSelectedIndex(i)}
                className={cn(
                  'px-3 py-1.5 text-xs font-medium transition-colors',
                  i === selectedIndex
                    ? 'border-b-2 border-primary text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Variation {i + 1}
              </button>
            ))}
          </div>
        )}

        {/* Content */}
        <div className="relative">
          <div className="rounded-lg bg-muted/50 p-3 text-sm whitespace-pre-wrap">{currentVariation.content}</div>
          <Button
            size="sm"
            variant="ghost"
            className="absolute top-2 right-2 h-7"
            onClick={() => handleCopy(currentVariation.content)}
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 mr-1" />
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

        {/* Metadata */}
        <div className="text-xs text-muted-foreground flex items-center gap-3">
          <span>Format: {currentVariation.format}</span>
          <span>Tokens: {result.tokensUsed}</span>
        </div>
      </div>
    </ToolCard>
  )
}
