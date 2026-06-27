import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useUpdateTradeIn, useUpdateTradeInStatus, useRequestApproval } from '@/hooks/api/useTradeIns'
import { toast } from 'sonner'
import type { TradeIn, ConditionRating } from '@/types/trade-in'

const CONDITION_OPTIONS: { value: ConditionRating; label: string }[] = [
  { value: 'EXCELLENT', label: 'Excellent' },
  { value: 'GOOD', label: 'Good' },
  { value: 'FAIR', label: 'Fair' },
  { value: 'POOR', label: 'Poor' },
]

const appraisalSchema = z
  .object({
    exteriorCondition: z.enum(['EXCELLENT', 'GOOD', 'FAIR', 'POOR']).nullable(),
    interiorCondition: z.enum(['EXCELLENT', 'GOOD', 'FAIR', 'POOR']).nullable(),
    mechanicalCondition: z.enum(['EXCELLENT', 'GOOD', 'FAIR', 'POOR']).nullable(),
    overallCondition: z.enum(['EXCELLENT', 'GOOD', 'FAIR', 'POOR']).nullable(),
    hasServiceHistory: z.boolean(),
    hasDamage: z.boolean(),
    damageDescription: z.string().optional().nullable(),
    marketValue: z.coerce.number().min(0).optional().nullable(),
    offeredValue: z.coerce.number().min(0).optional().nullable(),
    acceptedValue: z.coerce.number().min(0).optional().nullable(),
    appraisalNotes: z.string().optional().nullable(),
  })
  .refine((data) => !data.hasDamage || (data.damageDescription && data.damageDescription.length > 0), {
    message: 'Damage description is required when damage is indicated',
    path: ['damageDescription'],
  })

type AppraisalValues = z.infer<typeof appraisalSchema>

interface TradeInAppraisalFormProps {
  tradeIn: TradeIn
}

export function TradeInAppraisalForm({ tradeIn }: TradeInAppraisalFormProps) {
  const updateMutation = useUpdateTradeIn()
  const updateStatusMutation = useUpdateTradeInStatus()
  const requestApprovalMutation = useRequestApproval()

  const form = useForm<AppraisalValues>({
    resolver: zodResolver(appraisalSchema),
    defaultValues: {
      exteriorCondition: tradeIn.exteriorCondition,
      interiorCondition: tradeIn.interiorCondition,
      mechanicalCondition: tradeIn.mechanicalCondition,
      overallCondition: tradeIn.overallCondition,
      hasServiceHistory: tradeIn.hasServiceHistory,
      hasDamage: tradeIn.hasDamage,
      damageDescription: tradeIn.damageDescription,
      marketValue: tradeIn.marketValue,
      offeredValue: tradeIn.offeredValue,
      acceptedValue: tradeIn.acceptedValue,
      appraisalNotes: tradeIn.appraisalNotes,
    },
  })

  const hasDamage = form.watch('hasDamage')

  const onSubmit = async (data: AppraisalValues) => {
    try {
      await updateMutation.mutateAsync({ id: tradeIn.id, data })
      toast.success('Appraisal saved')
    } catch (_error) {
      toast.error('Failed to save appraisal')
    }
  }

  const handleCompleteAppraisal = async () => {
    const data = form.getValues()

    // Validate required fields for appraisal
    if (!data.offeredValue) {
      toast.error('Offered value is required to complete appraisal')
      return
    }

    try {
      // Save the data
      await updateMutation.mutateAsync({ id: tradeIn.id, data })

      // Update status to APPRAISED
      await updateStatusMutation.mutateAsync({
        id: tradeIn.id,
        status: 'APPRAISED',
        notes: 'Appraisal completed',
      })

      toast.success('Appraisal completed')
    } catch (_error) {
      toast.error('Failed to complete appraisal')
    }
  }

  const handleRequestApproval = async () => {
    try {
      const result = await requestApprovalMutation.mutateAsync(tradeIn.id)
      if (result.autoApproved) {
        toast.success('Trade-in auto-approved (below threshold)')
      } else {
        toast.success('Approval requested - managers notified')
      }
    } catch (_error) {
      toast.error('Failed to request approval')
    }
  }

  const isEditable = ['PENDING', 'APPRAISED'].includes(tradeIn.status)

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        {/* Condition Assessment */}
        <Card>
          <CardHeader>
            <CardTitle>Condition Assessment</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4">
            {['exteriorCondition', 'interiorCondition', 'mechanicalCondition', 'overallCondition'].map((field) => (
              <FormField
                key={field}
                control={form.control}
                name={field as keyof AppraisalValues}
                render={({ field: f }) => (
                  <FormItem>
                    <FormLabel>
                      {field
                        .replace('Condition', ' Condition')
                        .replace(/([A-Z])/g, ' $1')
                        .trim()
                        .split(' ')
                        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
                        .join(' ')}
                    </FormLabel>
                    <Select value={(f.value as string) || ''} onValueChange={f.onChange} disabled={!isEditable}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select condition" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {CONDITION_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
            ))}

            <FormField
              control={form.control}
              name="hasServiceHistory"
              render={({ field }) => (
                <FormItem className="flex items-center gap-2">
                  <FormControl>
                    <Checkbox checked={field.value} onCheckedChange={field.onChange} disabled={!isEditable} />
                  </FormControl>
                  <FormLabel className="!mt-0">Has service history</FormLabel>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="hasDamage"
              render={({ field }) => (
                <FormItem className="flex items-center gap-2">
                  <FormControl>
                    <Checkbox checked={field.value} onCheckedChange={field.onChange} disabled={!isEditable} />
                  </FormControl>
                  <FormLabel className="!mt-0">Has damage</FormLabel>
                </FormItem>
              )}
            />

            {hasDamage && (
              <FormField
                control={form.control}
                name="damageDescription"
                render={({ field }) => (
                  <FormItem className="col-span-2">
                    <FormLabel>Damage Description *</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Describe any damage, dents, scratches..."
                        {...field}
                        value={field.value || ''}
                        disabled={!isEditable}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </CardContent>
        </Card>

        {/* Valuation */}
        <Card>
          <CardHeader>
            <CardTitle>Valuation</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-4">
            <FormField
              control={form.control}
              name="marketValue"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Market Value</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      {...field}
                      value={field.value || ''}
                      onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)}
                      disabled={!isEditable}
                    />
                  </FormControl>
                  <FormDescription>Estimated market value</FormDescription>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="offeredValue"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Offered Value</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      {...field}
                      value={field.value || ''}
                      onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)}
                      disabled={!isEditable}
                    />
                  </FormControl>
                  <FormDescription>Our offer to customer</FormDescription>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="acceptedValue"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Accepted Value</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      {...field}
                      value={field.value || ''}
                      onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)}
                      disabled={tradeIn.status !== 'APPROVED'}
                    />
                  </FormControl>
                  <FormDescription>Final agreed value</FormDescription>
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        {/* Notes */}
        <Card>
          <CardHeader>
            <CardTitle>Appraisal Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <FormField
              control={form.control}
              name="appraisalNotes"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Textarea
                      placeholder="Internal notes about the appraisal..."
                      {...field}
                      value={field.value || ''}
                      disabled={!isEditable}
                      rows={4}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        {/* Actions */}
        {isEditable && (
          <div className="flex justify-end gap-2">
            <Button type="submit" variant="outline" disabled={updateMutation.isPending}>
              Save Draft
            </Button>
            {tradeIn.status === 'PENDING' && (
              <Button
                type="button"
                onClick={handleCompleteAppraisal}
                disabled={updateMutation.isPending || updateStatusMutation.isPending}
              >
                Complete Appraisal
              </Button>
            )}
            {tradeIn.status === 'APPRAISED' && (
              <Button type="button" onClick={handleRequestApproval} disabled={requestApprovalMutation.isPending}>
                Request Approval
              </Button>
            )}
          </div>
        )}
      </form>
    </Form>
  )
}
