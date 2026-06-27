import type { FastifyInstance } from 'fastify'
import { dataBuilderController } from './data-builder.controller.js'
import { authenticate } from '../../middleware/authenticate.js'
import { requireTenant } from '../../middleware/requireTenant.js'
import { requirePermission } from '../../middleware/requirePermission.js'

export default async function dataBuilderRoutes(app: FastifyInstance) {
  // All routes require authentication and tenant context
  // Permission checks use 'data' resource from permissions.ts

  // ==================== Tables ====================

  // List all tables
  app.get('/tables', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'read')],
    handler: dataBuilderController.listTables.bind(dataBuilderController),
  })

  // List deleted tables (for trash/recovery)
  app.get('/tables/deleted', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'read')],
    handler: dataBuilderController.listDeletedTables.bind(dataBuilderController),
  })

  // Get single table (by ID or slug)
  app.get('/tables/:idOrSlug', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'read')],
    handler: dataBuilderController.getTable.bind(dataBuilderController),
  })

  // Create table
  app.post('/tables', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'create')],
    handler: dataBuilderController.createTable.bind(dataBuilderController),
  })

  // Update table
  app.patch('/tables/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'update')],
    handler: dataBuilderController.updateTable.bind(dataBuilderController),
  })

  // Delete table
  app.delete('/tables/:id', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'delete')],
    handler: dataBuilderController.deleteTable.bind(dataBuilderController),
  })

  // Restore deleted table
  app.post('/tables/:id/restore', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'update')],
    handler: dataBuilderController.restoreTable.bind(dataBuilderController),
  })

  // ==================== Fields ====================

  // List fields for a table
  app.get('/tables/:id/fields', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'read')],
    handler: dataBuilderController.listFields.bind(dataBuilderController),
  })

  // Add field to table
  app.post('/tables/:id/fields', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'update')],
    handler: dataBuilderController.createField.bind(dataBuilderController),
  })

  // Update field
  app.patch('/tables/:id/fields/:fieldId', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'update')],
    handler: dataBuilderController.updateField.bind(dataBuilderController),
  })

  // Delete field
  app.delete('/tables/:id/fields/:fieldId', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'update')],
    handler: dataBuilderController.deleteField.bind(dataBuilderController),
  })

  // Reorder fields
  app.put('/tables/:id/fields/reorder', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'update')],
    handler: dataBuilderController.reorderFields.bind(dataBuilderController),
  })

  // ==================== Records ====================

  // List records
  app.get('/tables/:id/records', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'read')],
    handler: dataBuilderController.listRecords.bind(dataBuilderController),
  })

  // List deleted records (for trash/recovery)
  app.get('/tables/:id/records/deleted', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'read')],
    handler: dataBuilderController.listDeletedRecords.bind(dataBuilderController),
  })

  // Get single record
  app.get('/tables/:id/records/:recordId', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'read')],
    handler: dataBuilderController.getRecord.bind(dataBuilderController),
  })

  // Create record
  app.post('/tables/:id/records', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'create')],
    handler: dataBuilderController.createRecord.bind(dataBuilderController),
  })

  // Update record
  app.patch('/tables/:id/records/:recordId', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'update')],
    handler: dataBuilderController.updateRecord.bind(dataBuilderController),
  })

  // Delete record
  app.delete('/tables/:id/records/:recordId', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'delete')],
    handler: dataBuilderController.deleteRecord.bind(dataBuilderController),
  })

  // Restore deleted record
  app.post('/tables/:id/records/:recordId/restore', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'update')],
    handler: dataBuilderController.restoreRecord.bind(dataBuilderController),
  })

  // Bulk create records
  app.post('/tables/:id/records/bulk', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'create')],
    handler: dataBuilderController.bulkCreateRecords.bind(dataBuilderController),
  })

  // Bulk update records
  app.patch('/tables/:id/records/bulk', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'update')],
    handler: dataBuilderController.bulkUpdateRecords.bind(dataBuilderController),
  })

  // Bulk delete records
  app.delete('/tables/:id/records/bulk', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'delete')],
    handler: dataBuilderController.bulkDeleteRecords.bind(dataBuilderController),
  })

  // ==================== Export ====================

  // Export records (CSV or JSON)
  app.get('/tables/:id/export', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'read')],
    handler: dataBuilderController.exportRecords.bind(dataBuilderController),
  })

  // ==================== Views ====================

  // List views
  app.get('/tables/:id/views', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'read')],
    handler: dataBuilderController.listViews.bind(dataBuilderController),
  })

  // Create view
  app.post('/tables/:id/views', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'update')],
    handler: dataBuilderController.createView.bind(dataBuilderController),
  })

  // Update view
  app.patch('/tables/:id/views/:viewId', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'update')],
    handler: dataBuilderController.updateView.bind(dataBuilderController),
  })

  // Delete view
  app.delete('/tables/:id/views/:viewId', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'update')],
    handler: dataBuilderController.deleteView.bind(dataBuilderController),
  })

  // ==================== Import ====================

  // Import records from CSV
  app.post('/tables/:id/import', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'create')],
    handler: dataBuilderController.importRecords.bind(dataBuilderController),
  })

  // ==================== File Upload ====================

  // Get presigned URL for file upload
  app.post('/tables/:id/upload-url', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'create')],
    handler: dataBuilderController.getUploadUrl.bind(dataBuilderController),
  })

  // ==================== Search ====================

  // Full-text search records
  app.get('/tables/:id/search', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'read')],
    handler: dataBuilderController.searchRecords.bind(dataBuilderController),
  })

  // ==================== Computed Records ====================

  // Get record with computed formula fields
  app.get('/tables/:id/records/:recordId/computed', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'read')],
    handler: dataBuilderController.getRecordWithFormulas.bind(dataBuilderController),
  })

  // ==================== Activity ====================

  // Get activity history for a table
  app.get('/tables/:id/activity', {
    preHandler: [authenticate, requireTenant, requirePermission('data', 'read')],
    handler: dataBuilderController.getTableActivity.bind(dataBuilderController),
  })
}
