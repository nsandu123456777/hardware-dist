import { View, Text, ScrollView, Pressable, RefreshControl, ActivityIndicator } from 'react-native'
import { useState, useCallback, useRef, useMemo } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useDealsKanban, usePipelines } from '@/hooks/api/useDeals'
import { Card, CardContent, Avatar } from '@/components/ui'
import type { Deal, PipelineStage } from '@/types/api'

interface KanbanStage extends PipelineStage {
  deals: Deal[]
  totalValue: number
  dealCount: number
}

function formatCurrency(amount: number): string {
  return `R${(amount / 1000).toFixed(0)}K`
}

function formatFullCurrency(amount: number): string {
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency: 'ZAR',
    minimumFractionDigits: 0,
  }).format(amount)
}

function formatDate(dateString?: string): string {
  if (!dateString) return '-'
  return new Date(dateString).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

export default function DealsScreen() {
  const [activeStageIndex, setActiveStageIndex] = useState(0)
  const scrollRef = useRef<ScrollView>(null)

  const { data: kanban, isLoading, isRefetching, refetch } = useDealsKanban()

  const onRefresh = useCallback(async () => {
    await refetch()
  }, [refetch])

  const stages = kanban?.stages || []
  const activeStage = stages[activeStageIndex]
  const stageDeals = activeStage?.deals || []
  const stageTotal = activeStage?.totalValue || 0

  const handlePrevStage = () => {
    if (activeStageIndex > 0) {
      setActiveStageIndex(activeStageIndex - 1)
    }
  }

  const handleNextStage = () => {
    if (activeStageIndex < stages.length - 1) {
      setActiveStageIndex(activeStageIndex + 1)
    }
  }

  const handleDealPress = (deal: Deal) => {
    router.push(`/deals/${deal.id}` as any)
  }

  const handleCreateDeal = () => {
    router.push('/deals/create' as any)
  }

  if (isLoading && !kanban) {
    return (
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['top']}>
        <View className="flex-row items-center justify-between bg-white px-4 py-4">
          <Text className="text-2xl font-bold text-secondary-900">Deals</Text>
        </View>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#dc2626" />
          <Text className="mt-4 text-secondary-500">Loading deals...</Text>
        </View>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView className="flex-1 bg-secondary-50" edges={['top']}>
      {/* Header */}
      <View className="flex-row items-center justify-between bg-white px-4 py-4">
        <Text className="text-2xl font-bold text-secondary-900">Deals</Text>
        <Pressable
          onPress={handleCreateDeal}
          className="h-10 w-10 items-center justify-center rounded-full bg-primary-600"
        >
          <Ionicons name="add" size={24} color="#ffffff" />
        </Pressable>
      </View>

      {/* Stage Selector */}
      {stages.length > 0 && activeStage && (
        <View className="bg-white px-4 pb-4">
          <View className="flex-row items-center justify-between">
            <Pressable
              onPress={handlePrevStage}
              disabled={activeStageIndex === 0}
              className={`h-10 w-10 items-center justify-center rounded-full ${
                activeStageIndex === 0 ? 'opacity-30' : ''
              }`}
            >
              <Ionicons name="chevron-back" size={24} color="#475569" />
            </Pressable>

            <View className="flex-1 items-center">
              <View
                className="mb-1 h-2 w-2 rounded-full"
                style={{ backgroundColor: activeStage.color || '#94a3b8' }}
              />
              <Text className="text-lg font-semibold text-secondary-900">{activeStage.name}</Text>
              <Text className="text-sm text-secondary-500">
                {activeStage.dealCount || stageDeals.length} deal{(activeStage.dealCount || stageDeals.length) !== 1 ? 's' : ''} · {formatFullCurrency(stageTotal)}
              </Text>
            </View>

            <Pressable
              onPress={handleNextStage}
              disabled={activeStageIndex === stages.length - 1}
              className={`h-10 w-10 items-center justify-center rounded-full ${
                activeStageIndex === stages.length - 1 ? 'opacity-30' : ''
              }`}
            >
              <Ionicons name="chevron-forward" size={24} color="#475569" />
            </Pressable>
          </View>

          {/* Stage Progress Dots */}
          <View className="mt-3 flex-row justify-center">
            {stages.map((stage: KanbanStage, index: number) => (
              <Pressable
                key={stage.id}
                onPress={() => setActiveStageIndex(index)}
                className="mx-1"
              >
                <View
                  className={`h-2 rounded-full ${index === activeStageIndex ? 'w-6' : 'w-2'}`}
                  style={{
                    backgroundColor: index === activeStageIndex ? (stage.color || '#94a3b8') : '#cbd5e1',
                  }}
                />
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {/* Deals List */}
      <ScrollView
        ref={scrollRef}
        className="flex-1 px-4 pt-4"
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={onRefresh} tintColor="#dc2626" />}
        contentContainerStyle={{ paddingBottom: 20 }}
      >
        {stageDeals.length === 0 ? (
          <View className="items-center py-20">
            <Ionicons name="cash-outline" size={48} color="#94a3b8" />
            <Text className="mt-4 text-lg font-medium text-secondary-500">No deals in this stage</Text>
            <Text className="mt-1 text-secondary-400">Deals will appear here when added</Text>
          </View>
        ) : (
          stageDeals.map((deal: Deal) => {
            const contactName = deal.contact
              ? `${deal.contact.firstName} ${deal.contact.lastName}`
              : 'Unknown Contact'

            return (
              <Card key={deal.id} className="mb-3" onPress={() => handleDealPress(deal)}>
                <CardContent>
                  <View className="flex-row items-start justify-between">
                    <View className="flex-1">
                      <Text className="text-lg font-semibold text-secondary-900">{deal.name}</Text>
                      <View className="mt-1 flex-row items-center">
                        <Avatar name={contactName} size="xs" className="mr-2" />
                        <Text className="text-sm text-secondary-500">{contactName}</Text>
                      </View>
                    </View>
                    <Text className="text-lg font-bold text-primary-600">{formatCurrency(deal.amount)}</Text>
                  </View>

                  <View className="mt-3 flex-row items-center justify-between">
                    <View className="flex-row items-center">
                      {deal.probability !== undefined && deal.probability !== null && (
                        <View className="mr-2 flex-row items-center rounded-full bg-secondary-100 px-2 py-1">
                          <Text className="text-sm font-medium text-secondary-600">{deal.probability}%</Text>
                        </View>
                      )}
                      {deal.expectedCloseDate && (
                        <Text className="text-xs text-secondary-400">
                          Closes {formatDate(deal.expectedCloseDate)}
                        </Text>
                      )}
                    </View>
                    <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
                  </View>

                  {/* Vehicle indicator */}
                  {deal.vehicle && (
                    <View className="mt-2 flex-row items-center rounded bg-primary-50 px-2 py-1">
                      <Ionicons name="car-sport" size={14} color="#dc2626" />
                      <Text className="ml-1 text-xs font-medium text-primary-700">
                        {deal.vehicle.year} {deal.vehicle.make} {deal.vehicle.model}
                      </Text>
                    </View>
                  )}
                </CardContent>
              </Card>
            )
          })
        )}
      </ScrollView>
    </SafeAreaView>
  )
}
