/**
 * Email Provider Factory
 *
 * Provides factory functions to get the appropriate email provider
 * based on connection configuration.
 */

import { prisma } from '../../../config/index.js'
import { logger } from '../../../utils/logger.js'
import { GmailProvider } from './gmail.provider.js'
import { OutlookProvider } from './outlook.provider.js'
import { ImapProvider } from './imap.provider.js'
import type { IEmailProvider } from './types.js'

// Re-export types and providers
export * from './types.js'
export { GmailProvider } from './gmail.provider.js'
export { OutlookProvider } from './outlook.provider.js'
export { ImapProvider } from './imap.provider.js'

/**
 * Get email provider for a specific connection
 *
 * @param connectionId - The email connection ID
 * @returns The appropriate email provider instance
 * @throws Error if connection not found or provider type unknown
 */
export async function getEmailProvider(connectionId: string): Promise<IEmailProvider> {
  const connection = await prisma.emailConnection.findUnique({
    where: { id: connectionId },
  })

  if (!connection) {
    throw new Error(`Email connection not found: ${connectionId}`)
  }

  if (connection.status === 'error') {
    logger.warn({ connectionId, lastError: connection.lastError }, 'Using email connection that is in error state')
  }

  return createProvider(connection.provider, connectionId, connection.tenantId)
}

/**
 * Get the default email provider for a tenant
 *
 * @param tenantId - The tenant ID
 * @returns The default email provider or null if none configured
 */
export async function getDefaultEmailProvider(tenantId: string): Promise<IEmailProvider | null> {
  // First try to find the default connection
  let connection = await prisma.emailConnection.findFirst({
    where: {
      tenantId,
      isDefault: true,
      status: 'active',
    },
  })

  // If no default, get any active connection
  if (!connection) {
    connection = await prisma.emailConnection.findFirst({
      where: {
        tenantId,
        status: 'active',
      },
      orderBy: {
        createdAt: 'asc',
      },
    })
  }

  if (!connection) {
    return null
  }

  return createProvider(connection.provider, connection.id, tenantId)
}

/**
 * Get all email providers for a tenant
 *
 * @param tenantId - The tenant ID
 * @returns Array of email provider instances
 */
export async function getTenantEmailProviders(tenantId: string): Promise<IEmailProvider[]> {
  const connections = await prisma.emailConnection.findMany({
    where: {
      tenantId,
      status: 'active',
    },
  })

  return connections.map((conn) => createProvider(conn.provider, conn.id, conn.tenantId))
}

/**
 * Create a provider instance based on type
 *
 * @param provider - The provider type
 * @param connectionId - The connection ID
 * @param tenantId - The tenant ID
 * @returns The appropriate provider instance
 */
function createProvider(
  provider: 'gmail' | 'outlook' | 'imap',
  connectionId: string,
  tenantId: string
): IEmailProvider {
  switch (provider) {
    case 'gmail':
      return new GmailProvider(connectionId, tenantId)
    case 'outlook':
      return new OutlookProvider(connectionId, tenantId)
    case 'imap':
      return new ImapProvider(connectionId, tenantId)
    default:
      throw new Error(`Unknown email provider type: ${provider}`)
  }
}

/**
 * Validate that a connection can be used
 *
 * @param connectionId - The connection ID to validate
 * @returns Validation result with details
 */
export async function validateConnection(connectionId: string): Promise<{
  valid: boolean
  error?: string
  provider?: IEmailProvider
}> {
  try {
    const provider = await getEmailProvider(connectionId)
    const result = await provider.testConnection()

    if (!result.success) {
      return {
        valid: false,
        error: result.error || 'Connection test failed',
      }
    }

    return {
      valid: true,
      provider,
    }
  } catch (error) {
    return {
      valid: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

/**
 * Refresh tokens for all connections that need it
 *
 * This should be called periodically (e.g., via cron job)
 * to ensure OAuth tokens don't expire.
 */
export async function refreshExpiringTokens(): Promise<{
  refreshed: number
  failed: number
  errors: Array<{ connectionId: string; error: string }>
}> {
  const result = {
    refreshed: 0,
    failed: 0,
    errors: [] as Array<{ connectionId: string; error: string }>,
  }

  // Find connections with tokens expiring in the next 10 minutes
  const tenMinutesFromNow = new Date(Date.now() + 10 * 60 * 1000)

  const expiringConnections = await prisma.emailConnection.findMany({
    where: {
      status: 'active',
      tokenExpiresAt: {
        lte: tenMinutesFromNow,
      },
      refreshToken: {
        not: null,
      },
    },
  })

  for (const connection of expiringConnections) {
    try {
      const provider = createProvider(connection.provider, connection.id, connection.tenantId)

      await provider.refreshTokenIfNeeded()
      result.refreshed++

      logger.info({ connectionId: connection.id }, 'Token refreshed proactively')
    } catch (error) {
      result.failed++
      result.errors.push({
        connectionId: connection.id,
        error: error instanceof Error ? error.message : 'Unknown error',
      })

      logger.error({ connectionId: connection.id, error }, 'Failed to refresh token proactively')
    }
  }

  return result
}
