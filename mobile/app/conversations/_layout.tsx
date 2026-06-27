import { Stack } from 'expo-router'

export default function ConversationsLayout() {
  return (
    <Stack
      screenOptions={{
        headerBackTitle: 'Back',
        headerTintColor: '#dc2626',
      }}
    />
  )
}
