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
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import DateTimePicker from '@react-native-community/datetimepicker'
import { useCreateTestDrive } from '@/hooks/api/useTestDrives'
import { useVehicles } from '@/hooks/api/useVehicles'
import { useContacts } from '@/hooks/api/useContacts'
import { Button } from '@/components/ui'
import type { Vehicle, Contact } from '@/types/api'

interface FormInputProps {
  label: string
  value: string
  onChangeText: (text: string) => void
  placeholder?: string
  keyboardType?: 'default' | 'email-address' | 'phone-pad'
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

const durations = [30, 45, 60, 90, 120]

export default function CreateTestDriveScreen() {
  const { vehicleId: preselectedVehicleId, contactId: preselectedContactId } = useLocalSearchParams<{
    vehicleId?: string
    contactId?: string
  }>()

  const [guestName, setGuestName] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [guestPhone, setGuestPhone] = useState('')
  const [guestNotes, setGuestNotes] = useState('')
  const [selectedVehicleId, setSelectedVehicleId] = useState(preselectedVehicleId || '')
  const [selectedContactId, setSelectedContactId] = useState(preselectedContactId || '')
  const [duration, setDuration] = useState(60)
  const [scheduledDate, setScheduledDate] = useState(new Date())
  const [showDatePicker, setShowDatePicker] = useState(false)
  const [showTimePicker, setShowTimePicker] = useState(false)
  const [showVehiclePicker, setShowVehiclePicker] = useState(false)
  const [vehicleSearch, setVehicleSearch] = useState('')
  const [showContactPicker, setShowContactPicker] = useState(false)
  const [contactSearch, setContactSearch] = useState('')

  const createTestDrive = useCreateTestDrive()
  const { data: vehiclesData } = useVehicles({ status: 'IN_STOCK', limit: 100 })
  const { data: contactsData } = useContacts({ limit: 100 })

  const vehicles = vehiclesData?.data || []
  const contacts = contactsData?.data || []

  // Filter vehicles by search
  const filteredVehicles = vehicles.filter((vehicle: Vehicle) => {
    if (!vehicleSearch) return true
    const name = `${vehicle.year} ${vehicle.make} ${vehicle.model}`.toLowerCase()
    return name.includes(vehicleSearch.toLowerCase()) || vehicle.stockNumber?.toLowerCase().includes(vehicleSearch.toLowerCase())
  })

  // Filter contacts by search
  const filteredContacts = contacts.filter((contact: Contact) => {
    if (!contactSearch) return true
    const name = `${contact.firstName} ${contact.lastName}`.toLowerCase()
    return name.includes(contactSearch.toLowerCase()) || contact.email?.toLowerCase().includes(contactSearch.toLowerCase())
  })

  const selectedVehicle = vehicles.find((v: Vehicle) => v.id === selectedVehicleId)
  const selectedContact = contacts.find((c: Contact) => c.id === selectedContactId)

  // Auto-fill guest info from selected contact
  const handleContactSelect = (contact: Contact) => {
    setSelectedContactId(contact.id)
    if (!guestName) setGuestName(`${contact.firstName} ${contact.lastName}`)
    if (!guestEmail && contact.email) setGuestEmail(contact.email)
    if (!guestPhone && contact.phone) setGuestPhone(contact.phone)
    if (!guestPhone && contact.mobile) setGuestPhone(contact.mobile)
    setShowContactPicker(false)
    setContactSearch('')
  }

  const handleSubmit = async () => {
    if (!guestName.trim()) {
      Alert.alert('Error', 'Guest name is required')
      return
    }
    if (!guestEmail.trim()) {
      Alert.alert('Error', 'Guest email is required')
      return
    }
    if (!selectedVehicleId) {
      Alert.alert('Error', 'Please select a vehicle')
      return
    }

    const data = {
      vehicleId: selectedVehicleId,
      contactId: selectedContactId || undefined,
      guestName: guestName.trim(),
      guestEmail: guestEmail.trim(),
      guestPhone: guestPhone.trim() || undefined,
      guestNotes: guestNotes.trim() || undefined,
      startTime: scheduledDate.toISOString(),
      duration,
    }

    createTestDrive.mutate(data, {
      onSuccess: (testDrive) => {
        router.replace(`/test-drives/${testDrive.id}` as any)
      },
      onError: () => {
        Alert.alert('Error', 'Failed to schedule test drive')
      },
    })
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Schedule Test Drive',
          headerStyle: { backgroundColor: '#ffffff' },
          headerShadowVisible: false,
        }}
      />
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['bottom']}>
        <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
          {/* Vehicle Selection */}
          <View className="bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Vehicle</Text>
            <Text className="mb-1 text-sm font-medium text-secondary-700">
              Select Vehicle <Text className="text-danger-500">*</Text>
            </Text>
            <Pressable
              onPress={() => setShowVehiclePicker(true)}
              className="flex-row items-center rounded-lg border border-secondary-200 bg-white px-4 py-3"
            >
              {selectedVehicle ? (
                <>
                  <View className="mr-3 h-10 w-10 items-center justify-center rounded-lg bg-primary-50">
                    <Ionicons name="car-sport" size={20} color="#dc2626" />
                  </View>
                  <View className="flex-1">
                    <Text className="font-medium text-secondary-900">
                      {selectedVehicle.year} {selectedVehicle.make} {selectedVehicle.model}
                    </Text>
                    {selectedVehicle.stockNumber && (
                      <Text className="text-sm text-secondary-500">Stock: {selectedVehicle.stockNumber}</Text>
                    )}
                  </View>
                </>
              ) : (
                <Text className="flex-1 text-secondary-400">Select a vehicle...</Text>
              )}
              <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
            </Pressable>
          </View>

          {/* Vehicle Picker Modal */}
          {showVehiclePicker && (
            <View className="absolute inset-0 z-50 bg-white">
              <SafeAreaView className="flex-1">
                <View className="flex-row items-center border-b border-secondary-100 px-4 py-3">
                  <Pressable onPress={() => setShowVehiclePicker(false)} className="mr-3">
                    <Ionicons name="close" size={24} color="#64748b" />
                  </Pressable>
                  <Text className="flex-1 text-lg font-semibold text-secondary-900">Select Vehicle</Text>
                </View>
                <View className="px-4 py-3">
                  <View className="flex-row items-center rounded-lg bg-secondary-100 px-3 py-2">
                    <Ionicons name="search" size={20} color="#64748b" />
                    <TextInput
                      value={vehicleSearch}
                      onChangeText={setVehicleSearch}
                      placeholder="Search vehicles..."
                      placeholderTextColor="#94a3b8"
                      className="ml-2 flex-1 text-base text-secondary-900"
                    />
                  </View>
                </View>
                <ScrollView className="flex-1">
                  {filteredVehicles.map((vehicle: Vehicle) => (
                    <Pressable
                      key={vehicle.id}
                      onPress={() => {
                        setSelectedVehicleId(vehicle.id)
                        setShowVehiclePicker(false)
                        setVehicleSearch('')
                      }}
                      className="flex-row items-center border-b border-secondary-100 px-4 py-3 active:bg-secondary-50"
                    >
                      <View className="mr-3 h-10 w-10 items-center justify-center rounded-lg bg-primary-50">
                        <Ionicons name="car-sport" size={20} color="#dc2626" />
                      </View>
                      <View className="flex-1">
                        <Text className="font-medium text-secondary-900">
                          {vehicle.year} {vehicle.make} {vehicle.model}
                        </Text>
                        <Text className="text-sm text-secondary-500">
                          {vehicle.stockNumber ? `Stock: ${vehicle.stockNumber}` : vehicle.variant}
                        </Text>
                      </View>
                      {selectedVehicleId === vehicle.id && (
                        <Ionicons name="checkmark" size={20} color="#dc2626" />
                      )}
                    </Pressable>
                  ))}
                </ScrollView>
              </SafeAreaView>
            </View>
          )}

          {/* Contact Selection (Optional) */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Link to Contact (Optional)</Text>
            <Pressable
              onPress={() => setShowContactPicker(true)}
              className="flex-row items-center rounded-lg border border-secondary-200 bg-white px-4 py-3"
            >
              {selectedContact ? (
                <>
                  <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-primary-100">
                    <Text className="font-semibold text-primary-600">
                      {selectedContact.firstName[0]}{selectedContact.lastName[0]}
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
                  <Pressable
                    onPress={() => setSelectedContactId('')}
                    className="p-1"
                  >
                    <Ionicons name="close-circle" size={20} color="#94a3b8" />
                  </Pressable>
                </>
              ) : (
                <>
                  <Text className="flex-1 text-secondary-400">Select existing contact (optional)...</Text>
                  <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
                </>
              )}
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
                      onPress={() => handleContactSelect(contact)}
                      className="flex-row items-center border-b border-secondary-100 px-4 py-3 active:bg-secondary-50"
                    >
                      <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-primary-100">
                        <Text className="font-semibold text-primary-600">
                          {contact.firstName[0]}{contact.lastName[0]}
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

          {/* Guest Information */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Guest Information</Text>
            <FormInput
              label="Guest Name"
              value={guestName}
              onChangeText={setGuestName}
              placeholder="John Doe"
              autoCapitalize="words"
              required
            />
            <FormInput
              label="Guest Email"
              value={guestEmail}
              onChangeText={setGuestEmail}
              placeholder="john@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              required
            />
            <FormInput
              label="Guest Phone"
              value={guestPhone}
              onChangeText={setGuestPhone}
              placeholder="+27 82 123 4567"
              keyboardType="phone-pad"
            />
            <FormInput
              label="Guest Notes"
              value={guestNotes}
              onChangeText={setGuestNotes}
              placeholder="Any special requirements..."
              multiline
            />
          </View>

          {/* Schedule */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Schedule</Text>

            {/* Date */}
            <Text className="mb-1 text-sm font-medium text-secondary-700">Date</Text>
            <Pressable
              onPress={() => setShowDatePicker(true)}
              className="mb-4 flex-row items-center rounded-lg border border-secondary-200 bg-white px-4 py-3"
            >
              <Ionicons name="calendar-outline" size={20} color="#64748b" />
              <Text className="ml-3 flex-1 text-base text-secondary-900">
                {scheduledDate.toLocaleDateString('en-GB', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </Text>
            </Pressable>
            {showDatePicker && (
              <DateTimePicker
                value={scheduledDate}
                mode="date"
                display="spinner"
                minimumDate={new Date()}
                themeVariant="light"
                onChange={(event, date) => {
                  setShowDatePicker(false)
                  if (event.type === 'set' && date) {
                    const newDate = new Date(scheduledDate)
                    newDate.setFullYear(date.getFullYear(), date.getMonth(), date.getDate())
                    setScheduledDate(newDate)
                  }
                }}
              />
            )}

            {/* Time */}
            <Text className="mb-1 text-sm font-medium text-secondary-700">Time</Text>
            <Pressable
              onPress={() => setShowTimePicker(true)}
              className="mb-4 flex-row items-center rounded-lg border border-secondary-200 bg-white px-4 py-3"
            >
              <Ionicons name="time-outline" size={20} color="#64748b" />
              <Text className="ml-3 flex-1 text-base text-secondary-900">
                {scheduledDate.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </Pressable>
            {showTimePicker && (
              <DateTimePicker
                value={scheduledDate}
                mode="time"
                display="spinner"
                minuteInterval={15}
                themeVariant="light"
                onChange={(event, date) => {
                  setShowTimePicker(false)
                  if (event.type === 'set' && date) {
                    const newDate = new Date(scheduledDate)
                    newDate.setHours(date.getHours(), date.getMinutes())
                    setScheduledDate(newDate)
                  }
                }}
              />
            )}

            {/* Duration */}
            <Text className="mb-2 text-sm font-medium text-secondary-700">Duration</Text>
            <View className="flex-row flex-wrap">
              {durations.map((d) => {
                const isSelected = duration === d
                return (
                  <Pressable
                    key={d}
                    onPress={() => setDuration(d)}
                    className={`mb-2 mr-2 rounded-full px-4 py-2 ${
                      isSelected ? 'bg-primary-100' : 'bg-secondary-100'
                    }`}
                  >
                    <Text className={`font-medium ${isSelected ? 'text-primary-700' : 'text-secondary-600'}`}>
                      {d} min
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>

          {/* Submit Button */}
          <View className="mt-6 px-4 pb-6">
            <Button
              title={createTestDrive.isPending ? 'Scheduling...' : 'Schedule Test Drive'}
              onPress={handleSubmit}
              disabled={createTestDrive.isPending || !guestName.trim() || !guestEmail.trim() || !selectedVehicleId}
              icon={
                createTestDrive.isPending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="car-sport-outline" size={20} color="#fff" />
                )
              }
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  )
}
