/**
 * contact.routes.ts - Contact API Route Definitions
 *
 * This module defines all HTTP endpoints for the contacts API.
 * Uses Fastify with Zod schema validation and OpenAPI documentation.
 *
 * Route Structure:
 * - GET    /contacts              - List contacts with filtering/pagination
 * - POST   /contacts              - Create a single contact
 * - POST   /contacts/bulk         - Bulk create contacts (max 100)
 * - PATCH  /contacts/bulk         - Bulk update contacts
 * - DELETE /contacts/bulk         - Bulk delete contacts
 * - POST   /contacts/lead-score/bulk-refresh - Bulk recalculate lead scores
 * - GET    /contacts/:id          - Get single contact with details
 * - PATCH  /contacts/:id          - Update a contact
 * - DELETE /contacts/:id          - Soft delete a contact
 * - POST   /contacts/:id/tags     - Add tags to contact
 * - DELETE /contacts/:id/tags     - Remove tags from contact
 * - GET    /contacts/:id/conversations - Get contact's conversations
 * - GET    /contacts/:id/timeline      - Get activity timeline
 * - GET    /contacts/:id/customer-context - Automotive customer data
 * - GET    /contacts/:id/financials/debug  - Debug financial metrics
 * - POST   /contacts/:id/financials/refresh - Refresh financial cache
 * - GET    /contacts/:id/lead-score         - Get lead score breakdown
 * - GET    /contacts/:id/lead-score/debug   - Debug lead score calculation
 * - POST   /contacts/:id/lead-score/refresh - Refresh lead score
 *
 * Security:
 * - All routes require authentication (JWT)
 * - All routes require tenant context (multi-tenant isolation)
 * - Permission checks based on operation (read/create/update/delete)
 *
 * @module contact.routes
 */

import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { ContactService } from './contact.service.js'
import { ContactController } from './contact.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'
import { zodToOpenAPI, paginatedResponse } from '../../utils/openapi.js'
import {
  createContactSchema,
  contactResponseSchema,
  listContactsQuerySchema,
  bulkCreateContactsSchema,
  bulkUpdateContactsSchema,
  bulkDeleteContactsSchema,
} from './contact.schema.js'

/**
 * Register contact routes with Fastify instance
 *
 * Creates service and controller instances, then registers all
 * contact-related endpoints with their schemas and middleware.
 *
 * @param app - Fastify instance to register routes on
 */
export default async function contactRoutes(app: FastifyInstance) {
  // =========================================================================
  // SERVICE & CONTROLLER INITIALIZATION
  // =========================================================================
  const contactService = new ContactService()
  const contactController = new ContactController(contactService)

  // =========================================================================
  // LIST & SINGLE CONTACT ROUTES
  // =========================================================================

  /**
   * GET /contacts
   * List contacts with filtering, sorting, and pagination
   *
   * Query Parameters:
   * - page, limit: Pagination
   * - search: Full-text search on name/email
   * - sortBy, sortOrder: Sorting
   * - lifecycleStage, tags, groupId: Filtering
   */
  app.get('/', {
    schema: {
      description: 'List contacts with filtering, sorting, and pagination',
      tags: ['Contacts'],
      querystring: zodToOpenAPI(listContactsQuerySchema),
      response: {
        200: paginatedResponse(zodToOpenAPI(contactResponseSchema)),
      },
    },
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'read')],
    handler: contactController.listContacts.bind(contactController),
  })

  // =========================================================================
  // BULK OPERATIONS
  // These must be registered before /:id routes to avoid path conflicts
  // =========================================================================

  /**
   * POST /contacts/bulk
   * Bulk create up to 100 contacts at once
   * Used for CSV imports and batch operations
   */
  app.post('/bulk', {
    schema: {
      description: 'Bulk create contacts (max 100 per request)',
      tags: ['Contacts'],
      body: zodToOpenAPI(bulkCreateContactsSchema),
      response: {
        201: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            data: {
              type: 'object',
              properties: {
                created: { type: 'array', items: zodToOpenAPI(contactResponseSchema) },
                errors: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      index: { type: 'number' },
                      error: { type: 'string' },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'create')],
    handler: contactController.bulkCreateContacts.bind(contactController),
  })

  /**
   * PATCH /contacts/bulk
   * Bulk update multiple contacts with the same changes
   * Useful for updating lifecycle stage, owner, or tags in bulk
   */
  app.patch('/bulk', {
    schema: {
      description: 'Bulk update contacts (max 100 per request)',
      tags: ['Contacts'],
      body: zodToOpenAPI(bulkUpdateContactsSchema),
      response: {
        200: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            data: {
              type: 'object',
              properties: {
                updated: { type: 'number' },
                errors: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      id: { type: 'string' },
                      error: { type: 'string' },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'update')],
    handler: contactController.bulkUpdateContacts.bind(contactController),
  })

  /**
   * DELETE /contacts/bulk
   * Bulk soft delete up to 100 contacts
   * Contacts are not permanently removed, just marked as deleted
   */
  app.delete('/bulk', {
    schema: {
      description: 'Bulk delete contacts (max 100 per request)',
      tags: ['Contacts'],
      body: zodToOpenAPI(bulkDeleteContactsSchema),
      response: {
        200: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            data: {
              type: 'object',
              properties: {
                deleted: { type: 'number' },
              },
            },
          },
        },
      },
    },
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'delete')],
    handler: contactController.bulkDeleteContacts.bind(contactController),
  })

  /**
   * POST /contacts/lead-score/bulk-refresh
   * Bulk recalculate lead scores for multiple contacts or all contacts
   */
  app.post('/lead-score/bulk-refresh', {
    schema: {
      description: 'Bulk recalculate lead scores (max 100 per request, or all=true for entire tenant)',
      tags: ['Contacts', 'Lead Scoring'],
      body: {
        type: 'object',
        properties: {
          contactIds: {
            type: 'array',
            items: { type: 'string', format: 'uuid' },
            maxItems: 100,
          },
          all: { type: 'boolean', description: 'Set to true to recalculate all contacts (async)' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: {
              type: 'object',
              properties: {
                message: { type: 'string' },
                requested: { type: 'number' },
                updated: { type: 'number' },
                errors: { type: 'number' },
                totalContacts: { type: 'number' },
                status: { type: 'string' },
              },
            },
          },
        },
      },
    },
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'update')],
    handler: contactController.bulkRefreshLeadScores.bind(contactController),
  })

  // =========================================================================
  // SINGLE CONTACT OPERATIONS
  // =========================================================================

  /**
   * GET /contacts/:id
   * Get full contact details including related data
   * Returns contact with company, groups, and recent activities
   */
  app.get('/:id', {
    schema: {
      description: 'Get a single contact by ID with recent activities',
      tags: ['Contacts'],
      params: zodToOpenAPI(z.object({ id: z.string().uuid() })),
      response: {
        200: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            data: {
              type: 'object',
              properties: {
                contact: zodToOpenAPI(contactResponseSchema),
                recentActivities: {
                  type: 'array',
                  items: { type: 'object' },
                },
              },
            },
          },
        },
      },
    },
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'read')],
    handler: contactController.getContact.bind(contactController),
  })

  /**
   * POST /contacts
   * Create a new contact
   * Validates input and checks for duplicate email/phone
   */
  app.post('/', {
    schema: {
      description: 'Create a new contact',
      tags: ['Contacts'],
      body: zodToOpenAPI(createContactSchema),
      response: {
        201: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            data: zodToOpenAPI(contactResponseSchema),
          },
        },
      },
    },
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'create')],
    handler: contactController.createContact.bind(contactController),
  })

  /**
   * PATCH /contacts/:id
   * Update contact fields
   * Supports partial updates (only specified fields are changed)
   */
  app.patch('/:id', {
    schema: {
      description: 'Update a contact by ID',
      tags: ['Contacts'],
      params: zodToOpenAPI(z.object({ id: z.string().uuid() })),
      body: zodToOpenAPI(createContactSchema.partial()),
      response: {
        200: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            data: zodToOpenAPI(contactResponseSchema),
          },
        },
      },
    },
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'update')],
    handler: contactController.updateContact.bind(contactController),
  })

  /**
   * DELETE /contacts/:id
   * Soft delete a contact
   * Sets deletedAt timestamp; data is retained for auditing
   */
  app.delete('/:id', {
    schema: {
      description: 'Delete a contact by ID',
      tags: ['Contacts'],
      params: zodToOpenAPI(z.object({ id: z.string().uuid() })),
      response: {
        200: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            data: {
              type: 'object',
              properties: {
                deleted: { type: 'boolean', example: true },
              },
            },
          },
        },
      },
    },
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'delete')],
    handler: contactController.deleteContact.bind(contactController),
  })

  // =========================================================================
  // TAG OPERATIONS
  // =========================================================================

  /**
   * POST /contacts/:id/tags
   * Add one or more tags to a contact
   * Duplicate tags are silently ignored
   */
  app.post('/:id/tags', {
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'update')],
    handler: contactController.addTags.bind(contactController),
  })

  /**
   * DELETE /contacts/:id/tags
   * Remove one or more tags from a contact
   * Non-existent tags are silently ignored
   */
  app.delete('/:id/tags', {
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'update')],
    handler: contactController.removeTags.bind(contactController),
  })

  // =========================================================================
  // RELATED DATA ENDPOINTS
  // =========================================================================

  /**
   * GET /contacts/:id/conversations
   * Get all messaging conversations for this contact
   * Includes WhatsApp, SMS, email threads across all channels
   */
  app.get('/:id/conversations', {
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'read')],
    handler: contactController.getContactConversations.bind(contactController),
  })

  /**
   * GET /contacts/:id/timeline
   * Get unified activity timeline for a contact
   * Combines activities, deals, conversations, and system events
   */
  app.get('/:id/timeline', {
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'read')],
    handler: contactController.getContactTimeline.bind(contactController),
  })

  // =========================================================================
  // FINANCIAL METRICS ENDPOINTS
  // =========================================================================

  /**
   * GET /contacts/:id/financials/debug
   * Debug endpoint to compare cached vs computed financial values
   * Admin only - useful for identifying calculation drift
   */
  app.get('/:id/financials/debug', {
    schema: {
      description: 'Debug financial metrics: Compare cached vs computed values',
      tags: ['Contacts', 'Admin'],
      params: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
        },
        required: ['id'],
      },
      response: {
        200: {
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: {
              type: 'object',
              properties: {
                cached: { type: 'object' },
                computed: { type: 'object' },
                drift: { type: 'object' },
                hasDrift: { type: 'boolean' },
              },
            },
          },
        },
      },
    },
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'update')],
    handler: contactController.getFinancialsDebug.bind(contactController),
  })

  // =========================================================================
  // AUTOMOTIVE-SPECIFIC ENDPOINTS
  // =========================================================================

  /**
   * GET /contacts/:id/customer-context
   * Get comprehensive customer data for automotive dealerships
   *
   * Returns:
   * - Current vehicle ownership
   * - F&I product coverage (warranties, GAP, etc.)
   * - Insurance claim history
   * - Trade-in vehicle history
   * - Summary statistics
   */
  app.get('/:id/customer-context', {
    schema: {
      description: 'Get customer context for automotive: vehicle, F&I products, claims, trade-ins',
      tags: ['Contacts', 'Automotive'],
      params: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
        },
        required: ['id'],
      },
      response: {
        200: {
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: {
              type: 'object',
              properties: {
                isCustomer: { type: 'boolean' },
                customerSince: { type: 'string', format: 'date-time', nullable: true },
                currentVehicle: {
                  type: 'object',
                  nullable: true,
                  properties: {
                    id: { type: 'string' },
                    make: { type: 'string' },
                    model: { type: 'string' },
                    variant: { type: 'string', nullable: true },
                    year: { type: 'number' },
                    registrationNo: { type: 'string', nullable: true },
                    mileage: { type: 'number' },
                    mileageUnit: { type: 'string' },
                    exteriorColor: { type: 'string', nullable: true },
                    purchaseDate: { type: 'string', format: 'date-time', nullable: true },
                    primaryImage: {
                      type: 'object',
                      nullable: true,
                      properties: {
                        url: { type: 'string' },
                        thumbnailUrl: { type: 'string', nullable: true },
                      },
                    },
                  },
                },
                fiProducts: { type: 'array' },
                tradeIns: { type: 'array' },
                claims: { type: 'array' },
                stats: {
                  type: 'object',
                  properties: {
                    totalVehiclesPurchased: { type: 'number' },
                    totalTradeIns: { type: 'number' },
                    activeFIProducts: { type: 'number' },
                    expiredFIProducts: { type: 'number' },
                    totalClaims: { type: 'number' },
                    pendingClaims: { type: 'number' },
                  },
                },
              },
            },
          },
        },
      },
    },
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'read')],
    handler: contactController.getCustomerContext.bind(contactController),
  })

  /**
   * POST /contacts/:id/financials/refresh
   * Force recalculation of cached financial metrics
   * Useful when automated updates missed or data was corrected
   */
  app.post('/:id/financials/refresh', {
    schema: {
      description: 'Force recalculation of financial metrics for a contact',
      tags: ['Contacts'],
      params: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
        },
        required: ['id'],
      },
      response: {
        200: {
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: {
              type: 'object',
              properties: {
                message: { type: 'string' },
                totalRevenue: { type: 'number', nullable: true },
                outstandingBalance: { type: 'number', nullable: true },
                quoteValuePending: { type: 'number', nullable: true },
                paidBookingsTotal: { type: 'number', nullable: true },
                dealPipelineValue: { type: 'number', nullable: true },
                activeSequencesCount: { type: 'number' },
                updatedAt: { type: 'string', format: 'date-time', nullable: true },
              },
            },
          },
        },
      },
    },
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'update')],
    handler: contactController.refreshFinancials.bind(contactController),
  })

  // =========================================================================
  // LEAD SCORING ENDPOINTS
  // =========================================================================

  /**
   * GET /contacts/:id/lead-score
   * Get detailed lead score breakdown for a contact
   */
  app.get('/:id/lead-score', {
    schema: {
      description: 'Get lead score breakdown with signals and classification',
      tags: ['Contacts', 'Lead Scoring'],
      params: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
        },
        required: ['id'],
      },
      response: {
        200: {
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: {
              type: 'object',
              properties: {
                contact: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    name: { type: 'string' },
                    email: { type: 'string', nullable: true },
                    lifecycleStage: { type: 'string' },
                  },
                },
                score: { type: 'number' },
                classification: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    color: { type: 'string' },
                    priority: { type: 'string' },
                  },
                },
                breakdown: {
                  type: 'object',
                  properties: {
                    intent: { type: 'number' },
                    engagement: { type: 'number' },
                    fit: { type: 'number' },
                    value: { type: 'number' },
                    recency: { type: 'number' },
                    negative: { type: 'number' },
                    total: { type: 'number' },
                    signals: { type: 'array', items: { type: 'string' } },
                    calculatedAt: { type: 'string' },
                  },
                },
                updatedAt: { type: 'string', format: 'date-time', nullable: true },
              },
            },
          },
        },
      },
    },
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'read')],
    handler: contactController.getLeadScore.bind(contactController),
  })

  /**
   * GET /contacts/:id/lead-score/debug
   * Debug endpoint: Compare cached vs freshly computed lead score
   */
  app.get('/:id/lead-score/debug', {
    schema: {
      description: 'Debug lead score: Compare cached vs computed values',
      tags: ['Contacts', 'Lead Scoring', 'Admin'],
      params: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
        },
        required: ['id'],
      },
      response: {
        200: {
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: {
              type: 'object',
              properties: {
                cached: { type: 'object' },
                computed: { type: 'object' },
                hasDrift: { type: 'boolean' },
                scoreDifference: { type: 'number' },
              },
            },
          },
        },
      },
    },
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'update')],
    handler: contactController.getLeadScoreDebug.bind(contactController),
  })

  /**
   * POST /contacts/:id/lead-score/refresh
   * Force recalculation of lead score for a contact
   */
  app.post('/:id/lead-score/refresh', {
    schema: {
      description: 'Force recalculation of lead score for a contact',
      tags: ['Contacts', 'Lead Scoring'],
      params: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
        },
        required: ['id'],
      },
      response: {
        200: {
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: {
              type: 'object',
              properties: {
                message: { type: 'string' },
                score: { type: 'number' },
                classification: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    color: { type: 'string' },
                    priority: { type: 'string' },
                  },
                },
                breakdown: { type: 'object' },
              },
            },
          },
        },
      },
    },
    preHandler: [authenticate, requireTenant, requirePermission('contacts', 'update')],
    handler: contactController.refreshLeadScore.bind(contactController),
  })
}
