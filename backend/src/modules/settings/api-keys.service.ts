import crypto from 'crypto'
import { prisma } from '../../config/database.js'
import type { ApiKeyEnvironment, ApiKeyScope } from '../../generated/prisma/client.js'

const PREFIXES = {
  test: 'zrh_test',
  live: 'zrh_live',
} as const

function generateSecureKey(): string {
  return crypto.randomBytes(32).toString('base64url')
}

function hashKey(key: string): string {
  return crypto.createHash('sha256').update(key).digest('hex')
}

export interface CreateApiKeyInput {
  name: string
  environment: ApiKeyEnvironment
  scopes?: ApiKeyScope[]
  expiresAt?: string
}

export async function createApiKey(tenantId: string, userId: string, input: CreateApiKeyInput) {
  const { name, environment, scopes = ['all'], expiresAt } = input
  const rawKey = generateSecureKey()
  const prefix = PREFIXES[environment]
  const fullKey = `${prefix}_${rawKey}`
  const keyHash = hashKey(fullKey)
  const keySuffix = rawKey.slice(-6)

  const apiKey = await prisma.apiKey.create({
    data: {
      tenantId,
      createdById: userId,
      name,
      keyPrefix: prefix,
      keyHash,
      keySuffix,
      environment,
      scopes,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
    },
  })

  // Return full key ONLY at creation - never again
  return {
    ...apiKey,
    key: fullKey,
  }
}

export async function listApiKeys(tenantId: string, environment?: ApiKeyEnvironment) {
  return prisma.apiKey.findMany({
    where: {
      tenantId,
      revokedAt: null,
      ...(environment && { environment }),
    },
    orderBy: { createdAt: 'desc' },
  })
}

export async function revokeApiKey(tenantId: string, keyId: string) {
  return prisma.apiKey.update({
    where: { id: keyId, tenantId },
    data: { revokedAt: new Date() },
  })
}

export async function deleteApiKey(tenantId: string, keyId: string) {
  return prisma.apiKey.delete({
    where: { id: keyId, tenantId },
  })
}

export async function validateApiKey(fullKey: string): Promise<{
  valid: boolean
  tenantId?: string
  environment?: ApiKeyEnvironment
  scopes?: ApiKeyScope[]
}> {
  const keyHash = hashKey(fullKey)

  const apiKey = await prisma.apiKey.findFirst({
    where: {
      keyHash,
      revokedAt: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
  })

  if (!apiKey) {
    return { valid: false }
  }

  // Update last used timestamp
  await prisma.apiKey.update({
    where: { id: apiKey.id },
    data: { lastUsedAt: new Date() },
  })

  return {
    valid: true,
    tenantId: apiKey.tenantId,
    environment: apiKey.environment,
    scopes: apiKey.scopes,
  }
}
