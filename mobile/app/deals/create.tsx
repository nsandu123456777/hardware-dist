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
import { useCreateDeal, usePipelines } from '@/hooks/api/useDeals'
import { useContacts } from '@/hooks/api/useContacts'
import { Button } from '@/components/ui'
import type { Contact, PipelineStage } from '@/types/api'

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

export default function CreateDealScreen() {
  const { contactId: preselectedContactId } = useLocalSearchParams<{ contactId?: string }>()

  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [selectedContactId, setSelectedContactId] = useState(preselectedContactId || '')
  const [selectedPipelineId, setSelectedPipelineId] = useState('')
  const [selectedStageId, setSelectedStageId] = useState('')
  const [expectedCloseDate, setExpectedCloseDate] = useState<Date | undefined>(undefined)
  const [showDatePicker, setShowDatePicker] = useState(false)
  const [notes, setNotes] = useState('')
  const [showContactPicker, setShowContactPicker] = useState(false)
  const [contactSearch, setContactSearch] = useState('')

  const createDeal = useCreateDeal()
  const { data: pipelines, isLoading: pipelinesLoading } = usePipelines()
  const { data: contactsData } = useContacts({ limit: 100 })

  const contacts = contactsData?.data || []

  // Filter contacts by search
  const filteredContacts = contacts.filter((contact: Contact) => {
    if (!contactSearch) return true
    const fullName = `${contact.firstName} ${contact.lastName}`.toLowerCase()
    return fullName.includes(contactSearch.toLowerCase()) || contact.email?.toLowerCase().includes(contactSearch.toLowerCase())
  })

  // Set default pipeline when loaded
  useEffect(() => {
    if (pipelines && pipelines.length > 0 && !selectedPipelineId) {
      const defaultPipeline = pipelines.find((p) => p.isDefault) || pipelines[0]
      setSelectedPipelineId(defaultPipeline.id)
      if (defaultPipeline.stages && defaultPipeline.stages.length > 0) {
        setSelectedStageId(defaultPipeline.stages[0].id)
      }
    }
  }, [pipelines, selectedPipelineId])

  const selectedPipeline = pipelines?.find((p) => p.id === selectedPipelineId)
  const stages = selectedPipeline?.stages || []

  const selectedContact = contacts.find((c: Contact) => c.id === selectedContactId)

  const handleSubmit = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Deal name is required')
      return
    }
    if (!selectedContactId) {
      Alert.alert('Error', 'Please select a contact')
      return
    }
    if (!selectedStageId) {
      Alert.alert('Error', 'Please select a stage')
      return
    }

    const data = {
      name: name.trim(),
      amount: parseFloat(amount) || 0,
      contactId: selectedContactId,
      pipelineId: selectedPipelineId,
      stageId: selectedStageId,
      expectedCloseDate: expectedCloseDate?.toISOString().split('T')[0],
      notes: notes.trim() || undefined,
    }

    createDeal.mutate(data, {
      onSuccess: (deal) => {
        router.replace(`/deals/${deal.id}`)
      },
      onError: () => {
        Alert.alert('Error', 'Failed to create deal')
      },
    })
  }

  if (pipelinesLoading) {
    return (
      <>
        <Stack.Screen options={{ title: 'New Deal' }} />
        <View className="flex-1 items-center justify-center bg-white">
          <ActivityIndicator size="large" color="#dc2626" />
        </View>
      </>
    )
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: 'New Deal',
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
              onChangeText={setName}
              placeholder="e.g., 2024 BMW 320i for John"
              autoCapitalize="words"
              required
            />
            <FormInput
              label="Amount (ZAR)"
              value={amount}
              onChangeText={setAmount}
              placeholder="0"
              keyboardType="decimal-pad"
            />
          </View>

          {/* Contact Selection */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Contact</Text>
            <Text className="mb-1 text-sm font-medium text-secondary-700">
              Select Contact <Text className="text-danger-500">*</Text>
            </Text>
            <Pressable
              onPress={() => setShowContactPicker(true)}
              className="flex-row items-center rounded-lg border border-secondary-200 bg-white px-4 py-3"
            >
              {selectedContact ? (
                <>
                  <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-primary-100">
                    <Text className="text-lg font-semibold text-primary-600">
                      {selectedContact.firstName[0]}
                      {selectedContact.lastName[0]}
                    </Text>
                  </View>
                  <View className="flex-1">
                    <Text className="font-medium text-secondary-900">
                      {selectedContact.firstName} {selectedContact.lastName}
                    </Text>
                    {selectedContact.email && (
                      <Text className="text-sm text-secondary-500">{selectedContact.email}</Text>
                    )}
                  </View>
                </>
              ) : (
                <Text className="flex-1 text-secondary-400">Select a contact...</Text>
              )}
              <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
            </Pressable>
          </View>

          {/* Contact Picker Modal */}
          {showContactPicker && (
            <View className="absolute inset-0 z-50 bg-white">
              <SafeAreaView className="flex-1">
                <View className="flex-row items-center border-b border-secondary-100 px-4 py-3">
                  <Pressable onPress={() => setShowContactPicker(false)} className="mr-3">
                    <Ionicons name="close" size={24} color="#64748b" />
                  </Pressable>
                  <Text className="flex-1 text-lg font-semibold text-secondary-900">Select Contact</Text>
                </View>
                <View className="px-4 py-3">
                  <View className="flex-row items-center rounded-lg bg-secondary-100 px-3 py-2">
                    <Ionicons name="search" size={20} color="#64748b" />
                    <TextInput
                      value={contactSearch}
                      onChangeText={setContactSearch}
                      placeholder="Search contacts..."
                      placeholderTextColor="#94a3b8"
                      className="ml-2 flex-1 text-base text-secondary-900"
                    />
                  </View>
                </View>
                <ScrollView className="flex-1">
                  {filteredContacts.map((contact: Contact) => (
                    <Pressable
                      key={contact.id}
                      onPress={() => {
                        setSelectedContactId(contact.id)
                        setShowContactPicker(false)
                        setContactSearch('')
                      }}
                      className="flex-row items-center border-b border-secondary-100 px-4 py-3 active:bg-secondary-50"
                    >
                      <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-primary-100">
                        <Text className="font-semibold text-primary-600">
                          {contact.firstName[0]}
                          {contact.lastName[0]}
                        </Text>
                      </View>
                      <View className="flex-1">
                        <Text className="font-medium text-secondary-900">
                          {contact.firstName} {contact.lastName}
                        </Text>
                        {contact.email && (
                          <Text className="text-sm text-secondary-500">{contact.email}</Text>
                        )}
                      </View>
                      {selectedContactId === contact.id && (
                        <Ionicons name="checkmark" size={20} color="#dc2626" />
                      )}
                    </Pressable>
                  ))}
                </ScrollView>
              </SafeAreaView>
            </View>
          )}

          {/* Pipeline & Stage */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Pipeline & Stage</Text>

            {/* Pipeline Selection */}
            <Text className="mb-2 text-sm font-medium text-secondary-700">Pipeline</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
              <View className="flex-row">
                {pipelines?.map((pipeline) => {
                  const isSelected = selectedPipelineId === pipeline.id
                  return (
                    <Pressable
                      key={pipeline.id}
                      onPress={() => {
                        setSelectedPipelineId(pipeline.id)
                        if (pipeline.stages && pipeline.stages.length > 0) {
                          setSelectedStageId(pipeline.stages[0].id)
                        }
                      }}
                      className={`mr-2 rounded-full px-4 py-2 ${
                        isSelected ? 'bg-primary-100' : 'bg-secondary-100'
                      }`}
                    >
                      <Text
                        className={`font-medium ${isSelected ? 'text-primary-700' : 'text-secondary-600'}`}
                      >
                        {pipeline.name}
                      </Text>
                    </Pressable>
                  )
                })}
              </View>
            </ScrollView>

            {/* Stage Selection */}
            <Text className="mb-2 text-sm font-medium text-secondary-700">Stage</Text>
            <View className="flex-row flex-wrap">
              {stages.map((stage: PipelineStage) => {
                const isSelected = selectedStageId === stage.id
                return (
                  <Pressable
                    key={stage.id}
                    onPress={() => setSelectedStageId(stage.id)}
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
          </View>

          {/* Expected Close Date */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Expected Close Date</Text>
            <Pressable
              onPress={() => setShowDatePicker(true)}
              className="flex-row items-center rounded-lg border border-secondary-200 bg-white px-4 py-3"
            >
              <Ionicons name="calendar-outline" size={20} color="#64748b" />
              <Text className={`ml-3 flex-1 text-base ${expectedCloseDate ? 'text-secondary-900' : 'text-secondary-400'}`}>
                {expectedCloseDate
                  ? expectedCloseDate.toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Select date...'}
              </Text>
              {expectedCloseDate && (
                <Pressable onPress={() => setExpectedCloseDate(undefined)}>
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
                  }
                }}
              />
            )}
          </View>

          {/* Notes */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Notes</Text>
            <FormInput
              label="Notes"
              value={notes}
              onChangeText={setNotes}
              placeholder="Add any notes about this deal..."
              multiline
            />
          </View>

          {/* Submit Button */}
          <View className="mt-6 px-4 pb-6">
            <Button
              title={createDeal.isPending ? 'Creating...' : 'Create Deal'}
              onPress={handleSubmit}
              disabled={createDeal.isPending || !name.trim() || !selectedContactId}
              icon={
                createDeal.isPending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="cash-outline" size={20} color="#fff" />
                )
              }
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  )
}
