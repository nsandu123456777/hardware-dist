import { View, Text, FlatList, Pressable, RefreshControl, TextInput, ActivityIndicator } from 'react-native'
import { useState, useCallback, useMemo } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { Avatar, LeadScoreBadge, Badge } from '@/components/ui'
import { useContacts, type ContactListParams } from '@/hooks/api/useContacts'
import type { Contact } from '@/types/api'

type FilterType = 'all' | 'leads' | 'hot' | 'customers'

const statusConfig: Record<string, { label: string; variant: 'default' | 'success' | 'info' | 'warning' }> = {
  lead: { label: 'Lead', variant: 'info' },
  qualified: { label: 'Qualified', variant: 'warning' },
  opportunity: { label: 'Opportunity', variant: 'warning' },
  customer: { label: 'Customer', variant: 'success' },
  churned: { label: 'Churned', variant: 'default' },
}

function formatTimeAgo(dateString: string | undefined): string {
  if (!dateString) return '-'
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return `${Math.floor(diffDays / 7)}w ago`
}

export default function ContactsScreen() {
  const [searchQuery, setSearchQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState<FilterType>('all')
  const [refreshKey, setRefreshKey] = useState(0)

  const params: ContactListParams = useMemo(() => {
    const p: ContactListParams = {
      search: searchQuery || undefined,
      limit: 50,
    }

    switch (activeFilter) {
      case 'leads':
        p.status = 'lead'
        break
      case 'hot':
        p.minLeadScore = 80
        break
      case 'customers':
        p.status = 'customer'
        break
    }

    return p
  }, [searchQuery, activeFilter, refreshKey])

  const { data, isLoading, isRefetching, refetch } = useContacts(params)

  const onRefresh = useCallback(async () => {
    setRefreshKey((k) => k + 1)
    await refetch()
  }, [refetch])

  const filters: { key: FilterType; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'leads', label: 'Leads' },
    { key: 'hot', label: 'Hot' },
    { key: 'customers', label: 'Customers' },
  ]

  const renderContact = ({ item }: { item: Contact }) => {
    const status = statusConfig[item.lifecycleStage] || statusConfig.lead

    return (
      <Pressable
        onPress={() => router.push(`/contacts/${item.id}` as any)}
        className="flex-row items-center border-b border-secondary-100 bg-white px-4 py-4 active:bg-secondary-50"
      >
        <Avatar name={`${item.firstName} ${item.lastName}`} size="md" className="mr-3" />
        <View className="flex-1">
          <View className="flex-row items-center justify-between">
            <Text className="font-semibold text-secondary-900">
              {item.firstName} {item.lastName}
            </Text>
            {item.leadScore !== undefined && <LeadScoreBadge score={item.leadScore} size="sm" />}
          </View>
          <Text className="text-sm text-secondary-500">{item.email || item.phone || item.mobile}</Text>
          <View className="mt-1 flex-row items-center">
            <Badge label={status.label} variant={status.variant} size="sm" />
            <Text className="ml-2 text-xs text-secondary-400">Last: {formatTimeAgo(item.lastActivityAt)}</Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={20} color="#94a3b8" className="ml-2" />
      </Pressable>
    )
  }

  return (
    <SafeAreaView className="flex-1 bg-secondary-50" edges={['top']}>
      {/* Header */}
      <View className="flex-row items-center justify-between bg-white px-4 py-4">
        <Text className="text-2xl font-bold text-secondary-900">Contacts</Text>
        <Pressable
          onPress={() => router.push('/contacts/create' as any)}
          className="h-10 w-10 items-center justify-center rounded-full bg-primary-600"
        >
          <Ionicons name="add" size={24} color="#ffffff" />
        </Pressable>
      </View>

      {/* Search Bar */}
      <View className="bg-white px-4 pb-3">
        <View className="flex-row items-center rounded-lg bg-secondary-100 px-3 py-2">
          <Ionicons name="search" size={20} color="#64748b" />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search contacts..."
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
            className={`mr-4 border-b-2 py-3 ${
              activeFilter === filter.key ? 'border-primary-600' : 'border-transparent'
            }`}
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
            {data.pagination.total} contact{data.pagination.total !== 1 ? 's' : ''}
          </Text>
        </View>
      )}

      {/* Contact List */}
      {isLoading && !data ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#dc2626" />
          <Text className="mt-4 text-secondary-500">Loading contacts...</Text>
        </View>
      ) : (
        <FlatList
          data={data?.data || []}
          renderItem={renderContact}
          keyExtractor={(item) => item.id}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={onRefresh} tintColor="#dc2626" />}
          contentContainerStyle={{ flexGrow: 1 }}
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center py-20">
              <Ionicons name="people-outline" size={48} color="#94a3b8" />
              <Text className="mt-4 text-lg font-medium text-secondary-500">No contacts found</Text>
              <Text className="mt-1 text-secondary-400">Try adjusting your search or filters</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  )
}
