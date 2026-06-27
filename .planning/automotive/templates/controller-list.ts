// Template: List Endpoint Controller Method
// Copy this pattern for new list endpoints

import { paginated, badRequest } from '../../../utils/response.js';
import type { FastifyRequest, FastifyReply } from 'fastify';

async list(request: FastifyRequest, reply: FastifyReply) {
  // 1. Validate query params
  const parseResult = listQuerySchema.safeParse(request.query);
  if (!parseResult.success) {
    return badRequest(reply, 'Validation failed', parseResult.error.format());
  }

  // 2. Call service
  const result = await this.service.list(request, parseResult.data);

  // 3. ALWAYS use paginated() for list endpoints
  return paginated(reply, result.items, result.pagination);
  //               ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  //               CRITICAL: Use paginated(), NOT success()
  //
  //               Why? paginated() sends: { success, data: items, meta: pagination }
  //                     success() would send: { success, data: { items, pagination } }
  //                     The nested structure breaks frontend hooks
}

// For reference: paginated() helper signature
// paginated(reply, items, pagination) → { success: true, data: items, meta: pagination }
