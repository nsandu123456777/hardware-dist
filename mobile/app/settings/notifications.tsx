import { View, Text, ScrollView, Switch, Pressable } from 'react-native'
import { useState } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Stack } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'

interface ToggleRowProps {
  icon: keyof typeof Ionicons.glyphMap
  title: string
  description?: string
  value: boolean
  onValueChange: (value: boolean) => void
  iconColor?: string
}

function ToggleRow({ icon, title, description, value, onValueChange, iconColor = '#64748b' }: ToggleRowProps) {
  return (
    <View className="flex-row items-center border-b border-secondary-100 bg-white px-4 py-4">
      <View className="mr-4 h-10 w-10 items-center justify-center rounded-full bg-secondary-100">
        <Ionicons name={icon} size={20} color={iconColor} />
      </View>
      <View className="flex-1">
        <Text className="text-base font-medium text-secondary-900">{title}</Text>
        {description && <Text className="mt-0.5 text-sm text-secondary-500">{description}</Text>}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: '#e2e8f0', true: '#86efac' }}
        thumbColor={value ? '#16a34a' : '#f1f5f9'}
      />
    </View>
  )
}

function SectionHeader({ title }: { title: string }) {
  return (
    <Text className="mb-2 mt-6 px-4 text-xs font-semibold uppercase text-secondary-500">{title}</Text>
  )
}

export default function NotificationsSettingsScreen() {
  // Push Notifications
  const [pushEnabled, setPushEnabled] = useState(true)
  const [newDeals, setNewDeals] = useState(true)
  const [newMessages, setNewMessages] = useState(true)
  const [testDrives, setTestDrives] = useState(true)
  const [tradeIns, setTradeIns] = useState(true)
  const [taskReminders, setTaskReminders] = useState(true)

  // Email Notifications
  const [dailyDigest, setDailyDigest] = useState(true)
  const [weeklyReport, setWeeklyReport] = useState(true)
  const [dealUpdates, setDealUpdates] = useState(false)

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Notifications',
          headerStyle: { backgroundColor: '#ffffff' },
          headerShadowVisible: false,
        }}
      />
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['bottom']}>
        <ScrollView className="flex-1">
          {/* Push Notifications Master Toggle */}
          <View className="mt-3">
            <ToggleRow
              icon="notifications"
              title="Push Notifications"
              description="Receive notifications on your device"
              value={pushEnabled}
              onValueChange={setPushEnabled}
              iconColor="#dc2626"
            />
          </View>

          {/* Activity Notifications */}
          <SectionHeader title="Activity Notifications" />
          <View>
            <ToggleRow
              icon="cash"
              title="New Deals"
              description="When deals are created or assigned to you"
              value={newDeals}
              onValueChange={setNewDeals}
              iconColor="#16a34a"
            />
            <ToggleRow
              icon="chatbubble"
              title="Messages"
              description="New inbox messages and replies"
              value={newMessages}
              onValueChange={setNewMessages}
              iconColor="#8b5cf6"
            />
            <ToggleRow
              icon="car-sport"
              title="Test Drives"
              description="Test drive bookings and reminders"
              value={testDrives}
              onValueChange={setTestDrives}
              iconColor="#dc2626"
            />
            <ToggleRow
              icon="swap-horizontal"
              title="Trade-Ins"
              description="Trade-in appraisals and approvals"
              value={tradeIns}
              onValueChange={setTradeIns}
              iconColor="#f59e0b"
            />
            <ToggleRow
              icon="checkbox"
              title="Task Reminders"
              description="Reminders for tasks and activities"
              value={taskReminders}
              onValueChange={setTaskReminders}
              iconColor="#06b6d4"
            />
          </View>

          {/* Email Notifications */}
          <SectionHeader title="Email Notifications" />
          <View>
            <ToggleRow
              icon="mail"
              title="Daily Digest"
              description="Summary of your day's activity"
              value={dailyDigest}
              onValueChange={setDailyDigest}
            />
            <ToggleRow
              icon="stats-chart"
              title="Weekly Report"
              description="Weekly performance summary"
              value={weeklyReport}
              onValueChange={setWeeklyReport}
            />
            <ToggleRow
              icon="trending-up"
              title="Deal Updates"
              description="Email when deal stages change"
              value={dealUpdates}
              onValueChange={setDealUpdates}
            />
          </View>

          {/* Bottom spacing */}
          <View className="h-6" />
        </ScrollView>
      </SafeAreaView>
    </>
  )
}
