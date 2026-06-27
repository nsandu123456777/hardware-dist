import {
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  Alert,
  ActivityIndicator,
} from 'react-native'
import { useState } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router, Stack } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useCreateTradeIn, type ConditionRating } from '@/hooks/api/useTradeIns'
import { useContacts } from '@/hooks/api/useContacts'
import { Button } from '@/components/ui'
import type { Contact } from '@/types/api'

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

const conditionOptions: { value: ConditionRating; label: string; color: string }[] = [
  { value: 'EXCELLENT', label: 'Excellent', color: '#16a34a' },
  { value: 'GOOD', label: 'Good', color: '#3b82f6' },
  { value: 'FAIR', label: 'Fair', color: '#f59e0b' },
  { value: 'POOR', label: 'Poor', color: '#ef4444' },
]

interface ConditionSelectorProps {
  label: string
  value?: ConditionRating
  onValueChange: (value: ConditionRating | undefined) => void
}

function ConditionSelector({ label, value, onValueChange }: ConditionSelectorProps) {
  return (
    <View className="mb-4">
      <Text className="mb-2 text-sm font-medium text-secondary-700">{label}</Text>
      <View className="flex-row flex-wrap">
        {conditionOptions.map((option) => {
          const isSelected = value === option.value
          return (
            <Pressable
              key={option.value}
              onPress={() => onValueChange(isSelected ? undefined : option.value)}
              className="mb-2 mr-2 flex-row items-center rounded-full px-4 py-2"
              style={{
                backgroundColor: isSelected ? `${option.color}20` : '#f1f5f9',
              }}
            >
              <View
                className="mr-2 h-2 w-2 rounded-full"
                style={{ backgroundColor: isSelected ? option.color : '#94a3b8' }}
              />
              <Text
                className="font-medium"
                style={{ color: isSelected ? option.color : '#475569' }}
              >
                {option.label}
              </Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

export default function CreateTradeInScreen() {
  // Vehicle info
  const [make, setMake] = useState('')
  const [model, setModel] = useState('')
  const [year, setYear] = useState('')
  const [variant, setVariant] = useState('')
  const [vin, setVin] = useState('')
  const [registrationNo, setRegistrationNo] = useState('')
  const [mileage, setMileage] = useState('')
  const [mileageUnit, setMileageUnit] = useState<'km' | 'mi'>('km')
  const [exteriorColor, setExteriorColor] = useState('')

  // Condition
  const [exteriorCondition, setExteriorCondition] = useState<ConditionRating | undefined>()
  const [interiorCondition, setInteriorCondition] = useState<ConditionRating | undefined>()
  const [mechanicalCondition, setMechanicalCondition] = useState<ConditionRating | undefined>()
  const [hasDamage, setHasDamage] = useState(false)
  const [damageDescription, setDamageDescription] = useState('')

  // Contact
  const [selectedContactId, setSelectedContactId] = useState('')
  const [showContactPicker, setShowContactPicker] = useState(false)
  const [contactSearch, setContactSearch] = useState('')

  // Notes
  const [notes, setNotes] = useState('')

  const createTradeIn = useCreateTradeIn()
  const { data: contactsData } = useContacts({ limit: 100 })

  const contacts = contactsData?.data || []

  const filteredContacts = contacts.filter((contact: Contact) => {
    if (!contactSearch) return true
    const fullName = `${contact.firstName} ${contact.lastName}`.toLowerCase()
    return (
      fullName.includes(contactSearch.toLowerCase()) ||
      contact.email?.toLowerCase().includes(contactSearch.toLowerCase())
    )
  })

  const selectedContact = contacts.find((c: Contact) => c.id === selectedContactId)

  const handleSubmit = async () => {
    if (!make.trim()) {
      Alert.alert('Error', 'Make is required')
      return
    }
    if (!model.trim()) {
      Alert.alert('Error', 'Model is required')
      return
    }
    if (!year.trim() || isNaN(parseInt(year))) {
      Alert.alert('Error', 'Valid year is required')
      return
    }
    if (!mileage.trim() || isNaN(parseInt(mileage))) {
      Alert.alert('Error', 'Valid mileage is required')
      return
    }

    const data = {
      contactId: selectedContactId || undefined,
      make: make.trim(),
      model: model.trim(),
      year: parseInt(year),
      variant: variant.trim() || undefined,
      vin: vin.trim() || undefined,
      registrationNo: registrationNo.trim() || undefined,
      mileage: parseInt(mileage),
      mileageUnit,
      exteriorColor: exteriorColor.trim() || undefined,
      exteriorCondition,
      interiorCondition,
      mechanicalCondition,
      hasDamage,
      damageDescription: hasDamage ? damageDescription.trim() || undefined : undefined,
      notes: notes.trim() || undefined,
    }

    createTradeIn.mutate(data, {
      onSuccess: (tradeIn) => {
        router.replace(`/trade-ins/${tradeIn.id}` as any)
      },
      onError: () => {
        Alert.alert('Error', 'Failed to create trade-in')
      },
    })
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: 'New Trade-In',
          headerStyle: { backgroundColor: '#ffffff' },
          headerShadowVisible: false,
        }}
      />
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['bottom']}>
        <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
          {/* Vehicle Info */}
          <View className="bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Vehicle Information</Text>

            <View className="flex-row">
              <View className="mr-2 flex-1">
                <FormInput
                  label="Make"
                  value={make}
                  onChangeText={setMake}
                  placeholder="Toyota"
                  autoCapitalize="words"
                  required
                />
              </View>
              <View className="ml-2 flex-1">
                <FormInput
                  label="Model"
                  value={model}
                  onChangeText={setModel}
                  placeholder="Corolla"
                  autoCapitalize="words"
                  required
                />
              </View>
            </View>

            <View className="flex-row">
              <View className="mr-2 flex-1">
                <FormInput
                  label="Year"
                  value={year}
                  onChangeText={setYear}
                  placeholder="2023"
                  keyboardType="numeric"
                  required
                />
              </View>
              <View className="ml-2 flex-1">
                <FormInput
                  label="Variant"
                  value={variant}
                  onChangeText={setVariant}
                  placeholder="1.8 XS"
                  autoCapitalize="words"
                />
              </View>
            </View>

            <View className="flex-row">
              <View className="mr-2 flex-1">
                <FormInput
                  label="VIN"
                  value={vin}
                  onChangeText={(text) => setVin(text.toUpperCase())}
                  placeholder="1HGBH41JXMN109186"
                  autoCapitalize="characters"
                />
              </View>
              <View className="ml-2 flex-1">
                <FormInput
                  label="Registration"
                  value={registrationNo}
                  onChangeText={setRegistrationNo}
                  placeholder="CA 123-456"
                  autoCapitalize="characters"
                />
              </View>
            </View>

            <View className="flex-row items-end">
              <View className="mr-2 flex-1">
                <FormInput
                  label="Mileage"
                  value={mileage}
                  onChangeText={setMileage}
                  placeholder="50000"
                  keyboardType="numeric"
                  required
                />
              </View>
              <View className="ml-2 mb-4 flex-row">
                <Pressable
                  onPress={() => setMileageUnit('km')}
                  className={`rounded-l-lg border border-secondary-200 px-4 py-3 ${
                    mileageUnit === 'km' ? 'bg-success-100 border-success-500' : 'bg-white'
                  }`}
                >
                  <Text
                    className={`font-medium ${mileageUnit === 'km' ? 'text-success-700' : 'text-secondary-600'}`}
                  >
                    km
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setMileageUnit('mi')}
                  className={`rounded-r-lg border border-l-0 border-secondary-200 px-4 py-3 ${
                    mileageUnit === 'mi' ? 'bg-success-100 border-success-500' : 'bg-white'
                  }`}
                >
                  <Text
                    className={`font-medium ${mileageUnit === 'mi' ? 'text-success-700' : 'text-secondary-600'}`}
                  >
                    mi
                  </Text>
                </Pressable>
              </View>
            </View>

            <FormInput
              label="Exterior Color"
              value={exteriorColor}
              onChangeText={setExteriorColor}
              placeholder="Silver"
              autoCapitalize="words"
            />
          </View>

          {/* Contact Selection */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Customer</Text>
            <Text className="mb-1 text-sm font-medium text-secondary-700">Select Contact</Text>
            <Pressable
              onPress={() => setShowContactPicker(true)}
              className="flex-row items-center rounded-lg border border-secondary-200 bg-white px-4 py-3"
            >
              {selectedContact ? (
                <>
                  <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-success-100">
                    <Text className="text-lg font-semibold text-success-600">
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
                <Text className="flex-1 text-secondary-400">Select a contact (optional)...</Text>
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
                  {selectedContactId && (
                    <Pressable
                      onPress={() => {
                        setSelectedContactId('')
                        setShowContactPicker(false)
                      }}
                    >
                      <Text className="text-danger-600 font-medium">Clear</Text>
                    </Pressable>
                  )}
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
                      <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-success-100">
                        <Text className="font-semibold text-success-600">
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
                        <Ionicons name="checkmark" size={20} color="#16a34a" />
                      )}
                    </Pressable>
                  ))}
                </ScrollView>
              </SafeAreaView>
            </View>
          )}

          {/* Condition */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Vehicle Condition</Text>

            <ConditionSelector
              label="Exterior Condition"
              value={exteriorCondition}
              onValueChange={setExteriorCondition}
            />
            <ConditionSelector
              label="Interior Condition"
              value={interiorCondition}
              onValueChange={setInteriorCondition}
            />
            <ConditionSelector
              label="Mechanical Condition"
              value={mechanicalCondition}
              onValueChange={setMechanicalCondition}
            />

            {/* Damage Toggle */}
            <View className="mt-2">
              <Pressable
                onPress={() => setHasDamage(!hasDamage)}
                className="flex-row items-center"
              >
                <View
                  className={`mr-3 h-6 w-6 items-center justify-center rounded-md border ${
                    hasDamage ? 'border-danger-500 bg-danger-500' : 'border-secondary-300 bg-white'
                  }`}
                >
                  {hasDamage && <Ionicons name="checkmark" size={16} color="#fff" />}
                </View>
                <Text className="text-base text-secondary-900">Has damage or defects</Text>
              </Pressable>
            </View>

            {hasDamage && (
              <View className="mt-4">
                <FormInput
                  label="Damage Description"
                  value={damageDescription}
                  onChangeText={setDamageDescription}
                  placeholder="Describe the damage..."
                  multiline
                />
              </View>
            )}
          </View>

          {/* Notes */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Customer Notes</Text>
            <FormInput
              label="Notes"
              value={notes}
              onChangeText={setNotes}
              placeholder="Any additional information from the customer..."
              multiline
            />
          </View>

          {/* Submit Button */}
          <View className="mt-6 px-4 pb-6">
            <Button
              title={createTradeIn.isPending ? 'Creating...' : 'Create Trade-In'}
              onPress={handleSubmit}
              disabled={createTradeIn.isPending || !make.trim() || !model.trim() || !year.trim() || !mileage.trim()}
              icon={
                createTradeIn.isPending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="swap-horizontal-outline" size={20} color="#fff" />
                )
              }
              variant="success"
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  )
}
