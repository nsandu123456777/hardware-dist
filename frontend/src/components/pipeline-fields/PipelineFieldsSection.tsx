import { Loader2, AlertCircle } from 'lucide-react'
import { usePipelineFields } from '@/hooks/api'
import { PipelineFieldInput } from './PipelineFieldInput'

interface PipelineFieldsSectionProps {
  pipelineId: string
  values: Record<string, unknown>
  onChange: (values: Record<string, unknown>) => void
  errors?: Record<string, string>
  disabled?: boolean
  className?: string
}

export function PipelineFieldsSection({
  pipelineId,
  values,
  onChange,
  errors = {},
  disabled = false,
  className,
}: PipelineFieldsSectionProps) {
  // Fetch active pipeline field definitions
  const { data: fields, isLoading, error } = usePipelineFields(pipelineId, false)

  // Handle individual field value change
  const handleFieldChange = (fieldKey: string, value: unknown) => {
    onChange({
      ...values,
      [fieldKey]: value,
    })
  }

  if (isLoading) {
    return (
      <div className={className}>
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading pipeline fields...
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className={className}>
        <div className="flex items-center gap-2 text-sm text-destructive py-4">
          <AlertCircle className="h-4 w-4" />
          Failed to load pipeline fields
        </div>
      </div>
    )
  }

  // No pipeline fields defined
  if (!fields || fields.length === 0) {
    return null
  }

  return (
    <div className={className}>
      <div className="space-y-4">
        {fields.map((field) => (
          <PipelineFieldInput
            key={field.id}
            definition={field}
            value={values[field.fieldKey]}
            onChange={(value) => handleFieldChange(field.fieldKey, value)}
            error={errors[field.fieldKey]}
            disabled={disabled}
          />
        ))}
      </div>
    </div>
  )
}
