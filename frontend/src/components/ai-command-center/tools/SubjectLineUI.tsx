import * as React from 'react'
import { Mail, Copy, Check, TestTube2, AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ToolCard } from './ToolCard'
import { toast } from 'sonner'

export interface SubjectLineResult {
  subjectLines: Array<{
    text: string
    score?: number
  }>
  model: string
  cost: number
}

interface SubjectLineUIProps {
  result: SubjectLineResult | null
  status: 'pending' | 'complete' | 'error'
  error?: string
  onRegenerate?: () => void
  onSelect?: (subjectLine: string) => void
  onABTest?: (subjectLines: string[]) => void
  className?: string
}

export function SubjectLineUI({
  result,
  status,
  error,
  onRegenerate,
  onSelect,
  onABTest,
  className,
}: SubjectLineUIProps) {
  const [selectedIndex, setSelectedIndex] = React.useState<number | null>(null)
  const [copiedIndex, setCopiedIndex] = React.useState<number | null>(null)

  const handleCopy = React.useCallback((text: string, index: number) => {
    navigator.clipboard.writeText(text)
    setCopiedIndex(index)
    toast.success('Subject line copied')
    setTimeout(() => setCopiedIndex(null), 2000)
  }, [])

  const handleSelect = React.useCallback(
    (text: string, index: number) => {
      setSelectedIndex(index)
      onSelect?.(text)
    },
    [onSelect]
  )

  const handleABTest = React.useCallback(() => {
    if (!result) return
    const lines = result.subjectLines.slice(0, 2).map((s) => s.text)
    onABTest?.(lines)
    toast.success('A/B test created with top 2 subject lines')
  }, [result, onABTest])

  // Pending state
  if (status === 'pending') {
    return (
      <ToolCard
        title="Generating Subject Lines"
        icon={<Mail className="h-4 w-4" />}
        status="pending"
        className={className}
      >
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-2">
              <div className="h-8 flex-1 rounded bg-muted animate-pulse" />
            </div>
          ))}
          <p className="text-xs text-muted-foreground mt-2">Creating subject lines...</p>
        </div>
      </ToolCard>
    )
  }

  // Error state
  if (status === 'error') {
    return (
      <ToolCard
        title="Subject Line Generation Failed"
        icon={<Mail className="h-4 w-4" />}
        status="error"
        onRegenerate={onRegenerate}
        className={className}
      >
        <div className="flex items-center gap-2 text-destructive">
          <AlertCircle className="h-4 w-4" />
          <p className="text-sm">{error || 'Failed to generate subject lines'}</p>
        </div>
      </ToolCard>
    )
  }

  // No result
  if (!result || result.subjectLines.length === 0) {
    return null
  }

  return (
    <ToolCard
      title="Subject Lines"
      icon={<Mail className="h-4 w-4" />}
      status="complete"
      onRegenerate={onRegenerate}
      className={className}
    >
      <div className="space-y-3">
        {/* Subject lines list */}
        <div className="space-y-2">
          {result.subjectLines.map((line, i) => (
            <div
              key={i}
              onClick={() => handleSelect(line.text, i)}
              className={cn(
                'flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-colors',
                selectedIndex === i ? 'border-primary bg-primary/5' : 'border-transparent bg-muted/50 hover:bg-muted'
              )}
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm truncate">{line.text}</p>
              </div>
              {line.score !== undefined && (
                <Badge variant="secondary" className="text-xs shrink-0">
                  {line.score}%
                </Badge>
              )}
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 shrink-0"
                onClick={(e) => {
                  e.stopPropagation()
                  handleCopy(line.text, i)
                }}
                title="Copy"
              >
                {copiedIndex === i ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
              </Button>
            </div>
          ))}
        </div>

        {/* A/B Test button */}
        {onABTest && result.subjectLines.length >= 2 && (
          <Button size="sm" variant="outline" onClick={handleABTest} className="w-full">
            <TestTube2 className="h-3 w-3 mr-2" />
            Create A/B Test
          </Button>
        )}
      </div>
    </ToolCard>
  )
}
