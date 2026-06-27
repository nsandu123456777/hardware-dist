/**
 * Chatwoot Integration Module
 *
 * Provides multi-channel messaging capabilities through Chatwoot integration.
 * Supports SMS, WhatsApp, Facebook, Instagram, Telegram, Line, and web chat.
 *
 * Components:
 * - chatwoot.routes.ts - Connection management API routes
 * - chatwoot.webhook.routes.ts - Webhook receiver for incoming messages
 * - chatwoot.controller.ts - HTTP request handlers
 * - chatwoot.connection.service.ts - Connection CRUD operations
 * - chatwoot.api.service.ts - Chatwoot API client
 * - chatwoot.webhook.service.ts - Webhook processing logic
 * - chatwoot.types.ts - TypeScript type definitions
 * - chatwoot.schema.ts - Zod validation schemas
 */

// Routes
export { default as chatwootRoutes } from './chatwoot.routes.js'
export { default as chatwootWebhookRoutes } from './chatwoot.webhook.routes.js'

// Services
export { chatwootConnectionService } from './chatwoot.connection.service.js'
export { chatwootApiService } from './chatwoot.api.service.js'
export { chatwootWebhookService } from './chatwoot.webhook.service.js'
export { chatwootPlatformService } from './chatwoot.platform.service.js'

// Controller
export { chatwootController } from './chatwoot.controller.js'

// Types
export * from './chatwoot.types.js'
export * from './chatwoot.schema.js'
