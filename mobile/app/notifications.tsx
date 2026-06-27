import { View, Text, FlatList, Pressable } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'

// Mock notifications
const mockNotifications = [
  {
    id: '1',
    type: 'conversation_assigned',
    title: 'New conversation assigned',
    message: 'John Smith sent a message about the BMW X5',
    isRead: false,
    createdAt: '2m ago',
  },
  {
    id: '2',
    type: 'task_due',
    title: 'Task due soon',
    message: 'Follow up with Mike Chen - Quote review',
    isRead: false,
    createdAt: '15m ago',
  },
  {
    id: '3',
    type: 'test_drive_reminder',
    title: 'Test drive in 30 minutes',
    message: '2024 BMW X5 with John Smith at 10:00 AM',
    isRead: false,
    createdAt: '30m ago',
  },
  {
    id: '4',
    type: 'deal_stage_changed',
    title: 'Deal moved to Negotiation',
    message: '2024 Audi Q5 - Mike Chen',
    isRead: true,
    createdAt: '1h ago',
  },
  {
    id: '5',
    type: 'trade_in_approved',
    title: 'Trade-in approved',
    message: '2019 Toyota Corolla - R185,000',
    isRead: true,
    createdAt: '2h ago',
  },
]

const notificationIcons: Record<string, { icon: keyof typeof Ionicons.glyphMap; color: string; bgColor: string }> = {
  conversation_assigned: { icon: 'mail', color: '#dc2626', bgColor: 'bg-primary-50' },
  task_due: { icon: 'alert-circle', color: '#f59e0b', bgColor: 'bg-warning-50' },
  test_drive_reminder: { icon: 'car-sport', color: '#16a34a', bgColor: 'bg-success-50' },
  deal_stage_changed: { icon: 'trending-up', color: '#8b5cf6', bgColor: 'bg-purple-50' },
  trade_in_approved: { icon: 'checkmark-circle', color: '#22c55e', bgColor: 'bg-green-50' },
  default: { icon: 'notifications', color: '#64748b', bgColor: 'bg-secondary-100' },
}

export default function NotificationsScreen() {
  const renderNotification = ({ item }: { item: (typeof mockNotifications)[0] }) => {
    const iconConfig = notificationIcons[item.type] || notificationIcons.default

    return (
      <Pressable
        className={`flex-row border-b border-secondary-100 px-4 py-4 active:bg-secondary-50 ${
          !item.isRead ? 'bg-primary-50/30' : 'bg-white'
        }`}
      >
        <View className={`mr-4 h-10 w-10 items-center justify-center rounded-full ${iconConfig.bgColor}`}>
          <Ionicons name={iconConfig.icon} size={20} color={iconConfig.color} />
        </View>
        <View className="flex-1">
          <View className="flex-row items-center justify-between">
            <Text className={`font-semibold ${!item.isRead ? 'text-secondary-900' : 'text-secondary-700'}`}>
              {item.title}
            </Text>
            {!item.isRead && <View className="h-2 w-2 rounded-full bg-primary-600" />}
          </View>
          <Text className="mt-0.5 text-sm text-secondary-500" numberOfLines={2}>
            {item.message}
          </Text>
          <Text className="mt-1 text-xs text-secondary-400">{item.createdAt}</Text>
        </View>
      </Pressable>
    )
  }

  return (
    <SafeAreaView className="flex-1 bg-secondary-50" edges={['top']}>
      {/* Header */}
      <View className="flex-row items-center bg-white px-4 py-4">
        <Pressable onPress={() => router.back()} className="mr-4 h-10 w-10 items-center justify-center">
          <Ionicons name="arrow-back" size={24} color="#0f172a" />
        </Pressable>
        <Text className="flex-1 text-xl font-bold text-secondary-900">Notifications</Text>
        <Pressable className="h-10 items-center justify-center px-2">
          <Text className="text-sm font-medium text-primary-600">Mark all read</Text>
        </Pressable>
      </View>

      {/* Notification List */}
      <FlatList
        data={mockNotifications}
        renderItem={renderNotification}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ flexGrow: 1 }}
        ListEmptyComponent={
          <View className="flex-1 items-center justify-center py-20">
            <Ionicons name="notifications-off-outline" size={48} color="#94a3b8" />
            <Text className="mt-4 text-lg font-medium text-secondary-500">No notifications</Text>
            <Text className="mt-1 text-secondary-400">You're all caught up!</Text>
          </View>
        }
      />
    </SafeAreaView>
  )
}
