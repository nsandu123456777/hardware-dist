/**
 * A/B Test Builder Component
 * Create and configure A/B tests for email campaigns
 */

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Plus, Trash2, Loader2, FlaskConical, Mail, Clock, User, FileText, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useCreateABTest } from '@/hooks/api/useABTests'
import { useGenerateSubjectLines } from '@/hooks/api/useAIGeneration'
import type { ABTestType, WinnerCriteria, CreateABTestInput } from '@/types/ab-test'

interface ABTestBuilderProps {
  campaignId: string
  campaignName: string
  brandId?: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

interface Variant {
  name: string
  percentage: number
  subjectLine: string
  previewText: string
  senderName: string
  content: string
}

const TEST_TYPES: { value: ABTestType; label: string; description: string; icon: React.ElementType }[] = [
  {
    value: 'subject_line',
    label: 'Subject Line',
    description: 'Test different subject lines to improve open rates',
    icon: Mail,
  },
  {
    value: 'content',
    label: 'Email Content',
    description: 'Test different email body content',
    icon: FileText,
  },
  {
    value: 'send_time',
    label: 'Send Time',
    description: 'Test different sending times',
    icon: Clock,
  },
  {
    value: 'sender_name',
    label: 'Sender Name',
    description: 'Test different from names',
    icon: User,
  },
]

const WINNER_CRITERIA: { value: WinnerCriteria; label: string; description: string }[] = [
  {
    value: 'open_rate',
    label: 'Open Rate',
    description: 'Select winner based on highest open rate',
  },
  {
    value: 'click_rate',
    label: 'Click Rate',
    description: 'Select winner based on highest click rate',
  },
  {
    value: 'conversion_rate',
    label: 'Conversion Rate',
    description: 'Select winner based on highest conversion rate',
  },
]

const DEFAULT_VARIANT: Variant = {
  name: '',
  percentage: 50,
  subjectLine: '',
  previewText: '',
  senderName: '',
  content: '',
}

export function ABTestBuilder({
  campaignId,
  campaignName,
  brandId,
  open,
  onOpenChange,
  onSuccess,
}: ABTestBuilderProps) {
  const [name, setName] = useState(`${campaignName} - A/B Test`)
  const [description, setDescription] = useState('')
  const [testType, setTestType] = useState<ABTestType>('subject_line')
  const [winnerCriteria, setWinnerCriteria] = useState<WinnerCriteria>('open_rate')
  const [confidenceLevel, setConfidenceLevel] = useState(95)
  const [minimumSampleSize, setMinimumSampleSize] = useState(100)
  const [testDuration, setTestDuration] = useState(24)
  const [variants, setVariants] = useState<Variant[]>([
    { ...DEFAULT_VARIANT, name: 'Variant A', percentage: 50 },
    { ...DEFAULT_VARIANT, name: 'Variant B', percentage: 50 },
  ])

  const createABTest = useCreateABTest()
  const generateSubjectLines = useGenerateSubjectLines()

  const handleAddVariant = () => {
    if (variants.length >= 4) {
      toast.error('Maximum 4 variants allowed')
      return
    }
    const newPercentage = Math.floor(100 / (variants.length + 1))
    const updatedVariants = variants.map((v) => ({
      ...v,
      percentage: newPercentage,
    }))
    const remainder = 100 - newPercentage * (variants.length + 1)
    updatedVariants[0].percentage += remainder

    setVariants([
      ...updatedVariants,
      {
        ...DEFAULT_VARIANT,
        name: `Variant ${String.fromCharCode(65 + variants.length)}`,
        percentage: newPercentage,
      },
    ])
  }

  const handleRemoveVariant = (index: number) => {
    if (variants.length <= 2) {
      toast.error('Minimum 2 variants required')
      return
    }
    const newVariants = variants.filter((_, i) => i !== index)
    const redistributed = Math.floor(100 / newVariants.length)
    const updatedVariants = newVariants.map((v, i) => ({
      ...v,
      percentage: i === 0 ? redistributed + (100 - redistributed * newVariants.length) : redistributed,
    }))
    setVariants(updatedVariants)
  }

  const handleVariantChange = (index: number, field: keyof Variant, value: string | number) => {
    const newVariants = [...variants]
    newVariants[index] = { ...newVariants[index], [field]: value }
    setVariants(newVariants)
  }

  const handlePercentageChange = (index: number, newPercentage: number) => {
    const diff = newPercentage - variants[index].percentage
    const newVariants = variants.map((v, i) => {
      if (i === index) return { ...v, percentage: newPercentage }
      // Distribute difference among other variants
      const share = diff / (variants.length - 1)
      return { ...v, percentage: Math.max(0, Math.round(v.percentage - share)) }
    })

    // Ensure total is 100
    const total = newVariants.reduce((sum, v) => sum + v.percentage, 0)
    if (total !== 100) {
      const lastOtherIndex = newVariants.findIndex((_, i) => i !== index)
      newVariants[lastOtherIndex].percentage += 100 - total
    }

    setVariants(newVariants)
  }

  const handleGenerateSubjectLines = async () => {
    try {
      const result = await generateSubjectLines.mutateAsync({
        context: `A/B test subject lines for email campaign: ${campaignName}. Generate ${variants.length} distinctly different subject lines.`,
        brandId,
        count: variants.length,
      })

      const newVariants = variants.map((v, i) => ({
        ...v,
        subjectLine: result.subjectLines[i] || v.subjectLine,
      }))
      setVariants(newVariants)
      toast.success('Subject lines generated')
    } catch (_error) {
      toast.error('Failed to generate subject lines')
    }
  }

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error('Test name is required')
      return
    }

    const hasEmptyVariant = variants.some((v) => {
      if (testType === 'subject_line' && !v.subjectLine.trim()) return true
      if (testType === 'sender_name' && !v.senderName.trim()) return true
      if (testType === 'content' && !v.content.trim()) return true
      return false
    })

    if (hasEmptyVariant) {
      toast.error(`Please fill in ${testType.replace('_', ' ')} for all variants`)
      return
    }

    try {
      const input: CreateABTestInput = {
        campaignId,
        name,
        description: description || undefined,
        testType,
        winnerCriteria,
        confidenceLevel,
        minimumSampleSize,
        testDurationHours: testDuration,
        variants: variants.map((v) => ({
          name: v.name,
          percentage: v.percentage,
          subjectLine: v.subjectLine || undefined,
          previewText: v.previewText || undefined,
          senderName: v.senderName || undefined,
          content: v.content || undefined,
        })),
      }

      await createABTest.mutateAsync(input)
      toast.success('A/B test created successfully')
      onOpenChange(false)
      onSuccess?.()
    } catch (error) {
      toast.error('Failed to create A/B test')
      console.error('Create A/B test error:', error)
    }
  }

  const getVariantFields = () => {
    switch (testType) {
      case 'subject_line':
        return ['subjectLine', 'previewText']
      case 'sender_name':
        return ['senderName']
      case 'content':
        return ['content']
      default:
        return []
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5" />
            Create A/B Test
          </DialogTitle>
          <DialogDescription>Test different variations to optimize your campaign performance.</DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Basic Info */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="testName">Test Name</Label>
              <Input
                id="testName"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Subject Line Test - March Campaign"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description (optional)</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief description of what you're testing"
                rows={2}
              />
            </div>
          </div>

          {/* Test Type */}
          <div className="space-y-3">
            <Label>Test Type</Label>
            <div className="grid grid-cols-2 gap-2">
              {TEST_TYPES.map((type) => {
                const Icon = type.icon
                return (
                  <button
                    key={type.value}
                    onClick={() => setTestType(type.value)}
                    className={cn(
                      'p-3 rounded-lg border text-left transition-colors',
                      testType === type.value
                        ? 'border-primary bg-primary/5'
                        : 'border-muted hover:border-muted-foreground/30'
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <Icon className="h-4 w-4" />
                      <span className="text-sm font-medium">{type.label}</span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{type.description}</p>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Variants */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Variants</Label>
              <div className="flex items-center gap-2">
                {testType === 'subject_line' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleGenerateSubjectLines}
                    disabled={generateSubjectLines.isPending}
                  >
                    {generateSubjectLines.isPending ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Sparkles className="h-3 w-3" />
                    )}
                    AI Generate
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={handleAddVariant} disabled={variants.length >= 4}>
                  <Plus className="h-3 w-3" />
                  Add Variant
                </Button>
              </div>
            </div>

            <div className="space-y-3">
              {variants.map((variant, index) => (
                <Card key={index}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle>{variant.name}</CardTitle>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">{variant.percentage}% traffic</span>
                        {variants.length > 2 && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => handleRemoveVariant(index)}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {/* Traffic Allocation */}
                    <div className="space-y-2">
                      <Label className="text-xs">Traffic Allocation</Label>
                      <Slider
                        value={[variant.percentage]}
                        onValueChange={([value]) => handlePercentageChange(index, value)}
                        max={100}
                        min={10}
                        step={5}
                      />
                    </div>

                    {/* Subject Line */}
                    {getVariantFields().includes('subjectLine') && (
                      <div className="space-y-2">
                        <Label className="text-xs">Subject Line</Label>
                        <Input
                          value={variant.subjectLine}
                          onChange={(e) => handleVariantChange(index, 'subjectLine', e.target.value)}
                          placeholder="Enter subject line"
                        />
                      </div>
                    )}

                    {/* Preview Text */}
                    {getVariantFields().includes('previewText') && (
                      <div className="space-y-2">
                        <Label className="text-xs">Preview Text (optional)</Label>
                        <Input
                          value={variant.previewText}
                          onChange={(e) => handleVariantChange(index, 'previewText', e.target.value)}
                          placeholder="Enter preview text"
                        />
                      </div>
                    )}

                    {/* Sender Name */}
                    {getVariantFields().includes('senderName') && (
                      <div className="space-y-2">
                        <Label className="text-xs">Sender Name</Label>
                        <Input
                          value={variant.senderName}
                          onChange={(e) => handleVariantChange(index, 'senderName', e.target.value)}
                          placeholder="e.g., John from Acme Motors"
                        />
                      </div>
                    )}

                    {/* Content */}
                    {getVariantFields().includes('content') && (
                      <div className="space-y-2">
                        <Label className="text-xs">Email Content</Label>
                        <Textarea
                          value={variant.content}
                          onChange={(e) => handleVariantChange(index, 'content', e.target.value)}
                          placeholder="Enter email content"
                          rows={4}
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Winner Settings */}
          <div className="space-y-4">
            <Label>Winner Selection</Label>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs">Winner Criteria</Label>
                <Select value={winnerCriteria} onValueChange={(v) => setWinnerCriteria(v as WinnerCriteria)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {WINNER_CRITERIA.map((criteria) => (
                      <SelectItem key={criteria.value} value={criteria.value}>
                        {criteria.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Confidence Level</Label>
                <Select value={String(confidenceLevel)} onValueChange={(v) => setConfidenceLevel(Number(v))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="90">90%</SelectItem>
                    <SelectItem value="95">95%</SelectItem>
                    <SelectItem value="99">99%</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Min. Sample Size (per variant)</Label>
                <Input
                  type="number"
                  value={minimumSampleSize}
                  onChange={(e) => setMinimumSampleSize(Number(e.target.value))}
                  min={50}
                  max={10000}
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Test Duration (hours)</Label>
                <Input
                  type="number"
                  value={testDuration}
                  onChange={(e) => setTestDuration(Number(e.target.value))}
                  min={1}
                  max={168}
                />
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={createABTest.isPending}>
            {createABTest.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Create Test
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
