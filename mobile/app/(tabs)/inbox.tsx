import { View, Text, FlatList, Pressable, RefreshControl, ActivityIndicator, TextInput } from 'react-native'
import { useState, useCallback, useMemo } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useConversations, useInboxStats, type ConversationListParams } from '@/hooks/api/useInbox'
import { Avatar, ChannelBadge } from '@/components/ui'
import type { Conversation, ConversationStatus } from '@/types/api'

const intentLabels: Record<string, { label: string; icon: string }> = {
  TEST_DRIVE_REQUEST: { label: 'Test Drive', icon: '🚗' },
  TRADE_IN_INQUIRY: { label: 'Trade-In', icon: '🔄' },
  READY_TO_BUY: { label: 'Ready to Buy', icon: '💵' },
  VEHICLE_INQUIRY: { label: 'Vehicle Inquiry', icon: '🔍' },
  FINANCE_INQUIRY: { label: 'Finance', icon: '💳' },
  SERVICE_REQUEST: { label: 'Service', icon: '🔧' },
  GENERAL: { label: 'General', icon: '💬' },
}

type FilterType = 'all' | 'open' | 'pending' | 'unread'

function formatTimeAgo(dateString?: string): string {
  if (!dateString) return '-'
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return `${Math.floor(diffDays / 7)}w ago`
}

export default function InboxScreen() {
  const [activeFilter, setActiveFilter] = useState<FilterType>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [showSearch, setShowSearch] = useState(false)

  const { data: stats } = useInboxStats()

  const params: ConversationListParams = useMemo(() => {
    const p: ConversationListParams = {
      search: searchQuery || undefined,
      limit: 50,
    }

    switch (activeFilter) {
      case 'open':
        p.status = 'open' as ConversationStatus
        break
      case 'pending':
        p.status = 'pending' as ConversationStatus
        break
      case 'unread':
        p.unread = true
        break
    }

    return p
  }, [activeFilter, searchQuery])

  const { data, isLoading, isRefetching, refetch } = useConversations(params)

  const onRefresh = useCallback(async () => {
    await refetch()
  }, [refetch])

  const filters: { key: FilterType; label: string; count?: number }[] = [
    { key: 'all', label: 'All', count: stats?.total },
    { key: 'open', label: 'Open', count: stats?.open },
    { key: 'pending', label: 'Pending', count: stats?.pending },
    { key: 'unread', label: 'Unread', count: stats?.unread },
  ]

  const handleConversationPress = (conversation: Conversation) => {
    router.push(`/conversations/${conversation.id}` as any)
  }

  const renderConversation = ({ item }: { item: Conversation }) => {
    const intent = intentLabels[item.intentType || 'GENERAL'] || intentLabels.GENERAL
    const displayName = item.contact
      ? `${item.contact.firstName} ${item.contact.lastName}`
      : item.senderName || item.senderEmail || item.senderPhone || 'Unknown'

    return (
      <Pressable
        onPress={() => handleConversationPress(item)}
        className="flex-row border-b border-secondary-100 bg-white px-4 py-4 active:bg-secondary-50"
      >
        <Avatar name={displayName} size="md" className="mr-3" />
        <View className="flex-1">
          <View className="flex-row items-center justify-between">
            <Text
              className={`font-semibold ${item.unreadCount > 0 ? 'text-secondary-900' : 'text-secondary-700'}`}
              numberOfLines={1}
            >
              {displayName}
            </Text>
            <Text className="text-xs text-secondary-400">{formatTimeAgo(item.lastMessageAt)}</Text>
          </View>

          {item.subject && (
            <Text
              className={`text-sm ${item.unreadCount > 0 ? 'text-secondary-800' : 'text-secondary-600'}`}
              numberOfLines={1}
            >
              {item.subject}
            </Text>
          )}

          <Text className="mt-0.5 text-sm text-secondary-500" numberOfLines={2}>
            {item.lastMessagePreview || item.messages?.[0]?.content || 'No messages yet'}
          </Text>

          <View className="mt-2 flex-row items-center">
            <ChannelBadge channel={item.channel} size="sm" />
            <View className="ml-2 flex-row items-center rounded-full bg-secondary-100 px-2 py-0.5">
              <Text className="text-xs">{intent.icon}</Text>
              <Text className="ml-1 text-xs font-medium text-secondary-600">{intent.label}</Text>
            </View>
            {item.unreadCount > 0 && (
              <View className="ml-auto h-5 min-w-[20px] items-center justify-center rounded-full bg-primary-600 px-1.5">
                <Text className="text-xs font-bold text-white">{item.unreadCount}</Text>
              </View>
            )}
          </View>
        </View>
      </Pressable>
    )
  }

  return (
    <SafeAreaView className="flex-1 bg-secondary-50" edges={['top']}>
      {/* Header */}
      <View className="flex-row items-center justify-between bg-white px-4 py-4">
        <Text className="text-2xl font-bold text-secondary-900">Inbox</Text>
        <View className="flex-row">
          <Pressable
            onPress={() => setShowSearch(!showSearch)}
            className="mr-2 h-10 w-10 items-center justify-center rounded-full bg-secondary-100"
          >
            <Ionicons name={showSearch ? 'close' : 'search'} size={22} color="#475569" />
          </Pressable>
          <Pressable className="h-10 w-10 items-center justify-center rounded-full bg-secondary-100">
            <Ionicons name="filter" size={22} color="#475569" />
          </Pressable>
        </View>
      </View>

      {/* Search Bar */}
      {showSearch && (
        <View className="bg-white px-4 pb-3">
          <View className="flex-row items-center rounded-lg bg-secondary-100 px-3 py-2">
            <Ionicons name="search" size={20} color="#64748b" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search conversations..."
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

      {/* Filter Tabs */}
      <View className="flex-row border-b border-secondary-200 bg-white px-4">
        {filters.map((filter) => (
          <Pressable
            key={filter.key}
            onPress={() => setActiveFilter(filter.key)}
            className={`mr-4 border-b-2 py-3 ${
              activeFilter === filter.key ? 'border-primary-600' : 'border-transparent'
            }`}
          >
            <View className="flex-row items-center">
              <Text
                className={`font-medium ${
                  activeFilter === filter.key ? 'text-primary-600' : 'text-secondary-500'
                }`}
              >
                {filter.label}
              </Text>
              {filter.count !== undefined && filter.count > 0 && (
                <View className="ml-1.5 h-5 min-w-[20px] items-center justify-center rounded-full bg-secondary-200 px-1.5">
                  <Text className="text-xs font-medium text-secondary-600">{filter.count}</Text>
                </View>
              )}
            </View>
          </Pressable>
        ))}
      </View>

      {/* Conversation List */}
      {isLoading && !data ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#dc2626" />
          <Text className="mt-4 text-secondary-500">Loading conversations...</Text>
        </View>
      ) : (
        <FlatList
          data={data?.data || []}
          renderItem={renderConversation}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={onRefresh} tintColor="#dc2626" />}
          contentContainerStyle={{ flexGrow: 1 }}
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center py-20">
              <Ionicons name="mail-open-outline" size={48} color="#94a3b8" />
              <Text className="mt-4 text-lg font-medium text-secondary-500">No conversations</Text>
              <Text className="mt-1 text-secondary-400">
                {searchQuery ? 'Try a different search' : 'Messages will appear here'}
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  )
}
