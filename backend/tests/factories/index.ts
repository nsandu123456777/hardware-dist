/**
 * Test Data Factories - Barrel Export
 *
 * Central export point for all Fishery test data factories.
 * Provides type-safe test data generation with sensible defaults.
 *
 * Usage:
 *   import { tenantFactory, createTenant, userFactory, createUser } from 'tests/factories';
 *
 * Factory Pattern:
 * - Each factory exports a `*Factory` object for building in-memory data
 * - Each factory exports a `create*` function for persisting to database
 * - All factories use Fishery for type-safe generation with sequences
 */

export { tenantFactory, createTenant } from './tenant.factory.js'
export { userFactory, createUser } from './user.factory.js'
export { contactFactory, createContact } from './contact.factory.js'
export { conversationFactory, createConversation } from './conversation.factory.js'
export { messageFactory, createMessage } from './message.factory.js'
