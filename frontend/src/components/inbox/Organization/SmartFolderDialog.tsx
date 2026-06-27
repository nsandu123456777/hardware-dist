import { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { TemplateLibrary } from './TemplateLibrary'
import { SimpleFilterBuilder, type RuleGroupType } from '@/components/filters/SimpleFilterBuilder'
import type { FilterTemplate } from '@/hooks/api/useInboxFolders'
import { useCreateInboxFolder } from '@/hooks/api/useInboxFolders'
import { ContactGroupMultiSelect } from './ContactGroupMultiSelect'
import { ChannelMultiSelect } from './ChannelMultiSelect'

interface SmartFolderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialTemplate?: FilterTemplate
}

// Predefined colors (same as FolderTagDialog)
const COLORS = [
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#14b8a6',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#6b7280',
  '#1f2937',
]

export function SmartFolderDialog({ open, onOpenChange, initialTemplate }: SmartFolderDialogProps) {
  const [step, setStep] = useState<'templates' | 'configure' | 'custom'>('templates')
  const [selectedTemplate, setSelectedTemplate] = useState<FilterTemplate | null>(initialTemplate ?? null)
  const [name, setName] = useState('')
  const [color, setColor] = useState('#3b82f6')
  const [filterCriteria, setFilterCriteria] = useState<RuleGroupType>({
    combinator: 'and',
    rules: [],
  })
  // Config values are string | number | string[] based on config.type (select/multiselect/number)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Dynamic configuration values from template system
  const [configValues, setConfigValues] = useState<Record<string, any>>({})

  const createFolder = useCreateInboxFolder()

  // Reset state when dialog closes
  useEffect(() => {
    if (!open) {
      setStep('templates')
      setSelectedTemplate(initialTemplate ?? null)
      setName('')
      setColor('#3b82f6')
      setFilterCriteria({ combinator: 'and', rules: [] })
      setConfigValues({})
    }
  }, [open, initialTemplate])

  // Handle template selection
  const handleSelectTemplate = (template: FilterTemplate) => {
    setSelectedTemplate(template)
    setName(template.name)
    setFilterCriteria(template.filterCriteria)

    if (template.requiresConfiguration && template.requiresConfiguration.length > 0) {
      setStep('configure')
    } else {
      // No config needed, create directly
      handleCreate(template.filterCriteria, template.name)
    }
  }

  // Handle template configuration
  const handleConfigure = () => {
    if (!selectedTemplate) return

    // Substitute config values into filter
    const resolvedFilter = substituteTemplateValues(selectedTemplate.filterCriteria, configValues)
    handleCreate(resolvedFilter, name)
  }

  // Handle custom filter creation
  const handleCustomSave = () => {
    if (!name.trim()) {
      toast.error('Please enter a folder name')
      return
    }
    handleCreate(filterCriteria, name)
  }

  const handleCreate = async (filter: RuleGroupType, folderName: string) => {
    try {
      await createFolder.mutateAsync({
        name: folderName,
        color,
        type: 'smart',
        filterCriteria: filter,
      })
      onOpenChange(false)
      toast.success('Smart folder created')
    } catch {
      toast.error('Failed to create smart folder')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        {step === 'templates' && (
          <TemplateLibrary onSelectTemplate={handleSelectTemplate} onCreateCustom={() => setStep('custom')} />
        )}

        {step === 'configure' && selectedTemplate && (
          <div className="space-y-4">
            <DialogHeader>
              <DialogTitle>Configure: {selectedTemplate.name}</DialogTitle>
            </DialogHeader>

            <div className="space-y-2">
              <Label htmlFor="name">Folder name</Label>
              <Input
                id="name"
                placeholder="Folder name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label>Color</Label>
              <div className="flex flex-wrap gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`w-6 h-6 rounded-full ring-offset-2 transition-all ${
                      color === c ? 'ring-2 ring-primary' : ''
                    }`}
                    style={{ backgroundColor: c }}
                    onClick={() => setColor(c)}
                  />
                ))}
              </div>
            </div>

            {selectedTemplate.requiresConfiguration?.map((config) => (
              <ConfigurationInput
                key={config.field}
                config={config}
                value={configValues[config.field]}
                onChange={(val) =>
                  setConfigValues((prev) => ({
                    ...prev,
                    [config.field]: val,
                  }))
                }
              />
            ))}

            <DialogFooter>
              <Button variant="outline" onClick={() => setStep('templates')}>
                Back
              </Button>
              <Button onClick={handleConfigure} disabled={!name.trim() || createFolder.isPending}>
                {createFolder.isPending ? 'Creating...' : 'Create Folder'}
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === 'custom' && (
          <div className="space-y-4">
            <DialogHeader>
              <DialogTitle>Custom Smart Folder</DialogTitle>
            </DialogHeader>

            <div className="space-y-2">
              <Label htmlFor="custom-name">Folder name</Label>
              <Input
                id="custom-name"
                placeholder="Folder name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label>Color</Label>
              <div className="flex flex-wrap gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`w-6 h-6 rounded-full ring-offset-2 transition-all ${
                      color === c ? 'ring-2 ring-primary' : ''
                    }`}
                    style={{ backgroundColor: c }}
                    onClick={() => setColor(c)}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Filter rules</Label>
              <SimpleFilterBuilder
                entityType="conversation"
                initialQuery={filterCriteria}
                onChange={setFilterCriteria}
              />
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setStep('templates')}>
                Back
              </Button>
              <Button onClick={handleCustomSave} disabled={!name.trim() || createFolder.isPending}>
                {createFolder.isPending ? 'Creating...' : 'Create Folder'}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

// Configuration input component - handles string | number | string[] based on config type
interface ConfigurationInputProps {
  config: {
    field: string
    type: 'select' | 'multiselect' | 'number'
    label: string
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Dynamic value type depends on config.type
  value: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Dynamic value type depends on config.type
  onChange: (value: any) => void
}

function ConfigurationInput({ config, value, onChange }: ConfigurationInputProps) {
  // Number input
  if (config.type === 'number') {
    return (
      <div className="space-y-2">
        <Label htmlFor={config.field}>{config.label}</Label>
        <Input
          id={config.field}
          type="number"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
          placeholder={`Enter ${config.label.toLowerCase()}`}
        />
      </div>
    )
  }

  // Contact group multi-select
  if (config.type === 'multiselect' && config.field.includes('groupMemberships.groupId')) {
    return (
      <div className="space-y-2">
        <Label>{config.label}</Label>
        <ContactGroupMultiSelect
          value={Array.isArray(value) ? value : []}
          onChange={onChange}
          placeholder={config.label}
        />
      </div>
    )
  }

  // Channel multi-select
  if (config.type === 'multiselect' && config.field === 'channel') {
    return (
      <div className="space-y-2">
        <Label>{config.label}</Label>
        <ChannelMultiSelect value={Array.isArray(value) ? value : []} onChange={onChange} placeholder={config.label} />
      </div>
    )
  }

  // Generic select (fallback)
  if (config.type === 'select') {
    return (
      <div className="space-y-2">
        <Label htmlFor={config.field}>{config.label}</Label>
        <Input
          id={config.field}
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={`Enter ${config.label.toLowerCase()}`}
        />
      </div>
    )
  }

  // Generic multiselect fallback (comma-separated)
  return (
    <div className="space-y-2">
      <Label htmlFor={config.field}>{config.label}</Label>
      <Input
        id={config.field}
        value={Array.isArray(value) ? value.join(', ') : (value ?? '')}
        onChange={(e) =>
          onChange(
            e.target.value
              .split(',')
              .map((v) => v.trim())
              .filter(Boolean)
          )
        }
        placeholder={`Enter ${config.label.toLowerCase()} (comma-separated)`}
      />
    </div>
  )
}

// Helper function to substitute template placeholders with actual values
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Dynamic configuration values from template system
function substituteTemplateValues(filter: RuleGroupType, values: Record<string, any>): RuleGroupType {
  // Deep clone to avoid mutating original
  const result = JSON.parse(JSON.stringify(filter)) as RuleGroupType

  // Recursively substitute values in rules - uses any for dynamic rule structure
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- RuleGroupType rules have dynamic structure
  function processRules(rules: any[]): any[] {
    return rules.map((rule) => {
      if ('rules' in rule) {
        // It's a group - recurse
        return {
          ...rule,
          rules: processRules(rule.rules),
        }
      }

      // It's a rule - check if we have a value to substitute
      const configValue = values[rule.field]
      if (configValue !== undefined) {
        return {
          ...rule,
          value: configValue,
        }
      }

      return rule
    })
  }

  result.rules = processRules(result.rules)
  return result
}
