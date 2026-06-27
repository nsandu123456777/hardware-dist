import type { FastifyInstance } from 'fastify'
import swagger from '@fastify/swagger'
import swaggerUI from '@fastify/swagger-ui'
import { env } from '../config/index.js'
import { API_VERSION } from '../utils/versioning.js'

export async function registerSwagger(app: FastifyInstance): Promise<void> {
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Zorah CRM API',
        description: 'Multi-tenant CRM API for managing contacts, deals, quotes, invoices, and communications.',
        version: '1.0.0',
        contact: {
          name: 'Zorah CRM Support',
          email: 'support@zorahcrm.com',
        },
      },
      servers: [
        {
          url:
            env.NODE_ENV === 'development'
              ? `http://localhost:${env.PORT}/${API_VERSION}`
              : `https://api.zorahcrm.com/${API_VERSION}`,
          description: env.NODE_ENV === 'development' ? 'Development' : 'Production',
        },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
            description: 'JWT authentication token',
          },
        },
      },
      security: [{ bearerAuth: [] }],
      tags: [
        { name: 'Auth', description: 'Authentication endpoints' },
        { name: 'Contacts', description: 'Contact management' },
        { name: 'Companies', description: 'Company management' },
        { name: 'Deals', description: 'Deal/opportunity management' },
        { name: 'Quotes', description: 'Quote generation and management' },
        { name: 'Invoices', description: 'Invoice management' },
        { name: 'Products', description: 'Product catalog' },
        { name: 'Inbox', description: 'Unified inbox for communications' },
        { name: 'Team Channels', description: 'Internal team messaging' },
        { name: 'Tasks', description: 'Task management' },
      ],
    },
  })

  // Only enable Swagger UI in development
  if (env.NODE_ENV === 'development') {
    await app.register(swaggerUI, {
      routePrefix: '/docs',
      uiConfig: {
        docExpansion: 'list',
        deepLinking: true,
        displayRequestDuration: true,
      },
    })
  }
}
