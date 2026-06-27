/**
 * Tenant Factory
 *
 * Fishery factory for creating test Tenant data.
 * Provides sensible defaults with support for overrides.
 */

import { Factory } from 'fishery'
import { Tenant, TenantType } from '../../src/generated/prisma/client.js'
import { getPrismaClient } from '../helpers/test-database.js'

/**
 * Tenant factory for building test data
 *
 * Usage:
 * - Build (in-memory): tenantFactory.build({ name: 'Custom' })
 * - Create (persist): await createTenant({ name: 'Custom' })
 */
export const tenantFactory = Factory.define<Tenant>(({ sequence }) => ({
  id: `tenant-${sequence}`,
  parentTenantId: null,
  type: TenantType.client,
  name: `Tenant ${sequence}`,
  slug: `tenant-${sequence}`,
  customDomain: null,
  isReseller: false,
  isActive: true,
  settings: {},
  branding: {},
  featureFlags: {},
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
  companyName: null,
  dataRetentionDays: 365,
  physicalAddress: null,
  privacyPolicyUrl: null,
  requireDoubleOptIn: false,
  trackingDisclosure: null,
  unsubscribeUrl: null,
  companySize: null,
  industry: null,
  website: null,
}))

/**
 * Create and persist a Tenant to the database
 *
 * @param overrides - Partial Tenant data to override defaults
 * @returns Promise<Tenant> - The created Tenant record
 */
export async function createTenant(overrides?: Partial<Tenant>): Promise<Tenant> {
  const data = tenantFactory.build(overrides)
  const prisma = getPrismaClient()
  return prisma.tenant.create({ data })
}
