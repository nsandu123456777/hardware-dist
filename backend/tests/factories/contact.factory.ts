/**
 * Contact Factory
 *
 * Fishery factory for creating test Contact data.
 * Requires explicit tenantId to enforce multi-tenant isolation testing.
 */

import { Factory } from 'fishery'
import { Contact, LifecycleStage } from '../../src/generated/prisma/client.js'
import { getPrismaClient } from '../helpers/test-database.js'

/**
 * Contact factory for building test data
 *
 * IMPORTANT: tenantId is REQUIRED and has no default.
 * This forces test writers to be explicit about tenant context,
 * catching isolation bugs early.
 *
 * Usage:
 * - Build: contactFactory.build({ tenantId: 'tenant-1' })
 * - Create: await createContact({ tenantId: 'tenant-1' })
 */
export const contactFactory = Factory.define<Contact>(({ sequence }) => ({
  id: `contact-${sequence}`,
  tenantId: '', // REQUIRED - must be provided explicitly
  firstName: `FirstName${sequence}`,
  lastName: `LastName${sequence}`,
  email: `contact${sequence}@example.com`,
  phone: null,
  mobile: null,
  jobTitle: null,
  department: null,
  addressLine1: null,
  addressLine2: null,
  city: null,
  state: null,
  postalCode: null,
  country: null,
  linkedinUrl: null,
  twitterHandle: null,
  lifecycleStage: LifecycleStage.lead,
  leadScore: 0,
  source: null,
  ownerId: `user-${sequence}`, // Will need to match a real user in integration tests
  companyId: null,
  customFields: {},
  tags: [],
  lastActivityAt: null,
  createdBy: `user-${sequence}`,
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
  bounceCount: 0,
  doNotCall: false,
  doNotEmail: false,
  emailConsent: false,
  emailConsentDate: null,
  emailConsentIp: null,
  emailConsentSource: null,
  lastBouncedAt: null,
  unsubscribeReason: null,
  unsubscribedAt: null,
}))

/**
 * Create and persist a Contact to the database
 *
 * @param overrides - Contact data (tenantId is REQUIRED)
 * @returns Promise<Contact> - The created Contact record
 * @throws Error if tenantId is not provided or empty
 */
export async function createContact(overrides: Partial<Contact> & { tenantId: string }): Promise<Contact> {
  if (!overrides.tenantId) {
    throw new Error('tenantId is required when creating a Contact')
  }

  const data = contactFactory.build(overrides)
  const prisma = getPrismaClient()
  return prisma.contact.create({ data })
}
