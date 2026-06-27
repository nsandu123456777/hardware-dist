/**
 * A/B Split Node Editor
 *
 * Configuration panel for A/B split testing nodes in the workflow builder.
 * Supports multiple variants with weight distribution, metrics selection, and auto-winner.
 */

// import { useState } from 'react'
import { SplitSquareVertical, Plus, Trash2, AlertCircle, CheckCircle2, Trophy, BarChart3 } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Slider } from '@/components/ui/slider'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import type { WorkflowNode } from '@/types/marketing-hub'

interface ABVariant {
  id: string
  name: string
  weight: number
  description?: string
}

interface ABSplitConfig {
  variants?: ABVariant[]
  metric?: 'opens' | 'clicks' | 'conversions' | 'replies' | 'revenue'
  testDuration?: number
  testDurationUnit?: 'hours' | 'days'
  autoSelectWinner?: boolean
  minimumSampleSize?: number
  confidenceLevel?: number
  winnerCriteria?: 'highest' | 'statistical_significance'
}

interface ABSplitNodeEditorProps {
  node: WorkflowNode
  onUpdate: (updates: Partial<WorkflowNode>) => void
}

// Metric options with descriptions
const METRICS = [
  { value: 'opens', label: 'Open Rate', description: 'Percentage of recipients who opened the email' },
  { value: 'clicks', label: 'Click Rate', description: 'Percentage of recipients who clicked a link' },
  { value: 'conversions', label: 'Conversions', description: 'Completed desired actions (deals, purchases)' },
  { value: 'replies', label: 'Reply Rate', description: 'Percentage of recipients who replied' },
  { value: 'revenue', label: 'Revenue', description: 'Total revenue generated per variant' },
]

// Color palette for variants
const VARIANT_COLORS = ['bg-blue-500', 'bg-green-500', 'bg-amber-500', 'bg-purple-500', 'bg-pink-500']

function generateVariantId() {
  return `var_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`
}

export function ABSplitNodeEditor({ node, onUpdate }: ABSplitNodeEditorProps) {
  const defaultVariants: ABVariant[] = [
    { id: generateVariantId(), name: 'Variant A', weight: 50 },
    { id: generateVariantId(), name: 'Variant B', weight: 50 },
  ]

  const config = (node.config || {
    variants: defaultVariants,
    metric: 'opens',
    autoSelectWinner: false,
  }) as ABSplitConfig

  const updateConfig = (updates: Partial<ABSplitConfig>) => {
    onUpdate({
      config: { ...config, ...updates },
    })
  }

  const addVariant = () => {
    if ((config.variants || []).length >= 5) {
      return // Max 5 variants
    }
    const currentVariants = config.variants || defaultVariants
    const newVariant: ABVariant = {
      id: generateVariantId(),
      name: `Variant ${String.fromCharCode(65 + currentVariants.length)}`,
      weight: 0,
    }
    // Redistribute weights evenly
    const newWeight = Math.floor(100 / (currentVariants.length + 1))
    const redistributedVariants = currentVariants.map((v) => ({ ...v, weight: newWeight }))
    redistributedVariants.push({ ...newVariant, weight: 100 - newWeight * currentVariants.length })
    updateConfig({ variants: redistributedVariants })
  }

  const updateVariant = (variantId: string, updates: Partial<ABVariant>) => {
    updateConfig({
      variants: (config.variants || defaultVariants).map((v) => (v.id === variantId ? { ...v, ...updates } : v)),
    })
  }

  const deleteVariant = (variantId: string) => {
    if ((config.variants || []).length <= 2) {
      return // Minimum 2 variants
    }
    const remainingVariants = (config.variants || []).filter((v) => v.id !== variantId)
    // Redistribute weights
    const totalWeight = remainingVariants.reduce((sum, v) => sum + v.weight, 0)
    const redistributed = remainingVariants.map((v, i) => ({
      ...v,
      weight:
        i === remainingVariants.length - 1
          ? 100 -
            remainingVariants.slice(0, -1).reduce((sum, vr) => sum + Math.round((vr.weight / totalWeight) * 100), 0)
          : Math.round((v.weight / totalWeight) * 100),
    }))
    updateConfig({ variants: redistributed })
  }

  const adjustWeight = (variantId: string, newWeight: number) => {
    const variants = config.variants || defaultVariants
    const variantIndex = variants.findIndex((v) => v.id === variantId)
    if (variantIndex === -1) return

    const oldWeight = variants[variantIndex].weight
    const diff = newWeight - oldWeight

    // Distribute the difference among other variants proportionally
    const otherVariants = variants.filter((v) => v.id !== variantId)
    const otherTotalWeight = otherVariants.reduce((sum, v) => sum + v.weight, 0)

    const updated = variants.map((v) => {
      if (v.id === variantId) {
        return { ...v, weight: newWeight }
      }
      if (otherTotalWeight === 0) {
        return { ...v, weight: Math.floor((100 - newWeight) / otherVariants.length) }
      }
      const proportion = v.weight / otherTotalWeight
      const adjustment = Math.round(diff * proportion)
      return { ...v, weight: Math.max(0, v.weight - adjustment) }
    })

    // Ensure total is exactly 100
    const total = updated.reduce((sum, v) => sum + v.weight, 0)
    if (total !== 100 && updated.length > 1) {
      const lastOther = updated.findIndex((v) => v.id !== variantId)
      if (lastOther !== -1) {
        updated[lastOther].weight += 100 - total
      }
    }

    updateConfig({ variants: updated })
  }

  const validateABSplit = () => {
    const errors: string[] = []
    const variants = config.variants || []
    if (variants.length < 2) errors.push('At least 2 variants are required')
    if (variants.length > 5) errors.push('Maximum 5 variants allowed')

    const totalWeight = variants.reduce((sum, v) => sum + v.weight, 0)
    if (totalWeight !== 100) errors.push('Variant weights must total 100%')

    const hasZeroWeight = variants.some((v) => v.weight === 0)
    if (hasZeroWeight) errors.push('All variants must have weight > 0%')

    if (!config.metric) errors.push('Select a success metric')

    if (config.autoSelectWinner && !config.testDuration) {
      errors.push('Test duration is required when auto-select is enabled')
    }

    return errors
  }

  const errors = validateABSplit()
  const variants = config.variants || defaultVariants

  return (
    <div className="space-y-6">
      {/* Validation Errors */}
      {errors.length > 0 && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <ul className="list-disc list-inside">
              {errors.map((error, i) => (
                <li key={i}>{error}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Variants */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>Test Variants</Label>
          <Button variant="outline" size="sm" onClick={addVariant} disabled={variants.length >= 5}>
            <Plus className="h-3 w-3 mr-1" />
            Add Variant
          </Button>
        </div>

        {/* Weight Distribution Bar */}
        <div className="h-4 rounded-full overflow-hidden flex">
          {variants.map((variant, index) => (
            <div
              key={variant.id}
              className={`${VARIANT_COLORS[index % VARIANT_COLORS.length]} transition-all duration-300`}
              style={{ width: `${variant.weight}%` }}
              title={`${variant.name}: ${variant.weight}%`}
            />
          ))}
        </div>

        {/* Variant Cards */}
        {variants.map((variant, index) => (
          <Card key={variant.id}>
            <CardContent className="p-3 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`w-3 h-3 rounded-full ${VARIANT_COLORS[index % VARIANT_COLORS.length]}`} />
                  <Input
                    value={variant.name}
                    onChange={(e) => updateVariant(variant.id, { name: e.target.value })}
                    className="h-7 w-32 text-sm font-medium"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{variant.weight}%</Badge>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => deleteVariant(variant.id)}
                    disabled={variants.length <= 2}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>

              {/* Weight Slider */}
              <div className="px-1">
                <Slider
                  value={[variant.weight]}
                  min={5}
                  max={95}
                  step={5}
                  onValueChange={([value]) => adjustWeight(variant.id, value)}
                  className="w-full"
                />
              </div>

              {/* Description */}
              <Input
                value={variant.description || ''}
                onChange={(e) => updateVariant(variant.id, { description: e.target.value })}
                placeholder="Describe what's different in this variant..."
                className="h-8 text-xs"
              />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Success Metric */}
      <div className="space-y-2">
        <Label>Success Metric</Label>
        <Select
          value={config.metric || 'opens'}
          onValueChange={(v) => updateConfig({ metric: v as ABSplitConfig['metric'] })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {METRICS.map((metric) => (
              <SelectItem key={metric.value} value={metric.value}>
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-3 w-3" />
                  <div>
                    <div className="font-medium">{metric.label}</div>
                    <div className="text-xs text-muted-foreground">{metric.description}</div>
                  </div>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Auto-Select Winner */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-500" />
            Auto-Select Winner
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label>Enable Auto-Selection</Label>
              <p className="text-xs text-muted-foreground">
                Automatically select the winning variant after the test period
              </p>
            </div>
            <Switch
              checked={config.autoSelectWinner || false}
              onCheckedChange={(checked) => updateConfig({ autoSelectWinner: checked })}
            />
          </div>

          {config.autoSelectWinner && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Test Duration</Label>
                  <Input
                    type="number"
                    min={1}
                    value={config.testDuration || ''}
                    onChange={(e) => updateConfig({ testDuration: parseInt(e.target.value) || undefined })}
                    placeholder="e.g., 7"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Unit</Label>
                  <Select
                    value={config.testDurationUnit || 'days'}
                    onValueChange={(v) => updateConfig({ testDurationUnit: v as 'hours' | 'days' })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hours">Hours</SelectItem>
                      <SelectItem value="days">Days</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Accordion type="single" collapsible>
                <AccordionItem value="advanced">
                  <AccordionTrigger className="text-xs">Advanced Settings</AccordionTrigger>
                  <AccordionContent className="space-y-4 pt-2">
                    <div className="space-y-2">
                      <Label>Minimum Sample Size</Label>
                      <Input
                        type="number"
                        min={10}
                        value={config.minimumSampleSize || ''}
                        onChange={(e) => updateConfig({ minimumSampleSize: parseInt(e.target.value) || undefined })}
                        placeholder="e.g., 100 contacts per variant"
                      />
                      <p className="text-xs text-muted-foreground">
                        Minimum number of contacts per variant before selecting winner
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label>Winner Criteria</Label>
                      <Select
                        value={config.winnerCriteria || 'highest'}
                        onValueChange={(v) =>
                          updateConfig({ winnerCriteria: v as 'highest' | 'statistical_significance' })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="highest">Highest Metric Value</SelectItem>
                          <SelectItem value="statistical_significance">Statistical Significance (95%)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </>
          )}
        </CardContent>
      </Card>

      {/* Preview */}
      <div className="rounded-lg border bg-muted/50 p-4">
        <div className="flex items-center gap-2 mb-3">
          <SplitSquareVertical className="h-4 w-4" />
          <span className="text-sm font-medium">Split Preview</span>
        </div>
        <div className="space-y-2">
          {variants.map((variant, index) => (
            <div key={variant.id} className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${VARIANT_COLORS[index % VARIANT_COLORS.length]}`} />
              <span className="text-sm">{variant.name}</span>
              <span className="text-xs text-muted-foreground">({variant.weight}% of traffic)</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-3">
          Winner determined by: <strong>{METRICS.find((m) => m.value === config.metric)?.label || 'Open Rate'}</strong>
          {config.autoSelectWinner && config.testDuration && (
            <>
              {' '}
              after {config.testDuration} {config.testDurationUnit || 'days'}
            </>
          )}
        </p>
      </div>

      {/* Validation Summary */}
      {errors.length === 0 && (
        <div className="flex items-center gap-2 text-sm text-green-600">
          <CheckCircle2 className="h-4 w-4" />
          A/B split node configured correctly
        </div>
      )}
    </div>
  )
}

export default ABSplitNodeEditor
