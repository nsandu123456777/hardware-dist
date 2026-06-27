/**
 * Brand Color Picker Component
 * Color input with preview for brand colors
 */

import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

interface BrandColorPickerProps {
  label: string
  value: string
  onChange: (value: string) => void
  description?: string
  required?: boolean
}

export function BrandColorPicker({ label, value, onChange, description, required }: BrandColorPickerProps) {
  const [inputValue, setInputValue] = useState(value)

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value
    setInputValue(newValue)

    // Only update parent if it's a valid hex color
    if (/^#[0-9A-Fa-f]{6}$/.test(newValue)) {
      onChange(newValue)
    }
  }

  const handleColorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value
    setInputValue(newValue)
    onChange(newValue)
  }

  const isValidColor = /^#[0-9A-Fa-f]{6}$/.test(inputValue)

  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium">
        {label}
        {required && <span className="text-destructive ml-0.5">*</span>}
      </Label>
      <div className="flex items-center gap-2">
        <div
          className={cn(
            'h-8 w-8 rounded-md border border-border cursor-pointer overflow-hidden relative flex-shrink-0',
            !isValidColor && 'bg-muted'
          )}
        >
          <input
            type="color"
            value={isValidColor ? inputValue : '#000000'}
            onChange={handleColorChange}
            className="absolute inset-0 w-full h-full cursor-pointer opacity-0"
          />
          {isValidColor && <div className="absolute inset-0" style={{ backgroundColor: inputValue }} />}
        </div>
        <Input
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          placeholder="#000000"
          className={cn('h-8 font-mono text-xs', !isValidColor && inputValue && 'border-destructive')}
        />
      </div>
      {description && <p className="text-[10px] text-muted-foreground">{description}</p>}
    </div>
  )
}
