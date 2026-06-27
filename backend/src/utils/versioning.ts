import type { FastifyInstance, FastifyPluginAsync } from 'fastify'

export const API_VERSION = 'v1'

/**
 * Register a route plugin under the versioned API prefix.
 *
 * @example
 * await registerVersionedRoutes(app, contactRoutes, '/contacts');
 * // Routes available at /v1/contacts/*
 */
export async function registerVersionedRoutes(
  app: FastifyInstance,
  plugin: FastifyPluginAsync,
  prefix: string
): Promise<void> {
  await app.register(plugin, { prefix: `/${API_VERSION}${prefix}` })
}

/**
 * Register routes at both versioned and legacy paths (for migration period).
 * Remove legacy registration after frontend migrates to /v1/ paths.
 */
export async function registerVersionedRoutesWithLegacy(
  app: FastifyInstance,
  plugin: FastifyPluginAsync,
  prefix: string
): Promise<void> {
  // New versioned path
  await app.register(plugin, { prefix: `/${API_VERSION}${prefix}` })
  // Legacy path (for backward compatibility)
  await app.register(plugin, { prefix })
}
