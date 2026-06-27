/**
 * Shared user creation utilities
 *
 * Provides reusable functions for creating users and tenant memberships
 * to avoid code duplication across services (TenantService, BranchStaffService, etc.)
 */

import bcrypt from 'bcrypt'
import type { PrismaClient } from '../generated/prisma/client.js'

const BCRYPT_ROUNDS = 12

// Type for Prisma transaction client (excludes transaction-related methods)
// Exported so callers can use it for type assertions when passing transaction clients
export type TransactionClient = Omit<
  PrismaClient,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
>

export interface CreateUserInput {
  email: string
  firstName: string
  lastName: string
}

export interface CreateTenantMembershipInput {
  tenantId: string
  userId: string
  roleId: string
  invitedBy: string
  isOwner?: boolean
  isCorporate?: boolean
}

/**
 * Creates a user if they don't already exist.
 * Returns the user (existing or newly created).
 *
 * Uses transaction client if provided, otherwise can be used standalone.
 *
 * @param tx - Prisma client or transaction client
 * @param input - User creation input (email, firstName, lastName)
 * @returns The user record (existing or newly created)
 */
export async function createUserIfNotExists(
  tx: TransactionClient,
  input: CreateUserInput
): Promise<{ id: string; email: string; firstName: string; lastName: string; isNew: boolean }> {
  const normalizedEmail = input.email.toLowerCase()

  // Check if user already exists
  const existingUser = await tx.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, email: true, firstName: true, lastName: true },
  })

  if (existingUser) {
    return { ...existingUser, isNew: false }
  }

  // Create new user with temporary password (they'll need to reset it)
  const tempPassword = Math.random().toString(36).slice(-12)
  const passwordHash = await bcrypt.hash(tempPassword, BCRYPT_ROUNDS)

  const newUser = await tx.user.create({
    data: {
      email: normalizedEmail,
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
    },
    select: { id: true, email: true, firstName: true, lastName: true },
  })

  // TODO: Send invitation email with password reset link

  return { ...newUser, isNew: true }
}

/**
 * Creates a tenant membership for a user.
 *
 * @param tx - Prisma client or transaction client
 * @param input - Tenant membership input
 * @returns The created TenantUser record
 */
export async function createTenantMembership(tx: TransactionClient, input: CreateTenantMembershipInput) {
  return tx.tenantUser.create({
    data: {
      tenantId: input.tenantId,
      userId: input.userId,
      roleId: input.roleId,
      isOwner: input.isOwner ?? false,
      isCorporate: input.isCorporate ?? false,
      invitedBy: input.invitedBy,
    },
    include: {
      user: true,
      role: true,
    },
  })
}

/**
 * Checks if a user is already a member of a tenant.
 *
 * @param tx - Prisma client or transaction client
 * @param tenantId - The tenant ID
 * @param userId - The user ID
 * @returns true if user is already a member
 */
export async function isUserTenantMember(tx: TransactionClient, tenantId: string, userId: string): Promise<boolean> {
  const membership = await tx.tenantUser.findUnique({
    where: {
      tenantId_userId: { tenantId, userId },
    },
  })
  return membership !== null
}
