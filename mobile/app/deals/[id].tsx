import {
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Alert,
  Linking,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useDeal, useMoveDealStage, useMarkDealOutcome } from '@/hooks/api/useDeals'
import { Avatar, Badge, Button } from '@/components/ui'
import type { PipelineStage } from '@/types/api'

function formatCurrency(amount?: number, currency = 'ZAR'): string {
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

function formatTimeAgo(dateString?: string): string {
  if (!dateString) return '-'
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  if (diffDays < 7) return `${diffDays} days ago`
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`
  return formatDate(dateString)
}

interface InfoRowProps {
  label: string
  value?: string | React.ReactNode
  icon?: keyof typeof Ionicons.glyphMap
}

function InfoRow({ label, value, icon }: InfoRowProps) {
  if (!value) return null

  return (
    <View className="flex-row items-center border-b border-secondary-100 px-4 py-3">
      {icon && (
        <View className="mr-3 h-8 w-8 items-center justify-center rounded-full bg-secondary-100">
          <Ionicons name={icon} size={18} color="#64748b" />
        </View>
      )}
      <View className="flex-1">
        <Text className="text-xs text-secondary-500">{label}</Text>
        {typeof value === 'string' ? (
          <Text className="text-base text-secondary-900">{value}</Text>
        ) : (
          value
        )}
      </View>
    </View>
  )
}

export default function DealDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data: deal, isLoading, refetch } = useDeal(id)
  const moveDealStage = useMoveDealStage()
  const markDealOutcome = useMarkDealOutcome()

  const handleMoveStage = () => {
    if (!deal?.pipeline?.stages) return

    const stageOptions = deal.pipeline.stages.map((stage: PipelineStage) => ({
      text: stage.name,
      onPress: () => {
        moveDealStage.mutate(
          { id: deal.id, stageId: stage.id },
          {
            onSuccess: () => {
              Alert.alert('Success', `Deal moved to ${stage.name}`)
              refetch()
            },
            onError: () => {
              Alert.alert('Error', 'Failed to move deal')
            },
          }
        )
      },
    }))

    Alert.alert('Move to Stage', 'Select the new stage', [
      ...stageOptions,
      { text: 'Cancel', style: 'cancel' },
    ])
  }

  const handleMarkWon = () => {
    Alert.alert('Mark as Won', 'Are you sure you want to mark this deal as won?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Mark Won',
        onPress: () => {
          markDealOutcome.mutate(
            { id: deal!.id, outcome: 'won' },
            {
              onSuccess: () => {
                Alert.alert('Success', 'Deal marked as won!')
                refetch()
              },
              onError: () => {
                Alert.alert('Error', 'Failed to mark deal as won')
              },
            }
          )
        },
      },
    ])
  }

  const handleMarkLost = () => {
    Alert.alert('Mark as Lost', 'Are you sure you want to mark this deal as lost?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Mark Lost',
        style: 'destructive',
        onPress: () => {
          markDealOutcome.mutate(
            { id: deal!.id, outcome: 'lost' },
            {
              onSuccess: () => {
                Alert.alert('Deal Lost', 'Deal has been marked as lost')
                router.back()
              },
              onError: () => {
                Alert.alert('Error', 'Failed to mark deal as lost')
              },
            }
          )
        },
      },
    ])
  }

  const handleViewContact = () => {
    if (deal?.contactId) {
      router.push(`/contacts/${deal.contactId}` as any)
    }
  }

  const handleViewVehicle = () => {
    if (deal?.vehicleId) {
      router.push(`/vehicles/${deal.vehicleId}` as any)
    }
  }

  const handleCreateQuote = () => {
    router.push(`/deals/${id}/create-quote` as any)
  }

  const handleCallContact = () => {
    const phone = deal?.contact?.phone || deal?.contact?.mobile
    if (phone) {
      Linking.openURL(`tel:${phone}`)
    } else {
      Alert.alert('No Phone', 'This contact has no phone number')
    }
  }

  const handleEmailContact = () => {
    if (deal?.contact?.email) {
      Linking.openURL(`mailto:${deal.contact.email}`)
    } else {
      Alert.alert('No Email', 'This contact has no email address')
    }
  }

  if (isLoading || !deal) {
    return (
      <>
        <Stack.Screen options={{ title: 'Deal' }} />
        <View className="flex-1 items-center justify-center bg-white">
          <ActivityIndicator size="large" color="#dc2626" />
        </View>
      </>
    )
  }

  const contactName = deal.contact
    ? `${deal.contact.firstName} ${deal.contact.lastName}`
    : 'Unknown Contact'

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <Pressable
              onPress={() => router.push({ pathname: '/deals/edit', params: { id } })}
              className="mr-2"
            >
              <Ionicons name="create-outline" size={24} color="#dc2626" />
            </Pressable>
          ),
        }}
      />
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['bottom']}>
        <ScrollView className="flex-1">
          {/* Header */}
          <View className="bg-white px-4 pb-4 pt-2">
            <Text className="text-2xl font-bold text-secondary-900">{deal.name}</Text>
            <Text className="mt-1 text-3xl font-bold text-primary-600">
              {formatCurrency(deal.amount)}
            </Text>

            {/* Stage Badge */}
            {deal.stage && (
              <View className="mt-3 flex-row items-center">
                <View
                  className="mr-2 h-3 w-3 rounded-full"
                  style={{ backgroundColor: deal.stage.color || '#94a3b8' }}
                />
                <Text className="text-lg font-semibold text-secondary-700">{deal.stage.name}</Text>
                {deal.probability !== undefined && deal.probability !== null && (
                  <Badge label={`${deal.probability}%`} variant="default" className="ml-2" />
                )}
              </View>
            )}
          </View>

          {/* Quick Actions */}
          <View className="flex-row justify-around bg-white px-4 pb-4">
            <Pressable onPress={handleMoveStage} className="items-center">
              <View className="h-12 w-12 items-center justify-center rounded-full bg-primary-50">
                <Ionicons name="arrow-forward" size={24} color="#dc2626" />
              </View>
              <Text className="mt-1 text-xs text-secondary-600">Move Stage</Text>
            </Pressable>
            <Pressable onPress={handleMarkWon} className="items-center">
              <View className="h-12 w-12 items-center justify-center rounded-full bg-success-50">
                <Ionicons name="trophy" size={24} color="#16a34a" />
              </View>
              <Text className="mt-1 text-xs text-secondary-600">Mark Won</Text>
            </Pressable>
            <Pressable onPress={handleMarkLost} className="items-center">
              <View className="h-12 w-12 items-center justify-center rounded-full bg-danger-50">
                <Ionicons name="close-circle" size={24} color="#dc2626" />
              </View>
              <Text className="mt-1 text-xs text-secondary-600">Mark Lost</Text>
            </Pressable>
            <Pressable onPress={handleCreateQuote} className="items-center">
              <View className="h-12 w-12 items-center justify-center rounded-full bg-warning-50">
                <Ionicons name="document-text" size={24} color="#d97706" />
              </View>
              <Text className="mt-1 text-xs text-secondary-600">Quote</Text>
            </Pressable>
          </View>

          {/* Contact */}
          <View className="mt-3">
            <Text className="px-4 pb-2 text-xs font-semibold uppercase text-secondary-500">
              Contact
            </Text>
            <Pressable
              onPress={handleViewContact}
              className="flex-row items-center bg-white px-4 py-3 active:bg-secondary-50"
            >
              <Avatar name={contactName} size="md" className="mr-3" />
              <View className="flex-1">
                <Text className="font-semibold text-secondary-900">{contactName}</Text>
                {deal.contact?.email && (
                  <Text className="text-sm text-secondary-500">{deal.contact.email}</Text>
                )}
              </View>
              <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
            </Pressable>
            {/* Contact Quick Actions */}
            {deal.contact && (
              <View className="flex-row bg-white px-4 pb-3 pt-1">
                {(deal.contact.phone || deal.contact.mobile) && (
                  <Pressable
                    onPress={handleCallContact}
                    className="mr-2 flex-row items-center rounded-full bg-primary-50 px-4 py-2"
                  >
                    <Ionicons name="call" size={16} color="#dc2626" />
                    <Text className="ml-2 text-sm font-medium text-primary-600">Call</Text>
                  </Pressable>
                )}
                {deal.contact.email && (
                  <Pressable
                    onPress={handleEmailContact}
                    className="flex-row items-center rounded-full bg-warning-50 px-4 py-2"
                  >
                    <Ionicons name="mail" size={16} color="#d97706" />
                    <Text className="ml-2 text-sm font-medium text-warning-600">Email</Text>
                  </Pressable>
                )}
              </View>
            )}
          </View>

          {/* Vehicle */}
          {deal.vehicle && (
            <View className="mt-3">
              <Text className="px-4 pb-2 text-xs font-semibold uppercase text-secondary-500">
                Vehicle
              </Text>
              <Pressable
                onPress={handleViewVehicle}
                className="flex-row items-center bg-white px-4 py-3 active:bg-secondary-50"
              >
                <View className="mr-3 h-12 w-12 items-center justify-center rounded-lg bg-primary-50">
                  <Ionicons name="car-sport" size={24} color="#dc2626" />
                </View>
                <View className="flex-1">
                  <Text className="font-semibold text-secondary-900">
                    {deal.vehicle.year} {deal.vehicle.make} {deal.vehicle.model}
                  </Text>
                  {deal.vehicle.variant && (
                    <Text className="text-sm text-secondary-500">{deal.vehicle.variant}</Text>
                  )}
                  <Text className="text-sm font-medium text-primary-600">
                    {formatCurrency(deal.vehicle.price)}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
              </Pressable>
            </View>
          )}

          {/* Trade-In */}
          {deal.tradeIn && (
            <View className="mt-3">
              <Text className="px-4 pb-2 text-xs font-semibold uppercase text-secondary-500">
                Trade-In
              </Text>
              <View className="flex-row items-center bg-white px-4 py-3">
                <View className="mr-3 h-12 w-12 items-center justify-center rounded-lg bg-success-50">
                  <Ionicons name="swap-horizontal" size={24} color="#16a34a" />
                </View>
                <View className="flex-1">
                  <Text className="font-semibold text-secondary-900">
                    {deal.tradeIn.year} {deal.tradeIn.make} {deal.tradeIn.model}
                  </Text>
                  {deal.tradeIn.offeredValue && (
                    <Text className="text-sm font-medium text-success-600">
                      Est. {formatCurrency(deal.tradeIn.offeredValue)}
                    </Text>
                  )}
                </View>
              </View>
            </View>
          )}

          {/* Deal Details */}
          <View className="mt-3 bg-white">
            <Text className="px-4 pb-2 pt-3 text-xs font-semibold uppercase text-secondary-500">
              Deal Details
            </Text>
            <InfoRow
              label="Expected Close Date"
              value={formatDate(deal.expectedCloseDate)}
              icon="calendar-outline"
            />
            <InfoRow label="Created" value={formatTimeAgo(deal.createdAt)} icon="time-outline" />
            <InfoRow
              label="Last Updated"
              value={formatTimeAgo(deal.updatedAt)}
              icon="refresh-outline"
            />
            {deal.assignedTo && (
              <InfoRow
                label="Assigned To"
                value={`${deal.assignedTo.firstName} ${deal.assignedTo.lastName}`}
                icon="person-outline"
              />
            )}
          </View>

          {/* Pipeline Info */}
          {deal.pipeline && (
            <View className="mt-3 bg-white px-4 py-3">
              <Text className="mb-2 text-xs font-semibold uppercase text-secondary-500">
                Pipeline Progress
              </Text>
              <View className="flex-row items-center">
                {deal.pipeline.stages?.map((stage: PipelineStage, index: number) => {
                  const isCurrentOrPast =
                    deal.stage && stage.order <= deal.stage.order
                  const isCurrent = deal.stage?.id === stage.id

                  return (
                    <View key={stage.id} className="flex-1 flex-row items-center">
                      <View
                        className={`h-3 w-3 rounded-full ${
                          isCurrentOrPast ? '' : 'bg-secondary-200'
                        }`}
                        style={{
                          backgroundColor: isCurrentOrPast
                            ? stage.color || '#dc2626'
                            : undefined,
                        }}
                      />
                      {index < (deal.pipeline?.stages?.length || 0) - 1 && (
                        <View
                          className={`h-0.5 flex-1 ${
                            isCurrentOrPast && !isCurrent
                              ? 'bg-primary-400'
                              : 'bg-secondary-200'
                          }`}
                        />
                      )}
                    </View>
                  )
                })}
              </View>
              <View className="mt-2 flex-row">
                {deal.pipeline.stages?.map((stage: PipelineStage) => (
                  <Text
                    key={stage.id}
                    className={`flex-1 text-center text-xs ${
                      deal.stage?.id === stage.id
                        ? 'font-semibold text-primary-600'
                        : 'text-secondary-400'
                    }`}
                    numberOfLines={1}
                  >
                    {stage.name}
                  </Text>
                ))}
              </View>
            </View>
          )}

          {/* Bottom spacing */}
          <View className="h-6" />
        </ScrollView>
      </SafeAreaView>
    </>
  )
}
