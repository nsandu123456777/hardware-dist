import type { FastifyInstance } from 'fastify'
import { prisma } from '../../../config/index.js'
import { success } from '../../../utils/response.js'
import { requirePermission } from '../../../middleware/requirePermission.js'

export default async function departmentRoutes(app: FastifyInstance) {
  app.get('/', {
    preHandler: [requirePermission('branchStaff', 'read')],
    handler: async (_request, reply) => {
      const departments = await prisma.automotiveDepartment.findMany({
        orderBy: { order: 'asc' },
        include: {
          positions: {
            orderBy: { order: 'asc' },
            select: {
              id: true,
              code: true,
              name: true,
              description: true,
              level: true,
              order: true,
            },
          },
        },
      })

      return success(reply, {
        departments: departments.map((dept) => ({
          id: dept.id,
          code: dept.code,
          name: dept.name,
          description: dept.description,
          order: dept.order,
          positions: dept.positions,
        })),
      })
    },
  })
}
