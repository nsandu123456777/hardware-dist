import { useState } from 'react'
import { View, Text, KeyboardAvoidingView, Platform, ScrollView, Pressable, Alert } from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAuthStore } from '@/store/auth'
import { Button, Input } from '@/components/ui'
import { Ionicons } from '@expo/vector-icons'
import { AxiosError } from 'axios'

export default function LoginScreen() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})

  const { login, isLoading } = useAuthStore()

  const validateForm = (): boolean => {
    const newErrors: { email?: string; password?: string } = {}

    if (!email.trim()) {
      newErrors.email = 'Email is required'
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      newErrors.email = 'Please enter a valid email'
    }

    if (!password) {
      newErrors.password = 'Password is required'
    } else if (password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleLogin = async () => {
    if (!validateForm()) return

    try {
      const result = await login({ email: email.trim().toLowerCase(), password })

      // If multiple tenants, go to tenant selection
      if (result.tenants.length > 1) {
        router.replace('/select-tenant')
      } else {
        // Single tenant, go to main app
        router.replace('/(tabs)')
      }
    } catch (error) {
      const axiosError = error as AxiosError<{ error?: { message?: string } }>
      const message = axiosError.response?.data?.error?.message || 'Invalid email or password'
      Alert.alert('Login Failed', message)
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-secondary-900">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="flex-1 justify-center px-6 py-8">
            {/* Logo / Header */}
            <View className="mb-10 items-center">
              <View className="mb-4 h-16 w-16 items-center justify-center rounded-2xl bg-primary-600">
                <Ionicons name="car-sport" size={36} color="#ffffff" />
              </View>
              <Text className="text-3xl font-bold text-white">Zorah CRM</Text>
              <Text className="mt-2 text-secondary-400">Sign in to your account</Text>
            </View>

            {/* Login Form */}
            <View className="rounded-2xl bg-white p-6">
              <Input
                label="Email"
                placeholder="you@dealership.com"
                value={email}
                onChangeText={(text) => {
                  setEmail(text)
                  if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }))
                }}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                error={errors.email}
              />

              <Input
                label="Password"
                placeholder="Enter your password"
                value={password}
                onChangeText={(text) => {
                  setPassword(text)
                  if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }))
                }}
                secureTextEntry
                autoComplete="password"
                error={errors.password}
              />

              <Pressable className="mb-6">
                <Text className="text-right text-sm text-primary-600">Forgot password?</Text>
              </Pressable>

              <Button
                title="Sign In"
                onPress={handleLogin}
                loading={isLoading}
                size="lg"
              />
            </View>

            {/* Footer */}
            <View className="mt-8 items-center">
              <Text className="text-secondary-500">
                Powered by Zorah CRM
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
