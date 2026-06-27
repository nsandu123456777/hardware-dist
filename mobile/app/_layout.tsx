import '../global.css'
import { useEffect } from 'react'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { QueryClientProvider } from '@tanstack/react-query'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { queryClient } from '@/lib/queryClient'
import { useAuthStore } from '@/store/auth'
import { WebSocketProvider } from '@/providers/WebSocketProvider'
import { View, ActivityIndicator } from 'react-native'

function AuthInitializer({ children }: { children: React.ReactNode }) {
  const { initialize, isInitialized, isLoading } = useAuthStore()

  useEffect(() => {
    initialize()
  }, [initialize])

  if (!isInitialized || isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-secondary-900">
        <ActivityIndicator size="large" color="#3b82f6" />
      </View>
    )
  }

  return <>{children}</>
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <AuthInitializer>
          <WebSocketProvider>
            <StatusBar style="auto" />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="activities" />
              <Stack.Screen name="contacts" />
              <Stack.Screen name="deals" />
              <Stack.Screen name="conversations" />
              <Stack.Screen name="settings" />
              <Stack.Screen name="test-drives" />
              <Stack.Screen name="trade-ins" />
              <Stack.Screen name="vehicles" />
            </Stack>
          </WebSocketProvider>
        </AuthInitializer>
      </QueryClientProvider>
    </GestureHandlerRootView>
  )
}
