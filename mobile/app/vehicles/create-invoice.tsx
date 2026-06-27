import {
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native'
import { useState } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useVehicle } from '@/hooks/api/useVehicles'
import { useContacts } from '@/hooks/api/useContacts'
import { useCreateInvoice } from '@/hooks/api/useInvoices'
import { Button, Avatar } from '@/components/ui'
import type { Contact } from '@/types/api'

function formatCurrency(amount: number | null | undefined, currency = 'ZAR'): string {
  if (amount === null || amount === undefined) return '-'
  return new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

export default function CreateInvoiceScreen() {
  const { vehicleId } = useLocalSearchParams<{ vehicleId: string }>()
  const { data: vehicle, isLoading: vehicleLoading } = useVehicle(vehicleId)
  const createInvoice = useCreateInvoice()

  // Form state
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null)
  const [contactSearch, setContactSearch] = useState('')
  const [showContactPicker, setShowContactPicker] = useState(false)
  const [discount, setDiscount] = useState('')
  const [notes, setNotes] = useState('')
  const [dueDays, setDueDays] = useState('30')

  // Contact search
  const { data: contactsData, isLoading: contactsLoading } = useContacts({
    search: contactSearch,
    limit: 10,
  })

  const vehiclePrice = vehicle?.salePrice || vehicle?.listPrice || 0
  const discountAmount = parseFloat(discount) || 0
  const subtotal = vehiclePrice
  const total = subtotal - discountAmount

  const handleSelectContact = (contact: Contact) => {
    setSelectedContact(contact)
    setShowContactPicker(false)
    setContactSearch('')
  }

  const handleCreateInvoice = async () => {
    if (!selectedContact) {
      Alert.alert('Missing Contact', 'Please select a contact for this invoice.')
      return
    }

    if (!vehicle) return

    const dueDate = new Date()
    dueDate.setDate(dueDate.getDate() + (parseInt(dueDays) || 30))

    try {
      const invoice = await createInvoice.mutateAsync({
        contactId: selectedContact.id,
        vehicleId: vehicle.id,
        title: `Invoice for ${vehicle.year} ${vehicle.make} ${vehicle.model}`,
        dueDate: dueDate.toISOString(),
        notes: notes || undefined,
        lineItems: [
          {
            description: `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.variant ? ` ${vehicle.variant}` : ''}`,
            quantity: 1,
            unitPrice: vehiclePrice,
            discount: discountAmount,
          },
        ],
      })

      Alert.alert('Invoice Created', `Invoice #${invoice.invoiceNumber} has been created.`, [
        {
          text: 'View Invoice',
          onPress: () => router.replace(`/invoices/${invoice.id}` as any),
        },
        {
          text: 'Back to Vehicle',
          onPress: () => router.back(),
        },
      ])
    } catch (error) {
      Alert.alert('Error', 'Failed to create invoice. Please try again.')
    }
  }

  if (vehicleLoading || !vehicle) {
    return (
      <>
        <Stack.Screen options={{ title: 'Create Invoice' }} />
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
          title: 'Create Invoice',
          presentation: 'modal',
        }}
      />
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['bottom']}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          className="flex-1"
        >
          <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
            {/* Vehicle Summary */}
            <View className="bg-white px-4 py-4">
              <Text className="mb-2 text-sm font-medium uppercase text-secondary-500">Vehicle</Text>
              <Text className="text-lg font-semibold text-secondary-900">
                {vehicle.year} {vehicle.make} {vehicle.model}
              </Text>
              {vehicle.variant && <Text className="text-secondary-500">{vehicle.variant}</Text>}
              <Text className="mt-1 text-xl font-bold text-primary-600">
                {formatCurrency(vehiclePrice, vehicle.currency)}
              </Text>
            </View>

            {/* Contact Selection */}
            <View className="mt-3 bg-white px-4 py-4">
              <Text className="mb-3 text-sm font-medium uppercase text-secondary-500">Customer</Text>

              {selectedContact ? (
                <View className="flex-row items-center rounded-lg border border-secondary-200 p-3">
                  <Avatar name={`${selectedContact.firstName} ${selectedContact.lastName}`} size="md" className="mr-3" />
                  <View className="flex-1">
                    <Text className="font-semibold text-secondary-900">
                      {selectedContact.firstName} {selectedContact.lastName}
                    </Text>
                    <Text className="text-sm text-secondary-500">{selectedContact.email || selectedContact.phone}</Text>
                  </View>
                  <Pressable onPress={() => setSelectedContact(null)} className="p-2">
                    <Ionicons name="close-circle" size={24} color="#94a3b8" />
                  </Pressable>
                </View>
              ) : (
                <View>
                  <View className="flex-row items-center rounded-lg border border-secondary-200 bg-secondary-50 px-3 py-2">
                    <Ionicons name="search" size={20} color="#64748b" />
                    <TextInput
                      value={contactSearch}
                      onChangeText={(text) => {
                        setContactSearch(text)
                        setShowContactPicker(true)
                      }}
                      onFocus={() => setShowContactPicker(true)}
                      placeholder="Search for a contact..."
                      placeholderTextColor="#94a3b8"
                      className="ml-2 flex-1 text-base text-secondary-900"
                    />
                  </View>

                  {/* Contact Search Results */}
                  {showContactPicker && contactSearch.length > 0 && (
                    <View className="mt-2 rounded-lg border border-secondary-200 bg-white">
                      {contactsLoading ? (
                        <View className="p-4">
                          <ActivityIndicator size="small" color="#dc2626" />
                        </View>
                      ) : contactsData?.data && contactsData.data.length > 0 ? (
                        contactsData.data.map((contact) => (
                          <Pressable
                            key={contact.id}
                            onPress={() => handleSelectContact(contact)}
                            className="flex-row items-center border-b border-secondary-100 p-3 active:bg-secondary-50"
                          >
                            <Avatar name={`${contact.firstName} ${contact.lastName}`} size="sm" className="mr-3" />
                            <View>
                              <Text className="font-medium text-secondary-900">
                                {contact.firstName} {contact.lastName}
                              </Text>
                              <Text className="text-sm text-secondary-500">
                                {contact.email || contact.phone}
                              </Text>
                            </View>
                          </Pressable>
                        ))
                      ) : (
                        <View className="p-4">
                          <Text className="text-center text-secondary-500">No contacts found</Text>
                        </View>
                      )}
                    </View>
                  )}
                </View>
              )}
            </View>

            {/* Pricing */}
            <View className="mt-3 bg-white px-4 py-4">
              <Text className="mb-3 text-sm font-medium uppercase text-secondary-500">Pricing</Text>

              {/* Discount */}
              <View className="mb-4">
                <Text className="mb-1 text-sm text-secondary-600">Discount Amount</Text>
                <View className="flex-row items-center rounded-lg border border-secondary-200 px-3 py-2">
                  <Text className="mr-2 text-secondary-500">R</Text>
                  <TextInput
                    value={discount}
                    onChangeText={setDiscount}
                    placeholder="0"
                    placeholderTextColor="#94a3b8"
                    keyboardType="numeric"
                    className="flex-1 text-base text-secondary-900"
                  />
                </View>
              </View>

              {/* Summary */}
              <View className="mt-2 rounded-lg bg-secondary-50 p-3">
                <View className="flex-row justify-between py-1">
                  <Text className="text-secondary-600">Subtotal</Text>
                  <Text className="text-secondary-900">{formatCurrency(subtotal)}</Text>
                </View>
                {discountAmount > 0 && (
                  <View className="flex-row justify-between py-1">
                    <Text className="text-secondary-600">Discount</Text>
                    <Text className="text-danger-600">-{formatCurrency(discountAmount)}</Text>
                  </View>
                )}
                <View className="mt-2 flex-row justify-between border-t border-secondary-200 pt-2">
                  <Text className="text-lg font-semibold text-secondary-900">Total Due</Text>
                  <Text className="text-lg font-bold text-primary-600">{formatCurrency(total)}</Text>
                </View>
              </View>
            </View>

            {/* Invoice Options */}
            <View className="mt-3 bg-white px-4 py-4">
              <Text className="mb-3 text-sm font-medium uppercase text-secondary-500">Invoice Options</Text>

              {/* Due Date */}
              <View className="mb-4">
                <Text className="mb-1 text-sm text-secondary-600">Payment Due In</Text>
                <View className="flex-row items-center rounded-lg border border-secondary-200 px-3 py-2">
                  <TextInput
                    value={dueDays}
                    onChangeText={setDueDays}
                    placeholder="30"
                    placeholderTextColor="#94a3b8"
                    keyboardType="numeric"
                    className="flex-1 text-base text-secondary-900"
                  />
                  <Text className="text-secondary-500">days</Text>
                </View>
              </View>

              {/* Notes */}
              <View>
                <Text className="mb-1 text-sm text-secondary-600">Notes (optional)</Text>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Add any notes for this invoice..."
                  placeholderTextColor="#94a3b8"
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  className="rounded-lg border border-secondary-200 p-3 text-base text-secondary-900"
                  style={{ minHeight: 80 }}
                />
              </View>
            </View>

            {/* Bottom spacing */}
            <View className="h-4" />
          </ScrollView>

          {/* Submit Button */}
          <View className="border-t border-secondary-200 bg-white px-4 py-4">
            <Button
              title="Create Invoice"
              onPress={handleCreateInvoice}
              loading={createInvoice.isPending}
              disabled={!selectedContact || createInvoice.isPending}
              size="lg"
            />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  )
}
