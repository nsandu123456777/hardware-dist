import { View, Text, ScrollView, Pressable, TextInput, Alert, ActivityIndicator, Keyboard, TouchableWithoutFeedback } from 'react-native'
import { useState } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import DateTimePicker from '@react-native-community/datetimepicker'
import { useCreateActivity, type CreateActivityData } from '@/hooks/api/useActivities'
import { useTeamMembers } from '@/hooks/api/useTeamMembers'
import { useAuthStore } from '@/store/auth'
import { Button } from '@/components/ui'
import { RecurrenceSelector } from '@/components/activities'
import type { ActivityType, Priority } from '@/types/api'

const typeConfig: Record<ActivityType, { icon: keyof typeof Ionicons.glyphMap; color: string; label: string }> = {
  task: { icon: 'checkbox-outline', color: '#dc2626', label: 'Task' },
  call: { icon: 'call-outline', color: '#16a34a', label: 'Call' },
  meeting: { icon: 'calendar-outline', color: '#9333ea', label: 'Meeting' },
  note: { icon: 'document-text-outline', color: '#f59e0b', label: 'Note' },
  email: { icon: 'mail-outline', color: '#06b6d4', label: 'Email' },
}

const priorityOptions: { key: Priority; label: string; color: string }[] = [
  { key: 'low', label: 'Low', color: '#64748b' },
  { key: 'medium', label: 'Medium', color: '#dc2626' },
  { key: 'high', label: 'High', color: '#f59e0b' },
  { key: 'urgent', label: 'Urgent', color: '#dc2626' },
]

export default function CreateActivityScreen() {
  const params = useLocalSearchParams<{ type?: string }>()
  const initialType = (params.type as ActivityType) || 'task'

  const [formData, setFormData] = useState<CreateActivityData>({
    type: initialType,
    subject: '',
    description: '',
    priority: 'medium',
  })
  const [dueDate, setDueDate] = useState<Date | null>(null)
  const [pickerMode, setPickerMode] = useState<'date' | 'time' | null>(null)
  const [showAssigneePicker, setShowAssigneePicker] = useState(false)

  const createActivity = useCreateActivity()
  const { data: teamData } = useTeamMembers()
  const currentUser = useAuthStore((state) => state.user)

  const teamMembers = teamData?.members || []
  const selectedAssignee = teamMembers.find((m) => m.user.id === formData.assignedToId)

  const typeInfo = typeConfig[formData.type] || typeConfig.task

  const dismissAll = () => {
    Keyboard.dismiss()
    setPickerMode(null)
    setShowAssigneePicker(false)
  }

  const handleSubmit = async () => {
    if (!formData.subject.trim()) {
      Alert.alert('Error', 'Please enter a subject')
      return
    }

    const data: CreateActivityData = {
      type: formData.type,
      subject: formData.subject.trim(),
      description: formData.description?.trim() || undefined,
      dueDate: dueDate?.toISOString(),
      priority: formData.priority,
      contactId: formData.contactId,
      companyId: formData.companyId,
      dealId: formData.dealId,
      assignedToId: formData.assignedToId,
      // Completion criteria fields
      completionType: formData.completionType,
      requiredDocumentLabel: formData.requiredDocumentLabel?.trim() || undefined,
      completionEmailTo: formData.completionEmailTo?.trim() || undefined,
      // Recurrence fields
      recurrenceFrequency: formData.recurrenceFrequency,
      recurrenceDayOfWeek: formData.recurrenceDayOfWeek,
      recurrenceDayOfMonth: formData.recurrenceDayOfMonth,
      recurrenceInterval: formData.recurrenceInterval,
      recurrenceUnit: formData.recurrenceUnit,
      recurrenceEndDate: formData.recurrenceEndDate,
    }

    createActivity.mutate(data, {
      onSuccess: () => {
        router.back()
      },
      onError: () => {
        Alert.alert('Error', 'Failed to create activity')
      },
    })
  }

  const handleDateChange = (_event: unknown, selectedDate?: Date) => {
    setPickerMode(null)
    if (selectedDate) {
      // Preserve time if already set, otherwise use current time
      const newDate = new Date(selectedDate)
      if (dueDate) {
        newDate.setHours(dueDate.getHours(), dueDate.getMinutes())
      }
      setDueDate(newDate)
    }
  }

  const handleTimeChange = (_event: unknown, selectedTime?: Date) => {
    setPickerMode(null)
    if (selectedTime) {
      const newDate = new Date(dueDate || new Date())
      newDate.setHours(selectedTime.getHours(), selectedTime.getMinutes())
      setDueDate(newDate)
    }
  }

  const formatDisplayDate = (date: Date | null): string => {
    if (!date) return 'Select date'
    return date.toLocaleDateString('en-ZA', { weekday: 'short', month: 'short', day: 'numeric' })
  }

  const formatDisplayTime = (date: Date | null): string => {
    if (!date) return 'Select time'
    return date.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: `New ${typeInfo.label}`,
          headerStyle: { backgroundColor: '#ffffff' },
          headerShadowVisible: false,
        }}
      />
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['bottom']}>
        <TouchableWithoutFeedback onPress={dismissAll}>
          <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
          {/* Type Selector */}
          <View className="bg-white px-4 py-4">
            <Text className="mb-3 text-sm font-medium text-secondary-500">Activity Type</Text>
            <View className="flex-row flex-wrap">
              {(Object.keys(typeConfig) as ActivityType[]).map((type) => {
                const info = typeConfig[type]
                const isSelected = formData.type === type
                return (
                  <Pressable
                    key={type}
                    onPress={() => setFormData((d) => ({ ...d, type }))}
                    className={`mb-2 mr-2 flex-row items-center rounded-full px-4 py-2 ${isSelected ? 'bg-primary-100' : 'bg-secondary-100'}`}
                  >
                    <Ionicons name={info.icon} size={18} color={isSelected ? '#dc2626' : '#64748b'} />
                    <Text className={`ml-2 ${isSelected ? 'font-medium text-primary-700' : 'text-secondary-600'}`}>
                      {info.label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>

          {/* Subject */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-2 text-sm font-medium text-secondary-500">Subject *</Text>
            <TextInput
              value={formData.subject}
              onChangeText={(text) => setFormData((d) => ({ ...d, subject: text }))}
              placeholder="What needs to be done?"
              placeholderTextColor="#94a3b8"
              className="rounded-lg border border-secondary-200 bg-white px-4 py-3 text-base text-secondary-900"
            />
          </View>

          {/* Description */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-2 text-sm font-medium text-secondary-500">Description</Text>
            <TextInput
              value={formData.description}
              onChangeText={(text) => setFormData((d) => ({ ...d, description: text }))}
              placeholder="Add more details..."
              placeholderTextColor="#94a3b8"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              className="min-h-[100px] rounded-lg border border-secondary-200 bg-white px-4 py-3 text-base text-secondary-900"
            />
          </View>

          {/* Due Date & Time */}
          {formData.type !== 'note' && (
            <View className="mt-3 bg-white px-4 py-4">
              <Text className="mb-3 text-sm font-medium text-secondary-500">Due Date</Text>
              <View className="flex-row">
                <Pressable
                  onPress={() => setPickerMode('date')}
                  className="mr-2 flex-1 flex-row items-center rounded-lg border border-secondary-200 px-4 py-3"
                >
                  <Ionicons name="calendar-outline" size={20} color="#64748b" />
                  <Text className={`ml-2 ${dueDate ? 'text-secondary-900' : 'text-secondary-400'}`}>
                    {formatDisplayDate(dueDate)}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (!dueDate) {
                      setDueDate(new Date())
                    }
                    setPickerMode('time')
                  }}
                  className="flex-1 flex-row items-center rounded-lg border border-secondary-200 px-4 py-3"
                >
                  <Ionicons name="time-outline" size={20} color="#64748b" />
                  <Text className={`ml-2 ${dueDate ? 'text-secondary-900' : 'text-secondary-400'}`}>
                    {formatDisplayTime(dueDate)}
                  </Text>
                </Pressable>
              </View>
              {dueDate && (
                <Pressable onPress={() => setDueDate(null)} className="mt-2">
                  <Text className="text-sm text-danger-600">Clear date</Text>
                </Pressable>
              )}
            </View>
          )}

          {/* Priority */}
          {formData.type === 'task' && (
            <View className="mt-3 bg-white px-4 py-4">
              <Text className="mb-3 text-sm font-medium text-secondary-500">Priority</Text>
              <View className="flex-row">
                {priorityOptions.map((option) => {
                  const isSelected = formData.priority === option.key
                  return (
                    <Pressable
                      key={option.key}
                      onPress={() => setFormData((d) => ({ ...d, priority: option.key }))}
                      className={`mr-2 flex-1 items-center rounded-lg border py-3 ${isSelected ? 'border-primary-500 bg-primary-50' : 'border-secondary-200 bg-white'}`}
                    >
                      <Ionicons
                        name="flag"
                        size={18}
                        color={isSelected ? option.color : '#94a3b8'}
                      />
                      <Text
                        className={`mt-1 text-sm ${isSelected ? 'font-medium text-primary-700' : 'text-secondary-500'}`}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  )
                })}
              </View>
            </View>
          )}

          {/* Assign To */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-3 text-sm font-medium text-secondary-500">Assign To</Text>
            <Pressable
              onPress={() => setShowAssigneePicker(!showAssigneePicker)}
              className="flex-row items-center justify-between border border-secondary-200 rounded-lg px-4 py-3 bg-white"
            >
              {selectedAssignee ? (
                <View className="flex-row items-center">
                  <View className="w-8 h-8 rounded-full bg-primary-100 items-center justify-center mr-3">
                    <Text className="text-primary-700 font-semibold text-sm">
                      {selectedAssignee.user.firstName[0]}{selectedAssignee.user.lastName[0]}
                    </Text>
                  </View>
                  <View>
                    <Text className="text-secondary-900 font-medium">
                      {selectedAssignee.user.firstName} {selectedAssignee.user.lastName}
                      {selectedAssignee.user.id === currentUser?.id && (
                        <Text className="text-secondary-500 font-normal"> (me)</Text>
                      )}
                    </Text>
                    <Text className="text-xs text-secondary-500">{selectedAssignee.user.email}</Text>
                  </View>
                </View>
              ) : (
                <Text className="text-secondary-400">Select team member...</Text>
              )}
              <Ionicons name="chevron-down" size={18} color="#6b7280" />
            </Pressable>

            {showAssigneePicker && (
              <View className="mt-2 border border-secondary-200 rounded-lg bg-white overflow-hidden">
                {/* Assign to me shortcut */}
                {currentUser && formData.assignedToId !== currentUser.id && (
                  <Pressable
                    onPress={() => {
                      setFormData((d) => ({ ...d, assignedToId: currentUser.id }))
                      setShowAssigneePicker(false)
                    }}
                    className="px-4 py-3 border-b border-secondary-100 flex-row items-center"
                  >
                    <Ionicons name="person-add-outline" size={18} color="#dc2626" />
                    <Text className="ml-2 text-primary-600 font-medium">Assign to me</Text>
                  </Pressable>
                )}
                {/* Clear assignment */}
                {formData.assignedToId && (
                  <Pressable
                    onPress={() => {
                      setFormData((d) => ({ ...d, assignedToId: undefined }))
                      setShowAssigneePicker(false)
                    }}
                    className="px-4 py-3 border-b border-secondary-100 flex-row items-center"
                  >
                    <Ionicons name="close-circle-outline" size={18} color="#64748b" />
                    <Text className="ml-2 text-secondary-500">Unassign</Text>
                  </Pressable>
                )}
                {/* Team member list */}
                {teamMembers.map((member) => (
                  <Pressable
                    key={member.user.id}
                    onPress={() => {
                      setFormData((d) => ({ ...d, assignedToId: member.user.id }))
                      setShowAssigneePicker(false)
                    }}
                    className={`px-4 py-3 border-b border-secondary-100 flex-row items-center ${
                      formData.assignedToId === member.user.id ? 'bg-primary-50' : ''
                    }`}
                  >
                    <View className="w-8 h-8 rounded-full bg-primary-100 items-center justify-center mr-3">
                      <Text className="text-primary-700 font-semibold text-xs">
                        {member.user.firstName[0]}{member.user.lastName[0]}
                      </Text>
                    </View>
                    <View className="flex-1">
                      <Text className={`${formData.assignedToId === member.user.id ? 'text-primary-700 font-medium' : 'text-secondary-900'}`}>
                        {member.user.firstName} {member.user.lastName}
                        {member.user.id === currentUser?.id && (
                          <Text className="text-secondary-500 font-normal"> (me)</Text>
                        )}
                      </Text>
                      <Text className="text-xs text-secondary-500">{member.user.email}</Text>
                    </View>
                    {formData.assignedToId === member.user.id && (
                      <Ionicons name="checkmark" size={20} color="#dc2626" />
                    )}
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          {/* Completion Criteria (Tasks only) */}
          {formData.type === 'task' && (
            <View className="mt-3 bg-white px-4 py-4">
              <Text className="mb-3 text-sm font-medium text-secondary-500">Completion Criteria</Text>

              {/* Document Upload Toggle */}
              <View className="flex-row items-center justify-between py-2">
                <View className="flex-1 mr-4">
                  <View className="flex-row items-center">
                    <Ionicons name="cloud-upload-outline" size={18} color="#64748b" />
                    <Text className="ml-2 font-medium text-secondary-900">Require document upload</Text>
                  </View>
                  <Text className="text-xs text-secondary-500 mt-1">
                    Task auto-completes when assignee uploads the document
                  </Text>
                </View>
                <Pressable
                  onPress={() => {
                    const newType = formData.completionType === 'document_upload' ? 'manual' : 'document_upload'
                    setFormData((d) => ({
                      ...d,
                      completionType: newType,
                      requiredDocumentLabel: newType === 'document_upload' ? d.requiredDocumentLabel : undefined,
                      completionEmailTo: newType === 'document_upload' ? d.completionEmailTo : undefined,
                    }))
                  }}
                  className={`w-12 h-7 rounded-full p-1 ${formData.completionType === 'document_upload' ? 'bg-primary-600' : 'bg-secondary-200'}`}
                >
                  <View
                    className={`w-5 h-5 rounded-full bg-white shadow ${formData.completionType === 'document_upload' ? 'ml-auto' : ''}`}
                  />
                </Pressable>
              </View>

              {/* Document Upload Fields */}
              {formData.completionType === 'document_upload' && (
                <View className="mt-4 space-y-4">
                  <View>
                    <Text className="text-xs text-secondary-600 mb-1">Document label</Text>
                    <TextInput
                      value={formData.requiredDocumentLabel || ''}
                      onChangeText={(text) => setFormData((d) => ({ ...d, requiredDocumentLabel: text }))}
                      placeholder="e.g. Upload signed contract"
                      placeholderTextColor="#94a3b8"
                      className="rounded-lg border border-secondary-200 bg-white px-4 py-3 text-base text-secondary-900"
                    />
                  </View>
                  <View>
                    <Text className="text-xs text-secondary-600 mb-1">Email deliverable to (optional)</Text>
                    <TextInput
                      value={formData.completionEmailTo || ''}
                      onChangeText={(text) => setFormData((d) => ({ ...d, completionEmailTo: text }))}
                      placeholder="manager@company.com"
                      placeholderTextColor="#94a3b8"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      className="rounded-lg border border-secondary-200 bg-white px-4 py-3 text-base text-secondary-900"
                    />
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Recurrence (Tasks only) */}
          {formData.type === 'task' && (
            <View className="mt-3 bg-white px-4 py-4">
              <RecurrenceSelector formData={formData} onFormDataChange={setFormData} />
            </View>
          )}

          {/* Submit Button */}
          <View className="mt-6 px-4 pb-6">
            <Button
              title={createActivity.isPending ? 'Creating...' : `Create ${typeInfo.label}`}
              onPress={handleSubmit}
              disabled={createActivity.isPending || !formData.subject.trim()}
              icon={
                createActivity.isPending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="add-circle-outline" size={20} color="#fff" />
                )
              }
            />
          </View>
        </ScrollView>
        </TouchableWithoutFeedback>

        {/* Date/Time Picker with Done button */}
        {pickerMode && (
          <View className="bg-white border-t border-secondary-200">
            <View className="flex-row justify-end px-4 py-2 border-b border-secondary-100">
              <Pressable onPress={() => setPickerMode(null)} className="px-4 py-2">
                <Text className="text-primary-600 font-semibold text-base">Done</Text>
              </Pressable>
            </View>
            <DateTimePicker
              value={dueDate || new Date()}
              mode={pickerMode}
              display="spinner"
              onChange={pickerMode === 'date' ? handleDateChange : handleTimeChange}
              minimumDate={pickerMode === 'date' ? new Date() : undefined}
              themeVariant="light"
            />
          </View>
        )}
      </SafeAreaView>
    </>
  )
}
