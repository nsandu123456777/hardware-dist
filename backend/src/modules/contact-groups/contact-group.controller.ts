/**
 * contact-group.controller.ts - Contact Group HTTP Request Handler
 *
 * This controller handles all HTTP requests for the contact groups API.
 * It follows the standard controller pattern:
 * 1. Validate request input using Zod schemas
 * 2. Call the appropriate service method
 * 3. Format and return the response
 *
 * Controller Responsibilities:
 * - Request validation (schemas)
 * - Extracting params/query/body from requests
 * - Calling service layer methods
 * - Formatting HTTP responses
 *
 * Business logic lives in ContactGroupService, not here.
 * This separation keeps the controller thin and testable.
 *
 * @module contact-group.controller
 */

import type { FastifyRequest, FastifyReply } from 'fastify'
import type { ContactGroupService } from './contact-group.service.js'
import {
  createContactGroupSchema,
  updateContactGroupSchema,
  listContactGroupsQuerySchema,
  getContactGroupQuerySchema,
  reorderGroupsSchema,
  addContactsToGroupSchema,
  removeContactsFromGroupSchema,
  type CreateContactGroupInput,
  type UpdateContactGroupInput,
  type AddContactsToGroupInput,
  type RemoveContactsFromGroupInput,
} from './contact-group.schema.js'
import { success, created, badRequest } from '../../utils/response.js'

/**
 * ContactGroupController - Handles HTTP requests for contact groups
 *
 * Each method corresponds to a route handler and follows the pattern:
 * 1. Parse and validate input using Zod schemas
 * 2. Call service method with validated data
 * 3. Return formatted response using utility functions
 *
 * All methods are async and return Fastify reply objects.
 */
export class ContactGroupController {
  constructor(private contactGroupService: ContactGroupService) {}

  // ===========================================================================
  // LIST & DETAIL OPERATIONS
  // ===========================================================================

  /**
   * GET /contact-groups
   * List all contact groups for the tenant
   *
   * Query Parameters:
   * - includeCount: boolean - Whether to include member counts (default: true)
   *
   * Returns groups in display order (as set by reordering).
   * Used for sidebar navigation and group selection dropdowns.
   */
  async listGroups(request: FastifyRequest<{ Querystring: Record<string, string> }>, reply: FastifyReply) {
    // Validate query parameters (safe parse returns error object instead of throwing)
    const parseResult = listContactGroupsQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.contactGroupService.list(request, parseResult.data)
    return success(reply, result)
  }

  /**
   * GET /contact-groups/:id
   * Get a single contact group with paginated members
   *
   * For static groups: Returns manually-added members
   * For smart groups: Dynamically computes members based on filter criteria
   *
   * Query Parameters:
   * - page: number - Page number (default: 1)
   * - limit: number - Members per page (default: 20, max: 100)
   *
   * Members are paginated separately from group metadata to allow
   * efficient browsing of large groups.
   */
  async getGroup(
    request: FastifyRequest<{
      Params: { id: string }
      Querystring: Record<string, string>
    }>,
    reply: FastifyReply
  ) {
    // Parse without safe mode - throws on validation error (handled by Fastify error handler)
    const query = getContactGroupQuerySchema.parse(request.query)
    const result = await this.contactGroupService.getById(request, request.params.id, query)
    return success(reply, { group: result })
  }

  // ===========================================================================
  // CRUD OPERATIONS
  // ===========================================================================

  /**
   * POST /contact-groups
   * Create a new contact group (static or smart)
   *
   * Request Body:
   * - name: string - Group name (required, max 100 chars)
   * - description: string? - Optional description
   * - color: string - Hex color code (default: #6b7280)
   * - type: 'static' | 'smart' - Group type (default: 'static')
   * - filterCriteria: object? - Required for smart groups, forbidden for static
   *
   * Smart groups automatically compute membership based on filter criteria.
   * Static groups require manual addition of contacts.
   */
  async createGroup(request: FastifyRequest<{ Body: CreateContactGroupInput }>, reply: FastifyReply) {
    // Validate request body - schema enforces type/filterCriteria consistency
    const parseResult = createContactGroupSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const group = await this.contactGroupService.create(request, parseResult.data)
    return created(reply, { group })
  }

  /**
   * PATCH /contact-groups/:id
   * Update a contact group
   *
   * Supports partial updates - only specified fields are changed.
   * For smart groups, updating filterCriteria will change the member set.
   *
   * Request Body (all optional):
   * - name: string - New group name
   * - description: string | null - New description or remove
   * - color: string - New hex color code
   * - filterCriteria: object | null - New filter criteria (smart groups only)
   */
  async updateGroup(
    request: FastifyRequest<{ Params: { id: string }; Body: UpdateContactGroupInput }>,
    reply: FastifyReply
  ) {
    const parseResult = updateContactGroupSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const group = await this.contactGroupService.update(request, request.params.id, parseResult.data)
    return success(reply, { group })
  }

  /**
   * DELETE /contact-groups/:id
   * Soft delete a contact group
   *
   * Removes the group but contacts remain in the system.
   * Group memberships are removed, but contacts are not deleted.
   * Soft delete retains history for auditing purposes.
   */
  async deleteGroup(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    await this.contactGroupService.delete(request, request.params.id)
    return success(reply, { message: 'Contact group deleted' })
  }

  // ===========================================================================
  // ORDERING
  // ===========================================================================

  /**
   * PUT /contact-groups/reorder
   * Change the display order of contact groups
   *
   * Used with drag-and-drop in the sidebar to let users organize groups.
   * The order determines how groups appear in navigation and dropdowns.
   *
   * Request Body:
   * - groupIds: string[] - Array of group UUIDs in the desired order
   *
   * All group IDs must be provided - this sets the complete ordering.
   */
  async reorderGroups(request: FastifyRequest<{ Body: { groupIds: string[] } }>, reply: FastifyReply) {
    const parseResult = reorderGroupsSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.contactGroupService.reorder(request, parseResult.data.groupIds)
    return success(reply, result)
  }

  // ===========================================================================
  // MEMBERSHIP MANAGEMENT
  // ===========================================================================

  /**
   * POST /contact-groups/:id/contacts
   * Add contacts to a static group
   *
   * Note: This only works for static groups. Smart groups automatically
   * compute membership based on filter criteria - manual addition is not allowed.
   *
   * Request Body:
   * - contactIds: string[] - Array of contact UUIDs to add (1-100)
   *
   * Returns counts showing how many were added vs already in the group.
   * Duplicates are silently ignored (idempotent operation).
   */
  async addContacts(
    request: FastifyRequest<{ Params: { id: string }; Body: AddContactsToGroupInput }>,
    reply: FastifyReply
  ) {
    const parseResult = addContactsToGroupSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.contactGroupService.addContacts(request, request.params.id, parseResult.data.contactIds)
    return success(reply, result)
  }

  /**
   * DELETE /contact-groups/:id/contacts
   * Remove contacts from a group
   *
   * Note: For smart groups, manual removal may not work as contacts
   * matching the filter criteria will be automatically re-included.
   * To exclude contacts from smart groups, adjust the filter criteria.
   *
   * Request Body:
   * - contactIds: string[] - Array of contact UUIDs to remove (1-100)
   *
   * Non-existent memberships are silently ignored.
   */
  async removeContacts(
    request: FastifyRequest<{ Params: { id: string }; Body: RemoveContactsFromGroupInput }>,
    reply: FastifyReply
  ) {
    const parseResult = removeContactsFromGroupSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.contactGroupService.removeContacts(
      request,
      request.params.id,
      parseResult.data.contactIds
    )
    return success(reply, result)
  }

  // ===========================================================================
  // CONTACT-SCOPED QUERIES
  // ===========================================================================

  /**
   * GET /contacts/:id/groups
   * Get all groups that a specific contact belongs to
   *
   * Returns both static groups (where contact was manually added)
   * and smart groups (where contact matches filter criteria).
   *
   * Used in the contact profile panel to show group memberships.
   * The route is mounted under /contacts, not /contact-groups.
   */
  async getContactGroups(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const groups = await this.contactGroupService.getGroupsForContact(request, request.params.id)
    return success(reply, { groups })
  }

  // ===========================================================================
  // EXPORT
  // ===========================================================================

  /**
   * GET /contact-groups/:id/export
   * Export group members to CSV file
   *
   * Generates a CSV file containing all members of the group.
   * Includes contact details suitable for marketing tools and mail merge.
   *
   * Response is a file download (not JSON):
   * - Content-Type: text/csv
   * - Content-Disposition: attachment with filename
   *
   * For large groups, this may take some time to generate.
   */
  async exportMembers(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const result = await this.contactGroupService.exportMembers(request, request.params.id)
    // Set headers for file download
    reply.header('Content-Type', result.contentType)
    reply.header('Content-Disposition', `attachment; filename="${result.filename}"`)
    // Send raw file data (not JSON-wrapped)
    return reply.send(result.data)
  }
}
