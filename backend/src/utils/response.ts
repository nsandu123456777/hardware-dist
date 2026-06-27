import type { FastifyReply } from 'fastify'
import type { PaginationMeta, CursorPaginationMeta } from './pagination.js'

export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: {
    code: string
    message: string
    details?: unknown
  }
  meta?: {
    page?: number
    limit?: number
    total?: number
    totalPages?: number
  }
}

export function success<T>(reply: FastifyReply, data: T, statusCode = 200): FastifyReply {
  return reply.status(statusCode).send({
    success: true,
    data,
  } satisfies ApiResponse<T>)
}

export function created<T>(reply: FastifyReply, data: T): FastifyReply {
  return success(reply, data, 201)
}

export function paginated<T>(
  reply: FastifyReply,
  data: T[],
  meta: PaginationMeta | CursorPaginationMeta,
  statusCode = 200
): FastifyReply {
  return reply.status(statusCode).send({
    success: true,
    data,
    meta,
  } satisfies ApiResponse<T[]>)
}

export function error(
  reply: FastifyReply,
  code: string,
  message: string,
  statusCode = 400,
  details?: unknown
): FastifyReply {
  const errorObj: { code: string; message: string; details?: unknown } = {
    code,
    message,
  }
  if (details !== undefined) {
    errorObj.details = details
  }
  return reply.status(statusCode).send({
    success: false,
    error: errorObj,
  } satisfies ApiResponse)
}

export function notFound(reply: FastifyReply, message = 'Resource not found'): FastifyReply {
  return error(reply, 'NOT_FOUND', message, 404)
}

export function unauthorized(reply: FastifyReply, message = 'Unauthorized'): FastifyReply {
  return error(reply, 'UNAUTHORIZED', message, 401)
}

export function forbidden(reply: FastifyReply, message = 'Forbidden'): FastifyReply {
  return error(reply, 'FORBIDDEN', message, 403)
}

export function badRequest(reply: FastifyReply, message: string, details?: unknown): FastifyReply {
  return error(reply, 'BAD_REQUEST', message, 400, details)
}

export function serverError(reply: FastifyReply, message = 'Internal server error'): FastifyReply {
  return error(reply, 'INTERNAL_ERROR', message, 500)
}

export function noContent(reply: FastifyReply): FastifyReply {
  return reply.status(204).send()
}
