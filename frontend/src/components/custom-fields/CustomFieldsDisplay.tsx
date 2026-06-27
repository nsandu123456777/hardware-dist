import { Loader2, AlertCircle } from 'lucide-react'
import { useCrmCustomFields, type CrmEntityType } from '@/hooks/api'
import { CustomFieldDisplay } from './CustomFieldDisplay'

interface CustomFieldsDisplayProps {
  entityType: CrmEntityType
  values: Record<string, unknown>
  className?: string
}

export function CustomFieldsDisplay({ entityType, values, className }: CustomFieldsDisplayProps) {
  // Fetch active custom field definitions
  const { data: fields, isLoading, error } = useCrmCustomFields(entityType, false)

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

  // No custom fields defined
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
        <CustomFieldDisplay key={field.id} definition={field} value={values[field.fieldKey]} />
      ))}
    </dl>
  )
}
