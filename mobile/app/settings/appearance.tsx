import { View, Text, ScrollView, Pressable } from 'react-native'
import { useState } from 'react'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Stack } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'

type ThemeOption = 'light' | 'dark' | 'system'

interface ThemeCardProps {
  title: string
  description: string
  icon: keyof typeof Ionicons.glyphMap
  isSelected: boolean
  onPress: () => void
}

function ThemeCard({ title, description, icon, isSelected, onPress }: ThemeCardProps) {
  return (
    <Pressable
      onPress={onPress}
      className={`mb-3 flex-row items-center rounded-xl border-2 bg-white p-4 ${
        isSelected ? 'border-primary-600' : 'border-transparent'
      }`}
    >
      <View
        className={`mr-4 h-12 w-12 items-center justify-center rounded-full ${
          isSelected ? 'bg-primary-100' : 'bg-secondary-100'
        }`}
      >
        <Ionicons name={icon} size={24} color={isSelected ? '#dc2626' : '#64748b'} />
      </View>
      <View className="flex-1">
        <Text className={`font-semibold ${isSelected ? 'text-primary-600' : 'text-secondary-900'}`}>
          {title}
        </Text>
        <Text className="text-sm text-secondary-500">{description}</Text>
      </View>
      {isSelected && (
        <View className="h-6 w-6 items-center justify-center rounded-full bg-primary-600">
          <Ionicons name="checkmark" size={16} color="#ffffff" />
        </View>
      )}
    </Pressable>
  )
}

function SectionHeader({ title }: { title: string }) {
  return (
    <Text className="mb-3 mt-6 px-4 text-xs font-semibold uppercase text-secondary-500">{title}</Text>
  )
}

export default function AppearanceSettingsScreen() {
  const [theme, setTheme] = useState<ThemeOption>('light')

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Appearance',
          headerStyle: { backgroundColor: '#ffffff' },
          headerShadowVisible: false,
        }}
      />
      <SafeAreaView className="flex-1 bg-secondary-50" edges={['bottom']}>
        <ScrollView className="flex-1" contentContainerStyle={{ paddingHorizontal: 16 }}>
          {/* Theme Selection */}
          <SectionHeader title="Theme" />
          <ThemeCard
            title="Light"
            description="Use light theme for the app"
            icon="sunny"
            isSelected={theme === 'light'}
            onPress={() => setTheme('light')}
          />
          <ThemeCard
            title="Dark"
            description="Use dark theme for the app"
            icon="moon"
            isSelected={theme === 'dark'}
            onPress={() => setTheme('dark')}
          />
          <ThemeCard
            title="System"
            description="Automatically match your device settings"
            icon="phone-portrait"
            isSelected={theme === 'system'}
            onPress={() => setTheme('system')}
          />

          {/* Info */}
          <View className="mt-6 rounded-xl bg-primary-50 p-4">
            <View className="flex-row items-center">
              <Ionicons name="information-circle" size={20} color="#dc2626" />
              <Text className="ml-2 font-medium text-primary-700">Coming Soon</Text>
            </View>
            <Text className="mt-2 text-sm text-primary-600">
              Dark mode support is coming soon. Currently, only light mode is available.
            </Text>
          </View>

          {/* Bottom spacing */}
          <View className="h-6" />
        </ScrollView>
      </SafeAreaView>
    </>
  )
}
