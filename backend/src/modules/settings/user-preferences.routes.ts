import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { authenticate } from '../../middleware/authenticate.js'
import * as userPreferencesService from './user-preferences.service.js'

const updateSchema = z.object({
  timezone: z.string().optional(),
  language: z.string().optional(),
  dateFormat: z.string().optional(),
  timeFormat: z.enum(['12h', '24h']).optional(),

  theme: z.enum(['light', 'dark', 'system']).optional(),
  fontSize: z.enum(['small', 'medium', 'large']).optional(),
  density: z.enum(['compact', 'comfortable', 'spacious']).optional(),

  reducedMotion: z.boolean().optional(),
  highContrast: z.boolean().optional(),
})

export default async function userPreferencesRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authenticate)

  app.get('/', async (request) => {
    const prefs = await userPreferencesService.getUserPreferences(request.userId!)
    return { success: true, data: prefs }
  })

  app.patch('/', async (request) => {
    const input = updateSchema.parse(request.body)
    const prefs = await userPreferencesService.updateUserPreferences(request.userId!, input)
    return { success: true, data: prefs }
  })

  app.post('/reset', async (request) => {
    const prefs = await userPreferencesService.resetUserPreferences(request.userId!)
    return { success: true, data: prefs }
  })

  // Reference data endpoints
  app.get('/timezones', async () => {
    const timezones = userPreferencesService.getSupportedTimezones()
    return { success: true, data: timezones }
  })

  app.get('/date-formats', async () => {
    const formats = userPreferencesService.getDateFormatOptions()
    return { success: true, data: formats }
  })
}
