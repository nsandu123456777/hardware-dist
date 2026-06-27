import type { FastifyRequest, FastifyReply } from 'fastify'
import { dataBuilderService } from './data-builder.service.js'
import {
  createTableSchema,
  updateTableSchema,
  tableSlugParamsSchema,
  createFieldSchema,
  updateFieldSchema,
  reorderFieldsSchema,
  tableParamsSchema,
  fieldParamsSchema,
  createRecordSchema,
  updateRecordSchema,
  bulkCreateRecordsSchema,
  bulkUpdateRecordsSchema,
  bulkDeleteRecordsSchema,
  recordParamsSchema,
  listRecordsQuerySchema,
  createViewSchema,
  updateViewSchema,
  viewParamsSchema,
  exportQuerySchema,
  importRecordsSchema,
  uploadUrlSchema,
  searchRecordsSchema,
  type CreateTableInput,
  type UpdateTableInput,
  type CreateFieldInput,
  type UpdateFieldInput,
  type ReorderFieldsInput,
  type CreateRecordInput,
  type UpdateRecordInput,
  type BulkCreateRecordsInput,
  type BulkUpdateRecordsInput,
  type BulkDeleteRecordsInput,
  type CreateViewInput,
  type UpdateViewInput,
  type ExportQuery,
  type ImportRecordsInput,
  type UploadUrlInput,
  type SearchRecordsInput,
} from './data-builder.schema.js'
import { success, created, badRequest, notFound, paginated } from '../../utils/response.js'

export class DataBuilderController {
  // ==================== Tables ====================

  async listTables(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = request.tenantId!
    const result = await dataBuilderService.listTables(tenantId)
    return success(reply, result)
  }

  async getTable(request: FastifyRequest<{ Params: { idOrSlug: string } }>, reply: FastifyReply) {
    const paramsResult = tableSlugParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid table ID or slug')
    }

    const tenantId = request.tenantId!
    try {
      const table = await dataBuilderService.getTable(tenantId, request.params.idOrSlug)
      return success(reply, { table })
    } catch (error) {
      return notFound(reply, 'Table not found')
    }
  }

  async createTable(request: FastifyRequest<{ Body: CreateTableInput }>, reply: FastifyReply) {
    const parseResult = createTableSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    const userId = request.userId!

    try {
      const table = await dataBuilderService.createTable(tenantId, userId, parseResult.data)
      return created(reply, { table })
    } catch (error: any) {
      return badRequest(reply, error.message)
    }
  }

  async updateTable(request: FastifyRequest<{ Params: { id: string }; Body: UpdateTableInput }>, reply: FastifyReply) {
    const paramsResult = tableParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid table ID')
    }

    const parseResult = updateTableSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    try {
      const table = await dataBuilderService.updateTable(tenantId, request.params.id, parseResult.data)
      return success(reply, { table })
    } catch (error: any) {
      if (error.message === 'Table not found') {
        return notFound(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async deleteTable(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const paramsResult = tableParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid table ID')
    }

    const tenantId = request.tenantId!
    try {
      await dataBuilderService.deleteTable(tenantId, request.params.id)
      return success(reply, { message: 'Table deleted successfully' })
    } catch (error) {
      return notFound(reply, 'Table not found')
    }
  }

  async listDeletedTables(request: FastifyRequest, reply: FastifyReply) {
    const tenantId = request.tenantId!
    const result = await dataBuilderService.listDeletedTables(tenantId)
    return success(reply, result)
  }

  async restoreTable(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const paramsResult = tableParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid table ID')
    }

    const tenantId = request.tenantId!
    try {
      const table = await dataBuilderService.restoreTable(tenantId, request.params.id)
      return success(reply, { table })
    } catch (error: any) {
      if (error.message.includes('not found')) {
        return notFound(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  // ==================== Fields ====================

  async listFields(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const paramsResult = tableParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid table ID')
    }

    const tenantId = request.tenantId!
    try {
      const result = await dataBuilderService.listFields(tenantId, request.params.id)
      return success(reply, result)
    } catch (error) {
      return notFound(reply, 'Table not found')
    }
  }

  async createField(request: FastifyRequest<{ Params: { id: string }; Body: CreateFieldInput }>, reply: FastifyReply) {
    const paramsResult = tableParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid table ID')
    }

    const parseResult = createFieldSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    try {
      const field = await dataBuilderService.createField(tenantId, request.params.id, parseResult.data)
      return created(reply, { field })
    } catch (error: any) {
      if (error.message === 'Table not found') {
        return notFound(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async updateField(
    request: FastifyRequest<{
      Params: { id: string; fieldId: string }
      Body: UpdateFieldInput
    }>,
    reply: FastifyReply
  ) {
    const paramsResult = fieldParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid parameters')
    }

    const parseResult = updateFieldSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    try {
      const field = await dataBuilderService.updateField(
        tenantId,
        request.params.id,
        request.params.fieldId,
        parseResult.data
      )
      return success(reply, { field })
    } catch (error: any) {
      if (error.message.includes('not found')) {
        return notFound(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async deleteField(request: FastifyRequest<{ Params: { id: string; fieldId: string } }>, reply: FastifyReply) {
    const paramsResult = fieldParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid parameters')
    }

    const tenantId = request.tenantId!
    try {
      await dataBuilderService.deleteField(tenantId, request.params.id, request.params.fieldId)
      return success(reply, { message: 'Field deleted successfully' })
    } catch (error: any) {
      return notFound(reply, error.message)
    }
  }

  async reorderFields(
    request: FastifyRequest<{
      Params: { id: string }
      Body: ReorderFieldsInput
    }>,
    reply: FastifyReply
  ) {
    const paramsResult = tableParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid table ID')
    }

    const parseResult = reorderFieldsSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    try {
      const result = await dataBuilderService.reorderFields(tenantId, request.params.id, parseResult.data)
      return success(reply, result)
    } catch (error) {
      return notFound(reply, 'Table not found')
    }
  }

  // ==================== Records ====================

  async listRecords(
    request: FastifyRequest<{
      Params: { id: string }
      Querystring: Record<string, string>
    }>,
    reply: FastifyReply
  ) {
    const paramsResult = tableParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid table ID')
    }

    const queryResult = listRecordsQuerySchema.safeParse(request.query)
    if (!queryResult.success) {
      return badRequest(reply, 'Validation failed', queryResult.error.format())
    }

    const tenantId = request.tenantId!
    try {
      const result = await dataBuilderService.listRecords(tenantId, request.params.id, queryResult.data)
      return paginated(reply, result.records as any, result.pagination)
    } catch (error) {
      return notFound(reply, 'Table not found')
    }
  }

  async getRecord(request: FastifyRequest<{ Params: { id: string; recordId: string } }>, reply: FastifyReply) {
    const paramsResult = recordParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid parameters')
    }

    const tenantId = request.tenantId!
    try {
      const record = await dataBuilderService.getRecord(tenantId, request.params.id, request.params.recordId)
      return success(reply, { record })
    } catch (error: any) {
      return notFound(reply, error.message)
    }
  }

  async createRecord(
    request: FastifyRequest<{ Params: { id: string }; Body: CreateRecordInput }>,
    reply: FastifyReply
  ) {
    const paramsResult = tableParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid table ID')
    }

    const parseResult = createRecordSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    const userId = request.userId!

    try {
      const record = await dataBuilderService.createRecord(tenantId, request.params.id, userId, parseResult.data)
      return created(reply, { record })
    } catch (error: any) {
      if (error.message === 'Table not found') {
        return notFound(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async updateRecord(
    request: FastifyRequest<{
      Params: { id: string; recordId: string }
      Body: UpdateRecordInput
    }>,
    reply: FastifyReply
  ) {
    const paramsResult = recordParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid parameters')
    }

    const parseResult = updateRecordSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    try {
      const record = await dataBuilderService.updateRecord(
        tenantId,
        request.params.id,
        request.params.recordId,
        parseResult.data
      )
      return success(reply, { record })
    } catch (error: any) {
      if (error.message.includes('not found')) {
        return notFound(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async deleteRecord(request: FastifyRequest<{ Params: { id: string; recordId: string } }>, reply: FastifyReply) {
    const paramsResult = recordParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid parameters')
    }

    const tenantId = request.tenantId!
    try {
      await dataBuilderService.deleteRecord(tenantId, request.params.id, request.params.recordId)
      return success(reply, { message: 'Record deleted successfully' })
    } catch (error: any) {
      return notFound(reply, error.message)
    }
  }

  async listDeletedRecords(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const paramsResult = tableParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid table ID')
    }

    const tenantId = request.tenantId!
    try {
      const result = await dataBuilderService.listDeletedRecords(tenantId, request.params.id)
      return success(reply, result)
    } catch (error) {
      return notFound(reply, 'Table not found')
    }
  }

  async restoreRecord(request: FastifyRequest<{ Params: { id: string; recordId: string } }>, reply: FastifyReply) {
    const paramsResult = recordParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid parameters')
    }

    const tenantId = request.tenantId!
    try {
      const record = await dataBuilderService.restoreRecord(tenantId, request.params.id, request.params.recordId)
      return success(reply, { record })
    } catch (error: any) {
      if (error.message.includes('not found')) {
        return notFound(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async bulkCreateRecords(
    request: FastifyRequest<{
      Params: { id: string }
      Body: BulkCreateRecordsInput
    }>,
    reply: FastifyReply
  ) {
    const paramsResult = tableParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid table ID')
    }

    const parseResult = bulkCreateRecordsSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    const userId = request.userId!

    try {
      const result = await dataBuilderService.bulkCreateRecords(tenantId, request.params.id, userId, parseResult.data)
      return created(reply, result)
    } catch (error: any) {
      if (error.message === 'Table not found') {
        return notFound(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async bulkUpdateRecords(
    request: FastifyRequest<{
      Params: { id: string }
      Body: BulkUpdateRecordsInput
    }>,
    reply: FastifyReply
  ) {
    const paramsResult = tableParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid table ID')
    }

    const parseResult = bulkUpdateRecordsSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    try {
      const result = await dataBuilderService.bulkUpdateRecords(tenantId, request.params.id, parseResult.data)
      return success(reply, result)
    } catch (error: any) {
      if (error.message === 'Table not found') {
        return notFound(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  async bulkDeleteRecords(
    request: FastifyRequest<{
      Params: { id: string }
      Body: BulkDeleteRecordsInput
    }>,
    reply: FastifyReply
  ) {
    const paramsResult = tableParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid table ID')
    }

    const parseResult = bulkDeleteRecordsSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    try {
      const result = await dataBuilderService.bulkDeleteRecords(tenantId, request.params.id, parseResult.data)
      return success(reply, result)
    } catch (error: any) {
      if (error.message === 'Table not found') {
        return notFound(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  // ==================== Views ====================

  async listViews(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const paramsResult = tableParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid table ID')
    }

    const tenantId = request.tenantId!
    try {
      const result = await dataBuilderService.listViews(tenantId, request.params.id)
      return success(reply, result)
    } catch (error) {
      return notFound(reply, 'Table not found')
    }
  }

  async createView(request: FastifyRequest<{ Params: { id: string }; Body: CreateViewInput }>, reply: FastifyReply) {
    const paramsResult = tableParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid table ID')
    }

    const parseResult = createViewSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    try {
      const view = await dataBuilderService.createView(tenantId, request.params.id, parseResult.data)
      return created(reply, { view })
    } catch (error) {
      return notFound(reply, 'Table not found')
    }
  }

  async updateView(
    request: FastifyRequest<{
      Params: { id: string; viewId: string }
      Body: UpdateViewInput
    }>,
    reply: FastifyReply
  ) {
    const paramsResult = viewParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid parameters')
    }

    const parseResult = updateViewSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    try {
      const view = await dataBuilderService.updateView(
        tenantId,
        request.params.id,
        request.params.viewId,
        parseResult.data
      )
      return success(reply, { view })
    } catch (error: any) {
      return notFound(reply, error.message)
    }
  }

  async deleteView(request: FastifyRequest<{ Params: { id: string; viewId: string } }>, reply: FastifyReply) {
    const paramsResult = viewParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid parameters')
    }

    const tenantId = request.tenantId!
    try {
      await dataBuilderService.deleteView(tenantId, request.params.id, request.params.viewId)
      return success(reply, { message: 'View deleted successfully' })
    } catch (error: any) {
      if (error.message === 'Cannot delete the last view') {
        return badRequest(reply, error.message)
      }
      return notFound(reply, error.message)
    }
  }

  // ==================== Export ====================

  async exportRecords(
    request: FastifyRequest<{
      Params: { id: string }
      Querystring: ExportQuery
    }>,
    reply: FastifyReply
  ) {
    const paramsResult = tableParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid table ID')
    }

    const queryResult = exportQuerySchema.safeParse(request.query)
    if (!queryResult.success) {
      return badRequest(reply, 'Invalid export format')
    }

    const tenantId = request.tenantId!
    try {
      const result = await dataBuilderService.exportRecords(tenantId, request.params.id, queryResult.data.format)

      // Set response headers for file download
      reply.header('Content-Type', result.contentType)
      reply.header('Content-Disposition', `attachment; filename="${result.filename}"`)

      return reply.send(result.data)
    } catch (error: any) {
      return notFound(reply, error.message)
    }
  }

  // ==================== Import ====================

  async importRecords(
    request: FastifyRequest<{
      Params: { id: string }
      Body: ImportRecordsInput
    }>,
    reply: FastifyReply
  ) {
    const paramsResult = tableParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid table ID')
    }

    const parseResult = importRecordsSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!
    const userId = request.userId!

    try {
      const result = await dataBuilderService.importRecords(tenantId, request.params.id, userId, parseResult.data)
      return success(reply, result)
    } catch (error: any) {
      if (error.message === 'Table not found') {
        return notFound(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  // ==================== File Upload ====================

  async getUploadUrl(
    request: FastifyRequest<{
      Params: { id: string }
      Body: UploadUrlInput
    }>,
    reply: FastifyReply
  ) {
    const paramsResult = tableParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid table ID')
    }

    const parseResult = uploadUrlSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const tenantId = request.tenantId!

    try {
      const result = await dataBuilderService.getUploadUrl(
        tenantId,
        request.params.id,
        parseResult.data.filename,
        parseResult.data.contentType
      )
      return success(reply, result)
    } catch (error: any) {
      if (error.message === 'Table not found') {
        return notFound(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  // ==================== Search ====================

  async searchRecords(
    request: FastifyRequest<{
      Params: { id: string }
      Querystring: SearchRecordsInput
    }>,
    reply: FastifyReply
  ) {
    const paramsResult = tableParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid table ID')
    }

    const queryResult = searchRecordsSchema.safeParse(request.query)
    if (!queryResult.success) {
      return badRequest(reply, 'Validation failed', queryResult.error.format())
    }

    const tenantId = request.tenantId!

    try {
      const result = await dataBuilderService.searchRecords(
        tenantId,
        request.params.id,
        queryResult.data.query,
        queryResult.data.limit
      )
      return success(reply, result)
    } catch (error: any) {
      if (error.message === 'Table not found') {
        return notFound(reply, error.message)
      }
      return badRequest(reply, error.message)
    }
  }

  // ==================== Record with Formulas ====================

  async getRecordWithFormulas(
    request: FastifyRequest<{ Params: { id: string; recordId: string } }>,
    reply: FastifyReply
  ) {
    const paramsResult = recordParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid parameters')
    }

    const tenantId = request.tenantId!
    try {
      const record = await dataBuilderService.getRecordWithFormulas(
        tenantId,
        request.params.id,
        request.params.recordId
      )
      return success(reply, { record })
    } catch (error: any) {
      return notFound(reply, error.message)
    }
  }

  // ==================== Activity History ====================

  async getTableActivity(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    const paramsResult = tableParamsSchema.safeParse(request.params)
    if (!paramsResult.success) {
      return badRequest(reply, 'Invalid table ID')
    }

    const tenantId = request.tenantId!

    try {
      const activities = await dataBuilderService.getActivityHistory(tenantId, 'table', request.params.id)
      return success(reply, { activities })
    } catch (error: any) {
      return badRequest(reply, error.message)
    }
  }
}

export const dataBuilderController = new DataBuilderController()
