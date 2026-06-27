/**
 * OAuth Configuration for Email Providers
 *
 * This file contains the OAuth configuration for Gmail and Outlook/Microsoft 365.
 * Credentials are loaded from environment variables and scopes are configured
 * for the required email permissions.
 */

import { env } from './env.js'

/**
 * Gmail OAuth Configuration
 *
 * To set up:
 * 1. Go to https://console.cloud.google.com/
 * 2. Create a new project or select existing
 * 3. Enable the Gmail API
 * 4. Create OAuth 2.0 credentials (Web application)
 * 5. Add redirect URI: {BACKEND_URL}/email/oauth/gmail/callback
 */
export const gmailOAuthConfig = {
  clientId: env.GOOGLE_CLIENT_ID || '',
  clientSecret: env.GOOGLE_CLIENT_SECRET || '',
  redirectUri: `${env.BACKEND_URL}/email/oauth/gmail/callback`,

  // OAuth endpoints
  authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenUrl: 'https://oauth2.googleapis.com/token',
  userInfoUrl: 'https://www.googleapis.com/oauth2/v2/userinfo',

  // Required scopes for email integration
  scopes: [
    'https://www.googleapis.com/auth/gmail.readonly', // Read emails
    'https://www.googleapis.com/auth/gmail.send', // Send emails
    'https://www.googleapis.com/auth/gmail.modify', // Mark as read, labels
    'https://www.googleapis.com/auth/userinfo.email', // Get user email address
  ],

  // Check if Gmail OAuth is configured
  get isConfigured(): boolean {
    return Boolean(this.clientId && this.clientSecret)
  },
}

/**
 * Microsoft/Outlook OAuth Configuration
 *
 * To set up:
 * 1. Go to https://portal.azure.com/
 * 2. Navigate to Azure Active Directory > App registrations
 * 3. Create a new registration
 * 4. Add redirect URI: {BACKEND_URL}/email/oauth/outlook/callback (Web platform)
 * 5. Create a client secret
 * 6. Add API permissions for Microsoft Graph (Mail.Read, Mail.Send, User.Read)
 */
export const outlookOAuthConfig = {
  clientId: env.MICROSOFT_CLIENT_ID || '',
  clientSecret: env.MICROSOFT_CLIENT_SECRET || '',
  redirectUri: `${env.BACKEND_URL}/email/oauth/outlook/callback`,

  // OAuth endpoints (using common tenant for multi-tenant apps)
  authUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
  tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',

  // Required scopes for email integration
  scopes: [
    'offline_access', // Refresh tokens
    'https://graph.microsoft.com/Mail.Read', // Read emails
    'https://graph.microsoft.com/Mail.Send', // Send emails
    'https://graph.microsoft.com/Mail.ReadWrite', // Modify emails
    'https://graph.microsoft.com/User.Read', // Get user profile
  ],

  // Check if Outlook OAuth is configured
  get isConfigured(): boolean {
    return Boolean(this.clientId && this.clientSecret)
  },
}

/**
 * Supported OAuth providers
 */
export type OAuthProvider = 'gmail' | 'outlook'

/**
 * Get OAuth configuration for a provider
 */
export function getOAuthConfig(provider: OAuthProvider) {
  switch (provider) {
    case 'gmail':
      return gmailOAuthConfig
    case 'outlook':
      return outlookOAuthConfig
    default:
      throw new Error(`Unknown OAuth provider: ${provider}`)
  }
}

/**
 * Check if an OAuth provider is configured
 */
export function isOAuthProviderConfigured(provider: OAuthProvider): boolean {
  return getOAuthConfig(provider).isConfigured
}

/**
 * Get list of configured OAuth providers
 */
export function getConfiguredOAuthProviders(): OAuthProvider[] {
  const providers: OAuthProvider[] = []

  if (gmailOAuthConfig.isConfigured) {
    providers.push('gmail')
  }

  if (outlookOAuthConfig.isConfigured) {
    providers.push('outlook')
  }

  return providers
}

/**
 * Build OAuth authorization URL for a provider
 *
 * @param provider - The OAuth provider
 * @param state - State parameter for CSRF protection (should contain tenantId, etc.)
 * @returns The authorization URL to redirect the user to
 */
export function buildOAuthAuthorizationUrl(provider: OAuthProvider, state: string): string {
  const config = getOAuthConfig(provider)

  if (!config.isConfigured) {
    throw new Error(`${provider} OAuth is not configured`)
  }

  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: config.scopes.join(' '),
    state,
    access_type: 'offline', // Required for refresh tokens
    prompt: 'consent', // Force consent to get refresh token
  })

  return `${config.authUrl}?${params.toString()}`
}

/**
 * Exchange authorization code for tokens
 *
 * @param provider - The OAuth provider
 * @param code - The authorization code from the callback
 * @returns Token response including access_token, refresh_token, expires_in
 */
export async function exchangeCodeForTokens(
  provider: OAuthProvider,
  code: string
): Promise<{
  access_token: string
  refresh_token?: string
  expires_in: number
  token_type: string
}> {
  const config = getOAuthConfig(provider)

  if (!config.isConfigured) {
    throw new Error(`${provider} OAuth is not configured`)
  }

  const response = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code,
      redirect_uri: config.redirectUri,
      grant_type: 'authorization_code',
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Token exchange failed: ${response.status} ${errorText}`)
  }

  const data = (await response.json()) as {
    access_token: string
    refresh_token?: string
    expires_in: number
    token_type: string
  }

  return data
}

/**
 * Refresh an access token using a refresh token
 *
 * @param provider - The OAuth provider
 * @param refreshToken - The refresh token
 * @returns New token response
 */
export async function refreshAccessToken(
  provider: OAuthProvider,
  refreshToken: string
): Promise<{
  access_token: string
  refresh_token?: string
  expires_in: number
  token_type: string
}> {
  const config = getOAuthConfig(provider)

  if (!config.isConfigured) {
    throw new Error(`${provider} OAuth is not configured`)
  }

  const params: Record<string, string> = {
    client_id: config.clientId,
    client_secret: config.clientSecret,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  }

  // Outlook requires scope to be included in refresh request
  if (provider === 'outlook') {
    params.scope = config.scopes.join(' ')
  }

  const response = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(params),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Token refresh failed: ${response.status} ${errorText}`)
  }

  const data = (await response.json()) as {
    access_token: string
    refresh_token?: string
    expires_in: number
    token_type: string
  }

  return data
}

/**
 * Get user email address from OAuth provider
 *
 * @param provider - The OAuth provider
 * @param accessToken - The access token
 * @returns The user's email address
 */
export async function getUserEmail(provider: OAuthProvider, accessToken: string): Promise<string> {
  if (provider === 'gmail') {
    const response = await fetch(gmailOAuthConfig.userInfoUrl, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })

    if (!response.ok) {
      throw new Error(`Failed to get user info: ${response.status}`)
    }

    const data = (await response.json()) as { email: string }
    return data.email
  }

  if (provider === 'outlook') {
    const response = await fetch('https://graph.microsoft.com/v1.0/me', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })

    if (!response.ok) {
      throw new Error(`Failed to get user info: ${response.status}`)
    }

    const data = (await response.json()) as { mail?: string; userPrincipalName: string }
    return data.mail || data.userPrincipalName
  }

  throw new Error(`Unknown provider: ${provider}`)
}
