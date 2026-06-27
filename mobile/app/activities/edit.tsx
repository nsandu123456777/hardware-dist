import {
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  Alert,
  ActivityIndicator,
  Keyboard,
  TouchableWithoutFeedback,
} from 'react-native'
import { useState, useEffect } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import DateTimePicker from '@react-native-community/datetimepicker'
import { useActivity, useUpdateActivity } from '@/hooks/api/useActivities'
import { useTeamMembers } from '@/hooks/api/useTeamMembers'
import { useAuthStore } from '@/store/auth'
import { Button } from '@/components/ui'
import type { ActivityType, Priority, CompletionType } from '@/types/api'

const activityTypes: { key: ActivityType; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'task', label: 'Task', icon: 'checkbox' },
  { key: 'call', label: 'Call', icon: 'call' },
  { key: 'meeting', label: 'Meeting', icon: 'people' },
  { key: 'email', label: 'Email', icon: 'mail' },
  { key: 'note', label: 'Note', icon: 'document-text' },
]

const priorities: { key: Priority; label: string; color: string }[] = [
  { key: 'low', label: 'Low', color: '#64748b' },
  { key: 'medium', label: 'Medium', color: '#f59e0b' },
  { key: 'high', label: 'High', color: '#f97316' },
  { key: 'urgent', label: 'Urgent', color: '#dc2626' },
]

interface FormInputProps {
  label: string
  value: string
  onChangeText: (text: string) => void
  placeholder?: string
  required?: boolean
  multiline?: boolean
}

function FormInput({ label, value, onChangeText, placeholder, required, multiline }: FormInputProps) {
  return (
    <View className="mb-4">
      <Text className="mb-1 text-sm font-medium text-secondary-700">
        {label} {required && <Text className="text-danger-500">*</Text>}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94a3b8"
        multiline={multiline}
        numberOfLines={multiline ? 3 : 1}
        className={`rounded-lg border border-secondary-200 bg-white px-4 py-3 text-base text-secondary-900 ${
          multiline ? 'min-h-[80px] text-top' : ''
        }`}
        style={multiline ? { textAlignVertical: 'top' } : undefined}
      />
    </View>
  )
}

export default function EditActivityScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data: activity, isLoading } = useActivity(id)

  const [subject, setSubject] = useState('')
  const [description, setDescription] = useState('')
  const [type, setType] = useState<ActivityType>('task')
  const [priority, setPriority] = useState<Priority>('medium')
  const [dueDate, setDueDate] = useState<Date | undefined>(undefined)
  const [showDatePicker, setShowDatePicker] = useState(false)
  const [completionType, setCompletionType] = useState<CompletionType>('manual')
  const [requiredDocumentLabel, setRequiredDocumentLabel] = useState('')
  const [completionEmailTo, setCompletionEmailTo] = useState('')
  const [assignedToId, setAssignedToId] = useState<string | undefined>(undefined)
  const [showAssigneePicker, setShowAssigneePicker] = useState(false)

  const updateActivity = useUpdateActivity()
  const { data: teamData } = useTeamMembers()
  const currentUser = useAuthStore((state) => state.user)

  const teamMembers = teamData?.members || []
  const selectedAssignee = teamMembers.find((m) => m.user.id === assignedToId)

  const dismissAll = () => {
    Keyboard.dismiss()
    setShowDatePicker(false)
    setShowAssigneePicker(false)
  }

  // Populate form when activity loads
  useEffect(() => {
    if (activity) {
      setSubject(activity.subject)
      setDescription(activity.description || '')
      setType(activity.type)
      setPriority(activity.priority || 'medium')
      if (activity.dueDate) {
        setDueDate(new Date(activity.dueDate))
      }
      setCompletionType(activity.completionType || 'manual')
      setRequiredDocumentLabel(activity.requiredDocumentLabel || '')
      setCompletionEmailTo(activity.completionEmailTo || '')
      setAssignedToId(activity.assignedToId || undefined)
    }
  }, [activity])

  const handleSubmit = async () => {
    if (!subject.trim()) {
      Alert.alert('Error', 'Subject is required')
      return
    }

    const data = {
      subject: subject.trim(),
      description: description.trim() || undefined,
      type,
      priority: type === 'task' ? priority : undefined,
      dueDate: dueDate?.toISOString(),
      completionType: type === 'task' ? completionType : undefined,
      requiredDocumentLabel: completionType === 'document_upload' ? requiredDocumentLabel.trim() || undefined : undefined,
      completionEmailTo: completionType === 'document_upload' ? completionEmailTo.trim() || undefined : undefined,
      assignedToId: assignedToId || undefined,
    }

    updateActivity.mutate(
      { id, data },
      {
        onSuccess: () => {
          router.back()
        },
        onError: () => {
          Alert.alert('Error', 'Failed to update activity')
        },
      }
    )
  }

  if (isLoading || !activity) {
    return (
      <>
        <Stack.Screen options={{ title: 'Edit Activity' }} />
        <View className="flex-1 items-center justify-center bg-white">
          <ActivityIndicator size="large" color="#dc2626" />
        </View>
      </>
    )
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Edit Activity',
          headerStyle: { backgroundColor: '#ffffff' },
          headerShadowVisible: false,
        }}
      />
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['bottom']}>
        <TouchableWithoutFeedback onPress={dismissAll}>
          <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
            {/* Activity Type */}
          <View className="bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Activity Type</Text>
            <View className="flex-row flex-wrap">
              {activityTypes.map((actType) => {
                const isSelected = type === actType.key
                return (
                  <Pressable
                    key={actType.key}
                    onPress={() => setType(actType.key)}
                    className={`mb-2 mr-2 flex-row items-center rounded-full px-4 py-2 ${
                      isSelected ? 'bg-primary-100' : 'bg-secondary-100'
                    }`}
                  >
                    <Ionicons
                      name={actType.icon}
                      size={18}
                      color={isSelected ? '#dc2626' : '#64748b'}
                    />
                    <Text
                      className={`ml-2 font-medium ${
                        isSelected ? 'text-primary-700' : 'text-secondary-600'
                      }`}
                    >
                      {actType.label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>

          {/* Activity Details */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Details</Text>
            <FormInput
              label="Subject"
              value={subject}
              onChangeText={setSubject}
              placeholder="Enter subject..."
              required
            />
            <FormInput
              label="Description"
              value={description}
              onChangeText={setDescription}
              placeholder="Add details..."
              multiline
            />
          </View>

          {/* Due Date (for tasks) */}
          {(type === 'task' || type === 'meeting' || type === 'call') && (
            <View className="mt-3 bg-white px-4 py-4">
              <Text className="mb-4 text-lg font-semibold text-secondary-900">Due Date</Text>
              <Pressable
                onPress={() => setShowDatePicker(true)}
                className="flex-row items-center rounded-lg border border-secondary-200 bg-white px-4 py-3"
              >
                <Ionicons name="calendar-outline" size={20} color="#64748b" />
                <Text
                  className={`ml-3 flex-1 text-base ${
                    dueDate ? 'text-secondary-900' : 'text-secondary-400'
                  }`}
                >
                  {dueDate
                    ? dueDate.toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'Select date...'}
                </Text>
                {dueDate && (
                  <Pressable onPress={() => setDueDate(undefined)}>
                    <Ionicons name="close-circle" size={20} color="#94a3b8" />
                  </Pressable>
                )}
              </Pressable>
            </View>
          )}

          {/* Priority (for tasks) */}
          {type === 'task' && (
            <View className="mt-3 bg-white px-4 py-4">
              <Text className="mb-4 text-lg font-semibold text-secondary-900">Priority</Text>
              <View className="flex-row flex-wrap">
                {priorities.map((p) => {
                  const isSelected = priority === p.key
                  return (
                    <Pressable
                      key={p.key}
                      onPress={() => setPriority(p.key)}
                      className="mb-2 mr-2 rounded-full px-4 py-2"
                      style={{
                        backgroundColor: isSelected ? `${p.color}20` : '#f1f5f9',
                      }}
                    >
                      <Text
                        className="font-medium"
                        style={{ color: isSelected ? p.color : '#475569' }}
                      >
                        {p.label}
                      </Text>
                    </Pressable>
                  )
                })}
              </View>
            </View>
          )}

          {/* Assign To */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Assign To</Text>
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
                {currentUser && assignedToId !== currentUser.id && (
                  <Pressable
                    onPress={() => {
                      setAssignedToId(currentUser.id)
                      setShowAssigneePicker(false)
                    }}
                    className="px-4 py-3 border-b border-secondary-100 flex-row items-center"
                  >
                    <Ionicons name="person-add-outline" size={18} color="#dc2626" />
                    <Text className="ml-2 text-primary-600 font-medium">Assign to me</Text>
                  </Pressable>
                )}
                {/* Clear assignment */}
                {assignedToId && (
                  <Pressable
                    onPress={() => {
                      setAssignedToId(undefined)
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
                      setAssignedToId(member.user.id)
                      setShowAssigneePicker(false)
                    }}
                    className={`px-4 py-3 border-b border-secondary-100 flex-row items-center ${
                      assignedToId === member.user.id ? 'bg-primary-50' : ''
                    }`}
                  >
                    <View className="w-8 h-8 rounded-full bg-primary-100 items-center justify-center mr-3">
                      <Text className="text-primary-700 font-semibold text-xs">
                        {member.user.firstName[0]}{member.user.lastName[0]}
                      </Text>
                    </View>
                    <View className="flex-1">
                      <Text className={`${assignedToId === member.user.id ? 'text-primary-700 font-medium' : 'text-secondary-900'}`}>
                        {member.user.firstName} {member.user.lastName}
                        {member.user.id === currentUser?.id && (
                          <Text className="text-secondary-500 font-normal"> (me)</Text>
                        )}
                      </Text>
                      <Text className="text-xs text-secondary-500">{member.user.email}</Text>
                    </View>
                    {assignedToId === member.user.id && (
                      <Ionicons name="checkmark" size={20} color="#dc2626" />
                    )}
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          {/* Completion Criteria (Tasks only) */}
          {type === 'task' && (
            <View className="mt-3 bg-white px-4 py-4">
              <Text className="mb-4 text-lg font-semibold text-secondary-900">Completion Criteria</Text>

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
                    const newType = completionType === 'document_upload' ? 'manual' : 'document_upload'
                    setCompletionType(newType)
                    if (newType === 'manual') {
                      setRequiredDocumentLabel('')
                      setCompletionEmailTo('')
                    }
                  }}
                  className={`w-12 h-7 rounded-full p-1 ${completionType === 'document_upload' ? 'bg-primary-600' : 'bg-secondary-200'}`}
                >
                  <View
                    className={`w-5 h-5 rounded-full bg-white shadow ${completionType === 'document_upload' ? 'ml-auto' : ''}`}
                  />
                </Pressable>
              </View>

              {/* Document Upload Fields */}
              {completionType === 'document_upload' && (
                <View className="mt-4 space-y-4">
                  <View>
                    <Text className="text-xs text-secondary-600 mb-1">Document label</Text>
                    <TextInput
                      value={requiredDocumentLabel}
                      onChangeText={setRequiredDocumentLabel}
                      placeholder="e.g. Upload signed contract"
                      placeholderTextColor="#94a3b8"
                      className="rounded-lg border border-secondary-200 bg-white px-4 py-3 text-base text-secondary-900"
                    />
                  </View>
                  <View>
                    <Text className="text-xs text-secondary-600 mb-1">Email deliverable to (optional)</Text>
                    <TextInput
                      value={completionEmailTo}
                      onChangeText={setCompletionEmailTo}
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

          {/* Submit Button */}
          <View className="mt-6 px-4 pb-6">
            <Button
              title={updateActivity.isPending ? 'Saving...' : 'Save Changes'}
              onPress={handleSubmit}
              disabled={updateActivity.isPending || !subject.trim()}
              icon={
                updateActivity.isPending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
                )
              }
            />
          </View>
        </ScrollView>
        </TouchableWithoutFeedback>

        {/* Date/Time Picker with Done button */}
        {showDatePicker && (
          <View className="bg-white border-t border-secondary-200">
            <View className="flex-row justify-end px-4 py-2 border-b border-secondary-100">
              <Pressable onPress={() => setShowDatePicker(false)} className="px-4 py-2">
                <Text className="text-primary-600 font-semibold text-base">Done</Text>
              </Pressable>
            </View>
            <DateTimePicker
              value={dueDate || new Date()}
              mode="datetime"
              display="spinner"
              themeVariant="light"
              onChange={(_event, date) => {
                if (date) {
                  setDueDate(date)
                }
              }}
            />
          </View>
        )}
      </SafeAreaView>
    </>
  )
}
