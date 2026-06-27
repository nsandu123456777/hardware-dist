/**
 * System Email Service Tests
 *
 * Tests for the system email service including template rendering.
 * These tests focus on template rendering which doesn't require mocking external services.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock the providers before import
vi.mock('../../src/modules/email/providers/index.js', () => ({
  getDefaultEmailProvider: vi.fn().mockResolvedValue(null),
}))

// Mock the email service
vi.mock('../../src/modules/email/email.service.js', () => ({
  emailService: {
    sendEmail: vi.fn().mockResolvedValue({
      messageId: 'mock-message-id',
      emailLogId: 'mock-log-id',
    }),
  },
}))

describe('System Email Service - Template Rendering', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Password Reset Template', () => {
    it('should render password reset template with all fields', async () => {
      const { SystemEmailService } = await import('../../src/modules/email/system-email.service.js')
      const service = new SystemEmailService()

      // Access the private method via any cast for testing
      const template = (service as any).renderTemplate('password_reset', {
        userName: 'John',
        resetLink: 'http://localhost:3000/reset?token=abc123',
        expirationHours: 24,
      })

      // Check subject
      expect(template.subject).toBe('Reset Your Password')

      // Check HTML body
      expect(template.htmlBody).toContain('Hi John')
      expect(template.htmlBody).toContain('http://localhost:3000/reset?token=abc123')
      expect(template.htmlBody).toContain('24 hours')
      expect(template.htmlBody).toContain('Reset Password')

      // Check text body
      expect(template.textBody).toContain('Hi John')
      expect(template.textBody).toContain('http://localhost:3000/reset?token=abc123')
      expect(template.textBody).toContain('24 hours')
    })
  })

  describe('User Invitation Template', () => {
    it('should render user invitation template with all fields', async () => {
      const { SystemEmailService } = await import('../../src/modules/email/system-email.service.js')
      const service = new SystemEmailService()

      const template = (service as any).renderTemplate('user_invitation', {
        inviterName: 'Jane Smith',
        organizationName: 'Acme Corp',
        inviteLink: 'http://localhost:3000/invite?token=xyz789',
        roleName: 'Admin',
        expirationDays: 7,
      })

      // Check subject contains org name
      expect(template.subject).toContain("You've been invited to join Acme Corp")

      // Check HTML body
      expect(template.htmlBody).toContain('Jane Smith')
      expect(template.htmlBody).toContain('Acme Corp')
      expect(template.htmlBody).toContain('Admin')
      expect(template.htmlBody).toContain('7 days')
      expect(template.htmlBody).toContain('Accept Invitation')

      // Check text body
      expect(template.textBody).toContain('Jane Smith')
      expect(template.textBody).toContain('Acme Corp')
    })
  })

  describe('Welcome Template', () => {
    it('should render welcome template with all fields', async () => {
      const { SystemEmailService } = await import('../../src/modules/email/system-email.service.js')
      const service = new SystemEmailService()

      const template = (service as any).renderTemplate('welcome', {
        userName: 'Bob',
        organizationName: 'TechStart',
        loginLink: 'http://localhost:3000/login',
      })

      // Check subject contains org name
      expect(template.subject).toContain('Welcome to TechStart')

      // Check HTML body
      expect(template.htmlBody).toContain('Hi Bob')
      expect(template.htmlBody).toContain('TechStart')
      expect(template.htmlBody).toContain('http://localhost:3000/login')
      expect(template.htmlBody).toContain('Log In Now')

      // Check text body
      expect(template.textBody).toContain('Welcome to TechStart')
      expect(template.textBody).toContain('Bob')
    })
  })

  describe('Email Verification Template', () => {
    it('should render email verification template with all fields', async () => {
      const { SystemEmailService } = await import('../../src/modules/email/system-email.service.js')
      const service = new SystemEmailService()

      const template = (service as any).renderTemplate('email_verification', {
        userName: 'Alice',
        verificationLink: 'http://localhost:3000/verify?token=verify123',
        expirationHours: 48,
      })

      // Check subject
      expect(template.subject).toBe('Verify Your Email Address')

      // Check HTML body
      expect(template.htmlBody).toContain('Hi Alice')
      expect(template.htmlBody).toContain('http://localhost:3000/verify?token=verify123')
      expect(template.htmlBody).toContain('48 hours')
      expect(template.htmlBody).toContain('Verify Email')

      // Check text body
      expect(template.textBody).toContain('Hi Alice')
    })
  })

  describe('XSS Prevention', () => {
    it('should escape HTML in template data', async () => {
      const { SystemEmailService } = await import('../../src/modules/email/system-email.service.js')
      const service = new SystemEmailService()

      const template = (service as any).renderTemplate('password_reset', {
        userName: '<script>alert("xss")</script>',
        resetLink: 'http://localhost:3000/reset?token=test',
        expirationHours: 1,
      })

      // Ensure script tags are escaped
      expect(template.htmlBody).not.toContain('<script>')
      expect(template.htmlBody).toContain('&lt;script&gt;')
    })

    it('should escape special characters', async () => {
      const { SystemEmailService } = await import('../../src/modules/email/system-email.service.js')
      const service = new SystemEmailService()

      const template = (service as any).renderTemplate('user_invitation', {
        inviterName: 'Test & "User"',
        organizationName: '<Org>',
        inviteLink: 'http://test.com',
        roleName: 'Admin',
        expirationDays: 7,
      })

      expect(template.htmlBody).toContain('&amp;')
      expect(template.htmlBody).toContain('&lt;Org&gt;')
      expect(template.htmlBody).toContain('&quot;')
    })
  })

  describe('Error Handling', () => {
    it('should throw for unknown template type', async () => {
      const { SystemEmailService } = await import('../../src/modules/email/system-email.service.js')
      const service = new SystemEmailService()

      expect(() => {
        ;(service as any).renderTemplate('unknown_template', {})
      }).toThrow('Unknown email template')
    })
  })

  describe('Link Building', () => {
    it('should build correct password reset link', async () => {
      const { SystemEmailService } = await import('../../src/modules/email/system-email.service.js')
      const service = new SystemEmailService()

      // Spy on the send method to capture what's being sent
      const sendSpy = vi.spyOn(service, 'send').mockResolvedValue({
        success: true,
        messageId: 'test',
        provider: 'system' as const,
      })

      await service.sendPasswordReset({
        to: 'user@example.com',
        userName: 'Test',
        resetToken: 'my-reset-token',
      })

      expect(sendSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          template: 'password_reset',
          data: expect.objectContaining({
            resetLink: expect.stringContaining('reset-password?token=my-reset-token'),
          }),
        })
      )
    })

    it('should build correct invitation link', async () => {
      const { SystemEmailService } = await import('../../src/modules/email/system-email.service.js')
      const service = new SystemEmailService()

      const sendSpy = vi.spyOn(service, 'send').mockResolvedValue({
        success: true,
        messageId: 'test',
        provider: 'system' as const,
      })

      await service.sendUserInvitation({
        to: 'invited@example.com',
        tenantId: 'tenant-123',
        inviterName: 'Admin',
        organizationName: 'Org',
        inviteToken: 'my-invite-token',
        roleName: 'User',
      })

      expect(sendSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          template: 'user_invitation',
          data: expect.objectContaining({
            inviteLink: expect.stringContaining('accept-invite?token=my-invite-token'),
          }),
        })
      )
    })

    it('should build correct verification link', async () => {
      const { SystemEmailService } = await import('../../src/modules/email/system-email.service.js')
      const service = new SystemEmailService()

      const sendSpy = vi.spyOn(service, 'send').mockResolvedValue({
        success: true,
        messageId: 'test',
        provider: 'system' as const,
      })

      await service.sendEmailVerification({
        to: 'verify@example.com',
        userName: 'User',
        verificationToken: 'my-verify-token',
      })

      expect(sendSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          template: 'email_verification',
          data: expect.objectContaining({
            verificationLink: expect.stringContaining('verify-email?token=my-verify-token'),
          }),
        })
      )
    })

    it('should build correct login link for welcome', async () => {
      const { SystemEmailService } = await import('../../src/modules/email/system-email.service.js')
      const service = new SystemEmailService()

      const sendSpy = vi.spyOn(service, 'send').mockResolvedValue({
        success: true,
        messageId: 'test',
        provider: 'system' as const,
      })

      await service.sendWelcome({
        to: 'user@example.com',
        userName: 'User',
        organizationName: 'Org',
      })

      expect(sendSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          template: 'welcome',
          data: expect.objectContaining({
            loginLink: expect.stringContaining('/login'),
          }),
        })
      )
    })
  })
})
