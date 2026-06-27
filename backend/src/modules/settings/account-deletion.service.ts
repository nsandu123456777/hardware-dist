import { prisma } from '../../config/database.js'
import { logger } from '../../utils/logger.js'
import { NotFoundError, UnauthorizedError, BadRequestError } from '../../utils/errors.js'
import bcrypt from 'bcrypt'
import { verifyTwoFactorCode } from './security.service.js'

interface DeleteAccountRequest {
  userId: string
  tenantId: string
  password: string
  twoFactorCode?: string
  confirmEmail: string
}

export async function initiateAccountDeletion(request: DeleteAccountRequest) {
  const { userId, tenantId, password, confirmEmail, twoFactorCode } = request

  // 1. Verify user identity
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      tenantUsers: {
        include: { tenant: true },
      },
    },
  })

  if (!user) {
    throw new NotFoundError('User', userId)
  }

  if (user.email !== confirmEmail) {
    throw new BadRequestError('Email confirmation does not match')
  }

  // 2. Verify password
  const isValidPassword = await bcrypt.compare(password, user.passwordHash)
  if (!isValidPassword) {
    throw new UnauthorizedError('Invalid password')
  }

  // 3. Check if 2FA enabled - require code
  const twoFactor = await prisma.twoFactorAuth.findUnique({ where: { userId } })
  if (twoFactor?.verified && !twoFactorCode) {
    throw new BadRequestError('Two-factor authentication code required')
  }
  if (twoFactor?.verified) {
    const isValidCode = await verifyTwoFactorCode(userId, twoFactorCode!)
    if (!isValidCode) {
      throw new UnauthorizedError('Invalid 2FA code')
    }
  }

  // 4. Check if user is last admin in any tenant
  for (const membership of user.tenantUsers) {
    if (membership.isOwner) {
      const ownerCount = await prisma.tenantUser.count({
        where: { tenantId: membership.tenantId, isOwner: true },
      })
      if (ownerCount === 1) {
        throw new BadRequestError(
          `Cannot delete account: You are the only owner in "${membership.tenant.name}". ` +
            'Please assign another owner before deleting your account.'
        )
      }
    }
  }

  // 5. Schedule deletion (30-day grace period per GDPR best practice)
  const deletionDate = new Date()
  deletionDate.setDate(deletionDate.getDate() + 30)

  await prisma.user.update({
    where: { id: userId },
    data: {
      deletionScheduledAt: deletionDate,
      deletionRequestedAt: new Date(),
    },
  })

  // 6. Revoke all sessions and tokens
  await Promise.all([
    prisma.session.updateMany({
      where: { userId },
      data: { revokedAt: new Date() },
    }),
    prisma.refreshToken.updateMany({
      where: { userId },
      data: { revokedAt: new Date() },
    }),
  ])

  logger.info({ userId, deletionDate }, 'Account deletion scheduled')

  return {
    message: 'Account deletion scheduled',
    deletionDate: deletionDate.toISOString(),
    gracePeriodDays: 30,
  }
}

export async function cancelAccountDeletion(userId: string, password: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user) {
    throw new NotFoundError('User', userId)
  }
  if (!user.deletionScheduledAt) {
    throw new BadRequestError('No deletion scheduled')
  }

  const isValidPassword = await bcrypt.compare(password, user.passwordHash)
  if (!isValidPassword) {
    throw new UnauthorizedError('Invalid password')
  }

  await prisma.user.update({
    where: { id: userId },
    data: {
      deletionScheduledAt: null,
      deletionRequestedAt: null,
    },
  })

  logger.info({ userId }, 'Account deletion cancelled')

  return { message: 'Account deletion cancelled' }
}

// Background job to execute scheduled deletions
export async function executeScheduledDeletions() {
  const usersToDelete = await prisma.user.findMany({
    where: {
      deletionScheduledAt: { lte: new Date() },
    },
  })

  for (const user of usersToDelete) {
    await executeAccountDeletion(user.id)
  }

  logger.info({ count: usersToDelete.length }, 'Scheduled account deletions executed')
}

async function executeAccountDeletion(userId: string) {
  logger.info({ userId }, 'Executing account deletion')

  // Cascade delete user data (GDPR compliant)
  await prisma.$transaction([
    // Delete personal data
    prisma.userNotificationPreferences.deleteMany({ where: { userId } }),
    prisma.userPreferences.deleteMany({ where: { userId } }),
    prisma.twoFactorAuth.deleteMany({ where: { userId } }),
    prisma.session.deleteMany({ where: { userId } }),
    prisma.loginHistory.deleteMany({ where: { userId } }),
    prisma.refreshToken.deleteMany({ where: { userId } }),

    // Remove from tenants
    prisma.tenantUser.deleteMany({ where: { userId } }),

    // Finally delete user
    prisma.user.delete({ where: { id: userId } }),
  ])

  logger.info({ userId }, 'Account deletion completed')
}

export async function getDeletionStatus(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { deletionScheduledAt: true, deletionRequestedAt: true },
  })

  return {
    scheduled: !!user?.deletionScheduledAt,
    deletionDate: user?.deletionScheduledAt,
    requestedAt: user?.deletionRequestedAt,
  }
}
