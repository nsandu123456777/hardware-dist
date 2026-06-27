import { Redirect } from 'expo-router'
import { useAuthStore } from '@/store/auth'

export default function Index() {
  const { isAuthenticated, currentTenantId } = useAuthStore()

  // If not authenticated, go to login
  if (!isAuthenticated) {
    return <Redirect href="/login" />
  }

  // If authenticated but no tenant selected (multi-tenant user), go to tenant selection
  if (!currentTenantId) {
    return <Redirect href="/select-tenant" />
  }

  // Otherwise, go to main app
  return <Redirect href="/(tabs)" />
}
