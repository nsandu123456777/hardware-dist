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
import { router, Stack } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useAuthStore } from '@/store/auth'
import { Avatar, Button } from '@/components/ui'

interface FormInputProps {
  label: string
  value: string
  onChangeText: (text: string) => void
  placeholder?: string
  keyboardType?: 'default' | 'email-address' | 'phone-pad'
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters'
  editable?: boolean
}

function FormInput({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  editable = true,
}: FormInputProps) {
  return (
    <View className="mb-4">
      <Text className="mb-1 text-sm font-medium text-secondary-700">{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94a3b8"
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        editable={editable}
        className={`rounded-lg border border-secondary-200 px-4 py-3 text-base ${
          editable ? 'bg-white text-secondary-900' : 'bg-secondary-100 text-secondary-500'
        }`}
      />
    </View>
  )
}

export default function ProfileSettingsScreen() {
  const { user } = useAuthStore()

  const [firstName, setFirstName] = useState(user?.firstName || '')
  const [lastName, setLastName] = useState(user?.lastName || '')
  const [email, setEmail] = useState(user?.email || '')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (user) {
      setFirstName(user.firstName)
      setLastName(user.lastName)
      setEmail(user.email)
    }
  }, [user])

  const handleSave = async () => {
    if (!firstName.trim() || !lastName.trim()) {
      Alert.alert('Error', 'Please fill in all required fields')
      return
    }

    setIsSaving(true)
    try {
      // TODO: Implement actual API call to update profile
      await new Promise((resolve) => setTimeout(resolve, 1000))
      Alert.alert('Success', 'Profile updated successfully')
    } catch {
      Alert.alert('Error', 'Failed to update profile')
    } finally {
      setIsSaving(false)
    }
  }

  const handleChangePassword = () => {
    router.push('/settings/change-password' as any)
  }

  const fullName = `${firstName} ${lastName}`

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Profile',
          headerStyle: { backgroundColor: '#ffffff' },
          headerShadowVisible: false,
        }}
      />
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['bottom']}>
        <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
          {/* Avatar Section */}
          <View className="items-center bg-white px-4 py-6">
            <View className="relative">
              <Avatar name={fullName} src={user?.avatar} size="xl" />
              <Pressable className="absolute -bottom-1 -right-1 h-8 w-8 items-center justify-center rounded-full bg-primary-600">
                <Ionicons name="camera" size={16} color="#ffffff" />
              </Pressable>
            </View>
            <Text className="mt-3 text-lg font-semibold text-secondary-900">{fullName}</Text>
            <Text className="text-sm text-secondary-500">{email}</Text>
          </View>

          {/* Personal Information */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Personal Information</Text>
            <FormInput
              label="First Name"
              value={firstName}
              onChangeText={setFirstName}
              placeholder="Enter first name"
              autoCapitalize="words"
            />
            <FormInput
              label="Last Name"
              value={lastName}
              onChangeText={setLastName}
              placeholder="Enter last name"
              autoCapitalize="words"
            />
            <FormInput
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="Enter email"
              keyboardType="email-address"
              autoCapitalize="none"
              editable={false}
            />
          </View>

          {/* Security */}
          <View className="mt-3 bg-white px-4 py-4">
            <Text className="mb-4 text-lg font-semibold text-secondary-900">Security</Text>
            <Pressable
              onPress={handleChangePassword}
              className="flex-row items-center rounded-lg border border-secondary-200 bg-white px-4 py-3"
            >
              <Ionicons name="key-outline" size={20} color="#64748b" />
              <Text className="ml-3 flex-1 text-base text-secondary-900">Change Password</Text>
              <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
            </Pressable>
          </View>

          {/* Save Button */}
          <View className="mt-6 px-4 pb-6">
            <Button
              title={isSaving ? 'Saving...' : 'Save Changes'}
              onPress={handleSave}
              disabled={isSaving}
              icon={
                isSaving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="checkmark" size={20} color="#fff" />
                )
              }
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    </>
  )
}
