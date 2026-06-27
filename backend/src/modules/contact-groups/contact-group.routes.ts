/**
 * contact-group.routes.ts - Contact Group API Route Definitions
 *
 * This module defines all HTTP endpoints for the contact groups API.
 * Contact groups allow organizing contacts into named collections for
 * segmentation, targeting, and bulk operations.
 *
 * Route Structure:
 * - GET    /contact-groups           - List all groups
 * - PUT    /contact-groups/reorder   - Change group display order
 * - GET    /contact-groups/:id       - Get group with paginated members
 * - POST   /contact-groups           - Create a new group
 * - PATCH  /contact-groups/:id       - Update group properties
 * - DELETE /contact-groups/:id       - Soft delete a group
 * - POST   /contact-groups/:id/contacts   - Add contacts to group
 * - DELETE /contact-groups/:id/contacts   - Remove contacts from group
 * - GET    /contact-groups/:id/export     - Export members to CSV
 *
 * Also exports a separate route for /contacts/:id/groups (mounted under contacts).
 *
 * Security:
 * - All routes require authentication
 * - All routes require tenant context
 * - Permission checks based on operation type
 *
 * @module contact-group.routes
 */

import type { FastifyInstance } from 'fastify'
import { ContactGroupService } from './contact-group.service.js'
import { ContactGroupController } from './contact-group.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'

/**
 * Register contact group routes with Fastify instance
 *
 * @param app - Fastify instance to register routes on
 */
export default async function contactGroupRoutes(app: FastifyInstance) {
  // Initialize service and controller
  const contactGroupService = new ContactGroupService()
  const contactGroupController = new ContactGroupController(contactGroupService)

  // =========================================================================
  // LIST & REORDER ROUTES
  // =========================================================================

  /**
   * GET /contact-groups
   * List all contact groups for the tenant with optional member counts
   */
  app.get('/', {
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'read')],
    handler: contactGroupController.listGroups.bind(contactGroupController),
  })

  /**
   * PUT /contact-groups/reorder
   * Update the display order of groups (for sidebar drag-and-drop)
   * Must be registered before /:id routes to avoid path conflicts
   */
  app.put('/reorder', {
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'update')],
    handler: contactGroupController.reorderGroups.bind(contactGroupController),
  })

  // =========================================================================
  // SINGLE GROUP CRUD ROUTES
  // =========================================================================

  /**
   * GET /contact-groups/:id
   * Get group details with paginated member list
   * For smart groups, members are dynamically calculated
   */
  app.get('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'read')],
    handler: contactGroupController.getGroup.bind(contactGroupController),
  })

  /**
   * POST /contact-groups
   * Create a new contact group (static or smart)
   * Smart groups require filter criteria for dynamic membership
   */
  app.post('/', {
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'create')],
    handler: contactGroupController.createGroup.bind(contactGroupController),
  })

  /**
   * PATCH /contact-groups/:id
   * Update group name, description, color, or filter criteria
   */
  app.patch('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'update')],
    handler: contactGroupController.updateGroup.bind(contactGroupController),
  })

  /**
   * DELETE /contact-groups/:id
   * Soft delete a group (retains history, removes memberships)
   */
  app.delete('/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'delete')],
    handler: contactGroupController.deleteGroup.bind(contactGroupController),
  })

  // =========================================================================
  // MEMBERSHIP MANAGEMENT ROUTES
  // =========================================================================

  /**
   * POST /contact-groups/:id/contacts
   * Add one or more contacts to a static group
   * (Not applicable for smart groups - membership is automatic)
   */
  app.post('/:id/contacts', {
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'update')],
    handler: contactGroupController.addContacts.bind(contactGroupController),
  })

  /**
   * DELETE /contact-groups/:id/contacts
   * Remove one or more contacts from a group
   */
  app.delete('/:id/contacts', {
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'update')],
    handler: contactGroupController.removeContacts.bind(contactGroupController),
  })

  // =========================================================================
  // EXPORT ROUTE
  // =========================================================================

  /**
   * GET /contact-groups/:id/export
   * Download group members as CSV file
   * Includes contact details suitable for marketing tools
   */
  app.get('/:id/export', {
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'read')],
    handler: contactGroupController.exportMembers.bind(contactGroupController),
  })
}

// =============================================================================
// CONTACT-SCOPED GROUP ROUTE
// =============================================================================

/**
 * Additional route registered under /contacts for getting a contact's groups
 *
 * This is separate because it's mounted under the contacts prefix, not contact-groups.
 * Registered in the main contacts routes file.
 */
export async function contactGroupsForContactRoute(app: FastifyInstance) {
  const contactGroupService = new ContactGroupService()
  const contactGroupController = new ContactGroupController(contactGroupService)

  /**
   * GET /contacts/:id/groups
   * Get all groups that a specific contact belongs to
   */
  app.get('/:id/groups', {
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'read')],
    handler: contactGroupController.getContactGroups.bind(contactGroupController),
  })
}
