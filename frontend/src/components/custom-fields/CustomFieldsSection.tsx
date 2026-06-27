import { Loader2, AlertCircle } from 'lucide-react'
import { useCrmCustomFields, type CrmEntityType } from '@/hooks/api'
import { CustomFieldInput } from './CustomFieldInput'

interface CustomFieldsSectionProps {
  entityType: CrmEntityType
  values: Record<string, unknown>
  onChange: (values: Record<string, unknown>) => void
  errors?: Record<string, string>
  disabled?: boolean
  className?: string
}

export function CustomFieldsSection({
  entityType,
  values,
  onChange,
  errors = {},
  disabled = false,
  className,
}: CustomFieldsSectionProps) {
  // Fetch active custom field definitions
  const { data: fields, isLoading, error } = useCrmCustomFields(entityType, false)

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
          Loading custom fields...
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className={className}>
        <div className="flex items-center gap-2 text-sm text-destructive py-4">
          <AlertCircle className="h-4 w-4" />
          Failed to load custom fields
        </div>
      </div>
    )
  }

  // No custom fields defined
  if (!fields || fields.length === 0) {
    return null
  }

  return (
    <div className={className}>
      <div className="space-y-4">
        {fields.map((field) => (
          <CustomFieldInput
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
