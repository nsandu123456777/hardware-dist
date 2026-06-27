/**
 * Push Notifications Hook
 *
 * Manages browser push notification permissions and displays notifications
 * when the page is not focused.
 */

import { useState, useEffect, useCallback } from 'react'

type NotificationPermission = 'default' | 'granted' | 'denied'

interface PushNotificationOptions {
  title: string
  body: string
  icon?: string
  tag?: string
  onClick?: () => void
}

interface UsePushNotificationsReturn {
  permission: NotificationPermission
  isSupported: boolean
  requestPermission: () => Promise<NotificationPermission>
  showNotification: (options: PushNotificationOptions) => void
}

// Check if browser supports notifications
const isNotificationSupported = (): boolean => {
  return typeof window !== 'undefined' && 'Notification' in window
}

export function usePushNotifications(): UsePushNotificationsReturn {
  const [permission, setPermission] = useState<NotificationPermission>(
    isNotificationSupported() ? Notification.permission : 'denied'
  )

  const isSupported = isNotificationSupported()

  // Update permission state when it changes externally
  useEffect(() => {
    if (!isSupported) return

    // Check permission on mount
    setPermission(Notification.permission)

    // Some browsers support the permissionchange event
    const handlePermissionChange = () => {
      setPermission(Notification.permission)
    }

    // Try to add event listener (not supported in all browsers)
    try {
      navigator.permissions?.query({ name: 'notifications' }).then((status) => {
        status.onchange = handlePermissionChange
      })
    } catch {
      // Ignore if permissions API not available
    }
  }, [isSupported])

  // Request permission from the user
  const requestPermission = useCallback(async (): Promise<NotificationPermission> => {
    if (!isSupported) {
      return 'denied'
    }

    if (permission === 'granted') {
      return 'granted'
    }

    try {
      const result = await Notification.requestPermission()
      setPermission(result)
      return result
    } catch (error) {
      console.error('Failed to request notification permission:', error)
      return 'denied'
    }
  }, [isSupported, permission])

  // Show a notification (only if page is not focused and permission granted)
  const showNotification = useCallback(
    ({ title, body, icon = '/favicon.ico', tag, onClick }: PushNotificationOptions) => {
      // Only show if permission granted and page is not focused
      if (!isSupported || permission !== 'granted') {
        return
      }

      // Don't show if page is focused
      if (document.hasFocus()) {
        return
      }

      try {
        const notification = new Notification(title, {
          body,
          icon,
          tag, // Tag prevents duplicate notifications
          badge: '/favicon.ico',
        })

        // Handle click
        notification.onclick = () => {
          // Focus the window
          window.focus()

          // Call custom handler
          onClick?.()

          // Close the notification
          notification.close()
        }

        // Auto-close after 5 seconds
        setTimeout(() => {
          notification.close()
        }, 5000)
      } catch (error) {
        console.error('Failed to show notification:', error)
      }
    },
    [isSupported, permission]
  )

  return {
    permission,
    isSupported,
    requestPermission,
    showNotification,
  }
}
