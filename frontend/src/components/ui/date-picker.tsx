import * as React from 'react'
import { format, parse } from 'date-fns'
import { CalendarIcon } from 'lucide-react'

import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

export interface DatePickerProps {
  value?: string | Date | null
  onChange?: (date: string | null) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  minDate?: Date
  maxDate?: Date
  id?: string
  name?: string
}

function DatePicker({
  value,
  onChange,
  placeholder = 'Pick a date',
  disabled = false,
  className,
  minDate,
  maxDate,
  id,
  name,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false)

  const dateValue = React.useMemo(() => {
    if (!value) return undefined
    if (value instanceof Date) return value
    try {
      const parsed = parse(value, 'yyyy-MM-dd', new Date())
      return isNaN(parsed.getTime()) ? undefined : parsed
    } catch {
      return undefined
    }
  }, [value])

  const handleSelect = (date: Date | undefined) => {
    if (date) {
      onChange?.(format(date, 'yyyy-MM-dd'))
    } else {
      onChange?.(null)
    }
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          variant="outline"
          disabled={disabled}
          className={cn('w-full justify-start text-left font-normal', !dateValue && 'text-muted-foreground', className)}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {dateValue ? format(dateValue, 'PPP') : <span>{placeholder}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={dateValue}
          onSelect={handleSelect}
          disabled={(date) => {
            if (minDate && date < minDate) return true
            if (maxDate && date > maxDate) return true
            return false
          }}
          autoFocus
        />
      </PopoverContent>
      {name && (
        <input
          type="hidden"
          name={name}
          value={typeof value === 'string' ? value : value instanceof Date ? format(value, 'yyyy-MM-dd') : ''}
        />
      )}
    </Popover>
  )
}

export interface DateTimePickerProps {
  value?: string | null
  onChange?: (datetime: string | null) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  minDate?: Date
  maxDate?: Date
  id?: string
  name?: string
}

function DateTimePicker({
  value,
  onChange,
  placeholder = 'Pick date and time',
  disabled = false,
  className,
  minDate,
  maxDate,
  id,
  name,
}: DateTimePickerProps) {
  const [open, setOpen] = React.useState(false)

  const { dateValue, timeValue } = React.useMemo(() => {
    if (!value) return { dateValue: undefined, timeValue: '12:00' }
    try {
      const date = new Date(value)
      if (isNaN(date.getTime())) return { dateValue: undefined, timeValue: '12:00' }
      return {
        dateValue: date,
        timeValue: format(date, 'HH:mm'),
      }
    } catch {
      return { dateValue: undefined, timeValue: '12:00' }
    }
  }, [value])

  const [localTime, setLocalTime] = React.useState(timeValue)

  React.useEffect(() => {
    setLocalTime(timeValue)
  }, [timeValue])

  const handleDateSelect = (date: Date | undefined) => {
    if (date) {
      const [hours, minutes] = localTime.split(':').map(Number)
      date.setHours(hours, minutes, 0, 0)
      onChange?.(date.toISOString())
    } else {
      onChange?.(null)
    }
  }

  const handleTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = e.target.value
    setLocalTime(newTime)
    if (dateValue && newTime) {
      const [hours, minutes] = newTime.split(':').map(Number)
      const newDate = new Date(dateValue)
      newDate.setHours(hours, minutes, 0, 0)
      onChange?.(newDate.toISOString())
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          variant="outline"
          disabled={disabled}
          className={cn('w-full justify-start text-left font-normal', !dateValue && 'text-muted-foreground', className)}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {dateValue ? format(dateValue, 'PPP p') : <span>{placeholder}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={dateValue}
          onSelect={handleDateSelect}
          disabled={(date) => {
            if (minDate && date < minDate) return true
            if (maxDate && date > maxDate) return true
            return false
          }}
          autoFocus
        />
        <div className="border-t p-3">
          <label className="text-sm font-medium">Time</label>
          <input
            type="time"
            value={localTime}
            onChange={handleTimeChange}
            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
          />
        </div>
      </PopoverContent>
      {name && <input type="hidden" name={name} value={value || ''} />}
    </Popover>
  )
}

export { DatePicker, DateTimePicker }
