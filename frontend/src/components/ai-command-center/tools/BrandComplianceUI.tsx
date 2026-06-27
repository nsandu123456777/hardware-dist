import * as React from 'react'
import { ShieldCheck, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ToolCard } from './ToolCard'

export interface BrandComplianceResult {
  score: number
  analysis: {
    toneAlignment: number
    vocabularyMatch: number
    styleConsistency: number
  }
  suggestions?: string[]
  checkedContent: string
}

interface BrandComplianceUIProps {
  result: BrandComplianceResult | null
  status: 'pending' | 'complete' | 'error'
  error?: string
  className?: string
}

function ScoreCircle({ score, size = 'lg' }: { score: number; size?: 'sm' | 'lg' }) {
  const radius = size === 'lg' ? 40 : 20
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (score / 100) * circumference

  const getScoreColor = (s: number) => {
    if (s >= 80) return 'text-green-500'
    if (s >= 50) return 'text-yellow-500'
    return 'text-red-500'
  }

  const getStrokeColor = (s: number) => {
    if (s >= 80) return 'stroke-green-500'
    if (s >= 50) return 'stroke-yellow-500'
    return 'stroke-red-500'
  }

  if (size === 'sm') {
    return (
      <div className="relative inline-flex items-center justify-center w-10 h-10">
        <svg className="w-10 h-10 -rotate-90">
          <circle cx="20" cy="20" r={radius} fill="none" className="stroke-muted" strokeWidth="4" />
          <circle
            cx="20"
            cy="20"
            r={radius}
            fill="none"
            className={getStrokeColor(score)}
            strokeWidth="4"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>
        <span className={cn('absolute text-xs font-medium', getScoreColor(score))}>{score}</span>
      </div>
    )
  }

  return (
    <div className="relative inline-flex items-center justify-center w-24 h-24">
      <svg className="w-24 h-24 -rotate-90">
        <circle cx="48" cy="48" r={radius} fill="none" className="stroke-muted" strokeWidth="6" />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          className={getStrokeColor(score)}
          strokeWidth="6"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute text-center">
        <span className={cn('text-2xl font-bold', getScoreColor(score))}>{score}</span>
        <span className="text-xs text-muted-foreground block">/ 100</span>
      </div>
    </div>
  )
}

function ProgressBar({ label, value }: { label: string; value: number }) {
  const getBarColor = (v: number) => {
    if (v >= 80) return 'bg-green-500'
    if (v >= 50) return 'bg-yellow-500'
    return 'bg-red-500'
  }

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium">{value}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
        <div className={cn('h-full rounded-full transition-all', getBarColor(value))} style={{ width: `${value}%` }} />
      </div>
    </div>
  )
}

export function BrandComplianceUI({ result, status, error, className }: BrandComplianceUIProps) {
  const [showContent, setShowContent] = React.useState(false)

  // Pending state
  if (status === 'pending') {
    return (
      <ToolCard
        title="Checking Brand Compliance"
        icon={<ShieldCheck className="h-4 w-4" />}
        status="pending"
        className={className}
      >
        <div className="flex items-center gap-4">
          <div className="w-24 h-24 rounded-full bg-muted animate-pulse" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-full rounded bg-muted animate-pulse" />
            <div className="h-3 w-full rounded bg-muted animate-pulse" />
            <div className="h-3 w-full rounded bg-muted animate-pulse" />
          </div>
        </div>
        <p className="text-xs text-muted-foreground mt-3">Analyzing brand alignment...</p>
      </ToolCard>
    )
  }

  // Error state
  if (status === 'error') {
    return (
      <ToolCard
        title="Brand Compliance Check Failed"
        icon={<ShieldCheck className="h-4 w-4" />}
        status="error"
        className={className}
      >
        <div className="flex items-center gap-2 text-destructive">
          <AlertCircle className="h-4 w-4" />
          <p className="text-sm">{error || 'Failed to check brand compliance'}</p>
        </div>
      </ToolCard>
    )
  }

  // No result
  if (!result) {
    return null
  }

  return (
    <ToolCard
      title="Brand Compliance"
      icon={<ShieldCheck className="h-4 w-4" />}
      status="complete"
      className={className}
    >
      <div className="space-y-4">
        {/* Main score and breakdown */}
        <div className="flex items-center gap-6">
          <ScoreCircle score={result.score} />
          <div className="flex-1 space-y-2">
            <ProgressBar label="Tone Alignment" value={result.analysis.toneAlignment} />
            <ProgressBar label="Vocabulary Match" value={result.analysis.vocabularyMatch} />
            <ProgressBar label="Style Consistency" value={result.analysis.styleConsistency} />
          </div>
        </div>

        {/* Suggestions */}
        {result.suggestions && result.suggestions.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-medium">Suggestions</h4>
            <ul className="space-y-1">
              {result.suggestions.map((suggestion, i) => (
                <li key={i} className="text-xs text-muted-foreground flex items-start gap-2">
                  <span className="text-primary mt-0.5">•</span>
                  {suggestion}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Checked content (collapsible) */}
        <div>
          <button
            onClick={() => setShowContent(!showContent)}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            {showContent ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            {showContent ? 'Hide' : 'Show'} checked content
          </button>
          {showContent && (
            <div className="mt-2 p-2 rounded bg-muted/50 text-xs text-muted-foreground whitespace-pre-wrap">
              {result.checkedContent}
            </div>
          )}
        </div>
      </div>
    </ToolCard>
  )
}
