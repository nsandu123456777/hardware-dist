import type { FastifyRequest, FastifyReply } from 'fastify'
import { InboxTagService } from './inbox-tag.service.js'
import type {
  CreateInboxTagInput,
  UpdateInboxTagInput,
  ListInboxTagsQuery,
  ReorderTagsInput,
  ApplyTagsToConversationInput,
} from './inbox-tag.schema.js'

const tagService = new InboxTagService()

export async function listTags(request: FastifyRequest<{ Querystring: ListInboxTagsQuery }>, reply: FastifyReply) {
  const result = await tagService.list(request, request.query)
  return reply.send({ success: true, data: result })
}

export async function createTag(request: FastifyRequest<{ Body: CreateInboxTagInput }>, reply: FastifyReply) {
  const tag = await tagService.create(request, request.body)
  return reply.status(201).send({ success: true, data: { tag } })
}

export async function updateTag(
  request: FastifyRequest<{ Params: { id: string }; Body: UpdateInboxTagInput }>,
  reply: FastifyReply
) {
  const tag = await tagService.update(request, request.params.id, request.body)
  return reply.send({ success: true, data: { tag } })
}

export async function deleteTag(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
  await tagService.delete(request, request.params.id)
  return reply.status(204).send()
}

export async function reorderTags(request: FastifyRequest<{ Body: ReorderTagsInput }>, reply: FastifyReply) {
  const result = await tagService.reorder(request, request.body.tagIds)
  return reply.send({ success: true, data: result })
}
