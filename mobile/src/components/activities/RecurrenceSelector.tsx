import { View, Text, Pressable, TextInput } from 'react-native'
import { useState } from 'react'
import { Ionicons } from '@expo/vector-icons'
import DateTimePicker from '@react-native-community/datetimepicker'
import { format } from 'date-fns'
import type { RecurrenceFrequency, RecurrenceUnit, CreateActivityData } from '@/types/api'
import { DAYS_OF_WEEK } from '@/types/api'

interface RecurrenceSelectorProps {
  formData: CreateActivityData
  onFormDataChange: (data: CreateActivityData) => void
}

const FREQUENCY_OPTIONS: { value: RecurrenceFrequency; label: string }[] = [
  { value: 'none', label: 'Does not repeat' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'custom', label: 'Custom' },
]

const UNIT_OPTIONS: { value: RecurrenceUnit; label: string }[] = [
  { value: 'days', label: 'Days' },
  { value: 'weeks', label: 'Weeks' },
  { value: 'months', label: 'Months' },
]

export function RecurrenceSelector({ formData, onFormDataChange }: RecurrenceSelectorProps) {
  const [showFrequencyPicker, setShowFrequencyPicker] = useState(false)
  const [showUnitPicker, setShowUnitPicker] = useState(false)
  const [showEndDatePicker, setShowEndDatePicker] = useState(false)
  const [showDayOfMonthPicker, setShowDayOfMonthPicker] = useState(false)

  const frequency = formData.recurrenceFrequency || 'none'
  const hasEndDate = !!formData.recurrenceEndDate

  const handleFrequencyChange = (value: RecurrenceFrequency) => {
    const updates: Partial<CreateActivityData> = {
      recurrenceFrequency: value,
    }

    if (value === 'none') {
      updates.recurrenceDayOfWeek = undefined
      updates.recurrenceDayOfMonth = undefined
      updates.recurrenceInterval = undefined
      updates.recurrenceUnit = undefined
      updates.recurrenceEndDate = undefined
    } else if (value === 'weekly') {
      updates.recurrenceDayOfWeek = formData.recurrenceDayOfWeek ?? new Date().getDay()
    } else if (value === 'monthly') {
      updates.recurrenceDayOfMonth = formData.recurrenceDayOfMonth ?? new Date().getDate()
    } else if (value === 'custom') {
      updates.recurrenceInterval = formData.recurrenceInterval ?? 1
      updates.recurrenceUnit = formData.recurrenceUnit ?? 'days'
    }

    onFormDataChange({ ...formData, ...updates })
    setShowFrequencyPicker(false)
  }

  const handleDayOfWeekChange = (value: number) => {
    onFormDataChange({ ...formData, recurrenceDayOfWeek: value })
  }

  const handleEndDateToggle = () => {
    if (hasEndDate) {
      onFormDataChange({ ...formData, recurrenceEndDate: undefined })
    } else {
      const defaultEnd = new Date()
      defaultEnd.setMonth(defaultEnd.getMonth() + 1)
      onFormDataChange({ ...formData, recurrenceEndDate: defaultEnd.toISOString() })
    }
  }

  const handleEndDateChange = (_event: any, date?: Date) => {
    setShowEndDatePicker(false)
    if (date) {
      onFormDataChange({ ...formData, recurrenceEndDate: date.toISOString() })
    }
  }

  const getRecurrenceDescription = (): string => {
    if (frequency === 'none') return 'This task will not repeat'
    if (frequency === 'daily') return 'Repeats every day'
    if (frequency === 'weekly') {
      const dayName = DAYS_OF_WEEK.find((d) => d.value === formData.recurrenceDayOfWeek)?.label || 'day'
      return `Repeats every ${dayName}`
    }
    if (frequency === 'monthly') {
      const day = formData.recurrenceDayOfMonth || 1
      const suffix = day === 1 ? 'st' : day === 2 ? 'nd' : day === 3 ? 'rd' : 'th'
      return `Repeats on the ${day}${suffix} of every month`
    }
    if (frequency === 'custom' && formData.recurrenceInterval && formData.recurrenceUnit) {
      const plural = formData.recurrenceInterval > 1 ? 's' : ''
      return `Repeats every ${formData.recurrenceInterval} ${formData.recurrenceUnit.replace(/s$/, '')}${plural}`
    }
    return ''
  }

  const selectedFrequencyLabel = FREQUENCY_OPTIONS.find((o) => o.value === frequency)?.label || 'Select'
  const selectedUnitLabel = UNIT_OPTIONS.find((o) => o.value === formData.recurrenceUnit)?.label || 'Days'

  return (
    <View className="space-y-4">
      {/* Header */}
      <View className="flex-row items-center space-x-2">
        <Ionicons name="repeat" size={18} color="#6b7280" />
        <Text className="font-semibold text-secondary-900">Recurrence</Text>
      </View>

      {/* Frequency Selector */}
      <View>
        <Text className="text-sm text-secondary-600 mb-1">Repeat</Text>
        <Pressable
          onPress={() => setShowFrequencyPicker(!showFrequencyPicker)}
          className="flex-row items-center justify-between border border-secondary-200 rounded-lg px-4 py-3 bg-white"
        >
          <Text className="text-secondary-900">{selectedFrequencyLabel}</Text>
          <Ionicons name="chevron-down" size={18} color="#6b7280" />
        </Pressable>

        {showFrequencyPicker && (
          <View className="mt-2 border border-secondary-200 rounded-lg bg-white overflow-hidden">
            {FREQUENCY_OPTIONS.map((option) => (
              <Pressable
                key={option.value}
                onPress={() => handleFrequencyChange(option.value)}
                className={`px-4 py-3 border-b border-secondary-100 ${
                  frequency === option.value ? 'bg-primary-50' : ''
                }`}
              >
                <Text
                  className={`${frequency === option.value ? 'text-primary-600 font-semibold' : 'text-secondary-700'}`}
                >
                  {option.label}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      {/* Weekly: Day of Week */}
      {frequency === 'weekly' && (
        <View>
          <Text className="text-sm text-secondary-600 mb-2">Repeat on</Text>
          <View className="flex-row flex-wrap gap-2">
            {DAYS_OF_WEEK.map((day) => (
              <Pressable
                key={day.value}
                onPress={() => handleDayOfWeekChange(day.value)}
                className={`px-3 py-2 rounded-lg border ${
                  formData.recurrenceDayOfWeek === day.value
                    ? 'bg-primary-600 border-primary-600'
                    : 'bg-white border-secondary-200'
                }`}
              >
                <Text
                  className={`text-xs font-medium ${
                    formData.recurrenceDayOfWeek === day.value ? 'text-white' : 'text-secondary-700'
                  }`}
                >
                  {day.label.slice(0, 3)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {/* Monthly: Day of Month */}
      {frequency === 'monthly' && (
        <View>
          <Text className="text-sm text-secondary-600 mb-1">Day of month</Text>
          <Pressable
            onPress={() => setShowDayOfMonthPicker(!showDayOfMonthPicker)}
            className="flex-row items-center justify-between border border-secondary-200 rounded-lg px-4 py-3 bg-white"
          >
            <Text className="text-secondary-900">{formData.recurrenceDayOfMonth || 1}</Text>
            <Ionicons name="chevron-down" size={18} color="#6b7280" />
          </Pressable>

          {showDayOfMonthPicker && (
            <View className="mt-2 border border-secondary-200 rounded-lg bg-white overflow-hidden max-h-48">
              {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                <Pressable
                  key={day}
                  onPress={() => {
                    onFormDataChange({ ...formData, recurrenceDayOfMonth: day })
                    setShowDayOfMonthPicker(false)
                  }}
                  className={`px-4 py-2 border-b border-secondary-100 ${
                    formData.recurrenceDayOfMonth === day ? 'bg-primary-50' : ''
                  }`}
                >
                  <Text
                    className={`${
                      formData.recurrenceDayOfMonth === day ? 'text-primary-600 font-semibold' : 'text-secondary-700'
                    }`}
                  >
                    {day}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      )}

      {/* Custom: Interval + Unit */}
      {frequency === 'custom' && (
        <View className="space-y-3">
          <Text className="text-sm text-secondary-600">Repeat every</Text>
          <View className="flex-row items-center space-x-2">
            <TextInput
              value={String(formData.recurrenceInterval || 1)}
              onChangeText={(text) => {
                const num = parseInt(text, 10)
                if (!isNaN(num) && num >= 1) {
                  onFormDataChange({ ...formData, recurrenceInterval: num })
                }
              }}
              keyboardType="number-pad"
              className="w-20 border border-secondary-200 rounded-lg px-4 py-3 bg-white text-secondary-900"
            />
            <Pressable
              onPress={() => setShowUnitPicker(!showUnitPicker)}
              className="flex-1 flex-row items-center justify-between border border-secondary-200 rounded-lg px-4 py-3 bg-white"
            >
              <Text className="text-secondary-900">{selectedUnitLabel}</Text>
              <Ionicons name="chevron-down" size={18} color="#6b7280" />
            </Pressable>
          </View>

          {showUnitPicker && (
            <View className="border border-secondary-200 rounded-lg bg-white overflow-hidden">
              {UNIT_OPTIONS.map((option) => (
                <Pressable
                  key={option.value}
                  onPress={() => {
                    onFormDataChange({ ...formData, recurrenceUnit: option.value })
                    setShowUnitPicker(false)
                  }}
                  className={`px-4 py-3 border-b border-secondary-100 ${
                    formData.recurrenceUnit === option.value ? 'bg-primary-50' : ''
                  }`}
                >
                  <Text
                    className={`${
                      formData.recurrenceUnit === option.value ? 'text-primary-600 font-semibold' : 'text-secondary-700'
                    }`}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      )}

      {/* End Date Toggle */}
      {frequency !== 'none' && (
        <View className="space-y-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-secondary-600">Set end date</Text>
            <Pressable
              onPress={handleEndDateToggle}
              className={`w-12 h-7 rounded-full p-1 ${hasEndDate ? 'bg-primary-600' : 'bg-secondary-200'}`}
            >
              <View
                className={`w-5 h-5 rounded-full bg-white shadow ${hasEndDate ? 'ml-auto' : ''}`}
              />
            </Pressable>
          </View>

          {hasEndDate && (
            <>
              <Pressable
                onPress={() => setShowEndDatePicker(true)}
                className="flex-row items-center border border-secondary-200 rounded-lg px-4 py-3 bg-white"
              >
                <Ionicons name="calendar-outline" size={18} color="#6b7280" />
                <Text className="text-secondary-900 ml-2">
                  {formData.recurrenceEndDate
                    ? format(new Date(formData.recurrenceEndDate), 'MMMM d, yyyy')
                    : 'Pick end date'}
                </Text>
              </Pressable>

              {showEndDatePicker && (
                <DateTimePicker
                  value={formData.recurrenceEndDate ? new Date(formData.recurrenceEndDate) : new Date()}
                  mode="date"
                  display="spinner"
                  minimumDate={new Date()}
                  onChange={handleEndDateChange}
                  themeVariant="light"
                />
              )}
            </>
          )}
        </View>
      )}

      {/* Description */}
      {frequency !== 'none' && (
        <Text className="text-xs text-secondary-500">
          {getRecurrenceDescription()}
          {hasEndDate && formData.recurrenceEndDate
            ? ` until ${format(new Date(formData.recurrenceEndDate), 'MMMM d, yyyy')}`
            : ''}
        </Text>
      )}
    </View>
  )
}
