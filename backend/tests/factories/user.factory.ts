/**
 * User Factory
 *
 * Fishery factory for creating test User data.
 * Provides sensible defaults with support for overrides.
 */

import { Factory } from 'fishery'
import { User } from '../../src/generated/prisma/client.js'
import { getPrismaClient } from '../helpers/test-database.js'

/**
 * User factory for building test data
 *
 * Usage:
 * - Build (in-memory): userFactory.build({ email: 'custom@example.com' })
 * - Create (persist): await createUser({ email: 'custom@example.com' })
 */
export const userFactory = Factory.define<User>(({ sequence }) => ({
  id: `user-${sequence}`,
  email: `test${sequence}@example.com`,
  passwordHash: '$2a$10$placeholder.hash.for.testing.only.stored.here',
  firstName: `First${sequence}`,
  lastName: `Last${sequence}`,
  avatar: null,
  isActive: true,
  lastLoginAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  resetToken: null,
  resetTokenExpiry: null,
  preferences: {},
}))

/**
 * Create and persist a User to the database
 *
 * @param overrides - Partial User data to override defaults
 * @returns Promise<User> - The created User record
 */
export async function createUser(overrides?: Partial<User>): Promise<User> {
  const data = userFactory.build(overrides)
  const prisma = getPrismaClient()
  return prisma.user.create({ data })
}
