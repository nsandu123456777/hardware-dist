import { View, Text, ScrollView, RefreshControl, Pressable, ActivityIndicator } from 'react-native'
import { useCallback } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useAuthStore } from '@/store/auth'
import { useDashboard } from '@/hooks/api/useDashboard'
import { Card, CardContent } from '@/components/ui'
import type { ActionItem, ScheduleItem } from '@/types/api'

function getGreetingText(timeOfDay?: string): string {
  switch (timeOfDay) {
    case 'morning':
      return 'Good morning'
    case 'afternoon':
      return 'Good afternoon'
    case 'evening':
      return 'Good evening'
    default:
      const hour = new Date().getHours()
      if (hour < 12) return 'Good morning'
      if (hour < 18) return 'Good afternoon'
      return 'Good evening'
  }
}

function formatTime(dateString?: string): { time: string; period: string } {
  if (!dateString) return { time: '--:--', period: '' }
  const date = new Date(dateString)
  const hours = date.getHours()
  const minutes = date.getMinutes()
  const period = hours >= 12 ? 'PM' : 'AM'
  const displayHours = hours % 12 || 12
  return {
    time: `${displayHours}:${minutes.toString().padStart(2, '0')}`,
    period,
  }
}

function getPriorityColor(priority: ActionItem['priority']): string {
  switch (priority) {
    case 'overdue':
      return 'bg-danger-50'
    case 'today':
      return 'bg-warning-50'
    case 'this_week':
      return 'bg-primary-50'
    default:
      return 'bg-secondary-100'
  }
}

function getPriorityIconColor(priority: ActionItem['priority']): string {
  switch (priority) {
    case 'overdue':
      return '#dc2626'
    case 'today':
      return '#d97706'
    case 'this_week':
      return '#dc2626'
    default:
      return '#64748b'
  }
}

function getActionIcon(type: ActionItem['type']): keyof typeof Ionicons.glyphMap {
  switch (type) {
    case 'task':
      return 'checkbox-outline'
    case 'conversation':
      return 'chatbubble-outline'
    case 'quote':
      return 'document-text-outline'
    case 'deal':
      return 'cash-outline'
    case 'booking':
      return 'calendar-outline'
    default:
      return 'alert-circle-outline'
  }
}

function getScheduleColor(type: ScheduleItem['type']): string {
  switch (type) {
    case 'test_drive':
      return 'bg-primary-500'
    case 'meeting':
      return 'bg-warning-500'
    case 'task':
      return 'bg-success-500'
    default:
      return 'bg-secondary-400'
  }
}

export default function HomeScreen() {
  const { user } = useAuthStore()
  const { data: dashboard, isLoading, isRefetching, refetch } = useDashboard()

  const onRefresh = useCallback(async () => {
    await refetch()
  }, [refetch])

  const handleActionPress = (item: ActionItem) => {
    switch (item.type) {
      case 'conversation':
        router.push(`/conversations/${item.id}` as any)
        break
      case 'deal':
        router.push(`/deals/${item.id}` as any)
        break
      case 'quote':
        router.push(`/quotes/${item.id}` as any)
        break
      case 'booking':
      case 'task':
        // Navigate to activity or schedule
        break
    }
  }

  const handleSchedulePress = (item: ScheduleItem) => {
    switch (item.type) {
      case 'test_drive':
        // Navigate to test drive detail
        break
      case 'meeting':
        // Navigate to meeting/activity
        break
      case 'task':
        // Navigate to task detail
        break
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-secondary-50" edges={['top']}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 20 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={onRefresh} tintColor="#dc2626" />}
      >
        {/* Header */}
        <View className="flex-row items-center justify-between bg-white px-4 py-4">
          <View>
            <Text className="text-2xl font-bold text-secondary-900">
              {getGreetingText(dashboard?.greeting?.timeOfDay)}, {dashboard?.greeting?.name || user?.firstName || 'there'}
            </Text>
            <Text className="text-secondary-500">Here's what's happening today</Text>
          </View>
          <Pressable
            onPress={() => router.push('/notifications' as any)}
            className="relative h-10 w-10 items-center justify-center rounded-full bg-secondary-100"
          >
            <Ionicons name="notifications-outline" size={24} color="#475569" />
            {(dashboard?.summary?.unreadInbox || 0) > 0 && (
              <View className="absolute -right-1 -top-1 h-5 w-5 items-center justify-center rounded-full bg-danger-500">
                <Text className="text-xs font-bold text-white">
                  {dashboard?.summary?.unreadInbox && dashboard.summary.unreadInbox > 9 ? '9+' : dashboard?.summary?.unreadInbox}
                </Text>
              </View>
            )}
          </Pressable>
        </View>

        {isLoading && !dashboard ? (
          <View className="flex-1 items-center justify-center py-20">
            <ActivityIndicator size="large" color="#dc2626" />
            <Text className="mt-4 text-secondary-500">Loading dashboard...</Text>
          </View>
        ) : (
          <>
            {/* Summary Cards */}
            <View className="flex-row px-4 pt-4">
              <Card className="mr-2 flex-1" onPress={() => router.push('/(tabs)/inbox')}>
                <CardContent>
                  <View className="mb-2 h-10 w-10 items-center justify-center rounded-full bg-primary-100">
                    <Ionicons name="mail" size={20} color="#dc2626" />
                  </View>
                  <Text className="text-2xl font-bold text-secondary-900">{dashboard?.summary?.unreadInbox || 0}</Text>
                  <Text className="text-sm text-secondary-500">Unread messages</Text>
                </CardContent>
              </Card>
              <Card className="ml-2 flex-1" onPress={() => {}}>
                <CardContent>
                  <View className="mb-2 h-10 w-10 items-center justify-center rounded-full bg-warning-50">
                    <Ionicons name="alert-circle" size={20} color="#d97706" />
                  </View>
                  <Text className="text-2xl font-bold text-secondary-900">{dashboard?.summary?.todayCount || 0}</Text>
                  <Text className="text-sm text-secondary-500">Tasks due today</Text>
                </CardContent>
              </Card>
            </View>

            <View className="flex-row px-4 pt-3">
              <Card className="mr-2 flex-1" onPress={() => {}}>
                <CardContent>
                  <View className="mb-2 h-10 w-10 items-center justify-center rounded-full bg-danger-50">
                    <Ionicons name="time" size={20} color="#dc2626" />
                  </View>
                  <Text className="text-2xl font-bold text-secondary-900">{dashboard?.summary?.overdueCount || 0}</Text>
                  <Text className="text-sm text-secondary-500">Overdue tasks</Text>
                </CardContent>
              </Card>
              <Card className="ml-2 flex-1" onPress={() => {}}>
                <CardContent>
                  <View className="mb-2 h-10 w-10 items-center justify-center rounded-full bg-success-50">
                    <Ionicons name="car-sport" size={20} color="#16a34a" />
                  </View>
                  <Text className="text-2xl font-bold text-secondary-900">{dashboard?.summary?.meetingsToday || 0}</Text>
                  <Text className="text-sm text-secondary-500">Meetings today</Text>
                </CardContent>
              </Card>
            </View>

            {/* Today's Schedule */}
            {dashboard?.todaySchedule && dashboard.todaySchedule.length > 0 && (
              <View className="px-4 pt-6">
                <Text className="mb-3 text-lg font-semibold text-secondary-900">Today's Schedule</Text>

                {dashboard.todaySchedule.map((item: ScheduleItem) => {
                  const timeInfo = formatTime(item.time)
                  return (
                    <Card key={item.id} className="mb-3" onPress={() => handleSchedulePress(item)}>
                      <CardContent className="flex-row items-center">
                        <View className="mr-4 items-center">
                          <Text className="text-lg font-bold text-primary-600">{timeInfo.time}</Text>
                          <Text className="text-xs text-secondary-400">{timeInfo.period}</Text>
                        </View>
                        <View className={`mr-3 h-12 w-1 rounded-full ${getScheduleColor(item.type)}`} />
                        <View className="flex-1">
                          <Text className="font-semibold text-secondary-900">{item.title}</Text>
                          {item.contact && <Text className="text-sm text-secondary-500">{item.contact.name}</Text>}
                          {item.vehicle && !item.contact && (
                            <Text className="text-sm text-secondary-500">{item.vehicle.name}</Text>
                          )}
                        </View>
                        <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
                      </CardContent>
                    </Card>
                  )
                })}
              </View>
            )}

            {/* Action Items */}
            {dashboard?.actionItems && dashboard.actionItems.length > 0 && (
              <View className="px-4 pt-4">
                <Text className="mb-3 text-lg font-semibold text-secondary-900">Priority Actions</Text>

                {dashboard.actionItems.slice(0, 5).map((item: ActionItem) => (
                  <Card key={`${item.type}-${item.id}`} className="mb-3" onPress={() => handleActionPress(item)}>
                    <CardContent className="flex-row items-center">
                      <View className={`mr-3 h-10 w-10 items-center justify-center rounded-full ${getPriorityColor(item.priority)}`}>
                        <Ionicons name={getActionIcon(item.type)} size={20} color={getPriorityIconColor(item.priority)} />
                      </View>
                      <View className="flex-1">
                        <Text className="font-semibold text-secondary-900">{item.title}</Text>
                        {item.relatedEntity && (
                          <Text className="text-sm text-secondary-500">
                            {item.relatedEntity.name || item.relatedEntity.email}
                          </Text>
                        )}
                      </View>
                      <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
                    </CardContent>
                  </Card>
                ))}

                {dashboard.actionItems.length > 5 && (
                  <Pressable className="items-center py-2">
                    <Text className="text-primary-600 font-medium">
                      View all {dashboard.actionItems.length} actions
                    </Text>
                  </Pressable>
                )}
              </View>
            )}

            {/* Empty State */}
            {(!dashboard?.actionItems || dashboard.actionItems.length === 0) &&
              (!dashboard?.todaySchedule || dashboard.todaySchedule.length === 0) && (
                <View className="items-center px-4 py-12">
                  <Ionicons name="checkmark-circle-outline" size={48} color="#22c55e" />
                  <Text className="mt-4 text-lg font-medium text-secondary-900">You're all caught up!</Text>
                  <Text className="mt-1 text-center text-secondary-500">
                    No urgent tasks or scheduled items for today
                  </Text>
                </View>
              )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}
