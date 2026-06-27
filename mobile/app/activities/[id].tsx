import { View, Text, ScrollView, Pressable, ActivityIndicator, Alert, Linking } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import {
  useActivity,
  useCompleteTask,
  useUncompleteTask,
  useDeleteActivity,
} from '@/hooks/api/useActivities'
import { Badge, Button, Card, CardContent } from '@/components/ui'
import type { ActivityType } from '@/types/api'

const typeConfig: Record<ActivityType, { icon: keyof typeof Ionicons.glyphMap; color: string; label: string }> = {
  task: { icon: 'checkbox-outline', color: '#dc2626', label: 'Task' },
  call: { icon: 'call-outline', color: '#16a34a', label: 'Call' },
  meeting: { icon: 'calendar-outline', color: '#9333ea', label: 'Meeting' },
  note: { icon: 'document-text-outline', color: '#f59e0b', label: 'Note' },
  email: { icon: 'mail-outline', color: '#06b6d4', label: 'Email' },
}

const priorityConfig: Record<string, { label: string; variant: 'default' | 'success' | 'info' | 'warning' | 'danger' }> = {
  low: { label: 'Low', variant: 'default' },
  medium: { label: 'Medium', variant: 'info' },
  high: { label: 'High', variant: 'warning' },
  urgent: { label: 'Urgent', variant: 'danger' },
}

function formatDate(dateString: string | undefined): string {
  if (!dateString) return '-'
  return new Date(dateString).toLocaleDateString('en-ZA', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function formatTime(dateString: string | undefined): string {
  if (!dateString) return ''
  return new Date(dateString).toLocaleTimeString('en-ZA', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function isOverdue(dueDate: string | undefined): boolean {
  if (!dueDate) return false
  return new Date(dueDate) < new Date()
}

interface DetailRowProps {
  label: string
  value: string | null | undefined
  icon?: keyof typeof Ionicons.glyphMap
}

function DetailRow({ label, value, icon }: DetailRowProps) {
  if (!value) return null
  return (
    <View className="flex-row items-center justify-between border-b border-secondary-100 py-3">
      <View className="flex-row items-center">
        {icon && <Ionicons name={icon} size={18} color="#64748b" style={{ marginRight: 8 }} />}
        <Text className="text-secondary-500">{label}</Text>
      </View>
      <Text className="font-medium text-secondary-900">{value}</Text>
    </View>
  )
}

export default function ActivityDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data: activity, isLoading, error } = useActivity(id)
  const completeTask = useCompleteTask()
  const uncompleteTask = useUncompleteTask()
  const deleteActivity = useDeleteActivity()

  if (isLoading) {
    return (
      <>
        <Stack.Screen options={{ title: 'Loading...' }} />
        <View className="flex-1 items-center justify-center bg-white">
          <ActivityIndicator size="large" color="#dc2626" />
        </View>
      </>
    )
  }

  if (error || !activity) {
    return (
      <>
        <Stack.Screen options={{ title: 'Error' }} />
        <View className="flex-1 items-center justify-center bg-white p-4">
          <Ionicons name="alert-circle-outline" size={48} color="#dc2626" />
          <Text className="mt-4 text-lg font-medium text-secondary-900">Activity not found</Text>
          <Button title="Go Back" onPress={() => router.back()} className="mt-4" />
        </View>
      </>
    )
  }

  const typeInfo = typeConfig[activity.type] || typeConfig.task
  const priorityInfo = activity.priority ? priorityConfig[activity.priority] : null
  const overdue = !activity.completedAt && isOverdue(activity.dueDate)

  const handleToggleComplete = () => {
    if (activity.completedAt) {
      uncompleteTask.mutate(activity.id)
    } else {
      completeTask.mutate(activity.id)
    }
  }

  const handleDelete = () => {
    Alert.alert('Delete Activity', 'Are you sure you want to delete this activity?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteActivity.mutate(activity.id, {
            onSuccess: () => router.back(),
          })
        },
      },
    ])
  }

  const handleCall = () => {
    if (activity.contact?.phone) {
      Linking.openURL(`tel:${activity.contact.phone}`)
    } else if (activity.contact?.mobile) {
      Linking.openURL(`tel:${activity.contact.mobile}`)
    }
  }

  const handleEmail = () => {
    if (activity.contact?.email) {
      Linking.openURL(`mailto:${activity.contact.email}`)
    }
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: typeInfo.label,
          headerRight: () => (
            <View className="flex-row">
              <Pressable onPress={() => router.push({ pathname: '/activities/edit', params: { id } })} className="p-2">
                <Ionicons name="pencil-outline" size={22} color="#dc2626" />
              </Pressable>
              <Pressable onPress={handleDelete} className="p-2">
                <Ionicons name="trash-outline" size={22} color="#dc2626" />
              </Pressable>
            </View>
          ),
        }}
      />
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['bottom']}>
        <ScrollView className="flex-1">
          {/* Header */}
          <View className="bg-white px-4 py-4">
            <View className="flex-row items-start">
              <View
                className="mr-4 h-12 w-12 items-center justify-center rounded-full"
                style={{ backgroundColor: `${typeInfo.color}15` }}
              >
                <Ionicons name={typeInfo.icon} size={24} color={typeInfo.color} />
              </View>
              <View className="flex-1">
                <Text
                  className={`text-xl font-bold ${activity.completedAt ? 'text-secondary-400 line-through' : 'text-secondary-900'}`}
                >
                  {activity.subject}
                </Text>
                <View className="mt-2 flex-row flex-wrap items-center">
                  {priorityInfo && <Badge label={priorityInfo.label} variant={priorityInfo.variant} size="sm" />}
                  {activity.completedAt && (
                    <Badge label="Completed" variant="success" size="sm" className="ml-2" />
                  )}
                  {overdue && <Badge label="Overdue" variant="danger" size="sm" className="ml-2" />}
                </View>
              </View>
            </View>
          </View>

          {/* Quick Actions */}
          {activity.type === 'task' && (
            <View className="bg-white px-4 pb-4">
              <Button
                title={activity.completedAt ? 'Mark as Incomplete' : 'Mark as Complete'}
                onPress={handleToggleComplete}
                variant={activity.completedAt ? 'outline' : 'primary'}
                icon={
                  <Ionicons
                    name={activity.completedAt ? 'close-circle-outline' : 'checkmark-circle-outline'}
                    size={20}
                    color={activity.completedAt ? '#dc2626' : '#fff'}
                  />
                }
              />
            </View>
          )}

          {/* Description */}
          {activity.description && (
            <View className="mt-3 bg-white px-4 py-4">
              <Text className="mb-2 text-lg font-semibold text-secondary-900">Description</Text>
              <Text className="leading-6 text-secondary-600">{activity.description}</Text>
            </View>
          )}

          {/* Details */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-2 text-lg font-semibold text-secondary-900">Details</Text>
            <DetailRow label="Type" value={typeInfo.label} icon={typeInfo.icon} />
            <DetailRow
              label="Due Date"
              value={activity.dueDate ? `${formatDate(activity.dueDate)} ${formatTime(activity.dueDate)}` : undefined}
              icon="calendar-outline"
            />
            <DetailRow label="Priority" value={activity.priority} icon="flag-outline" />
            {activity.completedAt && (
              <DetailRow
                label="Completed"
                value={`${formatDate(activity.completedAt)} ${formatTime(activity.completedAt)}`}
                icon="checkmark-circle-outline"
              />
            )}
            <DetailRow label="Created" value={formatDate(activity.createdAt)} icon="time-outline" />
          </View>

          {/* Related Contact */}
          {activity.contact && (
            <View className="mt-3 bg-white px-4 py-4">
              <Text className="mb-3 text-lg font-semibold text-secondary-900">Related Contact</Text>
              <Pressable
                onPress={() => router.push(`/contacts/${activity.contact!.id}`)}
                className="flex-row items-center rounded-lg border border-secondary-200 p-3"
              >
                <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-primary-100">
                  <Text className="text-base font-semibold text-primary-600">
                    {activity.contact.firstName?.[0]}
                    {activity.contact.lastName?.[0]}
                  </Text>
                </View>
                <View className="flex-1">
                  <Text className="font-medium text-secondary-900">
                    {activity.contact.firstName} {activity.contact.lastName}
                  </Text>
                  {activity.contact.email && (
                    <Text className="text-sm text-secondary-500">{activity.contact.email}</Text>
                  )}
                </View>
                <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
              </Pressable>

              {/* Contact Actions */}
              <View className="mt-3 flex-row">
                {(activity.contact.phone || activity.contact.mobile) && (
                  <Pressable
                    onPress={handleCall}
                    className="mr-2 flex-1 flex-row items-center justify-center rounded-lg bg-success-50 py-3"
                  >
                    <Ionicons name="call-outline" size={20} color="#16a34a" />
                    <Text className="ml-2 font-medium text-success-700">Call</Text>
                  </Pressable>
                )}
                {activity.contact.email && (
                  <Pressable
                    onPress={handleEmail}
                    className="flex-1 flex-row items-center justify-center rounded-lg bg-primary-50 py-3"
                  >
                    <Ionicons name="mail-outline" size={20} color="#dc2626" />
                    <Text className="ml-2 font-medium text-primary-700">Email</Text>
                  </Pressable>
                )}
              </View>
            </View>
          )}

          {/* Related Deal */}
          {activity.deal && (
            <View className="mt-3 bg-white px-4 py-4">
              <Text className="mb-3 text-lg font-semibold text-secondary-900">Related Deal</Text>
              <Pressable
                onPress={() => router.push(`/deals/${activity.deal!.id}`)}
                className="flex-row items-center rounded-lg border border-secondary-200 p-3"
              >
                <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-success-100">
                  <Ionicons name="cash-outline" size={20} color="#16a34a" />
                </View>
                <View className="flex-1">
                  <Text className="font-medium text-secondary-900">{activity.deal.name}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
              </Pressable>
            </View>
          )}

          {/* Assigned To */}
          {activity.assignedTo && (
            <View className="mt-3 bg-white px-4 py-4">
              <Text className="mb-3 text-lg font-semibold text-secondary-900">Assigned To</Text>
              <View className="flex-row items-center">
                <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-secondary-100">
                  <Text className="text-base font-semibold text-secondary-600">
                    {activity.assignedTo.firstName?.[0]}
                    {activity.assignedTo.lastName?.[0]}
                  </Text>
                </View>
                <Text className="font-medium text-secondary-900">
                  {activity.assignedTo.firstName} {activity.assignedTo.lastName}
                </Text>
              </View>
            </View>
          )}

          {/* Bottom spacing */}
          <View className="h-6" />
        </ScrollView>
      </SafeAreaView>
    </>
  )
}
