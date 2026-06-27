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
import {
  useTestDrive,
  useCompleteTestDrive,
  useMarkNoShow,
  useCancelTestDrive,
} from '@/hooks/api/useTestDrives'
import { Avatar, Badge } from '@/components/ui'
import type { TestDriveStatus } from '@/types/api'

const statusConfig: Record<TestDriveStatus, { label: string; variant: 'default' | 'success' | 'warning' | 'danger' | 'info' }> = {
  SCHEDULED: { label: 'Scheduled', variant: 'info' },
  COMPLETED: { label: 'Completed', variant: 'success' },
  NO_SHOW: { label: 'No Show', variant: 'warning' },
  CANCELLED: { label: 'Cancelled', variant: 'danger' },
  RESCHEDULED: { label: 'Rescheduled', variant: 'info' },
}

function formatDateTime(dateString?: string): string {
  if (!dateString) return '-'
  return new Date(dateString).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatTime(dateString?: string): string {
  if (!dateString) return '-'
  return new Date(dateString).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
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

export default function TestDriveDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data: testDrive, isLoading, refetch } = useTestDrive(id)
  const completeTestDrive = useCompleteTestDrive()
  const markNoShow = useMarkNoShow()
  const cancelTestDrive = useCancelTestDrive()

  const handleComplete = () => {
    Alert.alert('Complete Test Drive', 'Would you like to create a deal for this test drive?', [
      {
        text: 'Just Complete',
        onPress: () => {
          completeTestDrive.mutate(
            { id, data: { createDeal: false } },
            {
              onSuccess: () => {
                Alert.alert('Success', 'Test drive marked as completed')
                refetch()
              },
              onError: () => {
                Alert.alert('Error', 'Failed to complete test drive')
              },
            }
          )
        },
      },
      {
        text: 'Complete & Create Deal',
        onPress: () => {
          completeTestDrive.mutate(
            { id, data: { createDeal: true } },
            {
              onSuccess: () => {
                Alert.alert('Success', 'Test drive completed and deal created')
                refetch()
              },
              onError: () => {
                Alert.alert('Error', 'Failed to complete test drive')
              },
            }
          )
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ])
  }

  const handleNoShow = () => {
    Alert.alert('Mark as No Show', 'Are you sure the customer did not show up?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Confirm No Show',
        onPress: () => {
          markNoShow.mutate(id, {
            onSuccess: () => {
              Alert.alert('Success', 'Test drive marked as no show')
              refetch()
            },
            onError: () => {
              Alert.alert('Error', 'Failed to mark as no show')
            },
          })
        },
      },
    ])
  }

  const handleCancel = () => {
    Alert.prompt(
      'Cancel Test Drive',
      'Please provide a reason for cancellation',
      [
        { text: 'Back', style: 'cancel' },
        {
          text: 'Cancel Test Drive',
          style: 'destructive',
          onPress: (reason: string | undefined) => {
            if (!reason?.trim()) {
              Alert.alert('Error', 'Please provide a reason')
              return
            }
            cancelTestDrive.mutate(
              { id, data: { reason: reason.trim() } },
              {
                onSuccess: () => {
                  Alert.alert('Success', 'Test drive cancelled')
                  refetch()
                },
                onError: () => {
                  Alert.alert('Error', 'Failed to cancel test drive')
                },
              }
            )
          },
        },
      ],
      'plain-text'
    )
  }

  const handleCall = () => {
    if (testDrive?.guestPhone) {
      Linking.openURL(`tel:${testDrive.guestPhone}`)
    }
  }

  const handleEmail = () => {
    if (testDrive?.guestEmail) {
      Linking.openURL(`mailto:${testDrive.guestEmail}`)
    }
  }

  const handleViewContact = () => {
    if (testDrive?.contactId) {
      router.push(`/contacts/${testDrive.contactId}` as any)
    }
  }

  const handleViewVehicle = () => {
    if (testDrive?.vehicleId) {
      router.push(`/vehicles/${testDrive.vehicleId}` as any)
    }
  }

  if (isLoading || !testDrive) {
    return (
      <>
        <Stack.Screen options={{ title: 'Test Drive' }} />
        <View className="flex-1 items-center justify-center bg-white">
          <ActivityIndicator size="large" color="#dc2626" />
        </View>
      </>
    )
  }

  const status = statusConfig[testDrive.status] || statusConfig.SCHEDULED
  const vehicleName = testDrive.vehicle
    ? `${testDrive.vehicle.year} ${testDrive.vehicle.make} ${testDrive.vehicle.model}`
    : 'Unknown Vehicle'
  const isScheduled = testDrive.status === 'SCHEDULED'

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
        }}
      />
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['bottom']}>
        <ScrollView className="flex-1">
          {/* Header */}
          <View className="bg-white px-4 pb-4 pt-2">
            <View className="flex-row items-center justify-between">
              <Text className="text-2xl font-bold text-secondary-900">{testDrive.guestName}</Text>
              <Badge label={status.label} variant={status.variant} />
            </View>
            <Text className="mt-1 text-lg text-secondary-600">{vehicleName}</Text>
          </View>

          {/* Quick Actions (only for scheduled) */}
          {isScheduled && (
            <View className="flex-row justify-around bg-white px-4 pb-4">
              <Pressable
                onPress={handleComplete}
                disabled={completeTestDrive.isPending}
                className="items-center"
              >
                <View className="h-12 w-12 items-center justify-center rounded-full bg-success-50">
                  <Ionicons name="checkmark-circle" size={24} color="#16a34a" />
                </View>
                <Text className="mt-1 text-xs text-secondary-600">Complete</Text>
              </Pressable>
              <Pressable
                onPress={handleNoShow}
                disabled={markNoShow.isPending}
                className="items-center"
              >
                <View className="h-12 w-12 items-center justify-center rounded-full bg-warning-50">
                  <Ionicons name="person-remove" size={24} color="#f97316" />
                </View>
                <Text className="mt-1 text-xs text-secondary-600">No Show</Text>
              </Pressable>
              <Pressable
                onPress={handleCancel}
                disabled={cancelTestDrive.isPending}
                className="items-center"
              >
                <View className="h-12 w-12 items-center justify-center rounded-full bg-danger-50">
                  <Ionicons name="close-circle" size={24} color="#dc2626" />
                </View>
                <Text className="mt-1 text-xs text-secondary-600">Cancel</Text>
              </Pressable>
              {testDrive.guestPhone && (
                <Pressable onPress={handleCall} className="items-center">
                  <View className="h-12 w-12 items-center justify-center rounded-full bg-primary-50">
                    <Ionicons name="call" size={24} color="#dc2626" />
                  </View>
                  <Text className="mt-1 text-xs text-secondary-600">Call</Text>
                </Pressable>
              )}
              {testDrive.guestEmail && (
                <Pressable onPress={handleEmail} className="items-center">
                  <View className="h-12 w-12 items-center justify-center rounded-full bg-warning-50">
                    <Ionicons name="mail" size={24} color="#d97706" />
                  </View>
                  <Text className="mt-1 text-xs text-secondary-600">Email</Text>
                </Pressable>
              )}
            </View>
          )}

          {/* Scheduled Time */}
          <View className="mt-3 bg-white">
            <Text className="px-4 pb-2 pt-3 text-xs font-semibold uppercase text-secondary-500">
              Appointment
            </Text>
            <InfoRow
              label="Start Time"
              value={formatDateTime(testDrive.startTime)}
              icon="calendar-outline"
            />
            <InfoRow
              label="Duration"
              value={`${testDrive.duration} minutes`}
              icon="time-outline"
            />
            {testDrive.branch && (
              <InfoRow label="Branch" value={testDrive.branch.name} icon="business-outline" />
            )}
          </View>

          {/* Guest Info */}
          <View className="mt-3 bg-white">
            <Text className="px-4 pb-2 pt-3 text-xs font-semibold uppercase text-secondary-500">
              Guest Information
            </Text>
            <InfoRow label="Name" value={testDrive.guestName} icon="person-outline" />
            <InfoRow label="Email" value={testDrive.guestEmail} icon="mail-outline" />
            {testDrive.guestPhone && (
              <InfoRow label="Phone" value={testDrive.guestPhone} icon="call-outline" />
            )}
            {testDrive.guestNotes && (
              <InfoRow label="Guest Notes" value={testDrive.guestNotes} icon="document-text-outline" />
            )}
          </View>

          {/* Vehicle */}
          {testDrive.vehicle && (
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
                  <Text className="font-semibold text-secondary-900">{vehicleName}</Text>
                  {testDrive.vehicle.variant && (
                    <Text className="text-sm text-secondary-500">{testDrive.vehicle.variant}</Text>
                  )}
                  {testDrive.vehicle.stockNumber && (
                    <Text className="text-sm text-secondary-400">
                      Stock: {testDrive.vehicle.stockNumber}
                    </Text>
                  )}
                </View>
                <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
              </Pressable>
            </View>
          )}

          {/* Contact (if linked) */}
          {testDrive.contact && (
            <View className="mt-3">
              <Text className="px-4 pb-2 text-xs font-semibold uppercase text-secondary-500">
                Linked Contact
              </Text>
              <Pressable
                onPress={handleViewContact}
                className="flex-row items-center bg-white px-4 py-3 active:bg-secondary-50"
              >
                <Avatar
                  name={`${testDrive.contact.firstName} ${testDrive.contact.lastName}`}
                  size="md"
                  className="mr-3"
                />
                <View className="flex-1">
                  <Text className="font-semibold text-secondary-900">
                    {testDrive.contact.firstName} {testDrive.contact.lastName}
                  </Text>
                  {testDrive.contact.email && (
                    <Text className="text-sm text-secondary-500">{testDrive.contact.email}</Text>
                  )}
                </View>
                <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
              </Pressable>
            </View>
          )}

          {/* Sales Rep */}
          {testDrive.salesRep && (
            <View className="mt-3 bg-white px-4 py-3">
              <Text className="mb-2 text-xs font-semibold uppercase text-secondary-500">
                Assigned Sales Rep
              </Text>
              <View className="flex-row items-center">
                <Avatar
                  name={`${testDrive.salesRep.firstName} ${testDrive.salesRep.lastName}`}
                  size="sm"
                  className="mr-3"
                />
                <Text className="text-secondary-900">
                  {testDrive.salesRep.firstName} {testDrive.salesRep.lastName}
                </Text>
              </View>
            </View>
          )}

          {/* Internal Notes */}
          {testDrive.internalNotes && (
            <View className="mt-3 bg-white px-4 py-3">
              <Text className="mb-2 text-xs font-semibold uppercase text-secondary-500">
                Internal Notes
              </Text>
              <Text className="text-secondary-700">{testDrive.internalNotes}</Text>
            </View>
          )}

          {/* Outcome (if completed) */}
          {testDrive.outcome && (
            <View className="mt-3 bg-white px-4 py-3">
              <Text className="mb-2 text-xs font-semibold uppercase text-secondary-500">Outcome</Text>
              <Text className="text-secondary-700">{testDrive.outcome}</Text>
            </View>
          )}

          {/* Cancellation (if cancelled) */}
          {testDrive.status === 'CANCELLED' && testDrive.cancellationReason && (
            <View className="mt-3 bg-danger-50 px-4 py-3">
              <Text className="mb-1 text-xs font-semibold uppercase text-danger-700">
                Cancellation Reason
              </Text>
              <Text className="text-danger-700">{testDrive.cancellationReason}</Text>
            </View>
          )}

          {/* Deal Link */}
          {testDrive.deal && (
            <View className="mt-3">
              <Text className="px-4 pb-2 text-xs font-semibold uppercase text-secondary-500">
                Linked Deal
              </Text>
              <Pressable
                onPress={() => router.push(`/deals/${testDrive.dealId}` as any)}
                className="flex-row items-center bg-white px-4 py-3 active:bg-secondary-50"
              >
                <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-success-50">
                  <Ionicons name="cash" size={20} color="#16a34a" />
                </View>
                <View className="flex-1">
                  <Text className="font-semibold text-secondary-900">{testDrive.deal.name}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
              </Pressable>
            </View>
          )}

          {/* Bottom spacing */}
          <View className="h-6" />
        </ScrollView>
      </SafeAreaView>
    </>
  )
}
