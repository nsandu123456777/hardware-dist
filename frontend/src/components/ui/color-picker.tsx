/**
 * ColorPicker Component
 *
 * A color picker with hex input, hue/saturation selector, and preset colors.
 * Designed for accent color selection in Settings > Appearance.
 *
 * @module components/ui/color-picker
 */

import * as React from 'react'
import { useState, useCallback, useRef, useEffect } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { isValidHex, hexToHsl, hslToHex, type HSLColor } from '@/utils/colors'

interface ColorPickerProps {
  /** Current color value in hex format */
  value: string
  /** Callback when color changes */
  onChange: (color: string) => void
  /** Preset colors to show */
  presets?: Array<{ name: string; hex: string }>
  /** Whether the picker is disabled */
  disabled?: boolean
  /** Label for the trigger button */
  label?: string
  /** Size of the trigger button */
  size?: 'sm' | 'md' | 'lg'
}

/**
 * Saturation/Lightness picker canvas
 */
function SaturationLightnessCanvas({
  hue,
  saturation,
  lightness,
  onChange,
}: {
  hue: number
  saturation: number
  lightness: number
  onChange: (s: number, l: number) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isDragging, setIsDragging] = useState(false)

  // Draw the saturation/lightness gradient
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const width = canvas.width
    const height = canvas.height

    // Create gradient
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const s = (x / width) * 100
        const l = 100 - (y / height) * 100
        ctx.fillStyle = `hsl(${hue}, ${s}%, ${l}%)`
        ctx.fillRect(x, y, 1, 1)
      }
    }
  }, [hue])

  const handleMouseEvent = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current
      if (!canvas) return

      const rect = canvas.getBoundingClientRect()
      const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width))
      const y = Math.max(0, Math.min(e.clientY - rect.top, rect.height))

      const s = Math.round((x / rect.width) * 100)
      const l = Math.round(100 - (y / rect.height) * 100)
      onChange(s, l)
    },
    [onChange]
  )

  return (
    <div className="relative">
      <canvas
        ref={canvasRef}
        width={200}
        height={150}
        className="rounded-md cursor-crosshair"
        onMouseDown={(e) => {
          setIsDragging(true)
          handleMouseEvent(e)
        }}
        onMouseMove={(e) => {
          if (isDragging) handleMouseEvent(e)
        }}
        onMouseUp={() => setIsDragging(false)}
        onMouseLeave={() => setIsDragging(false)}
      />
      {/* Selector indicator */}
      <div
        className="absolute w-4 h-4 border-2 border-white rounded-full shadow-md pointer-events-none -translate-x-1/2 -translate-y-1/2"
        style={{
          left: `${saturation}%`,
          top: `${100 - lightness}%`,
          backgroundColor: `hsl(${hue}, ${saturation}%, ${lightness}%)`,
        }}
      />
    </div>
  )
}

/**
 * Hue slider
 */
function HueSlider({ hue, onChange }: { hue: number; onChange: (h: number) => void }) {
  const sliderRef = useRef<HTMLDivElement>(null)
  const [isDragging, setIsDragging] = useState(false)

  const handleMouseEvent = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const slider = sliderRef.current
      if (!slider) return

      const rect = slider.getBoundingClientRect()
      const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width))
      const h = Math.round((x / rect.width) * 360)
      onChange(h)
    },
    [onChange]
  )

  return (
    <div
      ref={sliderRef}
      className="relative h-4 rounded-md cursor-ew-resize"
      style={{
        background: 'linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)',
      }}
      onMouseDown={(e) => {
        setIsDragging(true)
        handleMouseEvent(e)
      }}
      onMouseMove={(e) => {
        if (isDragging) handleMouseEvent(e)
      }}
      onMouseUp={() => setIsDragging(false)}
      onMouseLeave={() => setIsDragging(false)}
    >
      {/* Slider thumb */}
      <div
        className="absolute top-1/2 w-4 h-4 border-2 border-white rounded-full shadow-md pointer-events-none -translate-x-1/2 -translate-y-1/2"
        style={{
          left: `${(hue / 360) * 100}%`,
          backgroundColor: `hsl(${hue}, 100%, 50%)`,
        }}
      />
    </div>
  )
}

/**
 * ColorPicker component
 */
export function ColorPicker({ value, onChange, presets = [], disabled = false, label, size = 'md' }: ColorPickerProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [hexInput, setHexInput] = useState(value)
  const [hsl, setHsl] = useState<HSLColor>(() => {
    try {
      return hexToHsl(value)
    } catch {
      return { h: 160, s: 84, l: 39 } // Default emerald
    }
  })

  // Sync hex input when value changes externally
  useEffect(() => {
    setHexInput(value)
    try {
      setHsl(hexToHsl(value))
    } catch {
      // Invalid color, keep current HSL
    }
  }, [value])

  // Update local state only - don't call onChange until popover closes
  const handleHslChange = useCallback((newHsl: HSLColor) => {
    setHsl(newHsl)
    const hex = hslToHex(newHsl)
    setHexInput(hex)
  }, [])

  // Update local state only - don't call onChange until popover closes
  const handleHexInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    let input = e.target.value
    // Ensure # prefix
    if (input && !input.startsWith('#')) {
      input = '#' + input
    }
    setHexInput(input)

    // Update HSL if valid hex (for visual sync)
    if (isValidHex(input)) {
      try {
        setHsl(hexToHsl(input))
      } catch {
        // Invalid conversion
      }
    }
  }, [])

  // Update local state only - preset selection also waits for Done/close
  const handlePresetClick = useCallback((hex: string) => {
    setHexInput(hex)
    try {
      setHsl(hexToHsl(hex))
    } catch {
      // Invalid color
    }
  }, [])

  const sizeClasses = {
    sm: 'h-8 w-8',
    md: 'h-10 w-10',
    lg: 'h-12 w-12',
  }

  // Commit color change only when popover closes
  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open && isValidHex(hexInput) && hexInput.toLowerCase() !== value.toLowerCase()) {
        // Closing with a valid, changed color - commit it
        onChange(hexInput)
      }
      setIsOpen(open)
    },
    [hexInput, value, onChange]
  )

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          disabled={disabled}
          className={cn(
            'rounded-full border-2 border-dashed transition-all flex items-center justify-center',
            sizeClasses[size],
            disabled
              ? 'opacity-50 cursor-not-allowed border-muted-foreground/30'
              : 'border-muted-foreground/30 hover:border-muted-foreground/50 hover:scale-110',
            isOpen && 'border-primary scale-110'
          )}
          style={{ backgroundColor: isValidHex(value) ? value : undefined }}
          title={label || 'Pick a custom color'}
        >
          {!isValidHex(value) && <span className="text-lg text-muted-foreground">+</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64" align="start">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label className="text-sm font-medium">Pick a color</Label>
            <SaturationLightnessCanvas
              hue={hsl.h}
              saturation={hsl.s}
              lightness={hsl.l}
              onChange={(s, l) => handleHslChange({ ...hsl, s, l })}
            />
            <HueSlider hue={hsl.h} onChange={(h) => handleHslChange({ ...hsl, h })} />
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-medium">Hex code</Label>
            <div className="flex items-center gap-2">
              <div
                className="h-8 w-8 rounded-md border shrink-0"
                style={{
                  backgroundColor: isValidHex(hexInput) ? hexInput : '#ccc',
                }}
              />
              <Input
                value={hexInput}
                onChange={handleHexInputChange}
                placeholder="#10b981"
                className="font-mono"
                maxLength={7}
              />
            </div>
            {hexInput && !isValidHex(hexInput) && <p className="text-xs text-destructive">Invalid hex color</p>}
          </div>

          {presets.length > 0 && (
            <div className="space-y-2">
              <Label className="text-sm font-medium">Presets</Label>
              <div className="flex flex-wrap gap-2">
                {presets.map((preset) => {
                  const isSelected = value.toLowerCase() === preset.hex.toLowerCase()
                  return (
                    <button
                      key={preset.name}
                      onClick={() => handlePresetClick(preset.hex)}
                      className={cn(
                        'relative h-6 w-6 rounded-full transition-all hover:scale-110',
                        isSelected && 'ring-2 ring-offset-2'
                      )}
                      style={{
                        backgroundColor: preset.hex,
                        ...(isSelected &&
                          ({
                            '--tw-ring-color': preset.hex,
                          } as React.CSSProperties)),
                      }}
                      title={preset.name}
                    >
                      {isSelected && <Check className="absolute inset-0 m-auto h-3 w-3 text-white drop-shadow-md" />}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <Button size="sm" onClick={() => handleOpenChange(false)} disabled={!isValidHex(hexInput)}>
              Done
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
