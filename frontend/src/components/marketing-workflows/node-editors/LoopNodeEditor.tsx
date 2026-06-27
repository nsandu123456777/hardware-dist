/**
 * Loop Node Editor
 *
 * Configuration panel for loop/iteration nodes in the workflow builder.
 * Supports iterating over collections with variable binding.
 */

import { RefreshCw, AlertCircle, CheckCircle2, Info } from 'lucide-react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent } from '@/components/ui/card'
import type { WorkflowNode } from '@/types/marketing-hub'

interface LoopConfig {
  collection?: string
  collectionType?: 'variable' | 'preset'
  itemVariable?: string
  indexVariable?: string
  maxIterations?: number
}

interface LoopNodeEditorProps {
  node: WorkflowNode
  onUpdate: (updates: Partial<WorkflowNode>) => void
}

// Preset collections
const PRESET_COLLECTIONS = [
  { value: 'contact.tags', label: 'Contact Tags', description: 'Loop through contact tags' },
  { value: 'contact.activities', label: 'Recent Activities', description: 'Loop through recent activities' },
  { value: 'contact.deals', label: 'Contact Deals', description: 'Loop through associated deals' },
  { value: 'workflow.recipients', label: 'Workflow Recipients', description: 'Loop through all recipients' },
  { value: 'vehicle.images', label: 'Vehicle Images', description: 'Loop through vehicle images' },
  { value: 'custom', label: 'Custom Variable', description: 'Use a custom collection variable' },
]

export function LoopNodeEditor({ node, onUpdate }: LoopNodeEditorProps) {
  const config = (node.config || {
    collection: '',
    collectionType: 'preset',
    itemVariable: 'item',
    indexVariable: 'index',
    maxIterations: 100,
  }) as LoopConfig

  const updateConfig = (updates: Partial<LoopConfig>) => {
    onUpdate({
      config: { ...config, ...updates },
    })
  }

  const validateLoop = () => {
    const errors: string[] = []
    if (!config.collection?.trim()) errors.push('Select or enter a collection')
    if (!config.itemVariable?.trim()) errors.push('Item variable name is required')
    if (config.maxIterations && config.maxIterations < 1) {
      errors.push('Max iterations must be at least 1')
    }
    return errors
  }

  const errors = validateLoop()

  return (
    <div className="space-y-6">
      {/* Info */}
      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription className="text-xs">
          Loop nodes iterate over collections, executing the connected nodes once for each item. Use variables to access
          the current item in each iteration.
        </AlertDescription>
      </Alert>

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

      {/* Collection Selection */}
      <div className="space-y-2">
        <Label>Collection to Loop Over</Label>
        <Select
          value={PRESET_COLLECTIONS.find((p) => p.value === config.collection)?.value || 'custom'}
          onValueChange={(v) => {
            if (v === 'custom') {
              updateConfig({ collectionType: 'variable', collection: '' })
            } else {
              updateConfig({ collectionType: 'preset', collection: v })
            }
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select collection" />
          </SelectTrigger>
          <SelectContent>
            {PRESET_COLLECTIONS.map((preset) => (
              <SelectItem key={preset.value} value={preset.value}>
                <div>
                  <div className="font-medium">{preset.label}</div>
                  <div className="text-xs text-muted-foreground">{preset.description}</div>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Custom Collection Variable */}
      {config.collectionType === 'variable' && (
        <div className="space-y-2">
          <Label>Collection Variable</Label>
          <Input
            value={config.collection || ''}
            onChange={(e) => updateConfig({ collection: e.target.value })}
            placeholder="{{my_collection}}"
            className="font-mono"
          />
          <p className="text-xs text-muted-foreground">Enter the variable name containing your collection (array)</p>
        </div>
      )}

      {/* Variable Names */}
      <Card>
        <CardContent className="pt-4 space-y-4">
          <div className="space-y-2">
            <Label>Item Variable Name *</Label>
            <Input
              value={config.itemVariable || 'item'}
              onChange={(e) => updateConfig({ itemVariable: e.target.value.replace(/[^a-zA-Z0-9_]/g, '_') })}
              placeholder="item"
              className="font-mono"
            />
            <p className="text-xs text-muted-foreground">
              Access current item with:{' '}
              <code className="bg-muted px-1 rounded">{`{{${config.itemVariable || 'item'}}}`}</code>
            </p>
          </div>

          <div className="space-y-2">
            <Label>Index Variable Name (optional)</Label>
            <Input
              value={config.indexVariable || ''}
              onChange={(e) =>
                updateConfig({ indexVariable: e.target.value.replace(/[^a-zA-Z0-9_]/g, '_') || undefined })
              }
              placeholder="index"
              className="font-mono"
            />
            <p className="text-xs text-muted-foreground">
              Access current index (0-based) with:{' '}
              <code className="bg-muted px-1 rounded">{`{{${config.indexVariable || 'index'}}}`}</code>
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Safety Limit */}
      <div className="space-y-2">
        <Label>Maximum Iterations</Label>
        <Input
          type="number"
          min={1}
          max={1000}
          value={config.maxIterations || 100}
          onChange={(e) => updateConfig({ maxIterations: parseInt(e.target.value) || 100 })}
        />
        <p className="text-xs text-muted-foreground">Safety limit to prevent infinite loops (max 1000)</p>
      </div>

      {/* Preview */}
      <div className="rounded-lg border bg-muted/50 p-4">
        <div className="flex items-center gap-2 mb-3">
          <RefreshCw className="h-4 w-4" />
          <span className="text-sm font-medium">Loop Preview</span>
        </div>
        <div className="space-y-2 font-mono text-sm">
          <div className="text-muted-foreground">
            for each <Badge variant="secondary">{config.itemVariable || 'item'}</Badge>
            {config.indexVariable && (
              <>
                {' '}
                at index <Badge variant="secondary">{config.indexVariable}</Badge>
              </>
            )}
          </div>
          <div className="text-muted-foreground">
            in <Badge variant="outline">{config.collection || '(select collection)'}</Badge>
          </div>
          {config.maxIterations && (
            <div className="text-xs text-muted-foreground">(max {config.maxIterations} iterations)</div>
          )}
        </div>
      </div>

      {/* Usage Example */}
      <Card>
        <CardContent className="pt-4">
          <div className="text-sm font-medium mb-2">Usage Example</div>
          <pre className="text-xs bg-muted p-3 rounded-lg overflow-auto">
            {`// In subsequent nodes, use:
{{${config.itemVariable || 'item'}}}           // Current item
{{${config.itemVariable || 'item'}.name}}      // Item property
{{${config.indexVariable || 'index'}}}         // Current index (0-based)
{{${config.indexVariable || 'index'} + 1}}     // 1-based index`}
          </pre>
        </CardContent>
      </Card>

      {/* Validation Summary */}
      {errors.length === 0 && config.collection && config.itemVariable && (
        <div className="flex items-center gap-2 text-sm text-green-600">
          <CheckCircle2 className="h-4 w-4" />
          Loop node configured correctly
        </div>
      )}
    </div>
  )
}

export default LoopNodeEditor
