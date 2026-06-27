# Authentication System

## Overview

Zorah CRM uses a JWT-based authentication system with refresh tokens for session management. The system supports:

- Email/password registration and login
- Password reset via email
- Multi-tenant user isolation
- Role-based access control

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     AUTHENTICATION FLOW                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐  │
│  │  Login   │───▶│ Validate │───▶│ Generate │───▶│  Return  │  │
│  │ Request  │    │ Password │    │  Tokens  │    │  Tokens  │  │
│  └──────────┘    └──────────┘    └──────────┘    └──────────┘  │
│                                                                  │
│  Tokens:                                                         │
│  - Access Token: JWT, 15min expiry, in response body            │
│  - Refresh Token: Stored in DB, httpOnly cookie                 │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                   PASSWORD RESET FLOW                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐  │
│  │ Forgot   │───▶│ Generate │───▶│  Store   │───▶│  Send    │  │
│  │ Request  │    │  Token   │    │  Hash    │    │  Email   │  │
│  └──────────┘    └──────────┘    └──────────┘    └──────────┘  │
│                        │                                         │
│                        ▼                                         │
│  ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐  │
│  │  User    │───▶│ Validate │───▶│  Update  │───▶│  Clear   │  │
│  │  Clicks  │    │  Token   │    │ Password │    │  Token   │  │
│  └──────────┘    └──────────┘    └──────────┘    └──────────┘  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

## API Endpoints

### Public Endpoints (No Auth Required)

| Method | Path | Description | Rate Limit |
|--------|------|-------------|------------|
| POST | /auth/register | Create new account | 5/hour per IP |
| POST | /auth/login | Login with email/password | 5/15min per IP+email |
| POST | /auth/forgot-password | Request password reset | 3/hour per IP |
| POST | /auth/reset-password | Reset password with token | 5/15min per IP |
| POST | /auth/refresh | Refresh access token | 30/min per IP |
| POST | /auth/logout | Invalidate refresh token | No limit |

### Protected Endpoints (Auth Required)

| Method | Path | Description |
|--------|------|-------------|
| GET | /auth/me | Get current user info with tenant memberships |
| PATCH | /auth/me | Update current user profile (firstName, lastName) |
| POST | /auth/change-password | Change current user password |

## Request/Response Examples

### Register

```bash
POST /auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "firstName": "John",
  "lastName": "Doe",
  "tenantName": "Acme Corp",
  "tenantSlug": "acme-corp"  // Optional, auto-generated if not provided
}
```

Response (201 Created):
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "avatar": null,
      "isActive": true,
      "lastLoginAt": null,
      "createdAt": "2024-01-15T10:00:00.000Z"
    },
    "tenant": {
      "id": "uuid",
      "name": "Acme Corp",
      "slug": "acme-corp",
      "type": "client",
      "isActive": true
    },
    "accessToken": "eyJhbG...",
    "refreshToken": "abc123..."
  }
}
```

### Login

```bash
POST /auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "SecurePass123!"
}
```

Response (200 OK):
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "avatar": null,
      "isActive": true,
      "lastLoginAt": "2024-01-15T10:00:00.000Z",
      "createdAt": "2024-01-10T10:00:00.000Z"
    },
    "tenants": [
      {
        "tenant": {
          "id": "uuid",
          "name": "Acme Corp",
          "slug": "acme-corp",
          "type": "client",
          "isActive": true
        },
        "role": {
          "id": "uuid",
          "name": "Owner"
        },
        "isOwner": true
      }
    ],
    "accessToken": "eyJhbG...",
    "refreshToken": "abc123..."
  }
}
```

### Forgot Password

```bash
POST /auth/forgot-password
Content-Type: application/json

{
  "email": "user@example.com"
}
```

Response (200 OK - always same, regardless of email existence):
```json
{
  "success": true,
  "data": {
    "message": "If an account exists, a reset email will be sent"
  }
}
```

### Reset Password

```bash
POST /auth/reset-password
Content-Type: application/json

{
  "token": "abc123def456...",
  "password": "NewSecurePass123!"
}
```

Response (200 OK):
```json
{
  "success": true,
  "data": {
    "message": "Password reset successful"
  }
}
```

### Refresh Token

```bash
POST /auth/refresh
Content-Type: application/json

{
  "refreshToken": "abc123..."  // Or via httpOnly cookie
}
```

Response (200 OK):
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbG...",
    "refreshToken": "newtoken..."
  }
}
```

### Get Current User

```bash
GET /auth/me
Authorization: Bearer eyJhbG...
```

Response (200 OK):
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "avatar": null,
      "isActive": true,
      "lastLoginAt": "2024-01-15T10:00:00.000Z",
      "createdAt": "2024-01-10T10:00:00.000Z"
    },
    "tenants": [
      {
        "tenant": {
          "id": "uuid",
          "name": "Acme Corp",
          "slug": "acme-corp",
          "type": "client",
          "isActive": true
        },
        "role": {
          "id": "uuid",
          "name": "Owner"
        },
        "isOwner": true
      }
    ]
  }
}
```

### Update Profile

```bash
PATCH /auth/me
Authorization: Bearer eyJhbG...
Content-Type: application/json

{
  "firstName": "Jane",
  "lastName": "Smith"
}
```

Response (200 OK):
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "firstName": "Jane",
      "lastName": "Smith",
      "avatar": null,
      "isActive": true,
      "lastLoginAt": "2024-01-15T10:00:00.000Z",
      "createdAt": "2024-01-10T10:00:00.000Z"
    }
  }
}
```

### Change Password

```bash
POST /auth/change-password
Authorization: Bearer eyJhbG...
Content-Type: application/json

{
  "currentPassword": "OldPassword123!",
  "newPassword": "NewSecurePass456!"
}
```

Response (200 OK):
```json
{
  "success": true,
  "data": {
    "message": "Password changed successfully"
  }
}
```

Note: Changing password revokes all refresh tokens, forcing re-login on all devices.

Error (400 Bad Request - Wrong Password):
```json
{
  "success": false,
  "error": {
    "code": "BAD_REQUEST",
    "message": "Current password is incorrect"
  }
}
```

## Security Measures

### Password Requirements

- Minimum 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number

### Token Security

| Token Type | Storage | Expiration | Security |
|------------|---------|------------|----------|
| Access Token | Client (localStorage) | 15 minutes | JWT signed with HS256 |
| Refresh Token | httpOnly cookie + DB | 7 days | Random 128 hex chars, stored hashed |
| Reset Token | DB only | 1 hour | crypto.randomBytes(32), SHA-256 hashed |

### Rate Limiting

We implement **two-layer rate limiting** for login to provide defense in depth:

#### Layer 1: IP-Based Rate Limiting
Runs before body parsing, using `@fastify/rate-limit` plugin.

| Endpoint | Limit | Window | Key |
|----------|-------|--------|-----|
| /auth/login | 20 attempts | 15 minutes | IP |
| /auth/register | 5 attempts | 1 hour | IP |
| /auth/forgot-password | 3 attempts | 1 hour | IP |
| /auth/reset-password | 5 attempts | 15 minutes | IP |
| /auth/refresh | 30 attempts | 1 minute | IP |

#### Layer 2: Email-Based Rate Limiting (Login Only)
Runs after body parsing via custom preHandler. Provides per-account protection.

| Endpoint | Limit | Window | Key |
|----------|-------|--------|-----|
| /auth/login | 5 attempts | 15 minutes | Email address |

#### Response Headers

Login requests include both rate limit headers:
```
X-RateLimit-Limit: 20          # IP-based limit
X-RateLimit-Remaining: 19       # IP-based remaining
X-RateLimit-Reset: 900          # Seconds until IP reset
X-RateLimit-Limit-Email: 5      # Email-based limit
X-RateLimit-Remaining-Email: 4  # Email-based remaining
X-RateLimit-Reset-Email: 1735560000  # Unix timestamp for email reset
```

#### Rate Limit Response (HTTP 429)
```json
{
  "success": false,
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "Too many login attempts for this email. Please try again in 15 minutes."
  }
}
```

#### Benefits of Two-Layer Approach
- **IP limiting**: Prevents distributed attacks from single source
- **Email limiting**: Prevents credential stuffing against specific accounts
- Different emails from same IP can still authenticate (up to IP limit)
- Successful login resets the email-based counter

### No Email Enumeration

The forgot password endpoint returns the same response whether the email exists or not:
```json
{
  "message": "If an account exists, a reset email will be sent"
}
```

This prevents attackers from discovering which emails are registered.

### Sensitive Data Redaction

The logger automatically redacts sensitive fields:
- `password`, `passwordHash`
- `token`, `accessToken`, `refreshToken`, `resetToken`
- `authorization`, `cookie` headers

## Database Schema

### User Model

```prisma
model User {
  id               String    @id @default(uuid())
  email            String    @unique
  passwordHash     String    @map("password_hash")
  firstName        String    @map("first_name")
  lastName         String    @map("last_name")
  avatar           String?
  isActive         Boolean   @default(true) @map("is_active")
  lastLoginAt      DateTime? @map("last_login_at")

  // Password reset
  resetToken       String?   @map("reset_token")
  resetTokenExpiry DateTime? @map("reset_token_expiry")

  createdAt        DateTime  @default(now()) @map("created_at")
  updatedAt        DateTime  @updatedAt @map("updated_at")

  // Relations
  tenantUsers      TenantUser[]
  refreshTokens    RefreshToken[]
  // ... other relations
}
```

### RefreshToken Model

```prisma
model RefreshToken {
  id        String    @id @default(uuid())
  userId    String    @map("user_id")
  token     String    @unique
  expiresAt DateTime  @map("expires_at")
  createdAt DateTime  @default(now()) @map("created_at")
  revokedAt DateTime? @map("revoked_at")

  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)
}
```

## Configuration

### Required Environment Variables

```bash
# JWT Configuration
JWT_SECRET="your-secure-secret-min-32-chars"
JWT_EXPIRES_IN="15m"
REFRESH_TOKEN_EXPIRES_IN="7d"

# Frontend URL (for password reset links)
FRONTEND_URL="https://app.yourdomain.com"

# SMTP Configuration (for password reset emails)
SMTP_HOST="smtp.example.com"
SMTP_PORT=587
SMTP_USER="your-smtp-user"
SMTP_PASS="your-smtp-password"
SMTP_FROM="noreply@yourdomain.com"
SMTP_SECURE=false  # true for port 465
```

### SMTP Provider Examples

#### SendGrid

```bash
SMTP_HOST="smtp.sendgrid.net"
SMTP_PORT=587
SMTP_USER="apikey"
SMTP_PASS="SG.your-api-key"
SMTP_FROM="noreply@yourdomain.com"
```

#### Gmail (App Password)

```bash
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=587
SMTP_USER="your-email@gmail.com"
SMTP_PASS="your-16-char-app-password"
SMTP_FROM="your-email@gmail.com"
```

To create a Gmail App Password:
1. Enable 2-Step Verification on your Google account
2. Go to Google Account > Security > App passwords
3. Generate a new app password for "Mail"

#### Mailgun

```bash
SMTP_HOST="smtp.mailgun.org"
SMTP_PORT=587
SMTP_USER="postmaster@your-domain.mailgun.org"
SMTP_PASS="your-mailgun-password"
SMTP_FROM="noreply@yourdomain.com"
```

#### Amazon SES

```bash
SMTP_HOST="email-smtp.us-east-1.amazonaws.com"
SMTP_PORT=587
SMTP_USER="your-ses-smtp-user"
SMTP_PASS="your-ses-smtp-password"
SMTP_FROM="noreply@your-verified-domain.com"
```

#### Resend

```bash
SMTP_HOST="smtp.resend.com"
SMTP_PORT=587
SMTP_USER="resend"
SMTP_PASS="re_your-api-key"
SMTP_FROM="noreply@yourdomain.com"
```

## Frontend Integration

### Routes

| Route | Component | Purpose |
|-------|-----------|---------|
| /login | Login.tsx | User login form |
| /register | Register.tsx | New user registration |
| /forgot-password | ForgotPassword.tsx | Request password reset |
| /reset-password | ResetPassword.tsx | Set new password (with token) |

### Auth Store (Zustand)

The frontend uses Zustand for auth state management:

```typescript
interface AuthState {
  user: User | null;
  tenants: TenantMembership[];
  currentTenant: Tenant | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  login: (data: LoginData) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => void;
  setCurrentTenant: (tenant: Tenant) => void;
  refreshToken: () => Promise<void>;
  checkAuth: () => Promise<void>;
}
```

### Token Storage

- **Access Token**: localStorage (`zorah_access_token`)
- **Refresh Token**: localStorage (`zorah_refresh_token`) + httpOnly cookie
- **Current Tenant**: localStorage (`zorah_current_tenant`)

### API Interceptors

The frontend automatically:
1. Adds `Authorization: Bearer <token>` header to all requests
2. Adds `X-Tenant-ID` header for tenant context
3. Handles 401 responses by attempting token refresh
4. Redirects to /login if refresh fails

## Email Templates

Located in `src/modules/email/system-email.service.ts`:

| Template | Purpose | Variables |
|----------|---------|-----------|
| password_reset | Password reset link | `userName`, `resetLink`, `expirationHours` |
| user_invitation | Team member invite | `inviterName`, `organizationName`, `inviteLink`, `roleName`, `expirationDays` |
| welcome | New user welcome | `userName`, `organizationName`, `loginLink` |
| email_verification | Verify email address | `userName`, `verificationLink`, `expirationHours` |

## Troubleshooting

### Password Reset Email Not Received

1. Check SMTP configuration in `.env`
2. Verify SMTP credentials are correct
3. Check spam/junk folder
4. Review backend logs for email sending errors:
   ```bash
   grep "email" logs/app.log
   ```
5. Ensure `FRONTEND_URL` is set correctly for reset links

### "Too Many Requests" Error

Rate limit windows:
- Login: Wait 15 minutes
- Forgot password: Wait 1 hour
- Register: Wait 1 hour
- Reset password: Wait 15 minutes

### Token Expired

- Reset tokens expire after 1 hour
- Access tokens expire after 15 minutes (auto-refreshed)
- Refresh tokens expire after 7 days

### Invalid Token

Possible causes:
- Token already used (single use for reset tokens)
- Token malformed (incomplete URL copy)
- Token expired

Solution: Request a new password reset link

### Login Failed

Check:
1. Email is correct (case-insensitive)
2. Password is correct
3. Account is active (`isActive: true`)
4. Not rate limited

## File Structure

```
src/modules/auth/
├── auth.routes.ts      # Route definitions with rate limiting
├── auth.controller.ts  # Request handlers
├── auth.service.ts     # Business logic
└── auth.schema.ts      # Zod validation schemas

src/modules/email/
└── system-email.service.ts  # Email templates and sending
```

## Changelog

| Date | Change |
|------|--------|
| 2024-12-31 | Added PATCH /auth/me for profile updates |
| 2024-12-31 | Added POST /auth/change-password endpoint |
| 2024-12-31 | Frontend ProfileSettings connected to API (removed hardcoded data) |
| 2024-12-30 | Fixed rate limiting: two-layer approach (IP + Email) for login |
| 2024-12-30 | Added auth.ratelimit.ts module for email-based rate limiting |
| 2024-12-30 | Added rate limiting to all auth endpoints |
| 2024-12-30 | Created comprehensive AUTH.md documentation |
| 2024-12-27 | Initial auth system implementation |
