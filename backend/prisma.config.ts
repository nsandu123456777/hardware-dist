import 'dotenv/config'
import { defineConfig, env } from 'prisma/config'

export default defineConfig({
  earlyAccess: true,
  schema: './prisma/schema.prisma',
  migrations: {
    path: './prisma/migrations',
  },
  datasource: {
    // DIRECT_URL is used for migrations (bypasses connection pooler)
    url: env('DIRECT_URL'),
  },
})
