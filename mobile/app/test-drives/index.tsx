import {
  View,
  Text,
  FlatList,
  Pressable,
  RefreshControl,
  ActivityIndicator,
} from 'react-native'
import { useState, useCallback, useMemo } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router, Stack } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTestDrives, type TestDriveStatus } from '@/hooks/api/useTestDrives'
import { Avatar, Badge } from '@/components/ui'
import type { TestDrive } from '@/types/api'

type FilterType = 'all' | 'scheduled' | 'completed' | 'no_show' | 'cancelled'

const statusConfig: Record<TestDriveStatus, { label: string; variant: 'default' | 'success' | 'warning' | 'danger' | 'info' }> = {
  SCHEDULED: { label: 'Scheduled', variant: 'info' },
  COMPLETED: { label: 'Completed', variant: 'success' },
  NO_SHOW: { label: 'No Show', variant: 'warning' },
  CANCELLED: { label: 'Cancelled', variant: 'danger' },
  RESCHEDULED: { label: 'Rescheduled', variant: 'info' },
}

function formatDateTime(dateString?: string): string {
  if (!dateString) return '-'
  const date = new Date(dateString)
  const today = new Date()
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)

  const timeStr = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

  if (date.toDateString() === today.toDateString()) {
    return `Today at ${timeStr}`
  }
  if (date.toDateString() === tomorrow.toDateString()) {
    return `Tomorrow at ${timeStr}`
  }
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function TestDrivesScreen() {
  const [activeFilter, setActiveFilter] = useState<FilterType>('all')

  const params = useMemo(() => {
    const p: { status?: TestDriveStatus; limit: number } = { limit: 50 }
    switch (activeFilter) {
      case 'scheduled':
        p.status = 'SCHEDULED'
        break
      case 'completed':
        p.status = 'COMPLETED'
        break
      case 'no_show':
        p.status = 'NO_SHOW'
        break
      case 'cancelled':
        p.status = 'CANCELLED'
        break
    }
    return p
  }, [activeFilter])

  const { data, isLoading, isRefetching, refetch } = useTestDrives(params)

  const onRefresh = useCallback(async () => {
    await refetch()
  }, [refetch])

  const filters: { key: FilterType; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'scheduled', label: 'Scheduled' },
    { key: 'completed', label: 'Completed' },
    { key: 'no_show', label: 'No Show' },
    { key: 'cancelled', label: 'Cancelled' },
  ]

  const handleTestDrivePress = (testDrive: TestDrive) => {
    router.push(`/test-drives/${testDrive.id}` as any)
  }

  const renderTestDrive = ({ item }: { item: TestDrive }) => {
    const status = statusConfig[item.status] || statusConfig.SCHEDULED
    const vehicleName = item.vehicle
      ? `${item.vehicle.year} ${item.vehicle.make} ${item.vehicle.model}`
      : 'Unknown Vehicle'

    return (
      <Pressable
        onPress={() => handleTestDrivePress(item)}
        className="flex-row border-b border-secondary-100 bg-white px-4 py-4 active:bg-secondary-50"
      >
        <View className="mr-3 h-12 w-12 items-center justify-center rounded-full bg-primary-50">
          <Ionicons name="car-sport" size={24} color="#dc2626" />
        </View>
        <View className="flex-1">
          <View className="flex-row items-center justify-between">
            <Text className="font-semibold text-secondary-900" numberOfLines={1}>
              {item.guestName}
            </Text>
            <Badge label={status.label} variant={status.variant} size="sm" />
          </View>

          <Text className="mt-0.5 text-sm text-secondary-600" numberOfLines={1}>
            {vehicleName}
          </Text>

          <View className="mt-2 flex-row items-center">
            <Ionicons name="time-outline" size={14} color="#64748b" />
            <Text className="ml-1 text-sm text-secondary-500">{formatDateTime(item.startTime)}</Text>
            <Text className="ml-2 text-sm text-secondary-400">({item.duration} min)</Text>
          </View>

          {item.salesRep && (
            <View className="mt-1 flex-row items-center">
              <Ionicons name="person-outline" size={14} color="#64748b" />
              <Text className="ml-1 text-sm text-secondary-500">
                {item.salesRep.firstName} {item.salesRep.lastName}
              </Text>
            </View>
          )}
        </View>
        <Ionicons name="chevron-forward" size={20} color="#94a3b8" className="ml-2 self-center" />
      </Pressable>
    )
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Test Drives',
          headerLeft: () => (
            <Pressable onPress={() => router.back()} className="mr-2">
              <Ionicons name="chevron-back" size={28} color="#dc2626" />
            </Pressable>
          ),
          headerRight: () => (
            <Pressable onPress={() => router.push('/test-drives/create' as any)} className="mr-2">
              <Ionicons name="add-circle" size={28} color="#dc2626" />
            </Pressable>
          ),
        }}
      />
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['bottom']}>
        {/* Filter Tabs */}
        <View className="border-b border-secondary-200 bg-white">
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={filters}
            keyExtractor={(item) => item.key}
            contentContainerStyle={{ paddingHorizontal: 16 }}
            renderItem={({ item: filter }) => (
              <Pressable
                onPress={() => setActiveFilter(filter.key)}
                className={`mr-4 border-b-2 py-3 ${
                  activeFilter === filter.key ? 'border-primary-600' : 'border-transparent'
                }`}
              >
                <Text
                  className={`font-medium ${
                    activeFilter === filter.key ? 'text-primary-600' : 'text-secondary-500'
                  }`}
                >
                  {filter.label}
                </Text>
              </Pressable>
            )}
          />
        </View>

        {/* Test Drive List */}
        {isLoading && !data ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#dc2626" />
            <Text className="mt-4 text-secondary-500">Loading test drives...</Text>
          </View>
        ) : (
          <FlatList
            data={data?.data || []}
            renderItem={renderTestDrive}
            keyExtractor={(item) => item.id}
            refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={onRefresh} tintColor="#dc2626" />}
            contentContainerStyle={{ flexGrow: 1 }}
            ListEmptyComponent={
              <View className="flex-1 items-center justify-center py-20">
                <Ionicons name="car-sport-outline" size={48} color="#94a3b8" />
                <Text className="mt-4 text-lg font-medium text-secondary-500">No test drives</Text>
                <Text className="mt-1 text-secondary-400">Schedule a test drive to get started</Text>
                <Pressable
                  onPress={() => router.push('/test-drives/create' as any)}
                  className="mt-4 flex-row items-center rounded-full bg-primary-600 px-6 py-3"
                >
                  <Ionicons name="add" size={20} color="#ffffff" />
                  <Text className="ml-2 font-semibold text-white">Schedule Test Drive</Text>
                </Pressable>
              </View>
            }
          />
        )}
      </SafeAreaView>
    </>
  )
}
