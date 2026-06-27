import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Calendar } from '@/components/ui/calendar'
import { Calendar as CalendarIcon, Repeat } from 'lucide-react'
import { format } from 'date-fns'
import { cn } from '@/lib/utils'
import type { RecurrenceFrequency, RecurrenceUnit, CreateActivityData, Activity } from '@/types/api'
import { DAYS_OF_WEEK } from '@/types/api'
import { getRecurrenceDescription } from './types'

interface RecurrenceSelectorProps {
  formData: CreateActivityData
  onFormDataChange: (data: CreateActivityData) => void
}

export function RecurrenceSelector({ formData, onFormDataChange }: RecurrenceSelectorProps) {
  const frequency = formData.recurrenceFrequency || 'none'
  const hasEndDate = !!formData.recurrenceEndDate

  function handleFrequencyChange(value: RecurrenceFrequency): void {
    const updates: Partial<CreateActivityData> = { recurrenceFrequency: value }

    switch (value) {
      case 'none':
        updates.recurrenceDayOfWeek = undefined
        updates.recurrenceDayOfMonth = undefined
        updates.recurrenceInterval = undefined
        updates.recurrenceUnit = undefined
        updates.recurrenceEndDate = undefined
        break
      case 'weekly':
        updates.recurrenceDayOfWeek = formData.recurrenceDayOfWeek ?? new Date().getDay()
        break
      case 'monthly':
        updates.recurrenceDayOfMonth = formData.recurrenceDayOfMonth ?? new Date().getDate()
        break
      case 'custom':
        updates.recurrenceInterval = formData.recurrenceInterval ?? 1
        updates.recurrenceUnit = formData.recurrenceUnit ?? 'days'
        break
    }

    onFormDataChange({ ...formData, ...updates })
  }

  function handleDayOfWeekChange(value: string): void {
    onFormDataChange({ ...formData, recurrenceDayOfWeek: parseInt(value, 10) })
  }

  function handleDayOfMonthChange(value: string): void {
    const day = parseInt(value, 10)
    if (day >= 1 && day <= 31) {
      onFormDataChange({ ...formData, recurrenceDayOfMonth: day })
    }
  }

  function handleIntervalChange(value: string): void {
    const interval = parseInt(value, 10)
    if (interval >= 1) {
      onFormDataChange({ ...formData, recurrenceInterval: interval })
    }
  }

  function handleUnitChange(value: RecurrenceUnit): void {
    onFormDataChange({ ...formData, recurrenceUnit: value })
  }

  function handleEndDateToggle(enabled: boolean): void {
    if (enabled) {
      const defaultEnd = new Date()
      defaultEnd.setMonth(defaultEnd.getMonth() + 1)
      onFormDataChange({ ...formData, recurrenceEndDate: defaultEnd.toISOString() })
    } else {
      onFormDataChange({ ...formData, recurrenceEndDate: undefined })
    }
  }

  function handleEndDateChange(date: Date | undefined): void {
    onFormDataChange({
      ...formData,
      recurrenceEndDate: date ? date.toISOString() : undefined,
    })
  }

  // Create a partial Activity object to use with shared getRecurrenceDescription
  function getFormDescription(): string {
    if (frequency === 'none') return 'This task will not repeat'
    const activityLike = {
      recurrenceFrequency: frequency,
      recurrenceDayOfWeek: formData.recurrenceDayOfWeek,
      recurrenceDayOfMonth: formData.recurrenceDayOfMonth,
      recurrenceInterval: formData.recurrenceInterval,
      recurrenceUnit: formData.recurrenceUnit,
    } as Activity
    return getRecurrenceDescription(activityLike)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Repeat className="h-4 w-4 text-muted-foreground" />
        <Label className="font-medium">Recurrence</Label>
      </div>

      {/* Frequency selector */}
      <div className="space-y-2">
        <Select value={frequency} onValueChange={handleFrequencyChange}>
          <SelectTrigger>
            <SelectValue placeholder="Select frequency" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Does not repeat</SelectItem>
            <SelectItem value="daily">Daily</SelectItem>
            <SelectItem value="weekly">Weekly</SelectItem>
            <SelectItem value="monthly">Monthly</SelectItem>
            <SelectItem value="custom">Custom</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Weekly: Day of week selector */}
      {frequency === 'weekly' && (
        <div className="space-y-2">
          <Label className="text-sm text-muted-foreground">Repeat on</Label>
          <div className="flex flex-wrap gap-1">
            {DAYS_OF_WEEK.map((day) => (
              <Button
                key={day.value}
                type="button"
                variant={formData.recurrenceDayOfWeek === day.value ? 'default' : 'outline'}
                size="sm"
                className="h-8 w-10 p-0 text-xs"
                onClick={() => handleDayOfWeekChange(day.value.toString())}
              >
                {day.label.slice(0, 2)}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Monthly: Day of month selector */}
      {frequency === 'monthly' && (
        <div className="space-y-2">
          <Label className="text-sm text-muted-foreground">Day of month</Label>
          <Select value={(formData.recurrenceDayOfMonth || 1).toString()} onValueChange={handleDayOfMonthChange}>
            <SelectTrigger className="w-24">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                <SelectItem key={day} value={day.toString()}>
                  {day}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Custom: Interval + Unit */}
      {frequency === 'custom' && (
        <div className="space-y-2">
          <Label className="text-sm text-muted-foreground">Repeat every</Label>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={1}
              max={365}
              value={formData.recurrenceInterval || 1}
              onChange={(e) => handleIntervalChange(e.target.value)}
              className="w-20"
            />
            <Select value={formData.recurrenceUnit || 'days'} onValueChange={handleUnitChange}>
              <SelectTrigger className="w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="days">Days</SelectItem>
                <SelectItem value="weeks">Weeks</SelectItem>
                <SelectItem value="months">Months</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {/* End date toggle + picker */}
      {frequency !== 'none' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-sm text-muted-foreground">Set end date</Label>
            <Switch checked={hasEndDate} onCheckedChange={handleEndDateToggle} />
          </div>

          {hasEndDate && (
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className={cn(
                    'w-full justify-start text-left font-normal',
                    !formData.recurrenceEndDate && 'text-muted-foreground'
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {formData.recurrenceEndDate ? format(new Date(formData.recurrenceEndDate), 'PPP') : 'Pick end date'}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={formData.recurrenceEndDate ? new Date(formData.recurrenceEndDate) : undefined}
                  onSelect={handleEndDateChange}
                  disabled={(date) => date < new Date()}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          )}
        </div>
      )}

      {/* Recurrence description */}
      {frequency !== 'none' && (
        <p className="text-xs text-muted-foreground">
          {getFormDescription()}
          {hasEndDate && formData.recurrenceEndDate && ` until ${format(new Date(formData.recurrenceEndDate), 'PPP')}`}
        </p>
      )}
    </div>
  )
}
