/**
 * Tenant Provisioning Service
 *
 * Handles provisioning of external services (like Chatwoot) for tenants.
 * Called during tenant creation and can retry for existing tenants.
 *
 * Security notes:
 * - API access tokens are encrypted before storage
 * - Webhook secrets are encrypted before storage
 * - All sensitive data uses AES-256-GCM encryption
 */

import { prisma } from '../../config/index.js'
import { chatwootPlatformService } from '../chatwoot/chatwoot.platform.service.js'
import { logger } from '../../utils/logger.js'
import { encrypt, generateSecureToken } from '../../utils/encryption.js'

interface ProvisioningResult {
  success: boolean
  chatwootAccountId?: number
  error?: string
}

interface ProvisioningStatus {
  chatwoot: {
    provisioned: boolean
    accountId?: number
    status?: string
  }
}

class TenantProvisioningService {
  /**
   * Provision all external services for a new tenant
   * Called after tenant record is created
   */
  async provisionTenant(
    tenantId: string,
    tenantName: string,
    adminEmail: string,
    adminName: string
  ): Promise<ProvisioningResult> {
    logger.info({ tenantId, tenantName }, 'Starting tenant provisioning')

    // Check if Chatwoot is configured
    if (!chatwootPlatformService.isConfigured()) {
      logger.warn({ tenantId }, 'Chatwoot not configured, skipping provisioning')
      return { success: true } // Don't fail tenant creation
    }

    // Check if already provisioned (look for any connection for this tenant)
    const existingConnection = await prisma.chatwootConnection.findFirst({
      where: { tenantId },
    })

    if (existingConnection) {
      logger.info({ tenantId, accountId: existingConnection.accountId }, 'Tenant already has Chatwoot connection')
      return { success: true, chatwootAccountId: existingConnection.accountId }
    }

    try {
      // 1. Create Chatwoot account
      const account = await chatwootPlatformService.createAccount(tenantName, adminEmail)
      logger.info({ tenantId, chatwootAccountId: account.id }, 'Chatwoot account created')

      // 2. Create admin user in Chatwoot
      const accountUser = await chatwootPlatformService.createAccountUser(
        account.id,
        adminEmail,
        adminName,
        'administrator'
      )
      logger.info({ tenantId, chatwootUserId: accountUser.user_id }, 'Chatwoot user created')

      // 3. Generate webhook secret (cryptographically secure)
      const webhookSecretPlain = generateSecureToken(32)

      // 4. Get the webhook URL
      const webhookUrl = chatwootPlatformService.getZorahWebhookUrl(account.id)

      // 5. Store connection in Zorah DB with ENCRYPTED sensitive fields
      const accessToken = accountUser.access_token || ''
      const connection = await prisma.chatwootConnection.create({
        data: {
          tenantId,
          name: 'Primary Chatwoot',
          baseUrl: process.env.CHATWOOT_BASE_URL!,
          accountId: account.id,
          apiAccessToken: accessToken ? encrypt(accessToken) : '', // ENCRYPTED
          webhookSecret: encrypt(webhookSecretPlain), // ENCRYPTED
          webhookUrl,
          status: 'active',
        },
      })

      logger.info({ tenantId, connectionId: connection.id }, 'Chatwoot connection stored')

      // 6. Configure webhook in Chatwoot (if we have an access token)
      if (accountUser.access_token) {
        try {
          await chatwootPlatformService.configureWebhook(account.id, accountUser.access_token, webhookUrl)
          logger.info({ tenantId, webhookUrl }, 'Chatwoot webhook configured')
        } catch (webhookError: any) {
          // Non-fatal - webhook can be configured later
          logger.warn({ tenantId, error: webhookError.message }, 'Failed to configure webhook, can be done manually')
        }
      }

      logger.info({ tenantId, chatwootAccountId: account.id }, 'Tenant provisioning complete')

      return {
        success: true,
        chatwootAccountId: account.id,
      }
    } catch (error: any) {
      logger.error({ tenantId, error: error.message }, 'Tenant provisioning failed')

      // Don't fail tenant creation - Chatwoot can be provisioned later
      return {
        success: false,
        error: error.message,
      }
    }
  }

  /**
   * Deprovision tenant's external services (when tenant is deleted)
   */
  async deprovisionTenant(tenantId: string): Promise<void> {
    logger.info({ tenantId }, 'Starting tenant deprovisioning')

    const connections = await prisma.chatwootConnection.findMany({
      where: { tenantId },
    })

    if (connections.length === 0) {
      logger.info({ tenantId }, 'No Chatwoot connections to deprovision')
      return
    }

    for (const connection of connections) {
      try {
        // Delete Chatwoot account
        await chatwootPlatformService.deleteAccount(connection.accountId)
        logger.info({ tenantId, chatwootAccountId: connection.accountId }, 'Chatwoot account deleted')
      } catch (error: any) {
        logger.error(
          { tenantId, chatwootAccountId: connection.accountId, error: error.message },
          'Failed to delete Chatwoot account'
        )
        // Continue with local cleanup anyway
      }

      // Delete local connection record
      await prisma.chatwootConnection.delete({
        where: { id: connection.id },
      })
    }

    logger.info({ tenantId }, 'Tenant deprovisioning complete')
  }

  /**
   * Check if a tenant is fully provisioned
   */
  async getProvisioningStatus(tenantId: string): Promise<ProvisioningStatus> {
    const connection = await prisma.chatwootConnection.findFirst({
      where: { tenantId },
      select: { accountId: true, status: true },
    })

    return {
      chatwoot: {
        provisioned: !!connection,
        accountId: connection?.accountId,
        status: connection?.status,
      },
    }
  }

  /**
   * Retry provisioning for a tenant that failed initially
   */
  async retryProvisioning(tenantId: string): Promise<ProvisioningResult> {
    // Get tenant details
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
    })

    if (!tenant) {
      return { success: false, error: 'Tenant not found' }
    }

    // Find the owner user for this tenant
    const tenantOwner = await prisma.tenantUser.findFirst({
      where: {
        tenantId: tenant.id,
        isOwner: true,
      },
      include: {
        user: true,
      },
    })

    if (!tenantOwner) {
      return { success: false, error: 'No owner user found for tenant' }
    }

    const adminUser = tenantOwner.user

    return this.provisionTenant(
      tenant.id,
      tenant.name,
      adminUser.email,
      `${adminUser.firstName} ${adminUser.lastName}`.trim() || adminUser.email
    )
  }
}

export const tenantProvisioningService = new TenantProvisioningService()
