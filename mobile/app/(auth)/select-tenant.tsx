import { View, Text, FlatList, Pressable } from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAuthStore } from '@/store/auth'
import { Ionicons } from '@expo/vector-icons'
import type { TenantUser } from '@/types/api'

export default function SelectTenantScreen() {
  const { tenants, selectTenant, logout } = useAuthStore()

  const handleSelectTenant = async (tenantUser: TenantUser) => {
    await selectTenant(tenantUser.tenant.id)
    router.replace('/(tabs)')
  }

  const handleLogout = async () => {
    await logout()
    router.replace('/login')
  }

  const renderTenant = ({ item }: { item: TenantUser }) => {
    const branchCount = item.branches?.length || item.branchIds?.length || 0
    // Handle role being either a string or an object with name property
    const roleName = typeof item.role === 'string' ? item.role : (item.role as { name?: string })?.name || 'User'

    return (
      <Pressable
        onPress={() => handleSelectTenant(item)}
        className="mb-3 flex-row items-center rounded-xl bg-white p-4 active:opacity-90"
      >
        <View className="mr-4 h-12 w-12 items-center justify-center rounded-full bg-primary-100">
          <Ionicons name="business" size={24} color="#dc2626" />
        </View>
        <View className="flex-1">
          <Text className="text-lg font-semibold text-secondary-900">{item.tenant.name}</Text>
          <Text className="text-sm text-secondary-500">{roleName}</Text>
          {branchCount > 0 && (
            <Text className="mt-0.5 text-xs text-secondary-400">
              {branchCount} {branchCount === 1 ? 'branch' : 'branches'}
            </Text>
          )}
        </View>
        <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
      </Pressable>
    )
  }

  return (
    <SafeAreaView className="flex-1 bg-secondary-900">
      <View className="flex-1 px-6 py-8">
        {/* Header */}
        <View className="mb-8">
          <Text className="text-2xl font-bold text-white">Select Dealership</Text>
          <Text className="mt-2 text-secondary-400">
            You have access to multiple dealerships. Choose one to continue.
          </Text>
        </View>

        {/* Tenant List */}
        <FlatList
          data={tenants || []}
          renderItem={renderTenant}
          keyExtractor={(item, index) => item.tenant?.id || `tenant-${index}`}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 20 }}
        />

        {/* Logout Button */}
        <Pressable
          onPress={handleLogout}
          className="flex-row items-center justify-center py-4"
        >
          <Ionicons name="log-out-outline" size={20} color="#94a3b8" />
          <Text className="ml-2 text-secondary-400">Sign out</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  )
}
