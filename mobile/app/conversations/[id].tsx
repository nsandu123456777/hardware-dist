import {
  View,
  Text,
  FlatList,
  TextInput,
  Pressable,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native'
import { useState, useRef, useEffect, useCallback } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useConversation, useSendMessage, useUpdateConversation } from '@/hooks/api/useInbox'
import { useWebSocketContext, useTypingIndicator } from '@/providers/WebSocketProvider'
import { Avatar, ChannelBadge, Badge } from '@/components/ui'
import type { Message } from '@/types/api'

const intentLabels: Record<string, { label: string; icon: string }> = {
  TEST_DRIVE_REQUEST: { label: 'Test Drive', icon: '🚗' },
  TRADE_IN_INQUIRY: { label: 'Trade-In', icon: '🔄' },
  READY_TO_BUY: { label: 'Ready to Buy', icon: '💵' },
  VEHICLE_INQUIRY: { label: 'Vehicle Inquiry', icon: '🔍' },
  FINANCE_INQUIRY: { label: 'Finance', icon: '💳' },
  SERVICE_REQUEST: { label: 'Service', icon: '🔧' },
  GENERAL: { label: 'General', icon: '💬' },
}

function formatTime(dateString?: string): string {
  if (!dateString) return ''
  const date = new Date(dateString)
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

function formatDate(dateString?: string): string {
  if (!dateString) return ''
  const date = new Date(dateString)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  if (date.toDateString() === today.toDateString()) {
    return 'Today'
  }
  if (date.toDateString() === yesterday.toDateString()) {
    return 'Yesterday'
  }
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function groupMessagesByDate(messages: Message[]): { date: string; messages: Message[] }[] {
  const groups: { [key: string]: Message[] } = {}

  messages.forEach((message) => {
    const dateKey = new Date(message.createdAt).toDateString()
    if (!groups[dateKey]) {
      groups[dateKey] = []
    }
    groups[dateKey].push(message)
  })

  return Object.entries(groups).map(([dateKey, msgs]) => ({
    date: formatDate(new Date(dateKey).toISOString()),
    messages: msgs,
  }))
}

interface MessageBubbleProps {
  message: Message
  showAvatar: boolean
}

function MessageBubble({ message, showAvatar }: MessageBubbleProps) {
  const isOutbound = message.direction === 'outbound'

  return (
    <View
      className={`mb-2 flex-row ${isOutbound ? 'justify-end' : 'justify-start'} px-4`}
    >
      {!isOutbound && showAvatar && (
        <Avatar
          name={message.sender ? `${message.sender.firstName} ${message.sender.lastName}` : 'Contact'}
          size="sm"
          className="mr-2 mt-1"
        />
      )}
      {!isOutbound && !showAvatar && <View className="mr-10" />}

      <View
        className={`max-w-[80%] rounded-2xl px-4 py-2 ${
          isOutbound
            ? 'rounded-br-sm bg-primary-600'
            : 'rounded-bl-sm bg-secondary-100'
        }`}
      >
        <Text className={isOutbound ? 'text-white' : 'text-secondary-900'}>
          {message.content}
        </Text>
        <Text
          className={`mt-1 text-xs ${
            isOutbound ? 'text-primary-200' : 'text-secondary-400'
          }`}
        >
          {formatTime(message.createdAt)}
          {isOutbound && message.sender && ` · ${message.sender.firstName}`}
        </Text>
      </View>
    </View>
  )
}

export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data: conversation, isLoading, refetch } = useConversation(id)
  const sendMessage = useSendMessage()
  const updateConversation = useUpdateConversation()

  // WebSocket for real-time updates
  const { joinConversation, leaveConversation, emitTypingStart, emitTypingStop } = useWebSocketContext()
  const { startTyping, stopTyping } = useTypingIndicator(id, emitTypingStart, emitTypingStop)

  const [messageText, setMessageText] = useState('')
  const flatListRef = useRef<FlatList>(null)

  const messages = conversation?.messages || []
  const groupedMessages = groupMessagesByDate(messages)

  // Join/leave conversation room for real-time updates
  useEffect(() => {
    if (id) {
      joinConversation(id)
      return () => {
        leaveConversation(id)
      }
    }
  }, [id, joinConversation, leaveConversation])

  useEffect(() => {
    // Scroll to bottom when messages change
    if (flatListRef.current && messages.length > 0) {
      flatListRef.current.scrollToEnd({ animated: true })
    }
  }, [messages.length])

  const handleSend = useCallback(async () => {
    if (!messageText.trim() || !conversation) return

    const text = messageText.trim()
    setMessageText('')
    stopTyping()

    try {
      await sendMessage.mutateAsync({
        conversationId: conversation.id,
        data: { content: text },
      })
      refetch()
    } catch (error) {
      Alert.alert('Error', 'Failed to send message')
      setMessageText(text)
    }
  }, [messageText, conversation, sendMessage, refetch, stopTyping])

  const handleCloseConversation = () => {
    Alert.alert('Close Conversation', 'Are you sure you want to close this conversation?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Close',
        onPress: async () => {
          try {
            await updateConversation.mutateAsync({
              id: conversation!.id,
              data: { status: 'closed' },
            })
            Alert.alert('Success', 'Conversation closed')
            refetch()
          } catch (error) {
            Alert.alert('Error', 'Failed to close conversation')
          }
        },
      },
    ])
  }

  const handleViewContact = () => {
    if (conversation?.contactId) {
      router.push(`/contacts/${conversation.contactId}` as any)
    }
  }

  if (isLoading || !conversation) {
    return (
      <>
        <Stack.Screen options={{ title: 'Conversation' }} />
        <View className="flex-1 items-center justify-center bg-white">
          <ActivityIndicator size="large" color="#dc2626" />
        </View>
      </>
    )
  }

  const displayName = conversation.contact
    ? `${conversation.contact.firstName} ${conversation.contact.lastName}`
    : conversation.senderName || conversation.senderEmail || conversation.senderPhone || 'Unknown'

  const intent = intentLabels[conversation.intentType || 'GENERAL'] || intentLabels.GENERAL

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <View className="flex-row">
              <Pressable onPress={handleCloseConversation} className="mr-4">
                <Ionicons name="checkmark-done" size={24} color="#16a34a" />
              </Pressable>
              <Pressable onPress={() => Alert.alert('Options', 'More options coming soon')}>
                <Ionicons name="ellipsis-vertical" size={24} color="#475569" />
              </Pressable>
            </View>
          ),
        }}
      />
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['bottom']}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          className="flex-1"
          keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
        >
          {/* Conversation Header */}
          <Pressable
            onPress={handleViewContact}
            className="flex-row items-center border-b border-secondary-200 bg-white px-4 py-3 active:bg-secondary-50"
          >
            <Avatar name={displayName} size="md" className="mr-3" />
            <View className="flex-1">
              <Text className="font-semibold text-secondary-900">{displayName}</Text>
              <View className="mt-1 flex-row items-center">
                <ChannelBadge channel={conversation.channel} size="sm" />
                <View className="ml-2 flex-row items-center rounded-full bg-secondary-100 px-2 py-0.5">
                  <Text className="text-xs">{intent.icon}</Text>
                  <Text className="ml-1 text-xs font-medium text-secondary-600">{intent.label}</Text>
                </View>
                {conversation.status === 'closed' && (
                  <Badge label="Closed" variant="default" size="sm" className="ml-2" />
                )}
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
          </Pressable>

          {/* Subject if exists */}
          {conversation.subject && (
            <View className="border-b border-secondary-200 bg-secondary-50 px-4 py-2">
              <Text className="text-sm font-medium text-secondary-700">
                Subject: {conversation.subject}
              </Text>
            </View>
          )}

          {/* Messages */}
          <FlatList
            ref={flatListRef}
            data={groupedMessages}
            keyExtractor={(item) => item.date}
            style={{ flex: 1 }}
            contentContainerStyle={{ paddingVertical: 16 }}
            renderItem={({ item: group }) => (
              <View>
                {/* Date separator */}
                <View className="my-4 flex-row items-center justify-center">
                  <View className="rounded-full bg-secondary-200 px-3 py-1">
                    <Text className="text-xs font-medium text-secondary-500">{group.date}</Text>
                  </View>
                </View>

                {/* Messages for this date */}
                {group.messages.map((message: Message, index: number) => {
                  // Show avatar for first message or when direction changes
                  const prevMessage = group.messages[index - 1]
                  const showAvatar =
                    message.direction === 'inbound' &&
                    (!prevMessage || prevMessage.direction !== message.direction)

                  return (
                    <MessageBubble
                      key={message.id}
                      message={message}
                      showAvatar={showAvatar}
                    />
                  )
                })}
              </View>
            )}
            ListEmptyComponent={
              <View className="items-center py-20">
                <Ionicons name="chatbubbles-outline" size={48} color="#94a3b8" />
                <Text className="mt-4 text-secondary-500">No messages yet</Text>
              </View>
            }
            onContentSizeChange={() => {
              flatListRef.current?.scrollToEnd({ animated: false })
            }}
          />

          {/* Message Input */}
          {conversation.status !== 'closed' ? (
            <View className="border-t border-secondary-200 bg-white px-4 py-2">
              <View className="flex-row items-end">
                <Pressable className="mr-2 h-10 w-10 items-center justify-center">
                  <Ionicons name="add-circle-outline" size={28} color="#64748b" />
                </Pressable>
                <View className="flex-1 max-h-32 rounded-full bg-secondary-100 px-4 py-2">
                  <TextInput
                    value={messageText}
                    onChangeText={(text) => {
                      setMessageText(text)
                      if (text.trim()) {
                        startTyping()
                      } else {
                        stopTyping()
                      }
                    }}
                    placeholder="Type a message..."
                    placeholderTextColor="#94a3b8"
                    multiline
                    className="max-h-24 text-base text-secondary-900"
                  />
                </View>
                <Pressable
                  onPress={handleSend}
                  disabled={!messageText.trim() || sendMessage.isPending}
                  className={`ml-2 h-10 w-10 items-center justify-center rounded-full ${
                    messageText.trim() ? 'bg-primary-600' : 'bg-secondary-200'
                  }`}
                >
                  {sendMessage.isPending ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Ionicons
                      name="send"
                      size={20}
                      color={messageText.trim() ? '#ffffff' : '#94a3b8'}
                    />
                  )}
                </Pressable>
              </View>
            </View>
          ) : (
            <View className="border-t border-secondary-200 bg-secondary-50 px-4 py-4">
              <Text className="text-center text-secondary-500">
                This conversation is closed
              </Text>
              <Pressable
                onPress={() =>
                  updateConversation.mutate(
                    { id: conversation.id, data: { status: 'open' } },
                    { onSuccess: () => refetch() }
                  )
                }
                className="mt-2"
              >
                <Text className="text-center font-medium text-primary-600">Reopen Conversation</Text>
              </Pressable>
            </View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  )
}
