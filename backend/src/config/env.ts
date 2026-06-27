import { z } from 'zod'

const envSchema = z.object({
  // Database
  DATABASE_URL: z.string().url('DATABASE_URL must be a valid URL'),

  // Supabase
  SUPABASE_URL: z.string().url('SUPABASE_URL must be a valid URL'),
  SUPABASE_ANON_KEY: z.string().min(1, 'SUPABASE_ANON_KEY is required'),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, 'SUPABASE_SERVICE_ROLE_KEY is required'),

  // Server
  PORT: z.string().transform(Number).pipe(z.number().positive()).default('4000'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  BACKEND_URL: z.string().url().default('http://localhost:4000'),

  // Auth
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('15m'),
  REFRESH_TOKEN_EXPIRES_IN: z.string().default('7d'),

  // Frontend
  FRONTEND_URL: z.string().url().default('http://localhost:3000'),

  // Redis (optional - for caching and distributed rate limiting)
  REDIS_URL: z
    .string()
    .transform((v) => v || undefined)
    .optional(),

  // Encryption (required for email integration and token storage)
  ENCRYPTION_SECRET: z.string().min(32, 'ENCRYPTION_SECRET must be at least 32 characters'),
  // Deployment-unique salt for key derivation (required in production)
  // Generate with: openssl rand -base64 24
  // WARNING: Changing this will make existing encrypted data unreadable
  ENCRYPTION_SALT: z.string().min(16, 'ENCRYPTION_SALT must be at least 16 characters').optional(),

  // OAuth - Gmail (optional - for email integration)
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),

  // OAuth - Microsoft/Outlook (optional - for email integration)
  MICROSOFT_CLIENT_ID: z.string().optional(),
  MICROSOFT_CLIENT_SECRET: z.string().optional(),

  // OAuth - Zoom (optional - for video meeting integration)
  ZOOM_CLIENT_ID: z.string().optional(),
  ZOOM_CLIENT_SECRET: z.string().optional(),

  // System SMTP (fallback for password reset, invitations when no tenant email)
  // All SMTP fields use transform to convert empty strings to undefined
  SMTP_HOST: z
    .string()
    .transform((v) => v || undefined)
    .optional(),
  SMTP_PORT: z
    .string()
    .transform((v) => (v ? parseInt(v, 10) : undefined))
    .optional(),
  SMTP_USER: z
    .string()
    .transform((v) => v || undefined)
    .optional(),
  SMTP_PASS: z
    .string()
    .transform((v) => v || undefined)
    .optional(),
  SMTP_FROM: z
    .string()
    .transform((v) => v || undefined)
    .pipe(z.string().email().optional())
    .optional(),
  SMTP_SECURE: z
    .string()
    .transform((v) => v === 'true')
    .optional()
    .default('false'),

  // Google Cloud Tasks (for background jobs)
  // Required in production, optional in development (falls back to local execution)
  GCP_PROJECT_ID: z
    .string()
    .transform((v) => v || undefined)
    .optional(),
  GCP_LOCATION: z.string().default('us-central1'),
  CLOUD_TASKS_SERVICE_URL: z
    .string()
    .transform((v) => v || undefined)
    .optional(),
  CLOUD_TASKS_SERVICE_ACCOUNT: z
    .string()
    .transform((v) => v || undefined)
    .optional(),

  // Chatwoot Integration (multi-channel messaging)
  // Optional - tenants can still use email without Chatwoot
  CHATWOOT_BASE_URL: z
    .string()
    .url()
    .transform((v) => v || undefined)
    .optional(),
  CHATWOOT_PLATFORM_API_KEY: z
    .string()
    .transform((v) => v || undefined)
    .optional(),

  // AWS SES (for email campaigns)
  // Optional - only required if using email campaigns feature
  AWS_REGION: z
    .string()
    .transform((v) => v || undefined)
    .optional(),
  AWS_ACCESS_KEY_ID: z
    .string()
    .transform((v) => v || undefined)
    .optional(),
  AWS_SECRET_ACCESS_KEY: z
    .string()
    .transform((v) => v || undefined)
    .optional(),
  AWS_SES_CONFIG_SET: z
    .string()
    .transform((v) => v || undefined)
    .optional(),
  AWS_SES_FROM_EMAIL: z
    .string()
    .email()
    .transform((v) => v || undefined)
    .optional(),
})

/**
 * Check if system SMTP is fully configured
 */
export function isSystemSmtpConfigured(envConfig: Env): boolean {
  return !!(
    envConfig.SMTP_HOST &&
    envConfig.SMTP_PORT &&
    envConfig.SMTP_USER &&
    envConfig.SMTP_PASS &&
    envConfig.SMTP_FROM
  )
}

/**
 * Check if Chatwoot Platform API is configured
 */
export function isChatwootConfigured(envConfig: Env): boolean {
  return !!(envConfig.CHATWOOT_BASE_URL && envConfig.CHATWOOT_PLATFORM_API_KEY)
}

export type Env = z.infer<typeof envSchema>

function validateEnv(): Env {
  const result = envSchema.safeParse(process.env)

  if (!result.success) {
    console.error('❌ Invalid environment variables:')
    console.error(result.error.format())
    process.exit(1)
  }

  return result.data
}

export const env = validateEnv()
