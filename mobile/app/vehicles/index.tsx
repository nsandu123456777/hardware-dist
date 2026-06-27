import { View, Text, FlatList, Pressable, RefreshControl, TextInput, Image, ActivityIndicator } from 'react-native'
import { useState, useCallback, useMemo } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router, Stack } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useVehicles, type VehicleDetail, type VehicleListParams } from '@/hooks/api/useVehicles'
import { Badge } from '@/components/ui'

type FilterType = 'all' | 'IN_STOCK' | 'RESERVED' | 'SOLD'

const statusConfig: Record<string, { label: string; variant: 'default' | 'success' | 'info' | 'warning' | 'danger' }> = {
  IN_STOCK: { label: 'Available', variant: 'success' },
  RESERVED: { label: 'Reserved', variant: 'warning' },
  SOLD: { label: 'Sold', variant: 'default' },
  IN_TRANSIT: { label: 'In Transit', variant: 'info' },
  IN_WORKSHOP: { label: 'In Workshop', variant: 'warning' },
}

function formatCurrency(amount: number | null | undefined, currency = 'ZAR'): string {
  if (amount === null || amount === undefined) return '-'
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatMileage(mileage: number | undefined, unit = 'km'): string {
  if (!mileage) return '-'
  return `${mileage.toLocaleString()} ${unit}`
}

export default function VehiclesScreen() {
  const [searchQuery, setSearchQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState<FilterType>('all')
  const [refreshKey, setRefreshKey] = useState(0)

  const params: VehicleListParams = useMemo(
    () => ({
      search: searchQuery || undefined,
      status: activeFilter === 'all' ? undefined : activeFilter,
      limit: 50,
    }),
    [searchQuery, activeFilter, refreshKey]
  )

  const { data, isLoading, isRefetching, refetch } = useVehicles(params)

  const onRefresh = useCallback(async () => {
    setRefreshKey((k) => k + 1)
    await refetch()
  }, [refetch])

  const filters: { key: FilterType; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'IN_STOCK', label: 'Available' },
    { key: 'RESERVED', label: 'Reserved' },
    { key: 'SOLD', label: 'Sold' },
  ]

  const renderVehicle = ({ item }: { item: VehicleDetail }) => {
    const status = statusConfig[item.status] || statusConfig.IN_STOCK
    const displayPrice = item.salePrice || item.listPrice || item.costPrice

    return (
      <Pressable
        onPress={() => router.push(`/vehicles/${item.id}`)}
        className="flex-row border-b border-secondary-100 bg-white p-4 active:bg-secondary-50"
      >
        {/* Vehicle Image */}
        <View className="mr-3 h-20 w-28 overflow-hidden rounded-lg bg-secondary-100">
          {item.primaryImage?.thumbnailUrl || item.primaryImage?.url ? (
            <Image
              source={{ uri: item.primaryImage.thumbnailUrl || item.primaryImage.url }}
              className="h-full w-full"
              resizeMode="cover"
            />
          ) : (
            <View className="h-full w-full items-center justify-center">
              <Ionicons name="car-outline" size={32} color="#94a3b8" />
            </View>
          )}
        </View>

        {/* Vehicle Info */}
        <View className="flex-1">
          <View className="flex-row items-start justify-between">
            <View className="flex-1 pr-2">
              <Text className="text-base font-semibold text-secondary-900" numberOfLines={1}>
                {item.year} {item.make} {item.model}
              </Text>
              {item.variant && (
                <Text className="text-sm text-secondary-500" numberOfLines={1}>
                  {item.variant}
                </Text>
              )}
            </View>
            <Badge label={status.label} variant={status.variant} size="sm" />
          </View>

          <View className="mt-2 flex-row items-center">
            <Text className="text-lg font-bold text-primary-600">{formatCurrency(displayPrice, item.currency)}</Text>
          </View>

          <View className="mt-1 flex-row items-center">
            {item.stockNumber && (
              <View className="mr-3 flex-row items-center">
                <Ionicons name="barcode-outline" size={14} color="#64748b" />
                <Text className="ml-1 text-xs text-secondary-500">{item.stockNumber}</Text>
              </View>
            )}
            <View className="mr-3 flex-row items-center">
              <Ionicons name="speedometer-outline" size={14} color="#64748b" />
              <Text className="ml-1 text-xs text-secondary-500">{formatMileage(item.mileage, item.mileageUnit)}</Text>
            </View>
            {item.transmission && (
              <View className="flex-row items-center">
                <Ionicons name="cog-outline" size={14} color="#64748b" />
                <Text className="ml-1 text-xs text-secondary-500">{item.transmission}</Text>
              </View>
            )}
          </View>

          {item.branch && (
            <View className="mt-1 flex-row items-center">
              <Ionicons name="location-outline" size={14} color="#64748b" />
              <Text className="ml-1 text-xs text-secondary-400">{item.branch.name}</Text>
            </View>
          )}
        </View>

        <Ionicons name="chevron-forward" size={20} color="#94a3b8" className="self-center" />
      </Pressable>
    )
  }

  const ListHeader = () => (
    <>
      {/* Search Bar */}
      <View className="bg-white px-4 pb-3">
        <View className="flex-row items-center rounded-lg bg-secondary-100 px-3 py-2">
          <Ionicons name="search" size={20} color="#64748b" />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by make, model, stock #..."
            placeholderTextColor="#94a3b8"
            className="ml-2 flex-1 text-base text-secondary-900"
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={20} color="#94a3b8" />
            </Pressable>
          )}
        </View>
      </View>

      {/* Filter Tabs */}
      <View className="flex-row border-b border-secondary-200 bg-white px-4">
        {filters.map((filter) => (
          <Pressable
            key={filter.key}
            onPress={() => setActiveFilter(filter.key)}
            className={`mr-4 border-b-2 py-3 ${activeFilter === filter.key ? 'border-primary-600' : 'border-transparent'}`}
          >
            <Text
              className={`font-medium ${activeFilter === filter.key ? 'text-primary-600' : 'text-secondary-500'}`}
            >
              {filter.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Results count */}
      {data && (
        <View className="bg-secondary-50 px-4 py-2">
          <Text className="text-sm text-secondary-500">
            {data.pagination.total} vehicle{data.pagination.total !== 1 ? 's' : ''}
          </Text>
        </View>
      )}
    </>
  )

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Inventory',
          headerShown: true,
          headerStyle: { backgroundColor: '#ffffff' },
          headerShadowVisible: false,
          headerLeft: () => (
            <Pressable onPress={() => router.back()} className="mr-2">
              <Ionicons name="chevron-back" size={28} color="#dc2626" />
            </Pressable>
          ),
        }}
      />
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['bottom']}>
        {isLoading && !data ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#dc2626" />
            <Text className="mt-4 text-secondary-500">Loading inventory...</Text>
          </View>
        ) : (
          <FlatList
            data={data?.data || []}
            renderItem={renderVehicle}
            keyExtractor={(item) => item.id}
            ListHeaderComponent={ListHeader}
            stickyHeaderIndices={[0]}
            refreshControl={
              <RefreshControl refreshing={isRefetching} onRefresh={onRefresh} tintColor="#dc2626" />
            }
            contentContainerStyle={{ flexGrow: 1 }}
            ListEmptyComponent={
              <View className="flex-1 items-center justify-center py-20">
                <Ionicons name="car-outline" size={48} color="#94a3b8" />
                <Text className="mt-4 text-lg font-medium text-secondary-500">No vehicles found</Text>
                <Text className="mt-1 text-secondary-400">Try adjusting your search or filters</Text>
              </View>
            }
          />
        )}
      </SafeAreaView>
    </>
  )
}
