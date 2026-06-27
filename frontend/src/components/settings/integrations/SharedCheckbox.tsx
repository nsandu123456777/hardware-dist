import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'

interface SharedCheckboxProps {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  label?: string
  description?: string
}

/**
 * Unified "Make this shared" checkbox pattern.
 * Used when connecting integrations to toggle between personal and shared.
 */
export function SharedCheckbox({
  checked,
  onChange,
  disabled,
  label = 'Make this shared',
  description = 'Make this connection available to all team members',
}: SharedCheckboxProps) {
  return (
    <div className="flex items-start space-x-3">
      <Checkbox id="shared-checkbox" checked={checked} onCheckedChange={onChange} disabled={disabled} />
      <div className="space-y-1 leading-none">
        <Label htmlFor="shared-checkbox" className={disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}>
          {label}
        </Label>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
  )
}
