import type { FastifyRequest, FastifyReply } from 'fastify'
import type { BranchStaffService } from './branch-staff.service.js'
import {
  assignBranchStaffSchema,
  bulkAssignBranchStaffSchema,
  updateBranchStaffSchema,
  listBranchStaffQuerySchema,
} from './branch-staff.schema.js'
import { success, created, badRequest, paginated } from '../../../utils/response.js'

export class BranchStaffController {
  constructor(private branchStaffService: BranchStaffService) {}

  async listByBranch(request: FastifyRequest, reply: FastifyReply) {
    const { branchId } = request.params as { branchId: string }
    const parseResult = listBranchStaffQuerySchema.safeParse(request.query)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const result = await this.branchStaffService.listByBranch(request, branchId, parseResult.data)
    return paginated(reply, result.items, result.pagination)
  }

  async listByUser(request: FastifyRequest, reply: FastifyReply) {
    const { userId } = request.params as { userId: string }
    const branches = await this.branchStaffService.listByUser(request, userId)
    return success(reply, { branches })
  }

  async assign(request: FastifyRequest, reply: FastifyReply) {
    const { branchId } = request.params as { branchId: string }
    const parseResult = assignBranchStaffSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const staff = await this.branchStaffService.assign(request, branchId, parseResult.data)
    return created(reply, { staff })
  }

  async bulkAssign(request: FastifyRequest, reply: FastifyReply) {
    const { branchId } = request.params as { branchId: string }
    const parseResult = bulkAssignBranchStaffSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const staff = await this.branchStaffService.bulkAssign(request, branchId, parseResult.data)
    return created(reply, { staff, count: staff.length })
  }

  async update(request: FastifyRequest, reply: FastifyReply) {
    const { branchId, userId } = request.params as { branchId: string; userId: string }
    const parseResult = updateBranchStaffSchema.safeParse(request.body)
    if (!parseResult.success) {
      return badRequest(reply, 'Validation failed', parseResult.error.format())
    }

    const staff = await this.branchStaffService.update(request, branchId, userId, parseResult.data)
    return success(reply, { staff })
  }

  async setPrimary(request: FastifyRequest, reply: FastifyReply) {
    const { userId, branchId } = request.params as { userId: string; branchId: string }
    await this.branchStaffService.setPrimaryBranch(request, userId, branchId)
    return success(reply, { primaryBranchId: branchId })
  }

  async remove(request: FastifyRequest, reply: FastifyReply) {
    const { branchId, userId } = request.params as { branchId: string; userId: string }
    await this.branchStaffService.remove(request, branchId, userId)
    return success(reply, { removed: true })
  }
}
