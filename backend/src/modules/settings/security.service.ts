import crypto from 'crypto'
import bcrypt from 'bcrypt'
import { prisma } from '../../config/database.js'
import * as OTPAuth from 'otpauth'

// TOTP configuration
const TOTP_CONFIG = {
  issuer: 'Zorah CRM',
  algorithm: 'SHA1' as const,
  digits: 6,
  period: 30,
}

function createTOTP(secret: string, label: string): OTPAuth.TOTP {
  return new OTPAuth.TOTP({
    issuer: TOTP_CONFIG.issuer,
    label,
    algorithm: TOTP_CONFIG.algorithm,
    digits: TOTP_CONFIG.digits,
    period: TOTP_CONFIG.period,
    secret: OTPAuth.Secret.fromBase32(secret),
  })
}

function generateSecret(): string {
  const secret = new OTPAuth.Secret({ size: 20 })
  return secret.base32
}

// ============================================
// TWO-FACTOR AUTHENTICATION
// ============================================

export async function getTwoFactorStatus(userId: string) {
  const twoFactor = await prisma.twoFactorAuth.findUnique({
    where: { userId },
  })

  return {
    isEnabled: twoFactor?.verified ?? false,
    enabledAt: twoFactor?.enabledAt ?? null,
    // Backup codes are now hashed, just return count
    backupCodesRemaining: twoFactor?.backupCodes?.length ?? 0,
  }
}

export async function initiateTwoFactorSetup(userId: string, _tenantId: string) {
  // Generate new secret
  const secret = generateSecret()

  // Check if user has existing setup
  const existing = await prisma.twoFactorAuth.findUnique({
    where: { userId },
  })

  if (existing?.verified) {
    throw new Error('Two-factor authentication is already enabled')
  }

  // Store or update secret (not enabled yet until verified)
  await prisma.twoFactorAuth.upsert({
    where: { userId },
    update: { secret, verified: false },
    create: {
      userId,
      secret,
      verified: false,
      backupCodes: [],
    },
  })

  // Get user email for TOTP URI
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true },
  })

  const totp = createTOTP(secret, user?.email || userId)
  const otpAuthUrl = totp.toString()

  return {
    secret,
    otpAuthUrl,
    // QR code can be generated client-side from otpAuthUrl
  }
}

export async function verifyAndEnableTwoFactor(userId: string, token: string) {
  const twoFactor = await prisma.twoFactorAuth.findUnique({
    where: { userId },
  })

  if (!twoFactor?.secret) {
    throw new Error('Two-factor setup not initiated')
  }

  if (twoFactor.verified) {
    throw new Error('Two-factor authentication is already enabled')
  }

  // Get user email for TOTP
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true },
  })

  // Verify the token
  const totp = createTOTP(twoFactor.secret, user?.email || userId)
  const delta = totp.validate({ token, window: 1 })
  const isValid = delta !== null

  if (!isValid) {
    throw new Error('Invalid verification code')
  }

  // Generate backup codes (plain text for user)
  const backupCodes = generateBackupCodes(10)

  // Hash each backup code for storage (bcrypt with cost 10)
  const hashedBackupCodes = await Promise.all(backupCodes.map((code) => bcrypt.hash(code, 10)))

  // Enable 2FA
  await prisma.twoFactorAuth.update({
    where: { userId },
    data: {
      verified: true,
      enabledAt: new Date(),
      backupCodes: hashedBackupCodes, // Store hashed codes
    },
  })

  // Revoke all sessions when 2FA is enabled (security requirement)
  await revokeAllSessions(userId).catch((error) => {
    // Log but don't fail - session revocation is a security enhancement
    console.error({ error, userId }, 'Failed to revoke sessions on 2FA enable')
  })

  return {
    success: true,
    backupCodes, // Show plain codes once to user (they save them)
  }
}

// Alias for compatibility with different naming conventions
export async function verifyTwoFactorCode(userId: string, token: string): Promise<boolean> {
  return verifyTwoFactorToken(userId, token)
}

export async function verifyTwoFactorToken(userId: string, token: string): Promise<boolean> {
  const twoFactor = await prisma.twoFactorAuth.findUnique({
    where: { userId },
  })

  if (!twoFactor?.verified || !twoFactor.secret) {
    return false
  }

  // Get user email for TOTP
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true },
  })

  // Try TOTP token first
  const totp = createTOTP(twoFactor.secret, user?.email || userId)
  const delta = totp.validate({ token, window: 1 })
  const isValidTotp = delta !== null

  if (isValidTotp) {
    return true
  }

  // Try backup code (hashed with bcrypt)
  const backupCodes = twoFactor.backupCodes || []
  const normalizedToken = token.toUpperCase().replace(/-/g, '')

  // Check against each hashed code
  for (let i = 0; i < backupCodes.length; i++) {
    const hashedCode = backupCodes[i]
    if (typeof hashedCode === 'string' && (await bcrypt.compare(normalizedToken, hashedCode))) {
      // Remove used code (one-time use)
      const remainingCodes = [...backupCodes]
      remainingCodes.splice(i, 1)

      await prisma.twoFactorAuth.update({
        where: { userId },
        data: { backupCodes: remainingCodes },
      })

      return true
    }
  }

  return false
}

export async function disableTwoFactor(userId: string, token: string) {
  // Verify current token before disabling
  const isValid = await verifyTwoFactorToken(userId, token)

  if (!isValid) {
    throw new Error('Invalid verification code')
  }

  await prisma.twoFactorAuth.delete({
    where: { userId },
  })

  // Revoke all sessions when 2FA disabled (security requirement)
  await revokeAllSessions(userId).catch((error) => {
    console.error({ error, userId }, 'Failed to revoke sessions on 2FA disable')
  })

  return { success: true }
}

export async function regenerateBackupCodes(userId: string, token: string) {
  // Verify current token
  const isValid = await verifyTwoFactorToken(userId, token)

  if (!isValid) {
    throw new Error('Invalid verification code')
  }

  // Generate new backup codes (plain text for user)
  const backupCodes = generateBackupCodes(10)

  // Hash each backup code for storage (bcrypt with cost 10)
  const hashedBackupCodes = await Promise.all(backupCodes.map((code) => bcrypt.hash(code, 10)))

  await prisma.twoFactorAuth.update({
    where: { userId },
    data: { backupCodes: hashedBackupCodes },
  })

  return { backupCodes } // Return plain codes to user once
}

function generateBackupCodes(count: number): string[] {
  const codes: string[] = []
  for (let i = 0; i < count; i++) {
    // Generate 8-character alphanumeric codes
    const code = crypto.randomBytes(4).toString('hex').toUpperCase()
    codes.push(code)
  }
  return codes
}

// ============================================
// SESSION MANAGEMENT
// ============================================

export interface CreateSessionInput {
  userAgent?: string
  ipAddress?: string
}

export async function createSession(userId: string, _tenantId: string, input: CreateSessionInput) {
  const sessionToken = crypto.randomBytes(32).toString('hex')
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // 30 days

  // Parse user agent for device info
  const deviceInfo = parseUserAgent(input.userAgent || '')

  const session = await prisma.session.create({
    data: {
      userId,
      token: sessionToken,
      ipAddress: input.ipAddress || '',
      deviceType: deviceInfo.deviceType,
      browser: deviceInfo.browser,
      os: deviceInfo.os,
      expiresAt,
      lastActiveAt: new Date(),
    },
  })

  return { session, sessionToken }
}

export async function listSessions(userId: string) {
  return prisma.session.findMany({
    where: {
      userId,
      revokedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { lastActiveAt: 'desc' },
    select: {
      id: true,
      deviceType: true,
      browser: true,
      os: true,
      ipAddress: true,
      lastActiveAt: true,
      createdAt: true,
      location: true,
    },
  })
}

export async function revokeSession(userId: string, sessionId: string) {
  return prisma.session.updateMany({
    where: { id: sessionId, userId },
    data: { revokedAt: new Date() },
  })
}

export async function revokeAllOtherSessions(userId: string, currentSessionId: string) {
  return prisma.session.updateMany({
    where: {
      userId,
      id: { not: currentSessionId },
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
  })
}

export async function revokeAllSessions(userId: string) {
  return prisma.session.updateMany({
    where: {
      userId,
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
  })
}

export async function validateSession(sessionToken: string) {
  const session = await prisma.session.findUnique({
    where: { token: sessionToken },
  })

  if (!session) return null
  if (session.revokedAt) return null
  if (session.expiresAt < new Date()) return null

  // Update last active
  await prisma.session.update({
    where: { id: session.id },
    data: { lastActiveAt: new Date() },
  })

  return session
}

function parseUserAgent(ua: string): {
  deviceType: string
  browser: string
  os: string
} {
  let deviceType = 'Desktop'
  let browser = 'Unknown'
  let os = 'Unknown'

  // Simple device type detection
  if (/mobile/i.test(ua)) deviceType = 'Mobile'
  else if (/tablet|ipad/i.test(ua)) deviceType = 'Tablet'

  // Browser detection
  if (/chrome/i.test(ua) && !/edge|edg/i.test(ua)) browser = 'Chrome'
  else if (/firefox/i.test(ua)) browser = 'Firefox'
  else if (/safari/i.test(ua) && !/chrome/i.test(ua)) browser = 'Safari'
  else if (/edge|edg/i.test(ua)) browser = 'Edge'
  else if (/opera|opr/i.test(ua)) browser = 'Opera'

  // OS detection
  if (/windows/i.test(ua)) os = 'Windows'
  else if (/macintosh|mac os/i.test(ua)) os = 'macOS'
  else if (/linux/i.test(ua)) os = 'Linux'
  else if (/android/i.test(ua)) os = 'Android'
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS'

  return { deviceType, browser, os }
}

// ============================================
// LOGIN HISTORY
// ============================================

export interface RecordLoginInput {
  success: boolean
  method: 'password' | 'magic_link' | 'oauth' | 'api_key'
  userAgent?: string
  ipAddress?: string
  failureReason?: string
}

export async function recordLogin(userId: string, _tenantId: string, input: RecordLoginInput) {
  const deviceInfo = parseUserAgent(input.userAgent || '')

  // Simple geo lookup placeholder - in production would use MaxMind or similar
  const location = input.ipAddress ? await lookupLocation(input.ipAddress) : null

  return prisma.loginHistory.create({
    data: {
      userId,
      success: input.success,
      method: input.method,
      ipAddress: input.ipAddress || '',
      deviceType: deviceInfo.deviceType,
      browser: deviceInfo.browser,
      os: deviceInfo.os,
      location: location?.city,
      failReason: input.failureReason,
    },
  })
}

export async function getLoginHistory(userId: string, limit = 50) {
  return prisma.loginHistory.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      success: true,
      method: true,
      ipAddress: true,
      deviceType: true,
      browser: true,
      os: true,
      location: true,
      createdAt: true,
      failReason: true,
    },
  })
}

export async function getRecentFailedAttempts(userId: string, minutes = 30): Promise<number> {
  const since = new Date(Date.now() - minutes * 60 * 1000)

  return prisma.loginHistory.count({
    where: {
      userId,
      success: false,
      createdAt: { gte: since },
    },
  })
}

// Placeholder for IP geolocation - in production would use a real service
async function lookupLocation(_ipAddress: string): Promise<{ city: string; country: string } | null> {
  // Would integrate with MaxMind GeoIP or similar service
  return null
}
