import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { DatePicker, DateTimePicker } from '@/components/ui/date-picker'
import { X } from 'lucide-react'
import { cn } from '@/utils/cn'
import type { PipelineFieldDefinition } from '@/hooks/api'

interface PipelineFieldInputProps {
  definition: PipelineFieldDefinition
  value: unknown
  onChange: (value: unknown) => void
  error?: string
  disabled?: boolean
}

export function PipelineFieldInput({ definition, value, onChange, error, disabled = false }: PipelineFieldInputProps) {
  const { fieldType, name, description, isRequired, options, minValue, maxValue, maxLength } = definition

  const renderInput = () => {
    switch (fieldType) {
      case 'text':
        return (
          <Input
            value={(value as string) || ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder={description || `Enter ${name.toLowerCase()}`}
            maxLength={maxLength || undefined}
            disabled={disabled}
            className={cn(error && 'border-destructive')}
          />
        )

      case 'long_text':
        return (
          <Textarea
            value={(value as string) || ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder={description || `Enter ${name.toLowerCase()}`}
            maxLength={maxLength || undefined}
            disabled={disabled}
            className={cn(error && 'border-destructive')}
            rows={3}
          />
        )

      case 'number':
        return (
          <Input
            type="number"
            value={value !== null && value !== undefined ? String(value) : ''}
            onChange={(e) => {
              const numValue = e.target.value === '' ? null : parseFloat(e.target.value)
              onChange(numValue)
            }}
            placeholder={description || `Enter ${name.toLowerCase()}`}
            min={minValue ?? undefined}
            max={maxValue ?? undefined}
            disabled={disabled}
            className={cn(error && 'border-destructive')}
          />
        )

      case 'currency':
        return (
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">R</span>
            <Input
              type="number"
              value={value !== null && value !== undefined ? String(value) : ''}
              onChange={(e) => {
                const numValue = e.target.value === '' ? null : parseFloat(e.target.value)
                onChange(numValue)
              }}
              placeholder="0.00"
              min={minValue ?? 0}
              max={maxValue ?? undefined}
              step="0.01"
              disabled={disabled}
              className={cn('pl-7', error && 'border-destructive')}
            />
          </div>
        )

      case 'date':
        return (
          <DatePicker
            value={(value as string) || ''}
            onChange={(date) => onChange(date)}
            disabled={disabled}
            className={cn(error && 'border-destructive')}
            placeholder={`Select ${name.toLowerCase()}`}
          />
        )

      case 'datetime':
        return (
          <DateTimePicker
            value={(value as string) || ''}
            onChange={(datetime) => onChange(datetime)}
            disabled={disabled}
            className={cn(error && 'border-destructive')}
            placeholder={`Select ${name.toLowerCase()}`}
          />
        )

      case 'single_select':
        return (
          <Select value={(value as string) || ''} onValueChange={onChange} disabled={disabled}>
            <SelectTrigger className={cn(error && 'border-destructive')}>
              <SelectValue placeholder={`Select ${name.toLowerCase()}`} />
            </SelectTrigger>
            <SelectContent>
              {(options || []).map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )

      case 'multi_select': {
        const selectedValues = (value as string[]) || []
        const availableOptions = (options || []).filter((o) => !selectedValues.includes(o))

        return (
          <div className="space-y-2">
            {selectedValues.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {selectedValues.map((option) => (
                  <Badge key={option} variant="secondary" className="gap-1 pr-1">
                    {option}
                    {!disabled && (
                      <button
                        type="button"
                        onClick={() => onChange(selectedValues.filter((v) => v !== option))}
                        className="ml-1 rounded-full p-0.5 hover:bg-muted-foreground/20"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </Badge>
                ))}
              </div>
            )}
            {!disabled && availableOptions.length > 0 && (
              <Select value="" onValueChange={(newValue) => onChange([...selectedValues, newValue])}>
                <SelectTrigger className={cn(error && 'border-destructive')}>
                  <SelectValue placeholder={`Add ${name.toLowerCase()}`} />
                </SelectTrigger>
                <SelectContent>
                  {availableOptions.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        )
      }

      case 'checkbox':
        return (
          <div className="flex items-center space-x-2">
            <Checkbox
              id={`pipeline-field-${definition.fieldKey}`}
              checked={(value as boolean) || false}
              onCheckedChange={(checked) => onChange(checked === true)}
              disabled={disabled}
            />
            <Label htmlFor={`pipeline-field-${definition.fieldKey}`} className="text-sm font-normal">
              {description || name}
            </Label>
          </div>
        )

      case 'url':
        return (
          <Input
            type="url"
            value={(value as string) || ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder={description || 'https://example.com'}
            disabled={disabled}
            className={cn(error && 'border-destructive')}
          />
        )

      case 'email':
        return (
          <Input
            type="email"
            value={(value as string) || ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder={description || 'email@example.com'}
            disabled={disabled}
            className={cn(error && 'border-destructive')}
          />
        )

      case 'phone':
        return (
          <Input
            type="tel"
            value={(value as string) || ''}
            onChange={(e) => onChange(e.target.value)}
            placeholder={description || '+27 123 456 7890'}
            disabled={disabled}
            className={cn(error && 'border-destructive')}
          />
        )

      default:
        return <Input value={(value as string) || ''} onChange={(e) => onChange(e.target.value)} disabled={disabled} />
    }
  }

  // Checkbox renders its own label
  if (fieldType === 'checkbox') {
    return (
      <div className="space-y-1">
        {renderInput()}
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={`pipeline-field-${definition.fieldKey}`}>
        {name}
        {isRequired && <span className="text-destructive ml-1">*</span>}
      </Label>
      {renderInput()}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}
