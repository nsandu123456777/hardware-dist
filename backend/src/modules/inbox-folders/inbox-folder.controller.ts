import type { FastifyRequest, FastifyReply } from 'fastify'
import { InboxFolderService } from './inbox-folder.service.js'
import type {
  CreateInboxFolderInput,
  UpdateInboxFolderInput,
  ListInboxFoldersQuery,
  ReorderFoldersInput,
  AddConversationsToFolderInput,
  RemoveConversationsFromFolderInput,
  GetSmartFolderConversationsQuery,
} from './inbox-folder.schema.js'

const folderService = new InboxFolderService()

export async function listFolders(
  request: FastifyRequest<{ Querystring: ListInboxFoldersQuery }>,
  reply: FastifyReply
) {
  const result = await folderService.list(request, request.query)
  return reply.send({ success: true, data: result })
}

export async function createFolder(request: FastifyRequest<{ Body: CreateInboxFolderInput }>, reply: FastifyReply) {
  const folder = await folderService.create(request, request.body)
  return reply.status(201).send({ success: true, data: { folder } })
}

export async function updateFolder(
  request: FastifyRequest<{ Params: { id: string }; Body: UpdateInboxFolderInput }>,
  reply: FastifyReply
) {
  const folder = await folderService.update(request, request.params.id, request.body)
  return reply.send({ success: true, data: { folder } })
}

export async function deleteFolder(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
  await folderService.delete(request, request.params.id)
  return reply.status(204).send()
}

export async function reorderFolders(request: FastifyRequest<{ Body: ReorderFoldersInput }>, reply: FastifyReply) {
  const result = await folderService.reorder(request, request.body.folderIds)
  return reply.send({ success: true, data: result })
}

export async function addConversationsToFolder(
  request: FastifyRequest<{ Params: { id: string }; Body: AddConversationsToFolderInput }>,
  reply: FastifyReply
) {
  const result = await folderService.addConversations(request, request.params.id, request.body.conversationIds)
  return reply.send({ success: true, data: result })
}

export async function removeConversationsFromFolder(
  request: FastifyRequest<{ Params: { id: string }; Body: RemoveConversationsFromFolderInput }>,
  reply: FastifyReply
) {
  const result = await folderService.removeConversations(request, request.params.id, request.body.conversationIds)
  return reply.send({ success: true, data: result })
}

export async function getTemplates(request: FastifyRequest, reply: FastifyReply) {
  const templates = folderService.getTemplates()
  return reply.send({ success: true, data: { templates } })
}

export async function getSmartFolderConversations(
  request: FastifyRequest<{ Params: { id: string }; Querystring: GetSmartFolderConversationsQuery }>,
  reply: FastifyReply
) {
  const result = await folderService.getSmartFolderConversations(request, request.params.id, request.query)
  return reply.send({ success: true, data: result })
}
