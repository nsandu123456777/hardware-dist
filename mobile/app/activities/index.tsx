import { View, Text, FlatList, Pressable, RefreshControl, ActivityIndicator, Alert, TextInput } from 'react-native'
import { useState, useCallback, useMemo } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router, Stack } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useActivities, useCompleteTask, useUncompleteTask, useDeleteActivity } from '@/hooks/api/useActivities'
import { useAuthStore } from '@/store/auth'
import { Badge } from '@/components/ui'
import type { Activity, ActivityType } from '@/types/api'

type FilterType = 'all' | 'task' | 'call' | 'meeting' | 'note' | 'email'
type StatusFilter = 'all' | 'pending' | 'overdue' | 'completed'
type OwnerFilter = 'my_tasks' | 'delegated' | 'all'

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

function formatRelativeDate(dateString: string | undefined): string {
  if (!dateString) return ''
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = date.getTime() - now.getTime()
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))

  if (diffDays < -1) return `${Math.abs(diffDays)} days overdue`
  if (diffDays === -1) return 'Yesterday'
  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Tomorrow'
  if (diffDays <= 7) return `In ${diffDays} days`
  return date.toLocaleDateString('en-ZA', { month: 'short', day: 'numeric' })
}

function isOverdue(dueDate: string | undefined): boolean {
  if (!dueDate) return false
  return new Date(dueDate) < new Date()
}

export default function ActivitiesScreen() {
  const [typeFilter, setTypeFilter] = useState<FilterType>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('pending')
  const [ownerFilter, setOwnerFilter] = useState<OwnerFilter>('my_tasks')
  const [searchQuery, setSearchQuery] = useState('')
  const [showSearch, setShowSearch] = useState(false)

  const user = useAuthStore((state) => state.user)

  const params = useMemo(() => {
    const p: Record<string, unknown> = {
      type: typeFilter === 'all' ? undefined : typeFilter,
      completed:
        statusFilter === 'completed'
          ? ('true' as const)
          : statusFilter === 'pending' || statusFilter === 'overdue'
            ? ('false' as const)
            : undefined,
      overdue: statusFilter === 'overdue' ? ('true' as const) : undefined,
      limit: 100,
      sortBy: 'dueDate' as const,
      sortOrder: 'asc' as const,
    }

    if (ownerFilter === 'my_tasks' && user) {
      p.assignedToId = user.id
    } else if (ownerFilter === 'delegated' && user) {
      p.ownerId = user.id
    }

    return p
  }, [typeFilter, statusFilter, ownerFilter, user])

  const { data, isLoading, isRefetching, refetch } = useActivities(params)
  const completeTask = useCompleteTask()
  const uncompleteTask = useUncompleteTask()
  const deleteActivity = useDeleteActivity()

  // Client-side search filter
  const filteredActivities = useMemo(() => {
    const activities = data?.data || []
    if (!searchQuery.trim()) return activities
    const query = searchQuery.toLowerCase()
    return activities.filter(
      (activity) =>
        activity.subject.toLowerCase().includes(query) ||
        activity.description?.toLowerCase().includes(query) ||
        activity.contact?.firstName.toLowerCase().includes(query) ||
        activity.contact?.lastName.toLowerCase().includes(query)
    )
  }, [data?.data, searchQuery])

  const onRefresh = useCallback(async () => {
    await refetch()
  }, [refetch])

  const handleToggleComplete = useCallback(
    (activity: Activity) => {
      if (activity.completedAt) {
        uncompleteTask.mutate(activity.id)
      } else {
        completeTask.mutate(activity.id)
      }
    },
    [completeTask, uncompleteTask]
  )

  const handleDelete = useCallback(
    (activity: Activity) => {
      Alert.alert('Delete Activity', `Delete "${activity.subject}"?`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteActivity.mutate(activity.id),
        },
      ])
    },
    [deleteActivity]
  )

  const handleCreateActivity = (type: ActivityType) => {
    router.push({
      pathname: '/activities/create',
      params: { type },
    })
  }

  const typeFilters: { key: FilterType; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { key: 'all', label: 'All', icon: 'apps-outline' },
    { key: 'task', label: 'Tasks', icon: 'checkbox-outline' },
    { key: 'call', label: 'Calls', icon: 'call-outline' },
    { key: 'meeting', label: 'Meetings', icon: 'calendar-outline' },
    { key: 'note', label: 'Notes', icon: 'document-text-outline' },
    { key: 'email', label: 'Emails', icon: 'mail-outline' },
  ]

  const statusFilters: { key: StatusFilter; label: string }[] = [
    { key: 'pending', label: 'Pending' },
    { key: 'overdue', label: 'Overdue' },
    { key: 'completed', label: 'Completed' },
    { key: 'all', label: 'All' },
  ]

  const ownerFilters: { key: OwnerFilter; label: string }[] = [
    { key: 'my_tasks', label: 'My Tasks' },
    { key: 'delegated', label: 'Delegated' },
    { key: 'all', label: 'Everyone' },
  ]

  const renderActivity = ({ item }: { item: Activity }) => {
    const typeInfo = typeConfig[item.type] || typeConfig.task
    const priorityInfo = item.priority ? priorityConfig[item.priority] : null
    const overdue = !item.completedAt && isOverdue(item.dueDate)

    return (
      <Pressable
        onPress={() => router.push(`/activities/${item.id}`)}
        onLongPress={() => handleDelete(item)}
        className="flex-row items-center border-b border-secondary-100 bg-white px-4 py-3 active:bg-secondary-50"
      >
        {/* Checkbox for tasks */}
        {item.type === 'task' ? (
          <Pressable
            onPress={() => handleToggleComplete(item)}
            className="mr-3 h-6 w-6 items-center justify-center rounded-full border-2 border-secondary-300"
            style={item.completedAt ? { backgroundColor: '#16a34a', borderColor: '#16a34a' } : undefined}
          >
            {item.completedAt && <Ionicons name="checkmark" size={16} color="#fff" />}
          </Pressable>
        ) : (
          <View
            className="mr-3 h-10 w-10 items-center justify-center rounded-full"
            style={{ backgroundColor: `${typeInfo.color}15` }}
          >
            <Ionicons name={typeInfo.icon} size={20} color={typeInfo.color} />
          </View>
        )}

        {/* Content */}
        <View className="flex-1">
          <Text
            className={`text-base font-medium ${item.completedAt ? 'text-secondary-400 line-through' : 'text-secondary-900'}`}
            numberOfLines={1}
          >
            {item.subject}
          </Text>

          <View className="mt-1 flex-row items-center flex-wrap">
            {item.type !== 'task' && (
              <View
                className="mr-2 flex-row items-center rounded-full px-2 py-0.5"
                style={{ backgroundColor: `${typeInfo.color}15` }}
              >
                <Text className="text-xs font-medium" style={{ color: typeInfo.color }}>
                  {typeInfo.label}
                </Text>
              </View>
            )}
            {item.dueDate && (
              <Text className={`text-sm ${overdue ? 'font-medium text-danger-600' : 'text-secondary-500'}`}>
                {overdue && '⚠ '}
                {formatRelativeDate(item.dueDate)}
              </Text>
            )}
            {item.contact && (
              <Text className="ml-2 text-sm text-secondary-400" numberOfLines={1}>
                · {item.contact.firstName} {item.contact.lastName}
              </Text>
            )}
          </View>

          {item.description && !item.completedAt && (
            <Text className="mt-0.5 text-sm text-secondary-400" numberOfLines={1}>
              {item.description}
            </Text>
          )}
        </View>

        {/* Priority badge */}
        {priorityInfo && !item.completedAt && (
          <Badge label={priorityInfo.label} variant={priorityInfo.variant} size="sm" />
        )}

        <Ionicons name="chevron-forward" size={20} color="#94a3b8" style={{ marginLeft: 8 }} />
      </Pressable>
    )
  }

  const ListHeader = () => (
    <>
      {/* Owner Filter */}
      <View className="flex-row bg-white px-4 py-2 border-b border-secondary-100">
        {ownerFilters.map((filter) => (
          <Pressable
            key={filter.key}
            onPress={() => setOwnerFilter(filter.key)}
            className={`mr-2 rounded-full px-4 py-1.5 ${
              ownerFilter === filter.key ? 'bg-primary-600' : 'bg-secondary-100'
            }`}
          >
            <Text
              className={`text-sm font-medium ${
                ownerFilter === filter.key ? 'text-white' : 'text-secondary-600'
              }`}
            >
              {filter.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Type Filter Tabs */}
      <View className="border-b border-secondary-200 bg-white">
        <View className="flex-row px-4">
          {typeFilters.map((filter) => (
            <Pressable
              key={filter.key}
              onPress={() => setTypeFilter(filter.key)}
              className={`mr-3 border-b-2 py-3 ${typeFilter === filter.key ? 'border-primary-600' : 'border-transparent'}`}
            >
              <Text className={`text-sm font-medium ${typeFilter === filter.key ? 'text-primary-600' : 'text-secondary-500'}`}>
                {filter.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Status Filter */}
      <View className="flex-row bg-secondary-50 px-4 py-2">
        {statusFilters.map((filter) => (
          <Pressable
            key={filter.key}
            onPress={() => setStatusFilter(filter.key)}
            className={`mr-2 rounded-full px-3 py-1 ${
              statusFilter === filter.key ? 'bg-primary-600' : 'border border-secondary-200 bg-white'
            }`}
          >
            <Text className={`text-sm ${statusFilter === filter.key ? 'text-white' : 'text-secondary-600'}`}>
              {filter.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Results count */}
      <View className="flex-row items-center justify-between bg-secondary-50 px-4 py-2">
        <Text className="text-sm text-secondary-500">
          {filteredActivities.length} activit{filteredActivities.length !== 1 ? 'ies' : 'y'}
          {searchQuery ? ` matching "${searchQuery}"` : ''}
        </Text>
      </View>
    </>
  )

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Activities',
          headerShown: true,
          headerStyle: { backgroundColor: '#ffffff' },
          headerShadowVisible: false,
          headerLeft: () => (
            <Pressable onPress={() => router.back()} className="mr-2">
              <Ionicons name="chevron-back" size={28} color="#dc2626" />
            </Pressable>
          ),
          headerRight: () => (
            <View className="flex-row items-center">
              <Pressable onPress={() => setShowSearch(!showSearch)} className="mr-3">
                <Ionicons name={showSearch ? 'close' : 'search'} size={24} color="#475569" />
              </Pressable>
              <Pressable
                onPress={() =>
                  Alert.alert('New Activity', 'What type of activity?', [
                    { text: 'Task', onPress: () => handleCreateActivity('task') },
                    { text: 'Call', onPress: () => handleCreateActivity('call') },
                    { text: 'Meeting', onPress: () => handleCreateActivity('meeting') },
                    { text: 'Note', onPress: () => handleCreateActivity('note') },
                    { text: 'Email', onPress: () => handleCreateActivity('email') },
                    { text: 'Cancel', style: 'cancel' },
                  ])
                }
                className="mr-2"
              >
                <Ionicons name="add-circle-outline" size={28} color="#dc2626" />
              </Pressable>
            </View>
          ),
        }}
      />
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['bottom']}>
        {/* Search Bar */}
        {showSearch && (
          <View className="bg-white px-4 pb-3 pt-1">
            <View className="flex-row items-center rounded-lg bg-secondary-100 px-3 py-2">
              <Ionicons name="search" size={20} color="#64748b" />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search activities..."
                placeholderTextColor="#94a3b8"
                className="ml-2 flex-1 text-base text-secondary-900"
                autoFocus
              />
              {searchQuery.length > 0 && (
                <Pressable onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={20} color="#94a3b8" />
                </Pressable>
              )}
            </View>
          </View>
        )}

        {isLoading && !data ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#dc2626" />
            <Text className="mt-4 text-secondary-500">Loading activities...</Text>
          </View>
        ) : (
          <FlatList
            data={filteredActivities}
            renderItem={renderActivity}
            keyExtractor={(item) => item.id}
            ListHeaderComponent={ListHeader}
            refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={onRefresh} tintColor="#dc2626" />}
            contentContainerStyle={{ flexGrow: 1 }}
            ListEmptyComponent={
              <View className="flex-1 items-center justify-center py-20">
                <Ionicons name="checkbox-outline" size={48} color="#94a3b8" />
                <Text className="mt-4 text-lg font-medium text-secondary-500">No activities found</Text>
                <Text className="mt-1 text-center px-8 text-secondary-400">
                  {searchQuery
                    ? 'Try a different search term'
                    : statusFilter === 'overdue'
                      ? 'No overdue activities - you\'re all caught up!'
                      : 'Create your first activity to get started'}
                </Text>
                {!searchQuery && (
                  <Pressable
                    onPress={() => handleCreateActivity('task')}
                    className="mt-4 rounded-lg bg-primary-600 px-6 py-3"
                  >
                    <Text className="font-medium text-white">Add Task</Text>
                  </Pressable>
                )}
              </View>
            }
          />
        )}
      </SafeAreaView>
    </>
  )
}
