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
import { useTradeIn, useApproveTradeIn, useRejectTradeIn } from '@/hooks/api/useTradeIns'
import { Avatar, Badge } from '@/components/ui'
import type { TradeInStatusType, TradeInConditionRating } from '@/types/api'

const statusConfig: Record<TradeInStatusType, { label: string; variant: 'default' | 'success' | 'warning' | 'danger' | 'info' }> = {
  PENDING: { label: 'Pending', variant: 'default' },
  APPRAISED: { label: 'Appraised', variant: 'info' },
  PENDING_APPROVAL: { label: 'Awaiting Approval', variant: 'warning' },
  APPROVED: { label: 'Approved', variant: 'success' },
  REJECTED: { label: 'Rejected', variant: 'danger' },
  COMPLETED: { label: 'Completed', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'default' },
}

const conditionLabels: Record<TradeInConditionRating, { label: string; color: string }> = {
  EXCELLENT: { label: 'Excellent', color: '#16a34a' },
  GOOD: { label: 'Good', color: '#3b82f6' },
  FAIR: { label: 'Fair', color: '#f59e0b' },
  POOR: { label: 'Poor', color: '#ef4444' },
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

function ConditionBadge({ condition, label }: { condition?: TradeInConditionRating; label: string }) {
  if (!condition) return null
  const config = conditionLabels[condition]
  return (
    <View className="mr-3 mb-2">
      <Text className="text-xs text-secondary-500 mb-1">{label}</Text>
      <View className="flex-row items-center rounded-full px-3 py-1" style={{ backgroundColor: `${config.color}20` }}>
        <Text className="font-medium text-sm" style={{ color: config.color }}>
          {config.label}
        </Text>
      </View>
    </View>
  )
}

export default function TradeInDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data: tradeIn, isLoading, refetch } = useTradeIn(id)
  const approveTradeIn = useApproveTradeIn()
  const rejectTradeIn = useRejectTradeIn()

  const handleApprove = () => {
    Alert.alert('Approve Trade-In', 'Are you sure you want to approve this trade-in?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Approve',
        onPress: () => {
          approveTradeIn.mutate(
            { id },
            {
              onSuccess: () => {
                Alert.alert('Success', 'Trade-in approved')
                refetch()
              },
              onError: () => {
                Alert.alert('Error', 'Failed to approve trade-in')
              },
            }
          )
        },
      },
    ])
  }

  const handleReject = () => {
    Alert.prompt(
      'Reject Trade-In',
      'Please provide a reason for rejection',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: (reason: string | undefined) => {
            if (!reason?.trim()) {
              Alert.alert('Error', 'Please provide a reason')
              return
            }
            rejectTradeIn.mutate(
              { id, reason: reason.trim() },
              {
                onSuccess: () => {
                  Alert.alert('Rejected', 'Trade-in has been rejected')
                  refetch()
                },
                onError: () => {
                  Alert.alert('Error', 'Failed to reject trade-in')
                },
              }
            )
          },
        },
      ],
      'plain-text'
    )
  }

  const handleViewContact = () => {
    if (tradeIn?.contactId) {
      router.push(`/contacts/${tradeIn.contactId}` as any)
    }
  }

  const handleViewDeal = () => {
    if (tradeIn?.dealId) {
      router.push(`/deals/${tradeIn.dealId}` as any)
    }
  }

  const handleCallContact = () => {
    const phone = tradeIn?.contact?.phone || tradeIn?.contact?.mobile
    if (phone) {
      Linking.openURL(`tel:${phone}`)
    }
  }

  const handleEmailContact = () => {
    if (tradeIn?.contact?.email) {
      Linking.openURL(`mailto:${tradeIn.contact.email}`)
    }
  }

  if (isLoading || !tradeIn) {
    return (
      <>
        <Stack.Screen options={{ title: 'Trade-In' }} />
        <View className="flex-1 items-center justify-center bg-white">
          <ActivityIndicator size="large" color="#16a34a" />
        </View>
      </>
    )
  }

  const status = statusConfig[tradeIn.status] || statusConfig.PENDING
  const vehicleName = `${tradeIn.year} ${tradeIn.make} ${tradeIn.model}`
  const canApproveOrReject = tradeIn.status === 'PENDING_APPROVAL' || tradeIn.status === 'APPRAISED'

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <Pressable
              onPress={() => router.push({ pathname: '/trade-ins/edit', params: { id } } as any)}
              className="mr-2"
            >
              <Ionicons name="create-outline" size={24} color="#16a34a" />
            </Pressable>
          ),
        }}
      />
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['bottom']}>
        <ScrollView className="flex-1">
          {/* Header */}
          <View className="bg-white px-4 pb-4 pt-2">
            <View className="flex-row items-center justify-between">
              <Text className="text-2xl font-bold text-secondary-900">{vehicleName}</Text>
              <Badge label={status.label} variant={status.variant} />
            </View>
            {tradeIn.variant && (
              <Text className="mt-1 text-lg text-secondary-600">{tradeIn.variant}</Text>
            )}

            {/* Valuation */}
            <View className="mt-4 flex-row items-center justify-between rounded-lg bg-secondary-50 p-3">
              <View>
                <Text className="text-xs text-secondary-500">Offered Value</Text>
                <Text className="text-xl font-bold text-success-600">
                  {formatCurrency(tradeIn.offeredValue)}
                </Text>
              </View>
              {tradeIn.acceptedValue && (
                <View>
                  <Text className="text-xs text-secondary-500 text-right">Accepted Value</Text>
                  <Text className="text-xl font-bold text-primary-600 text-right">
                    {formatCurrency(tradeIn.acceptedValue)}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Quick Actions (for pending approval) */}
          {canApproveOrReject && (
            <View className="flex-row justify-around bg-white px-4 pb-4">
              <Pressable
                onPress={handleApprove}
                disabled={approveTradeIn.isPending}
                className="items-center"
              >
                <View className="h-12 w-12 items-center justify-center rounded-full bg-success-50">
                  <Ionicons name="checkmark-circle" size={24} color="#16a34a" />
                </View>
                <Text className="mt-1 text-xs text-secondary-600">Approve</Text>
              </Pressable>
              <Pressable
                onPress={handleReject}
                disabled={rejectTradeIn.isPending}
                className="items-center"
              >
                <View className="h-12 w-12 items-center justify-center rounded-full bg-danger-50">
                  <Ionicons name="close-circle" size={24} color="#dc2626" />
                </View>
                <Text className="mt-1 text-xs text-secondary-600">Reject</Text>
              </Pressable>
            </View>
          )}

          {/* Vehicle Details */}
          <View className="mt-3 bg-white">
            <Text className="px-4 pb-2 pt-3 text-xs font-semibold uppercase text-secondary-500">
              Vehicle Details
            </Text>
            <InfoRow label="Year" value={tradeIn.year?.toString()} icon="calendar-outline" />
            <InfoRow label="Make" value={tradeIn.make} icon="car-outline" />
            <InfoRow label="Model" value={tradeIn.model} icon="car-sport-outline" />
            {tradeIn.variant && <InfoRow label="Variant" value={tradeIn.variant} icon="options-outline" />}
            <InfoRow
              label="Mileage"
              value={`${tradeIn.mileage?.toLocaleString() || '-'} ${tradeIn.mileageUnit || 'km'}`}
              icon="speedometer-outline"
            />
            {tradeIn.vin && <InfoRow label="VIN" value={tradeIn.vin} icon="barcode-outline" />}
            {tradeIn.registrationNo && (
              <InfoRow label="Registration" value={tradeIn.registrationNo} icon="document-outline" />
            )}
            {tradeIn.exteriorColor && (
              <InfoRow label="Color" value={tradeIn.exteriorColor} icon="color-palette-outline" />
            )}
          </View>

          {/* Condition */}
          {(tradeIn.exteriorCondition || tradeIn.interiorCondition || tradeIn.mechanicalCondition) && (
            <View className="mt-3 bg-white px-4 py-4">
              <Text className="mb-3 text-xs font-semibold uppercase text-secondary-500">Condition</Text>
              <View className="flex-row flex-wrap">
                <ConditionBadge condition={tradeIn.exteriorCondition} label="Exterior" />
                <ConditionBadge condition={tradeIn.interiorCondition} label="Interior" />
                <ConditionBadge condition={tradeIn.mechanicalCondition} label="Mechanical" />
                <ConditionBadge condition={tradeIn.overallCondition} label="Overall" />
              </View>
              {tradeIn.hasDamage && tradeIn.damageDescription && (
                <View className="mt-3 rounded-lg bg-danger-50 p-3">
                  <Text className="text-xs font-semibold text-danger-700">Damage Notes</Text>
                  <Text className="mt-1 text-sm text-danger-700">{tradeIn.damageDescription}</Text>
                </View>
              )}
            </View>
          )}

          {/* Contact */}
          {tradeIn.contact && (
            <View className="mt-3">
              <Text className="px-4 pb-2 text-xs font-semibold uppercase text-secondary-500">
                Contact
              </Text>
              <Pressable
                onPress={handleViewContact}
                className="flex-row items-center bg-white px-4 py-3 active:bg-secondary-50"
              >
                <Avatar
                  name={`${tradeIn.contact.firstName} ${tradeIn.contact.lastName}`}
                  size="md"
                  className="mr-3"
                />
                <View className="flex-1">
                  <Text className="font-semibold text-secondary-900">
                    {tradeIn.contact.firstName} {tradeIn.contact.lastName}
                  </Text>
                  {tradeIn.contact.email && (
                    <Text className="text-sm text-secondary-500">{tradeIn.contact.email}</Text>
                  )}
                </View>
                <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
              </Pressable>
              {/* Contact Quick Actions */}
              <View className="flex-row bg-white px-4 pb-3 pt-1">
                {(tradeIn.contact.phone || tradeIn.contact.mobile) && (
                  <Pressable
                    onPress={handleCallContact}
                    className="mr-2 flex-row items-center rounded-full bg-success-50 px-4 py-2"
                  >
                    <Ionicons name="call" size={16} color="#16a34a" />
                    <Text className="ml-2 text-sm font-medium text-success-600">Call</Text>
                  </Pressable>
                )}
                {tradeIn.contact.email && (
                  <Pressable
                    onPress={handleEmailContact}
                    className="flex-row items-center rounded-full bg-warning-50 px-4 py-2"
                  >
                    <Ionicons name="mail" size={16} color="#d97706" />
                    <Text className="ml-2 text-sm font-medium text-warning-600">Email</Text>
                  </Pressable>
                )}
              </View>
            </View>
          )}

          {/* Linked Deal */}
          {tradeIn.deal && (
            <View className="mt-3">
              <Text className="px-4 pb-2 text-xs font-semibold uppercase text-secondary-500">
                Linked Deal
              </Text>
              <Pressable
                onPress={handleViewDeal}
                className="flex-row items-center bg-white px-4 py-3 active:bg-secondary-50"
              >
                <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-primary-50">
                  <Ionicons name="cash" size={20} color="#dc2626" />
                </View>
                <View className="flex-1">
                  <Text className="font-semibold text-secondary-900">{tradeIn.deal.name}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
              </Pressable>
            </View>
          )}

          {/* Notes */}
          {tradeIn.notes && (
            <View className="mt-3 bg-white px-4 py-3">
              <Text className="mb-2 text-xs font-semibold uppercase text-secondary-500">Notes</Text>
              <Text className="text-secondary-700">{tradeIn.notes}</Text>
            </View>
          )}

          {/* Metadata */}
          <View className="mt-3 bg-white">
            <Text className="px-4 pb-2 pt-3 text-xs font-semibold uppercase text-secondary-500">
              Details
            </Text>
            <InfoRow label="Created" value={formatDate(tradeIn.createdAt)} icon="time-outline" />
            <InfoRow label="Last Updated" value={formatDate(tradeIn.updatedAt)} icon="refresh-outline" />
            {tradeIn.branch && (
              <InfoRow label="Branch" value={tradeIn.branch.name} icon="business-outline" />
            )}
          </View>

          {/* Bottom spacing */}
          <View className="h-6" />
        </ScrollView>
      </SafeAreaView>
    </>
  )
}
