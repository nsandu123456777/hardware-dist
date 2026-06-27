/**
 * Test Setup
 *
 * Global setup for all tests.
 */

import { vi, beforeEach, afterEach } from 'vitest'

// Mock environment variables for tests BEFORE any imports
process.env.NODE_ENV = 'test'
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test'
process.env.JWT_SECRET = 'test-jwt-secret-minimum-32-chars!!'
process.env.JWT_EXPIRES_IN = '15m'
process.env.REFRESH_TOKEN_EXPIRES_IN = '7d'
process.env.ENCRYPTION_SECRET = 'test-encryption-key-minimum-32-characters-long'
process.env.ENCRYPTION_SALT = 'test-encryption-salt-value-min16'
process.env.FRONTEND_URL = 'http://localhost:3000'
process.env.BACKEND_URL = 'http://localhost:4000'

// Mock Supabase env vars (required by env validation)
process.env.SUPABASE_URL = 'https://test.supabase.co'
process.env.SUPABASE_ANON_KEY = 'test-anon-key-that-is-long-enough-for-validation'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key-that-is-long-enough'

// Mock SMTP settings
process.env.SMTP_HOST = 'smtp.test.com'
process.env.SMTP_PORT = '587'
process.env.SMTP_USER = 'test@test.com'
process.env.SMTP_PASS = 'testpassword'
process.env.SMTP_FROM = 'noreply@test.com'
process.env.SMTP_SECURE = 'false'

// Reset mocks between tests
beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  vi.restoreAllMocks()
})
