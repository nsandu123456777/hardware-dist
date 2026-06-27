import { cn } from '@/lib/utils'
import { ImageGenerationUI, type ImageGenerationResult } from './ImageGenerationUI'
import { CopyGenerationUI, type CopyGenerationResult } from './CopyGenerationUI'
import { SubjectLineUI, type SubjectLineResult } from './SubjectLineUI'
import { BrandComplianceUI, type BrandComplianceResult } from './BrandComplianceUI'
import { ToolCard } from './ToolCard'
import { Code } from 'lucide-react'

interface ToolResultRendererProps {
  toolName: string
  result: unknown
  status: 'pending' | 'complete' | 'error'
  error?: string
  onRegenerate?: () => void
  className?: string
}

// Map tool names to components
const TOOL_MAPPING: Record<string, string> = {
  // Backend tool names -> component type
  generate_image: 'image',
  generate_images: 'image',
  generateImage: 'image',
  generate_copy: 'copy',
  generateCopy: 'copy',
  generate_subject_lines: 'subjectLines',
  generateSubjectLines: 'subjectLines',
  check_brand_compliance: 'brandCompliance',
  checkBrandCompliance: 'brandCompliance',
}

export function ToolResultRenderer({
  toolName,
  result,
  status,
  error,
  onRegenerate,
  className,
}: ToolResultRendererProps) {
  const toolType = TOOL_MAPPING[toolName] || 'unknown'

  switch (toolType) {
    case 'image':
      return (
        <ImageGenerationUI
          result={result as ImageGenerationResult}
          status={status}
          error={error}
          onRegenerate={onRegenerate}
          className={className}
        />
      )

    case 'copy':
      return (
        <CopyGenerationUI
          result={result as CopyGenerationResult}
          status={status}
          error={error}
          onRegenerate={onRegenerate}
          className={className}
        />
      )

    case 'subjectLines':
      return (
        <SubjectLineUI
          result={result as SubjectLineResult}
          status={status}
          error={error}
          onRegenerate={onRegenerate}
          className={className}
        />
      )

    case 'brandCompliance':
      return (
        <BrandComplianceUI
          result={result as BrandComplianceResult}
          status={status}
          error={error}
          className={className}
        />
      )

    default:
      // Fallback for unknown tools - show raw JSON
      return (
        <ToolCard
          title={toolName}
          icon={<Code className="h-4 w-4" />}
          status={status}
          onRegenerate={onRegenerate}
          className={cn('font-mono', className)}
        >
          {status === 'pending' ? (
            <p className="text-xs text-muted-foreground">Running {toolName}...</p>
          ) : status === 'error' ? (
            <p className="text-xs text-destructive">{error || 'Tool execution failed'}</p>
          ) : (
            <pre className="text-xs overflow-auto max-h-[200px] p-2 rounded bg-muted/50">
              {JSON.stringify(result, null, 2)}
            </pre>
          )}
        </ToolCard>
      )
  }
}
