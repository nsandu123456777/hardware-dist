import { View, Text, ScrollView, Pressable } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useAuthStore } from '@/store/auth'
import { Avatar } from '@/components/ui'

interface MenuItemProps {
  icon: keyof typeof Ionicons.glyphMap
  label: string
  onPress: () => void
  badge?: number
  iconColor?: string
  iconBgColor?: string
}

function MenuItem({ icon, label, onPress, badge, iconColor = '#475569', iconBgColor = 'bg-secondary-100' }: MenuItemProps) {
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center border-b border-secondary-100 bg-white px-4 py-4 active:bg-secondary-50"
    >
      <View className={`mr-4 h-10 w-10 items-center justify-center rounded-full ${iconBgColor}`}>
        <Ionicons name={icon} size={22} color={iconColor} />
      </View>
      <Text className="flex-1 text-base font-medium text-secondary-900">{label}</Text>
      {badge !== undefined && badge > 0 && (
        <View className="mr-2 h-6 min-w-[24px] items-center justify-center rounded-full bg-danger-500 px-2">
          <Text className="text-xs font-bold text-white">{badge}</Text>
        </View>
      )}
      <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
    </Pressable>
  )
}

function MenuSection({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <View className="mb-6">
      {title && (
        <Text className="mb-2 px-4 text-xs font-semibold uppercase text-secondary-500">{title}</Text>
      )}
      <View className="overflow-hidden rounded-xl">{children}</View>
    </View>
  )
}

export default function MoreScreen() {
  const { user, logout } = useAuthStore()

  const handleLogout = async () => {
    await logout()
    router.replace('/login')
  }

  return (
    <SafeAreaView className="flex-1 bg-secondary-50" edges={['top']}>
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Header */}
        <View className="bg-white px-4 py-4">
          <Text className="text-2xl font-bold text-secondary-900">More</Text>
        </View>

        {/* Profile Card */}
        <Pressable
          onPress={() => router.push('/settings/profile' as any)}
          className="mx-4 mt-4 flex-row items-center rounded-xl bg-white p-4 active:opacity-90"
        >
          <Avatar
            name={user ? `${user.firstName} ${user.lastName}` : undefined}
            src={user?.avatar}
            size="lg"
            className="mr-4"
          />
          <View className="flex-1">
            <Text className="text-lg font-semibold text-secondary-900">
              {user?.firstName} {user?.lastName}
            </Text>
            <Text className="text-sm text-secondary-500">{user?.email}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
        </Pressable>

        {/* Automotive */}
        <View className="px-4 pt-6">
          <MenuSection title="Automotive">
            <MenuItem
              icon="car-sport"
              label="Test Drives"
              onPress={() => router.push('/test-drives')}
              iconColor="#dc2626"
              iconBgColor="bg-primary-50"
            />
            <MenuItem
              icon="swap-horizontal"
              label="Trade-Ins"
              onPress={() => router.push('/trade-ins' as any)}
              iconColor="#16a34a"
              iconBgColor="bg-success-50"
            />
            <MenuItem
              icon="car"
              label="Inventory"
              onPress={() => router.push('/vehicles')}
              iconColor="#8b5cf6"
              iconBgColor="bg-purple-50"
            />
          </MenuSection>

          {/* Tasks & Activities */}
          <MenuSection title="Tasks & Activities">
            <MenuItem
              icon="checkbox"
              label="Activities"
              onPress={() => router.push('/activities')}
              iconColor="#f59e0b"
              iconBgColor="bg-warning-50"
            />
            <MenuItem
              icon="calendar"
              label="Calendar"
              onPress={() => {}}
              iconColor="#06b6d4"
              iconBgColor="bg-cyan-50"
            />
          </MenuSection>

          {/* Team */}
          <MenuSection title="Team">
            <MenuItem
              icon="chatbubbles"
              label="Team Chat"
              onPress={() => {}}
              badge={4}
              iconColor="#ec4899"
              iconBgColor="bg-pink-50"
            />
            <MenuItem
              icon="people"
              label="Team Members"
              onPress={() => {}}
              iconColor="#64748b"
              iconBgColor="bg-secondary-100"
            />
          </MenuSection>

          {/* Settings */}
          <MenuSection title="Settings">
            <MenuItem
              icon="notifications"
              label="Notifications"
              onPress={() => router.push('/settings/notifications' as any)}
            />
            <MenuItem
              icon="moon"
              label="Appearance"
              onPress={() => router.push('/settings/appearance' as any)}
            />
            <MenuItem
              icon="shield-checkmark"
              label="Security"
              onPress={() => router.push('/settings/profile' as any)}
            />
            <MenuItem
              icon="business"
              label="Switch Dealership"
              onPress={() => router.push('/select-tenant')}
            />
          </MenuSection>

          {/* Logout */}
          <Pressable
            onPress={handleLogout}
            className="flex-row items-center justify-center rounded-xl bg-white py-4"
          >
            <Ionicons name="log-out-outline" size={22} color="#dc2626" />
            <Text className="ml-2 text-base font-medium text-danger-500">Sign Out</Text>
          </Pressable>

          {/* Version */}
          <Text className="mt-6 text-center text-sm text-secondary-400">Version 1.0.0</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}
