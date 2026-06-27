/**
 * ScheduleSendButton Component
 *
 * A button with dropdown to schedule message sending.
 * Allows users to pick a date and time for delayed message delivery.
 */

import { useState } from 'react'
import { Clock, ChevronDown, Calendar } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DatePicker } from '@/components/ui/date-picker'
import { cn } from '@/utils/cn'

interface ScheduleSendButtonProps {
  onSchedule: (scheduledFor: Date) => Promise<void>
  disabled?: boolean
  isLoading?: boolean
}

// Quick schedule options
const quickOptions = [
  { label: 'In 1 hour', getDate: () => new Date(Date.now() + 60 * 60 * 1000) },
  { label: 'In 2 hours', getDate: () => new Date(Date.now() + 2 * 60 * 60 * 1000) },
  {
    label: 'Tomorrow 9 AM',
    getDate: () => {
      const d = new Date()
      d.setDate(d.getDate() + 1)
      d.setHours(9, 0, 0, 0)
      return d
    },
  },
  {
    label: 'Tomorrow 2 PM',
    getDate: () => {
      const d = new Date()
      d.setDate(d.getDate() + 1)
      d.setHours(14, 0, 0, 0)
      return d
    },
  },
  {
    label: 'Monday 9 AM',
    getDate: () => {
      const d = new Date()
      const daysUntilMonday = (8 - d.getDay()) % 7 || 7
      d.setDate(d.getDate() + daysUntilMonday)
      d.setHours(9, 0, 0, 0)
      return d
    },
  },
]

export function ScheduleSendButton({ onSchedule, disabled, isLoading }: ScheduleSendButtonProps) {
  const [open, setOpen] = useState(false)
  const [customDate, setCustomDate] = useState('')
  const [customTime, setCustomTime] = useState('')
  const [isScheduling, setIsScheduling] = useState(false)

  const handleQuickOption = async (getDate: () => Date) => {
    setIsScheduling(true)
    try {
      await onSchedule(getDate())
      setOpen(false)
    } finally {
      setIsScheduling(false)
    }
  }

  const handleCustomSchedule = async () => {
    if (!customDate || !customTime) return

    const scheduledFor = new Date(`${customDate}T${customTime}`)
    if (scheduledFor <= new Date()) {
      return // Don't schedule in the past
    }

    setIsScheduling(true)
    try {
      await onSchedule(scheduledFor)
      setOpen(false)
      setCustomDate('')
      setCustomTime('')
    } finally {
      setIsScheduling(false)
    }
  }

  // Get minimum date (today) for date picker
  const today = new Date().toISOString().split('T')[0]

  // Get minimum time if date is today
  const getMinTime = () => {
    if (customDate === today) {
      const now = new Date()
      const hours = now.getHours().toString().padStart(2, '0')
      const minutes = (now.getMinutes() + 5).toString().padStart(2, '0')
      return `${hours}:${minutes}`
    }
    return undefined
  }

  const isScheduleDisabled = disabled || isLoading || isScheduling

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-9 px-2 gap-1"
          disabled={isScheduleDisabled}
          title="Schedule send"
        >
          <Clock className="h-4 w-4" />
          <ChevronDown className="h-3 w-3" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-3" align="end">
        <div className="space-y-3">
          <div className="text-sm font-medium">Schedule message</div>

          {/* Quick options */}
          <div className="space-y-1">
            {quickOptions.map((option) => (
              <button
                key={option.label}
                onClick={() => handleQuickOption(option.getDate)}
                disabled={isScheduleDisabled}
                className={cn(
                  'w-full text-left px-3 py-2 text-sm rounded-md transition-colors',
                  'hover:bg-muted focus:bg-muted focus:outline-none',
                  isScheduleDisabled && 'opacity-50 cursor-not-allowed'
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          {/* Divider */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-popover px-2 text-muted-foreground">or pick a time</span>
            </div>
          </div>

          {/* Custom date/time picker */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="schedule-date" className="text-xs">
                  Date
                </Label>
                <DatePicker
                  id="schedule-date"
                  value={customDate}
                  onChange={(date) => setCustomDate(date || '')}
                  minDate={new Date()}
                  disabled={isScheduleDisabled}
                  className="h-8 text-xs"
                  placeholder="Select date"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="schedule-time" className="text-xs">
                  Time
                </Label>
                <Input
                  id="schedule-time"
                  type="time"
                  value={customTime}
                  onChange={(e) => setCustomTime(e.target.value)}
                  min={getMinTime()}
                  disabled={isScheduleDisabled}
                  className="h-8 text-xs"
                />
              </div>
            </div>
            <Button
              size="sm"
              className="w-full h-8"
              onClick={handleCustomSchedule}
              disabled={isScheduleDisabled || !customDate || !customTime}
            >
              <Calendar className="h-3 w-3 mr-1" />
              Schedule
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
