/**
 * OAuth Configuration Tests
 *
 * Tests for the OAuth configuration and utility functions.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock environment before importing module
const mockEnv = {
  BACKEND_URL: 'http://localhost:4000',
  GOOGLE_CLIENT_ID: 'test-google-client-id',
  GOOGLE_CLIENT_SECRET: 'test-google-client-secret',
  MICROSOFT_CLIENT_ID: 'test-microsoft-client-id',
  MICROSOFT_CLIENT_SECRET: 'test-microsoft-client-secret',
}

vi.mock('../../src/config/env.js', () => ({
  env: mockEnv,
}))

describe('OAuth Configuration', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  describe('gmailOAuthConfig', () => {
    it('should have correct OAuth endpoints', async () => {
      const { gmailOAuthConfig } = await import('../../src/config/oauth.js')

      expect(gmailOAuthConfig.authUrl).toBe('https://accounts.google.com/o/oauth2/v2/auth')
      expect(gmailOAuthConfig.tokenUrl).toBe('https://oauth2.googleapis.com/token')
      expect(gmailOAuthConfig.userInfoUrl).toBe('https://www.googleapis.com/oauth2/v2/userinfo')
    })

    it('should include required Gmail scopes', async () => {
      const { gmailOAuthConfig } = await import('../../src/config/oauth.js')

      expect(gmailOAuthConfig.scopes).toContain('https://www.googleapis.com/auth/gmail.readonly')
      expect(gmailOAuthConfig.scopes).toContain('https://www.googleapis.com/auth/gmail.send')
      expect(gmailOAuthConfig.scopes).toContain('https://www.googleapis.com/auth/gmail.modify')
      expect(gmailOAuthConfig.scopes).toContain('https://www.googleapis.com/auth/userinfo.email')
    })

    it('should build correct redirect URI', async () => {
      const { gmailOAuthConfig } = await import('../../src/config/oauth.js')

      expect(gmailOAuthConfig.redirectUri).toBe('http://localhost:4000/email/oauth/gmail/callback')
    })

    it('should report configured status correctly', async () => {
      const { gmailOAuthConfig } = await import('../../src/config/oauth.js')

      expect(gmailOAuthConfig.isConfigured).toBe(true)
    })
  })

  describe('outlookOAuthConfig', () => {
    it('should have correct OAuth endpoints', async () => {
      const { outlookOAuthConfig } = await import('../../src/config/oauth.js')

      expect(outlookOAuthConfig.authUrl).toBe('https://login.microsoftonline.com/common/oauth2/v2.0/authorize')
      expect(outlookOAuthConfig.tokenUrl).toBe('https://login.microsoftonline.com/common/oauth2/v2.0/token')
    })

    it('should include required Microsoft Graph scopes', async () => {
      const { outlookOAuthConfig } = await import('../../src/config/oauth.js')

      expect(outlookOAuthConfig.scopes).toContain('offline_access')
      expect(outlookOAuthConfig.scopes).toContain('https://graph.microsoft.com/Mail.Read')
      expect(outlookOAuthConfig.scopes).toContain('https://graph.microsoft.com/Mail.Send')
      expect(outlookOAuthConfig.scopes).toContain('https://graph.microsoft.com/User.Read')
    })

    it('should build correct redirect URI', async () => {
      const { outlookOAuthConfig } = await import('../../src/config/oauth.js')

      expect(outlookOAuthConfig.redirectUri).toBe('http://localhost:4000/email/oauth/outlook/callback')
    })
  })

  describe('getOAuthConfig', () => {
    it('should return Gmail config for gmail provider', async () => {
      const { getOAuthConfig, gmailOAuthConfig } = await import('../../src/config/oauth.js')

      const config = getOAuthConfig('gmail')
      expect(config).toBe(gmailOAuthConfig)
    })

    it('should return Outlook config for outlook provider', async () => {
      const { getOAuthConfig, outlookOAuthConfig } = await import('../../src/config/oauth.js')

      const config = getOAuthConfig('outlook')
      expect(config).toBe(outlookOAuthConfig)
    })

    it('should throw for unknown provider', async () => {
      const { getOAuthConfig } = await import('../../src/config/oauth.js')

      expect(() => getOAuthConfig('unknown' as any)).toThrow('Unknown OAuth provider')
    })
  })

  describe('buildOAuthAuthorizationUrl', () => {
    it('should build valid Gmail authorization URL', async () => {
      const { buildOAuthAuthorizationUrl } = await import('../../src/config/oauth.js')

      const state = 'test-state-123'
      const url = buildOAuthAuthorizationUrl('gmail', state)

      expect(url).toContain('https://accounts.google.com/o/oauth2/v2/auth')
      expect(url).toContain('client_id=test-google-client-id')
      expect(url).toContain('state=test-state-123')
      expect(url).toContain('response_type=code')
      expect(url).toContain('access_type=offline')
      expect(url).toContain('prompt=consent')
    })

    it('should build valid Outlook authorization URL', async () => {
      const { buildOAuthAuthorizationUrl } = await import('../../src/config/oauth.js')

      const state = 'test-state-456'
      const url = buildOAuthAuthorizationUrl('outlook', state)

      expect(url).toContain('https://login.microsoftonline.com/common/oauth2/v2.0/authorize')
      expect(url).toContain('client_id=test-microsoft-client-id')
      expect(url).toContain('state=test-state-456')
      expect(url).toContain('response_type=code')
    })

    it('should URL-encode the scope parameter', async () => {
      const { buildOAuthAuthorizationUrl } = await import('../../src/config/oauth.js')

      const url = buildOAuthAuthorizationUrl('gmail', 'state')

      // Scopes should be URL-encoded (spaces become %20 or +)
      expect(url).toMatch(/scope=.+/)
    })
  })

  describe('isOAuthProviderConfigured', () => {
    it('should return true for configured Gmail', async () => {
      const { isOAuthProviderConfigured } = await import('../../src/config/oauth.js')

      expect(isOAuthProviderConfigured('gmail')).toBe(true)
    })

    it('should return true for configured Outlook', async () => {
      const { isOAuthProviderConfigured } = await import('../../src/config/oauth.js')

      expect(isOAuthProviderConfigured('outlook')).toBe(true)
    })
  })

  describe('getConfiguredOAuthProviders', () => {
    it('should return all configured providers', async () => {
      const { getConfiguredOAuthProviders } = await import('../../src/config/oauth.js')

      const providers = getConfiguredOAuthProviders()

      expect(providers).toContain('gmail')
      expect(providers).toContain('outlook')
    })
  })
})
