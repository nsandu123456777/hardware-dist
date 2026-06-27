import { View, Text, ScrollView, TextInput, Pressable, Alert, ActivityIndicator } from 'react-native'
import { useState } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { router, Stack } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useCreateContact, type CreateContactInput } from '@/hooks/api/useContacts'
import { Button } from '@/components/ui'
import type { ContactStatus } from '@/types/api'

const lifecycleStages: { key: ContactStatus; label: string; color: string }[] = [
  { key: 'lead', label: 'Lead', color: '#dc2626' },
  { key: 'qualified', label: 'Qualified', color: '#f59e0b' },
  { key: 'opportunity', label: 'Opportunity', color: '#8b5cf6' },
  { key: 'customer', label: 'Customer', color: '#16a34a' },
]

interface FormInputProps {
  label: string
  value: string
  onChangeText: (text: string) => void
  placeholder?: string
  keyboardType?: 'default' | 'email-address' | 'phone-pad'
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters'
  required?: boolean
}

function FormInput({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  required,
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
        className="rounded-lg border border-secondary-200 bg-white px-4 py-3 text-base text-secondary-900"
      />
    </View>
  )
}

export default function CreateContactScreen() {
  const [formData, setFormData] = useState<CreateContactInput>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    mobile: '',
    source: '',
  })
  const [lifecycleStage, setLifecycleStage] = useState<ContactStatus>('lead')

  const createContact = useCreateContact()

  const updateField = (field: keyof CreateContactInput, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async () => {
    if (!formData.firstName.trim()) {
      Alert.alert('Error', 'First name is required')
      return
    }
    if (!formData.lastName.trim()) {
      Alert.alert('Error', 'Last name is required')
      return
    }

    const data: CreateContactInput = {
      firstName: formData.firstName.trim(),
      lastName: formData.lastName.trim(),
      email: formData.email?.trim() || undefined,
      phone: formData.phone?.trim() || undefined,
      mobile: formData.mobile?.trim() || undefined,
      source: formData.source?.trim() || undefined,
      status: lifecycleStage,
    }

    createContact.mutate(data, {
      onSuccess: (contact) => {
        router.replace(`/contacts/${contact.id}`)
      },
      onError: () => {
        Alert.alert('Error', 'Failed to create contact')
      },
    })
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: 'New Contact',
          headerStyle: { backgroundColor: '#ffffff' },
          headerShadowVisible: false,
        }}
      />
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['bottom']}>
        <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
          {/* Basic Info */}
          <View className="bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Basic Information</Text>
            <FormInput
              label="First Name"
              value={formData.firstName}
              onChangeText={(v) => updateField('firstName', v)}
              placeholder="John"
              autoCapitalize="words"
              required
            />
            <FormInput
              label="Last Name"
              value={formData.lastName}
              onChangeText={(v) => updateField('lastName', v)}
              placeholder="Doe"
              autoCapitalize="words"
              required
            />
          </View>

          {/* Contact Info */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Contact Details</Text>
            <FormInput
              label="Email"
              value={formData.email || ''}
              onChangeText={(v) => updateField('email', v)}
              placeholder="john@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <FormInput
              label="Phone"
              value={formData.phone || ''}
              onChangeText={(v) => updateField('phone', v)}
              placeholder="+27 11 123 4567"
              keyboardType="phone-pad"
            />
            <FormInput
              label="Mobile"
              value={formData.mobile || ''}
              onChangeText={(v) => updateField('mobile', v)}
              placeholder="+27 82 123 4567"
              keyboardType="phone-pad"
            />
          </View>

          {/* Lifecycle Stage */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Lifecycle Stage</Text>
            <View className="flex-row flex-wrap">
              {lifecycleStages.map((stage) => {
                const isSelected = lifecycleStage === stage.key
                return (
                  <Pressable
                    key={stage.key}
                    onPress={() => setLifecycleStage(stage.key)}
                    className={`mb-2 mr-2 rounded-full px-4 py-2 ${isSelected ? 'bg-primary-100' : 'bg-secondary-100'}`}
                  >
                    <Text className={`font-medium ${isSelected ? 'text-primary-700' : 'text-secondary-600'}`}>
                      {stage.label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>

          {/* Source */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Additional Info</Text>
            <FormInput
              label="Source"
              value={formData.source || ''}
              onChangeText={(v) => updateField('source', v)}
              placeholder="Website, Referral, Walk-in..."
            />
          </View>

          {/* Submit Button */}
          <View className="mt-6 px-4 pb-6">
            <Button
              title={createContact.isPending ? 'Creating...' : 'Create Contact'}
              onPress={handleSubmit}
              disabled={createContact.isPending || !formData.firstName.trim() || !formData.lastName.trim()}
              icon={
                createContact.isPending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="person-add-outline" size={20} color="#fff" />
                )
              }
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  )
}
