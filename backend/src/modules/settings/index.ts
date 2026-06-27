// Settings Module - Exports all settings-related routes and services

// Routes
export { default as notificationPreferencesRoutes } from './notification-preferences.routes.js'
export { default as apiKeysRoutes } from './api-keys.routes.js'
export { default as billingRoutes } from './billing.routes.js'
export { default as webhooksRoutes } from './webhooks.routes.js'
export { default as securityRoutes } from './security.routes.js'
export { default as userPreferencesRoutes } from './user-preferences.routes.js'
export { default as dataManagementRoutes } from './data-management.routes.js'
export { default as accountDeletionRoutes } from './account-deletion.routes.js'

// Services (for use in other modules)
export * as notificationPreferencesService from './notification-preferences.service.js'
export * as apiKeysService from './api-keys.service.js'
export * as billingService from './billing.service.js'
export * as webhooksService from './webhooks.service.js'
export * as securityService from './security.service.js'
export * as userPreferencesService from './user-preferences.service.js'
export * as dataManagementService from './data-management.service.js'
export * as accountDeletionService from './account-deletion.service.js'
