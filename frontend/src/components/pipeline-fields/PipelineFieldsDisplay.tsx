import { Loader2, AlertCircle } from 'lucide-react'
import { usePipelineFields } from '@/hooks/api'
import { PipelineFieldDisplay } from './PipelineFieldDisplay'

interface PipelineFieldsDisplayProps {
  pipelineId: string
  values: Record<string, unknown>
  className?: string
}

export function PipelineFieldsDisplay({ pipelineId, values, className }: PipelineFieldsDisplayProps) {
  // Fetch active pipeline field definitions
  const { data: fields, isLoading, error } = usePipelineFields(pipelineId, false)

  if (isLoading) {
    return (
      <div className={className}>
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading...
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className={className}>
        <div className="flex items-center gap-2 text-sm text-destructive py-2">
          <AlertCircle className="h-4 w-4" />
          Failed to load
        </div>
      </div>
    )
  }

  // No pipeline fields defined
  if (!fields || fields.length === 0) {
    return null
  }

  // Only show fields that have values
  const fieldsWithValues = fields.filter((field) => {
    const value = values[field.fieldKey]
    return value !== null && value !== undefined && value !== ''
  })

  if (fieldsWithValues.length === 0) {
    return null
  }

  return (
    <dl className={className}>
      {fieldsWithValues.map((field) => (
        <PipelineFieldDisplay key={field.id} definition={field} value={values[field.fieldKey]} />
      ))}
    </dl>
  )
}
