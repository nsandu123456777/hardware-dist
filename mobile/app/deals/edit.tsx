import {
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  Alert,
  ActivityIndicator,
} from 'react-native'
import { useState, useEffect } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import DateTimePicker from '@react-native-community/datetimepicker'
import { useDeal, useUpdateDeal, useDeleteDeal } from '@/hooks/api/useDeals'
import { Button } from '@/components/ui'
import type { PipelineStage } from '@/types/api'

interface FormInputProps {
  label: string
  value: string
  onChangeText: (text: string) => void
  placeholder?: string
  keyboardType?: 'default' | 'email-address' | 'phone-pad' | 'numeric' | 'decimal-pad'
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters'
  required?: boolean
  multiline?: boolean
}

function FormInput({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  required,
  multiline,
}: FormInputProps) {
  return (
    <View className="mb-4">
      <Text className="mb-1 text-sm font-medium text-secondary-700">
        {label} {required && <Text className="text-danger-500">*</Text>}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94a3b8"
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        multiline={multiline}
        numberOfLines={multiline ? 3 : 1}
        className={`rounded-lg border border-secondary-200 bg-white px-4 py-3 text-base text-secondary-900 ${
          multiline ? 'min-h-[80px] text-top' : ''
        }`}
        style={multiline ? { textAlignVertical: 'top' } : undefined}
      />
    </View>
  )
}

export default function EditDealScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data: deal, isLoading } = useDeal(id)

  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [selectedStageId, setSelectedStageId] = useState('')
  const [expectedCloseDate, setExpectedCloseDate] = useState<Date | undefined>(undefined)
  const [showDatePicker, setShowDatePicker] = useState(false)
  const [notes, setNotes] = useState('')
  const [hasChanges, setHasChanges] = useState(false)

  const updateDeal = useUpdateDeal()
  const deleteDeal = useDeleteDeal()

  // Populate form when deal loads
  useEffect(() => {
    if (deal) {
      setName(deal.name)
      setAmount(deal.amount?.toString() || '0')
      setSelectedStageId(deal.stageId)
      if (deal.expectedCloseDate) {
        setExpectedCloseDate(new Date(deal.expectedCloseDate))
      }
      setNotes(deal.notes || '')
    }
  }, [deal])

  const stages = deal?.pipeline?.stages || []

  const handleSubmit = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Deal name is required')
      return
    }

    const data = {
      name: name.trim(),
      amount: parseFloat(amount) || 0,
      expectedCloseDate: expectedCloseDate?.toISOString().split('T')[0],
      notes: notes.trim() || undefined,
    }

    updateDeal.mutate(
      { id, data },
      {
        onSuccess: () => {
          router.back()
        },
        onError: () => {
          Alert.alert('Error', 'Failed to update deal')
        },
      }
    )
  }

  const handleDelete = () => {
    Alert.alert('Delete Deal', 'Are you sure you want to delete this deal? This action cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteDeal.mutate(id, {
            onSuccess: () => {
              router.replace('/deals')
            },
            onError: () => {
              Alert.alert('Error', 'Failed to delete deal')
            },
          })
        },
      },
    ])
  }

  if (isLoading || !deal) {
    return (
      <>
        <Stack.Screen options={{ title: 'Edit Deal' }} />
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
          title: 'Edit Deal',
          headerStyle: { backgroundColor: '#ffffff' },
          headerShadowVisible: false,
        }}
      />
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['bottom']}>
        <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
          {/* Deal Info */}
          <View className="bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Deal Information</Text>
            <FormInput
              label="Deal Name"
              value={name}
              onChangeText={(v) => {
                setName(v)
                setHasChanges(true)
              }}
              placeholder="e.g., 2024 BMW 320i for John"
              autoCapitalize="words"
              required
            />
            <FormInput
              label="Amount (ZAR)"
              value={amount}
              onChangeText={(v) => {
                setAmount(v)
                setHasChanges(true)
              }}
              placeholder="0"
              keyboardType="decimal-pad"
            />
          </View>

          {/* Contact (Read-only) */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Contact</Text>
            <View className="flex-row items-center rounded-lg border border-secondary-200 bg-secondary-50 px-4 py-3">
              <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-primary-100">
                <Text className="text-lg font-semibold text-primary-600">
                  {deal.contact?.firstName?.[0] || '?'}
                  {deal.contact?.lastName?.[0] || ''}
                </Text>
              </View>
              <View className="flex-1">
                <Text className="font-medium text-secondary-900">{contactName}</Text>
                {deal.contact?.email && (
                  <Text className="text-sm text-secondary-500">{deal.contact.email}</Text>
                )}
              </View>
            </View>
            <Text className="mt-1 text-xs text-secondary-400">Contact cannot be changed after deal creation</Text>
          </View>

          {/* Stage Selection */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Stage</Text>
            <View className="flex-row flex-wrap">
              {stages.map((stage: PipelineStage) => {
                const isSelected = selectedStageId === stage.id
                return (
                  <Pressable
                    key={stage.id}
                    onPress={() => {
                      setSelectedStageId(stage.id)
                      setHasChanges(true)
                    }}
                    className="mb-2 mr-2 flex-row items-center rounded-full px-4 py-2"
                    style={{
                      backgroundColor: isSelected ? `${stage.color || '#dc2626'}20` : '#f1f5f9',
                    }}
                  >
                    <View
                      className="mr-2 h-2 w-2 rounded-full"
                      style={{ backgroundColor: stage.color || '#94a3b8' }}
                    />
                    <Text
                      className="font-medium"
                      style={{ color: isSelected ? stage.color || '#dc2626' : '#475569' }}
                    >
                      {stage.name}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
            <Text className="mt-1 text-xs text-secondary-400">
              Use the detail screen to change stages with proper tracking
            </Text>
          </View>

          {/* Expected Close Date */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Expected Close Date</Text>
            <Pressable
              onPress={() => setShowDatePicker(true)}
              className="flex-row items-center rounded-lg border border-secondary-200 bg-white px-4 py-3"
            >
              <Ionicons name="calendar-outline" size={20} color="#64748b" />
              <Text
                className={`ml-3 flex-1 text-base ${
                  expectedCloseDate ? 'text-secondary-900' : 'text-secondary-400'
                }`}
              >
                {expectedCloseDate
                  ? expectedCloseDate.toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Select date...'}
              </Text>
              {expectedCloseDate && (
                <Pressable
                  onPress={() => {
                    setExpectedCloseDate(undefined)
                    setHasChanges(true)
                  }}
                >
                  <Ionicons name="close-circle" size={20} color="#94a3b8" />
                </Pressable>
              )}
            </Pressable>
            {showDatePicker && (
              <DateTimePicker
                value={expectedCloseDate || new Date()}
                mode="date"
                display="spinner"
                themeVariant="light"
                onChange={(event, date) => {
                  setShowDatePicker(false)
                  if (event.type === 'set' && date) {
                    setExpectedCloseDate(date)
                    setHasChanges(true)
                  }
                }}
              />
            )}
          </View>

          {/* Vehicle (Read-only if present) */}
          {deal.vehicle && (
            <View className="mt-3 bg-white px-4 py-4">
              <Text className="mb-4 text-lg font-semibold text-secondary-900">Vehicle</Text>
              <Pressable
                onPress={() => router.push(`/vehicles/${deal.vehicleId}` as any)}
                className="flex-row items-center rounded-lg border border-secondary-200 bg-secondary-50 px-4 py-3"
              >
                <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-primary-100">
                  <Ionicons name="car-sport" size={20} color="#dc2626" />
                </View>
                <View className="flex-1">
                  <Text className="font-medium text-secondary-900">
                    {deal.vehicle.year} {deal.vehicle.make} {deal.vehicle.model}
                  </Text>
                  {deal.vehicle.variant && (
                    <Text className="text-sm text-secondary-500">{deal.vehicle.variant}</Text>
                  )}
                </View>
                <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
              </Pressable>
            </View>
          )}

          {/* Notes */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Notes</Text>
            <FormInput
              label="Notes"
              value={notes}
              onChangeText={(v) => {
                setNotes(v)
                setHasChanges(true)
              }}
              placeholder="Add any notes about this deal..."
              multiline
            />
          </View>

          {/* Actions */}
          <View className="mt-6 px-4 pb-6">
            <Button
              title={updateDeal.isPending ? 'Saving...' : 'Save Changes'}
              onPress={handleSubmit}
              disabled={updateDeal.isPending || !name.trim()}
              icon={
                updateDeal.isPending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
                )
              }
            />

            <Pressable
              onPress={handleDelete}
              disabled={deleteDeal.isPending}
              className="mt-4 flex-row items-center justify-center py-3"
            >
              {deleteDeal.isPending ? (
                <ActivityIndicator size="small" color="#dc2626" />
              ) : (
                <>
                  <Ionicons name="trash-outline" size={20} color="#dc2626" />
                  <Text className="ml-2 font-medium text-danger-500">Delete Deal</Text>
                </>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  )
}
