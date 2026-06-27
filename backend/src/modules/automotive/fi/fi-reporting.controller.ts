import type { FastifyRequest, FastifyReply } from 'fastify'
import type { FIReportingService } from './fi-reporting.service.js'
import { success } from '../../../utils/response.js'
import type { FIReportQuery } from './fi-reporting.types.js'
import type { FIProductType } from '../../../generated/prisma/client.js'

interface ReportQuerystring {
  fromDate?: string
  toDate?: string
  branchId?: string
  userId?: string
  productType?: FIProductType
  categoryId?: string
  providerId?: string
}

export class FIReportingController {
  constructor(private service: FIReportingService) {}

  private parseQuery(query: ReportQuerystring): FIReportQuery {
    return {
      fromDate: query.fromDate,
      toDate: query.toDate,
      branchId: query.branchId,
      userId: query.userId,
      productType: query.productType,
      categoryId: query.categoryId,
      providerId: query.providerId,
    }
  }

  async getDashboard(request: FastifyRequest<{ Querystring: ReportQuerystring }>, reply: FastifyReply) {
    const dashboard = await this.service.getDashboard(request, this.parseQuery(request.query))
    return success(reply, { dashboard })
  }

  async getPerformanceMetrics(request: FastifyRequest<{ Querystring: ReportQuerystring }>, reply: FastifyReply) {
    const metrics = await this.service.getPerformanceMetrics(request, this.parseQuery(request.query))
    return success(reply, { metrics })
  }

  async getMetricsByProductType(request: FastifyRequest<{ Querystring: ReportQuerystring }>, reply: FastifyReply) {
    const metrics = await this.service.getMetricsByProductType(request, this.parseQuery(request.query))
    return success(reply, { metrics })
  }

  async getUserPerformance(request: FastifyRequest<{ Querystring: ReportQuerystring }>, reply: FastifyReply) {
    const users = await this.service.getUserPerformance(request, this.parseQuery(request.query))
    return success(reply, { users })
  }

  async getBranchPerformance(request: FastifyRequest<{ Querystring: ReportQuerystring }>, reply: FastifyReply) {
    const branches = await this.service.getBranchPerformance(request, this.parseQuery(request.query))
    return success(reply, { branches })
  }

  async getStatusBreakdown(request: FastifyRequest<{ Querystring: ReportQuerystring }>, reply: FastifyReply) {
    const breakdown = await this.service.getStatusBreakdown(request, this.parseQuery(request.query))
    return success(reply, { breakdown })
  }

  async getCommissionBreakdown(request: FastifyRequest<{ Querystring: ReportQuerystring }>, reply: FastifyReply) {
    const breakdown = await this.service.getCommissionBreakdown(request, this.parseQuery(request.query))
    return success(reply, { breakdown })
  }
}
