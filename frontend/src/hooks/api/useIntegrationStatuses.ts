import { useMemo } from 'react'
import { useEmailConnections } from './useEmailConnections'
import { useIntegrationsStatus } from './useIntegrations'
import { useChannels } from './useChannels'

export interface IntegrationStatus {
  installed: boolean
  connectionCount: number
}

/**
 * Unified hook that aggregates connection status from all integration sources.
 * Used by IntegrationCard to show "Installed" badge.
 */
export function useIntegrationStatuses(): Map<string, IntegrationStatus> {
  const { data: emailConnections } = useEmailConnections()
  const { data: integrationsStatus } = useIntegrationsStatus()
  const { data: channels } = useChannels()

  return useMemo(() => {
    const statusMap = new Map<string, IntegrationStatus>()

    // Email connections (gmail, outlook, imap)
    if (emailConnections) {
      const gmailCount = emailConnections.filter((c) => c.provider === 'gmail').length
      const outlookCount = emailConnections.filter((c) => c.provider === 'outlook').length
      const imapCount = emailConnections.filter((c) => c.provider === 'imap').length

      statusMap.set('gmail', { installed: gmailCount > 0, connectionCount: gmailCount })
      statusMap.set('outlook', { installed: outlookCount > 0, connectionCount: outlookCount })
      statusMap.set('imap', { installed: imapCount > 0, connectionCount: imapCount })
    }

    // Calendar & Zoom (from integrations status)
    if (integrationsStatus) {
      statusMap.set('google-calendar', {
        installed: integrationsStatus.calendar.google !== null,
        connectionCount: integrationsStatus.calendar.google !== null ? 1 : 0,
      })
      statusMap.set('zoom', {
        installed: integrationsStatus.zoom !== null,
        connectionCount: integrationsStatus.zoom !== null ? 1 : 0,
      })
    }

    // Channels (sms, whatsapp, telegram, webchat, facebook, instagram)
    if (channels) {
      const channelTypeMap = {
        sms: 'sms',
        whatsapp: 'whatsapp',
        telegram: 'telegram',
        chat: 'webchat', // 'chat' in Channel type maps to 'webchat' in our integrations
        facebook: 'facebook',
        instagram: 'instagram',
      } as const

      for (const [channelType, integrationId] of Object.entries(channelTypeMap)) {
        const count = channels.filter((c) => c.type === channelType).length
        statusMap.set(integrationId, { installed: count > 0, connectionCount: count })
      }
    }

    return statusMap
  }, [emailConnections, integrationsStatus, channels])
}
