/**
 * Channels Module
 *
 * Provides channel management for multi-channel messaging.
 * Channels are presented as native Zorah features while using Chatwoot under the hood.
 */

export { channelRoutes } from './channel.routes.js'
export { default as twilioWebhookRoutes } from './twilio.webhook.routes.js'
export { channelService } from './channel.service.js'
export * from './channel.types.js'
export * from './channel.schema.js'
