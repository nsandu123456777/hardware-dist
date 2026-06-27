import { useState, useEffect } from 'react'
import { Loader2, Plus, X } from 'lucide-react'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import {
  useCreateCustomField,
  useUpdateCustomField,
  type CustomFieldDefinition,
  type CrmEntityType,
  type CrmCustomFieldType,
} from '@/hooks/api'
import { CUSTOM_FIELD_TYPES } from '@/lib/constants'

interface CustomFieldFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  entityType: CrmEntityType
  field?: CustomFieldDefinition | null
}

// Generate field key from name
function generateFieldKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 50)
}

export function CustomFieldFormDialog({ open, onOpenChange, entityType, field }: CustomFieldFormDialogProps) {
  const isEditing = !!field
  const createMutation = useCreateCustomField()
  const updateMutation = useUpdateCustomField()

  // Form state
  const [name, setName] = useState('')
  const [fieldKey, setFieldKey] = useState('')
  const [description, setDescription] = useState('')
  const [fieldType, setFieldType] = useState<CrmCustomFieldType>('text')
  const [options, setOptions] = useState<string[]>([])
  const [newOption, setNewOption] = useState('')
  const [isRequired, setIsRequired] = useState(false)
  const [minValue, setMinValue] = useState<string>('')
  const [maxValue, setMaxValue] = useState<string>('')
  const [maxLength, setMaxLength] = useState<string>('')
  const [isActive, setIsActive] = useState(true)

  // Reset form when field changes
  useEffect(() => {
    if (field) {
      setName(field.name)
      setFieldKey(field.fieldKey)
      setDescription(field.description || '')
      setFieldType(field.fieldType)
      setOptions(field.options || [])
      setIsRequired(field.isRequired)
      setMinValue(field.minValue?.toString() || '')
      setMaxValue(field.maxValue?.toString() || '')
      setMaxLength(field.maxLength?.toString() || '')
      setIsActive(field.isActive)
    } else {
      setName('')
      setFieldKey('')
      setDescription('')
      setFieldType('text')
      setOptions([])
      setIsRequired(false)
      setMinValue('')
      setMaxValue('')
      setMaxLength('')
      setIsActive(true)
    }
    setNewOption('')
  }, [field, open])

  // Auto-generate field key from name (only when creating)
  const handleNameChange = (value: string) => {
    setName(value)
    if (!isEditing) {
      setFieldKey(generateFieldKey(value))
    }
  }

  // Add option for select types
  const handleAddOption = () => {
    const trimmed = newOption.trim()
    if (trimmed && !options.includes(trimmed)) {
      setOptions([...options, trimmed])
      setNewOption('')
    }
  }

  // Remove option
  const handleRemoveOption = (option: string) => {
    setOptions(options.filter((o) => o !== option))
  }

  // Check if select type
  const isSelectType = fieldType === 'single_select' || fieldType === 'multi_select'

  // Check if numeric type
  const isNumericType = fieldType === 'number' || fieldType === 'currency'

  // Check if text type
  const isTextType = fieldType === 'text' || fieldType === 'long_text'

  // Handle form submit
  const handleSubmit = async () => {
    // Validation
    if (!name.trim()) {
      toast.error('Name is required')
      return
    }

    if (!isEditing && !fieldKey.trim()) {
      toast.error('Field key is required')
      return
    }

    if (isSelectType && options.length === 0) {
      toast.error('At least one option is required for select fields')
      return
    }

    try {
      if (isEditing) {
        await updateMutation.mutateAsync({
          id: field!.id,
          data: {
            name: name.trim(),
            description: description.trim() || null,
            fieldType,
            options: isSelectType ? options : null,
            isRequired,
            minValue: isNumericType && minValue ? parseFloat(minValue) : null,
            maxValue: isNumericType && maxValue ? parseFloat(maxValue) : null,
            maxLength: isTextType && maxLength ? parseInt(maxLength) : null,
            isActive,
          },
        })
        toast.success('Custom field updated')
      } else {
        await createMutation.mutateAsync({
          entityType,
          fieldKey: fieldKey.trim(),
          name: name.trim(),
          description: description.trim() || null,
          fieldType,
          options: isSelectType ? options : null,
          isRequired,
          minValue: isNumericType && minValue ? parseFloat(minValue) : null,
          maxValue: isNumericType && maxValue ? parseFloat(maxValue) : null,
          maxLength: isTextType && maxLength ? parseInt(maxLength) : null,
        })
        toast.success('Custom field created')
      }
      onOpenChange(false)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save custom field'
      toast.error(message)
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit Custom Field' : 'Add Custom Field'}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="name">Name *</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g., Budget Range"
            />
          </div>

          {/* Field Key (only editable when creating) */}
          <div className="space-y-2">
            <Label htmlFor="fieldKey">Field Key *</Label>
            <Input
              id="fieldKey"
              value={fieldKey}
              onChange={(e) => !isEditing && setFieldKey(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
              placeholder="e.g., budget_range"
              disabled={isEditing}
              className={isEditing ? 'bg-muted' : ''}
            />
            <p className="text-xs text-muted-foreground">
              Used to store values.{' '}
              {isEditing ? 'Cannot be changed after creation.' : 'Only lowercase letters, numbers, and underscores.'}
            </p>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Help text for users..."
              rows={2}
            />
          </div>

          {/* Field Type */}
          <div className="space-y-2">
            <Label htmlFor="fieldType">Field Type *</Label>
            <Select value={fieldType} onValueChange={(value) => setFieldType(value as CrmCustomFieldType)}>
              <SelectTrigger id="fieldType">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CUSTOM_FIELD_TYPES.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    <div className="flex flex-col">
                      <span>{type.label}</span>
                      <span className="text-xs text-muted-foreground">{type.description}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Options for select types */}
          {isSelectType && (
            <div className="space-y-2">
              <Label>Options *</Label>
              {options.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-2">
                  {options.map((option) => (
                    <Badge key={option} variant="secondary" className="gap-1 pr-1">
                      {option}
                      <button
                        type="button"
                        onClick={() => handleRemoveOption(option)}
                        className="ml-1 rounded-full p-0.5 hover:bg-muted-foreground/20"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <Input
                  value={newOption}
                  onChange={(e) => setNewOption(e.target.value)}
                  placeholder="Add option..."
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleAddOption()
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={handleAddOption}
                  disabled={!newOption.trim()}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* Min/Max for numeric types */}
          {isNumericType && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="minValue">Minimum Value</Label>
                <Input
                  id="minValue"
                  type="number"
                  value={minValue}
                  onChange={(e) => setMinValue(e.target.value)}
                  placeholder="No minimum"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="maxValue">Maximum Value</Label>
                <Input
                  id="maxValue"
                  type="number"
                  value={maxValue}
                  onChange={(e) => setMaxValue(e.target.value)}
                  placeholder="No maximum"
                />
              </div>
            </div>
          )}

          {/* Max length for text types */}
          {isTextType && (
            <div className="space-y-2">
              <Label htmlFor="maxLength">Maximum Length</Label>
              <Input
                id="maxLength"
                type="number"
                value={maxLength}
                onChange={(e) => setMaxLength(e.target.value)}
                placeholder="No limit"
              />
            </div>
          )}

          {/* Required checkbox */}
          <div className="flex items-center space-x-2">
            <Checkbox
              id="isRequired"
              checked={isRequired}
              onCheckedChange={(checked) => setIsRequired(checked === true)}
            />
            <Label htmlFor="isRequired" className="font-normal">
              Required field
            </Label>
          </div>

          {/* Active checkbox (only when editing) */}
          {isEditing && (
            <div className="flex items-center space-x-2">
              <Checkbox id="isActive" checked={isActive} onCheckedChange={(checked) => setIsActive(checked === true)} />
              <Label htmlFor="isActive" className="font-normal">
                Active (visible on forms)
              </Label>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {isEditing ? 'Saving...' : 'Creating...'}
              </>
            ) : isEditing ? (
              'Save Changes'
            ) : (
              'Create Field'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
