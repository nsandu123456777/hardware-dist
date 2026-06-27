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
import { useTradeIns, type TradeInStatusType } from '@/hooks/api/useTradeIns'
import { Avatar, Badge } from '@/components/ui'
import type { TradeIn } from '@/types/api'

type FilterType = 'all' | 'pending' | 'appraised' | 'approved' | 'rejected'

const statusConfig: Record<TradeInStatusType, { label: string; variant: 'default' | 'success' | 'warning' | 'danger' | 'info' }> = {
  PENDING: { label: 'Pending', variant: 'default' },
  APPRAISED: { label: 'Appraised', variant: 'info' },
  PENDING_APPROVAL: { label: 'Awaiting Approval', variant: 'warning' },
  APPROVED: { label: 'Approved', variant: 'success' },
  REJECTED: { label: 'Rejected', variant: 'danger' },
  COMPLETED: { label: 'Completed', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'default' },
}

function formatCurrency(amount?: number | null, currency = 'ZAR'): string {
  if (amount === null || amount === undefined) return '-'
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatDate(dateString?: string): string {
  if (!dateString) return '-'
  return new Date(dateString).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export default function TradeInsScreen() {
  const [activeFilter, setActiveFilter] = useState<FilterType>('all')

  const params = useMemo(() => {
    const p: { status?: TradeInStatusType; limit: number } = { limit: 50 }
    switch (activeFilter) {
      case 'pending':
        p.status = 'PENDING'
        break
      case 'appraised':
        p.status = 'APPRAISED'
        break
      case 'approved':
        p.status = 'APPROVED'
        break
      case 'rejected':
        p.status = 'REJECTED'
        break
    }
    return p
  }, [activeFilter])

  const { data, isLoading, isRefetching, refetch } = useTradeIns(params)

  const onRefresh = useCallback(async () => {
    await refetch()
  }, [refetch])

  const filters: { key: FilterType; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'pending', label: 'Pending' },
    { key: 'appraised', label: 'Appraised' },
    { key: 'approved', label: 'Approved' },
    { key: 'rejected', label: 'Rejected' },
  ]

  const handleTradeInPress = (tradeIn: TradeIn) => {
    router.push(`/trade-ins/${tradeIn.id}` as any)
  }

  const renderTradeIn = ({ item }: { item: TradeIn }) => {
    const status = statusConfig[item.status] || statusConfig.PENDING
    const vehicleName = `${item.year} ${item.make} ${item.model}`
    const contactName = item.contact
      ? `${item.contact.firstName} ${item.contact.lastName}`
      : 'No contact linked'

    return (
      <Pressable
        onPress={() => handleTradeInPress(item)}
        className="flex-row border-b border-secondary-100 bg-white px-4 py-4 active:bg-secondary-50"
      >
        <View className="mr-3 h-12 w-12 items-center justify-center rounded-full bg-success-50">
          <Ionicons name="swap-horizontal" size={24} color="#16a34a" />
        </View>
        <View className="flex-1">
          <View className="flex-row items-center justify-between">
            <Text className="font-semibold text-secondary-900" numberOfLines={1}>
              {vehicleName}
            </Text>
            <Badge label={status.label} variant={status.variant} size="sm" />
          </View>

          {item.variant && (
            <Text className="mt-0.5 text-sm text-secondary-500" numberOfLines={1}>
              {item.variant}
            </Text>
          )}

          <View className="mt-1 flex-row items-center">
            <Ionicons name="person-outline" size={14} color="#64748b" />
            <Text className="ml-1 text-sm text-secondary-500">{contactName}</Text>
          </View>

          <View className="mt-2 flex-row items-center justify-between">
            <View className="flex-row items-center">
              <Ionicons name="speedometer-outline" size={14} color="#64748b" />
              <Text className="ml-1 text-sm text-secondary-500">
                {item.mileage?.toLocaleString() || '-'} km
              </Text>
            </View>
            {item.offeredValue ? (
              <Text className="text-sm font-semibold text-success-600">
                {formatCurrency(item.offeredValue)}
              </Text>
            ) : (
              <Text className="text-sm text-secondary-400">Not valued</Text>
            )}
          </View>
        </View>
        <Ionicons name="chevron-forward" size={20} color="#94a3b8" className="ml-2 self-center" />
      </Pressable>
    )
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Trade-Ins',
          headerLeft: () => (
            <Pressable onPress={() => router.back()} className="mr-2">
              <Ionicons name="chevron-back" size={28} color="#dc2626" />
            </Pressable>
          ),
          headerRight: () => (
            <Pressable onPress={() => router.push('/trade-ins/create' as any)} className="mr-2">
              <Ionicons name="add-circle" size={28} color="#16a34a" />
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
                  activeFilter === filter.key ? 'border-success-600' : 'border-transparent'
                }`}
              >
                <Text
                  className={`font-medium ${
                    activeFilter === filter.key ? 'text-success-600' : 'text-secondary-500'
                  }`}
                >
                  {filter.label}
                </Text>
              </Pressable>
            )}
          />
        </View>

        {/* Trade-In List */}
        {isLoading && !data ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#16a34a" />
            <Text className="mt-4 text-secondary-500">Loading trade-ins...</Text>
          </View>
        ) : (
          <FlatList
            data={data?.data || []}
            renderItem={renderTradeIn}
            keyExtractor={(item) => item.id}
            refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={onRefresh} tintColor="#16a34a" />}
            contentContainerStyle={{ flexGrow: 1 }}
            ListEmptyComponent={
              <View className="flex-1 items-center justify-center py-20">
                <Ionicons name="swap-horizontal-outline" size={48} color="#94a3b8" />
                <Text className="mt-4 text-lg font-medium text-secondary-500">No trade-ins</Text>
                <Text className="mt-1 text-secondary-400">Create a trade-in appraisal to get started</Text>
                <Pressable
                  onPress={() => router.push('/trade-ins/create' as any)}
                  className="mt-4 flex-row items-center rounded-full bg-success-600 px-6 py-3"
                >
                  <Ionicons name="add" size={20} color="#ffffff" />
                  <Text className="ml-2 font-semibold text-white">New Trade-In</Text>
                </Pressable>
              </View>
            }
          />
        )}
      </SafeAreaView>
    </>
  )
}
