# Production-Grade Settings Implementation Research

**Research Date:** 2026-01-20
**Purpose:** Comprehensive research on industry best practices for Settings Module completion
**Scope:** Login History, Session Management, Account Deletion, 2FA, API Key Management
**Confidence:** HIGH (based on OWASP, NIST, GDPR official guidelines and enterprise auth providers)

---

## Executive Summary

This research document provides production-grade implementation guidance for five critical security features in the Settings module. The research is based on:

- **OWASP Authentication & Logging Cheat Sheets** (2026 guidelines)
- **NIST SP 800-63B-4** (Digital Identity Guidelines, released July 2025)
- **GDPR Article 17** (Right to Erasure requirements)
- **Enterprise Auth Providers** (Auth0, Okta, Firebase patterns)
- **Industry Standards** (RFC 6238 for TOTP, Stripe API key patterns)

### Key Findings

1. **Login History**: Must be treated as security audit logs with GDPR-compliant IP handling
2. **Session Management**: Hybrid JWT + Session approach is the enterprise standard for 2026
3. **Account Deletion**: 30-day soft delete grace period is industry standard; cascade patterns must be carefully designed
4. **2FA (TOTP)**: RFC 6238 with phishing-resistant methods (per NIST 800-63B-4); backup codes are critical
5. **API Keys**: Hash storage, prefix patterns (like Stripe), and per-key rate limiting are essential

---

## 1. Login History Recording

### Current State Analysis

**What exists:**
- `recordLogin()` function in `security.service.ts` (lines 363-386)
- `LoginHistory` database table with proper schema
- `getLoginHistory()` and `getRecentFailedAttempts()` helper functions
- Fields captured: userId, success, method, ipAddress, deviceType, browser, os, location, failReason

**Critical Gap:**
- Function is **NEVER CALLED** from auth flow (confirmed via code search)
- `createSession()` is called in `auth.controller.ts` but `recordLogin()` is not

### Industry Best Practices

#### OWASP Authentication Guidelines

According to [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html):

> Multi-factor authentication (MFA) is by far the best defense against the majority of password-related attacks, including brute-force attacks, with analysis by Microsoft suggesting that it would have stopped 99.9% of account compromises.

For audit logging, [OWASP Logging Cheat Sheet](https://owasp.org/www-project-proactive-controls/v3/en/c9-security-logging) states:

> Auditable events, such as logins, failed logins, and high-value transactions, are not logged. Warnings and errors generate no, inadequate, or unclear log messages. These are common security logging failures according to OWASP.

**What to Log:**
- Always log timestamp and identifying information including source IP and user-id
- Distinguish between successful and failed attempts
- Record authentication method used (password, OAuth, magic link, API key)
- Include device information for anomaly detection

**What NOT to Log:**
- Session identification values (hash them if needed)
- Sensitive personal data beyond what's necessary
- Passwords or password fragments (obviously)

#### Enterprise Patterns

**Auth0 Approach:**
- Logs every authentication event with rich context
- Tracks: IP, user agent, location (city/country), success/failure, auth method
- Provides UI for investigating suspicious patterns
- Retention: 2-30 days for failed attempts, longer for successful logins

**Okta Approach:**
- System Log API captures all authentication events
- Events include: actor (user), target (resource), outcome (success/failure)
- Geo-location based on IP (with privacy considerations)
- Behavioral analytics to detect anomalous login patterns

**Firebase Approach:**
- Tracks sign-in methods per user
- Limited audit history in free tier
- Custom logging requires Cloud Functions integration

### Data to Capture

Based on enterprise patterns and OWASP guidelines:

```typescript
interface LoginHistoryRecord {
  // Identity
  userId: string;

  // Outcome
  success: boolean;
  failReason?: string; // 'invalid_password' | 'account_locked' | 'invalid_2fa'

  // Authentication context
  method: 'password' | 'magic_link' | 'oauth' | 'api_key' | '2fa';

  // Device fingerprint (privacy-compliant)
  ipAddress: string; // See GDPR section below
  deviceType: string; // 'Desktop' | 'Mobile' | 'Tablet'
  browser: string;
  os: string;
  userAgent?: string; // Full UA string (consider retention limits)

  // Location (derived from IP, optional)
  location?: string; // City/Country only, not precise coordinates

  // Timestamps
  createdAt: Date;
}
```

### Privacy & GDPR Compliance

#### IP Address Storage

According to [GDPR guidance on IP addresses](https://www.cookieyes.com/blog/ip-address-personal-data-gdpr/):

> GDPR classifies IP addresses as personal data by default, whereas CCPA only considers IP addresses as personal information when they can be linked to a specific consumer or household.

**Compliance Requirements:**
1. **Legal Basis**: Security logging qualifies under "legitimate interests" (GDPR Article 6(1)(f))
2. **Retention Period**: 30-90 days for security logs, then anonymize or delete
3. **IP Anonymization**: Mask last octet (e.g., `192.168.1.0` instead of `192.168.1.123`)
4. **User Rights**: Users can request their login history under data access rights

**2026 Regulations:**
- Must support Global Privacy Control (GPC) signals
- One-click data access to login history
- Automated deletion after retention period expires

#### Geolocation Concerns

From [GDPR location data compliance](https://www.geoplugin.com/resources/gdpr-location-data-how-to-collect-it-legally-and-avoid-fine/):

> Location data comes under personal data according to GDPR when it can pinpoint the geographical position of a person's device. Geolocation companies should be extra vigilant as GDPR explicitly talks about online identifiers such as IP addresses.

**Best Practice:**
- Store city/country level only (NOT precise coordinates)
- Use IP geolocation services that are GDPR-compliant
- Document legal basis and retention period in privacy policy

### Failed Attempt Tracking for Rate Limiting

Per [OWASP Brute Force Protection](https://owasp.org/www-community/controls/Blocking_Brute_Force_Attacks):

> Setting the threshold to 20 gives real users plenty of opportunities to login, but will block a brute force login attack after 20 attempts.

**Recommended Rate Limiting Strategy:**

```typescript
// Progressive throttling
interface RateLimitConfig {
  maxAttempts: number;    // 5-20 attempts
  windowMinutes: number;  // 5-15 minutes
  lockoutMinutes: number; // 5-60 minutes (progressive)
}

// Example: 5 attempts in 10 minutes → 15 minute lockout
// Next violation: 30 minute lockout, then 60, then 24 hours
```

**Key Considerations:**
- Track failed attempts by **email + IP** combination (prevent account lockout DoS)
- Separate counters for different failure types (wrong password vs. invalid 2FA)
- Alert on suspicious patterns (same IP hitting multiple accounts)
- Consider CAPTCHA after 3 failed attempts before full lockout

### Integration Pattern: Non-Blocking Audit

From OWASP best practices, audit logging should **NEVER block** the auth flow:

```typescript
async login(input: LoginInput) {
  try {
    // Main authentication logic
    const { user, tokens } = await authenticateUser(input);

    // Record successful login (non-blocking)
    recordLogin(user.id, {
      success: true,
      method: 'password',
      ipAddress: request.ip,
      userAgent: request.headers['user-agent']
    }).catch(error => {
      logger.error({ error, userId: user.id }, 'Failed to record login history');
      // Don't throw - auth succeeded
    });

    return { user, tokens };

  } catch (authError) {
    // Record failed login attempt (non-blocking)
    recordLogin(attemptedUserId, {
      success: false,
      method: 'password',
      failReason: authError.code,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent']
    }).catch(error => {
      logger.error({ error }, 'Failed to record failed login');
    });

    throw authError;
  }
}
```

### Recommended Implementation

**1. Call `recordLogin()` from auth flow:**
- In `auth.service.ts` `login()` method (line 337-405)
- In `auth.service.ts` `register()` method (line 199-335)
- After password reset success
- After 2FA verification (both success and failure)

**2. Enhance data capture:**
- Add `method` field to distinguish auth types
- Store full user agent string with 90-day retention
- Implement IP anonymization before long-term storage

**3. Add rate limiting checks:**
- Query `getRecentFailedAttempts()` before auth attempt
- Implement progressive lockout (5 attempts → 15 min, 10 → 60 min, 20 → 24 hours)
- Track by email + IP to prevent DoS

**4. Add monitoring alerts:**
- Alert on >10 failed attempts from single IP
- Alert on >5 failed attempts across multiple accounts from same IP
- Daily digest of unusual login patterns (new countries, new devices)

**5. GDPR compliance:**
- Add data retention policy (90 days for login history)
- Implement anonymization job (replace IP with `xxx.xxx.xxx.0` after 30 days)
- Include login history in data export API
- Support deletion in "right to be forgotten" flow

---

## 2. Session Management

### Current State Analysis

**What exists:**
- `Session` table in schema with proper fields (userId, token, deviceType, browser, os, ipAddress, location)
- `createSession()` function (lines 234-259 of security.service.ts)
- `validateSession()`, `listSessions()`, `revokeSession()`, `revokeAllOtherSessions()` functions
- Sessions created in auth.controller.ts (lines 44, 87) with try/catch (non-blocking)

**Critical Gaps:**
1. **Sessions created but NOT validated** - JWT validation happens in middleware, sessions are write-only
2. **No hybrid approach** - Either use JWT OR sessions, not both
3. **No session revocation on security events** (password change does revoke refresh tokens, but not sessions)
4. **Silent failure** - Session creation failures are logged but don't affect auth flow (this is actually GOOD)

### Industry Best Practices: Hybrid JWT + Session

#### The Problem with Pure JWT

From [Hybrid Session Management article](https://medium.com/@pooja_patel/hybrid-approach-to-session-management-backend-sessions-with-token-based-delivery-bd86be2373c5):

> Session token authentication has been in use for decades and is still widely implemented in modern applications, but can become a bottleneck when scaling an application. JWT authentication enables fast request validation, making it suitable for scaling distributed applications, yet struggles with session invalidation.

**JWT Alone Issues:**
- Cannot revoke tokens before expiration
- "Global logout" requires blacklist (defeats stateless purpose)
- Security events (password change, suspicious activity) can't kill sessions
- Lost device scenario: tokens remain valid until expiry

**Sessions Alone Issues:**
- Database hit on every request (scalability concern)
- Harder to share across microservices
- Higher latency for high-traffic APIs

#### The Hybrid Approach (2026 Standard)

From [Clerk's hybrid authentication](https://clerk.com/blog/combining-the-benefits-of-session-tokens-and-jwts):

> The hybrid approach maintains the scalability benefits of JWTs. The server-side session storage can be designed to handle large-scale distributed systems, ensuring high performance. The server can manage sessions more dynamically, allowing for immediate invalidation or modification of sessions as needed.

**How It Works:**

```typescript
// 1. Initial Authentication
async login(email, password) {
  // Validate credentials
  const user = await validateCredentials(email, password);

  // Create server-side session
  const session = await createSession(user.id, {
    ipAddress: req.ip,
    userAgent: req.headers['user-agent']
  });

  // Issue short-lived JWT with session ID embedded
  const accessToken = jwt.sign(
    {
      userId: user.id,
      sessionId: session.id, // Link JWT to session
      email: user.email
    },
    secret,
    { expiresIn: '15m' } // Short-lived
  );

  // Issue long-lived refresh token (stored in DB)
  const refreshToken = await createRefreshToken(user.id, session.id);

  return { accessToken, refreshToken };
}

// 2. Request Validation (Middleware)
async validateRequest(token) {
  // Fast: Verify JWT signature and expiration (no DB hit)
  const payload = jwt.verify(token, secret);

  // For most requests, stop here (stateless, fast)
  return { userId: payload.userId, sessionId: payload.sessionId };
}

// 3. Token Refresh (with session check)
async refreshAccessToken(refreshToken) {
  // Lookup refresh token in DB
  const storedToken = await db.refreshToken.findOne({ token: refreshToken });

  // CHECK SESSION STATUS (this is the key!)
  const session = await db.session.findOne({ id: storedToken.sessionId });

  if (!session || session.revokedAt || session.expiresAt < now) {
    throw new Error('Session invalid - login required');
  }

  // Session is valid, mint new JWT
  const newAccessToken = jwt.sign(
    { userId: storedToken.userId, sessionId: session.id },
    secret,
    { expiresIn: '15m' }
  );

  return { accessToken: newAccessToken };
}

// 4. Security Event (e.g., password change)
async onPasswordChange(userId) {
  // Revoke ALL sessions and refresh tokens
  await db.session.updateMany(
    { userId },
    { revokedAt: new Date() }
  );

  await db.refreshToken.updateMany(
    { userId },
    { revokedAt: new Date() }
  );

  // User must re-login everywhere
  // Existing JWTs expire within 15 minutes max
}
```

**Benefits:**
- **Fast validation**: Most requests validate JWT only (no DB hit)
- **Revocation support**: Can kill sessions on security events
- **Device tracking**: Sessions store device info for security monitoring
- **Graceful expiry**: Short JWT lifetime (15 min) + session checks on refresh

#### Enterprise Patterns

**Stytch (Modern Auth Provider):**
From [JWTs vs Sessions](https://stytch.com/blog/jwts-vs-sessions-which-is-right-for-you/):

> Instead of checking a database every five seconds, we use JWT (JSON Web Tokens) so services can trust each other without constant "phone home" calls. While JWTs are great because they are stateless, you gotta admit there's a trade-off: if you need a global logout, you end up needing a hybrid approach like short-lived tokens or a centralized revocation list to kill sessions early.

**Auth0 Pattern:**
- Issues short-lived JWTs (1 hour)
- Uses refresh token rotation (stored in DB)
- Provides session management API for device tracking
- Supports "logout everywhere" via session revocation

**SuperTokens Pattern:**
> Some applications might benefit from a hybrid approach, using session-based authentication for web interactions and token-based authentication for API calls.

### Device Fingerprinting & Tracking

Per [Device Fingerprinting Best Practices](https://guardiandigital.com/content/anti-fingerprint-browsers-and-cybersecurity-risks):

> Used responsibly, device fingerprinting adds depth to authentication. It checks if the same device, browser, and region align with the user's known pattern. A mismatch triggers friction, maybe MFA or session review.

**What to Track:**
- User-Agent parsing: Browser, OS, device type
- IP address (anonymized after 30 days)
- Location (city/country from IP)
- Last active timestamp (for idle session cleanup)

**Privacy Considerations:**
From [W3C Fingerprinting Guidance](https://w3c.github.io/fingerprinting-guidance/):

> Under GDPR, websites must obtain user consent before using fingerprinting techniques, as they collect identifiable personal data. However, enforcement varies, and many companies use workarounds to continue fingerprinting users without explicit permission.

**Best Practice:**
- Use basic fingerprinting for security (browser, OS) - legitimate interest
- DO NOT use advanced fingerprinting (canvas, WebGL) without consent
- Document in privacy policy
- Simple user-agent parsing is sufficient and privacy-compliant

### Session Expiration & Cleanup

**Recommended Strategy:**

```typescript
interface SessionConfig {
  // JWT
  accessTokenTTL: '15m';  // Short-lived, stateless validation

  // Refresh Token (DB-backed)
  refreshTokenTTL: '7d';  // Rotate on use

  // Session (DB-backed)
  sessionTTL: '30d';      // Long-lived but revocable

  // Idle timeout
  idleTimeoutMinutes: 120; // 2 hours of inactivity
}
```

**Cleanup Jobs:**
1. **Expired sessions**: Delete where `expiresAt < NOW()` (daily job)
2. **Idle sessions**: Delete where `lastActiveAt < NOW() - 2 hours` AND `createdAt < NOW() - 24 hours` (hourly job)
3. **Revoked tokens**: Soft delete (keep for audit) after 90 days

### Concurrent Session Detection

From [NIST SP 800-63B-4](https://csrc.nist.gov/pubs/sp/800/63/b/4/final):

> The guidance strongly promotes phishing-resistant authenticators, particularly FIDO Passkeys (both device-bound and syncable passkeys), which are now explicitly integrated into the AAL2 and AAL3 requirements.

For session management, NIST recommends:
- Alert users of new device logins
- Allow users to view and revoke active sessions
- Limit concurrent sessions (optional, based on risk profile)

**Implementation Pattern:**

```typescript
async createSession(userId: string, deviceInfo: CreateSessionInput) {
  // Check concurrent session limit (optional)
  const activeSessions = await countActiveSessions(userId);

  if (activeSessions >= MAX_CONCURRENT_SESSIONS) {
    // Option 1: Revoke oldest session
    await revokeOldestSession(userId);

    // Option 2: Reject new login with error
    // throw new Error('Maximum concurrent sessions reached');
  }

  // Create new session
  const session = await db.session.create({
    userId,
    token: generateSecureToken(),
    ...deviceInfo,
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  });

  // Send email notification (new device login)
  if (isNewDevice(userId, deviceInfo)) {
    await sendNewDeviceAlert(userId, deviceInfo);
  }

  return session;
}
```

### Rate Limiting by Session

Sessions enable per-device rate limiting:

```typescript
// Different rate limits for different device types
const rateLimits = {
  API_KEY: 1000, // requests per minute
  WEB_APP: 100,
  MOBILE_APP: 100,
  UNKNOWN: 50
};

// Track requests per session ID (Redis)
async checkRateLimit(sessionId: string, deviceType: string) {
  const key = `ratelimit:session:${sessionId}`;
  const count = await redis.incr(key);

  if (count === 1) {
    await redis.expire(key, 60); // 1 minute window
  }

  const limit = rateLimits[deviceType] || rateLimits.UNKNOWN;

  if (count > limit) {
    throw new RateLimitError('Too many requests from this session');
  }
}
```

### Recommended Implementation

**1. Implement Hybrid Approach:**
- Keep current JWT-based auth (fast, stateless)
- Add session validation on token refresh (already have refresh token flow)
- Embed `sessionId` in JWT payload
- Check session status when refreshing access token

**2. Session Lifecycle:**
- Create session on login ✓ (already done)
- Update `lastActiveAt` on token refresh (add this)
- Revoke sessions on security events:
  - Password change ✓ (already revokes refresh tokens, add sessions)
  - Account deactivation (add this)
  - Suspicious activity detection (add this)
  - User-initiated "logout everywhere" (add this)

**3. User-Facing Features:**
- "Active Sessions" page showing all logged-in devices ✓ (listSessions exists)
- "Logout from this device" ✓ (revokeSession exists)
- "Logout from all other devices" ✓ (revokeAllOtherSessions exists)
- Email alerts on new device login (add this)

**4. Background Jobs:**
- Expire old sessions (daily)
- Clean up idle sessions (hourly)
- Archive revoked sessions for audit (weekly)

**5. Monitoring:**
- Alert on unusual session patterns (e.g., same user from 2 countries within minutes)
- Track concurrent session count per user
- Dashboard showing active sessions by device type

---

## 3. Delete Account Feature

### Current State Analysis

**Status:** NOT IMPLEMENTED

**Related Code:**
- `anonymizeContact()` function exists in `data-management.service.ts` (lines 444-482)
- Handles GDPR anonymization for contacts, not users
- Pattern: Replaces PII with "Anonymized" + random ID

**Missing:**
- No user account deletion endpoint
- No soft delete mechanism for users
- No cascade deletion strategy
- No grace period implementation

### GDPR Legal Requirements

#### Article 17: Right to Erasure ("Right to be Forgotten")

From [GDPR Right to Erasure guidance](https://gdpr.eu/right-to-be-forgotten/):

> The right to be forgotten appears in Recitals 65 and 66 and in Article 17 of the GDPR. It states that "The data subject shall have the right to obtain from the controller the erasure of personal data concerning him or her without undue delay and the controller shall have the obligation to erase personal data without undue delay" if certain conditions apply.

**Timeline:**
> The term "undue delay" is considered to be about a month.

**When Deletion is Required:**
1. Data no longer necessary for original purpose
2. User withdraws consent (if consent was the legal basis)
3. User objects and no overriding legitimate grounds exist
4. Data processed unlawfully
5. Legal obligation requires erasure

**When Deletion Can Be Refused:**
1. Exercising freedom of expression and information
2. Compliance with legal obligation
3. Public health reasons
4. Archiving/research/statistics (with safeguards)
5. Establishment, exercise, or defense of legal claims

#### Penalties for Non-Compliance

From [GDPR penalties](https://complydog.com/blog/right-to-be-forgotten-gdpr-erasure-rights-guide):

> The GDPR divides penalties into two tiers depending on severity. Infringement of data subject rights is considered a serious breach. Under Art. 83(5) GDPR, it can result in a fine of up to EUR 20 million or four percent of global annual turnover, whichever is higher.

### Industry Best Practices: Soft Delete with Grace Period

#### Microsoft 365 Pattern

From [Microsoft Entra ID deletion management](https://learn.microsoft.com/en-us/entra/architecture/recover-from-deletions):

> When an object undergoes soft deletion, it will be moved to a recycle bin and remain accessible for 30 days. Admins can retrieve the deleted objects within the period along with their original configuration and dependencies.

**After grace period:**
> Once an object is hard deleted, either manually or after the retention period, it is permanently removed and cannot be recovered.

**Why 30 Days?**
> The 30-day limit for deleted account retention is set by Entra ID. A tenant cannot choose another value.

This is the de facto industry standard: GitHub, Google, AWS all use 30 days.

#### Implementation Patterns

**Soft Delete (Recommended):**

```typescript
interface User {
  id: string;
  email: string;
  // ... other fields

  // Soft delete fields
  deletedAt: Date | null;
  deletionRequestedAt: Date | null;
  scheduledDeletionAt: Date | null; // 30 days after request
  deletionRequestedBy: string | null; // userId or 'self'
}

async requestAccountDeletion(userId: string, requestedBy: string) {
  const user = await db.user.findUnique({ where: { id: userId } });

  // Check if user can be deleted
  await validateDeletionEligibility(user);

  const now = new Date();
  const scheduledDeletion = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  await db.user.update({
    where: { id: userId },
    data: {
      deletionRequestedAt: now,
      scheduledDeletionAt: scheduledDeletion,
      deletionRequestedBy: requestedBy,
      isActive: false // Immediately deactivate
    }
  });

  // Send confirmation email with cancellation link
  await sendDeletionConfirmationEmail(user.email, scheduledDeletion);

  return {
    message: 'Account deletion scheduled',
    scheduledFor: scheduledDeletion,
    cancelBefore: scheduledDeletion
  };
}

async cancelAccountDeletion(userId: string) {
  await db.user.update({
    where: {
      id: userId,
      scheduledDeletionAt: { not: null }
    },
    data: {
      deletionRequestedAt: null,
      scheduledDeletionAt: null,
      deletionRequestedBy: null,
      isActive: true // Reactivate
    }
  });

  return { message: 'Account deletion cancelled' };
}

// Background job (daily)
async processScheduledDeletions() {
  const usersToDelete = await db.user.findMany({
    where: {
      scheduledDeletionAt: { lte: new Date() },
      deletedAt: null
    }
  });

  for (const user of usersToDelete) {
    await hardDeleteUser(user.id);
  }
}
```

### Multi-Step Verification Process

Per [GDPR account deletion best practices](https://www.reform.app/blog/right-to-erasure-gdpr-compliance-steps):

> Create a Clear Request Process. Websites must implement procedures that allow users to request the deletion of their personal data easily and effectively. This includes providing easily accessible methods to submit requests, verifying the identity of requesters, processing legitimate deletion requests, and documenting the deletion.

**Recommended Verification Flow:**

```typescript
// Step 1: Request deletion (requires login)
POST /api/v1/settings/account/request-deletion
Body: {
  password: string, // Verify current password
  reason?: string   // Optional: why leaving
}

// Step 2: Email confirmation with magic link
// User clicks link to confirm intent

// Step 3: Enter 2FA code (if enabled)
POST /api/v1/settings/account/confirm-deletion
Body: {
  token: string,    // From email
  twoFactorCode?: string
}

// Step 4: Grace period (30 days)
// Background job processes deletion after period

// Cancellation available anytime during grace period
POST /api/v1/settings/account/cancel-deletion
```

**Why Multi-Step?**
- Prevents account takeover attacks (attacker deletes victim's account)
- Gives users time to reconsider
- Compliance with regulations (adequate verification)
- Protects against accidental deletion

### Handling Complex Edge Cases

#### 1. Last Admin in Tenant

```typescript
async validateDeletionEligibility(user: User) {
  // Check if user is last admin
  const tenantUsers = await db.tenantUser.findMany({
    where: {
      tenantId: user.tenantId,
      isOwner: true,
      user: { deletedAt: null }
    }
  });

  if (tenantUsers.length === 1 && tenantUsers[0].userId === user.id) {
    throw new Error(
      'Cannot delete account: You are the only admin. ' +
      'Transfer ownership or delete the workspace first.'
    );
  }
}
```

**Solution Patterns:**
1. **Transfer ownership first**: Require user to promote another admin
2. **Delete tenant too**: Offer cascade deletion of entire workspace
3. **Convert to managed account**: Keep account in suspended state

#### 2. Active Subscriptions

```typescript
async validateDeletionEligibility(user: User) {
  const activeSubscriptions = await db.subscription.findMany({
    where: {
      tenantId: user.tenantId,
      status: 'active'
    }
  });

  if (activeSubscriptions.length > 0) {
    throw new Error(
      'Cannot delete account: Active subscription exists. ' +
      'Cancel subscription first or wait until billing period ends.'
    );
  }
}
```

**Alternative:** Auto-cancel subscription and schedule deletion for end of billing period.

#### 3. Pending Payments / Invoices

```typescript
async validateDeletionEligibility(user: User) {
  const pendingPayments = await db.invoice.findMany({
    where: {
      tenantId: user.tenantId,
      status: { in: ['pending', 'overdue'] }
    }
  });

  if (pendingPayments.length > 0) {
    throw new Error(
      'Cannot delete account: Outstanding invoices must be resolved first.'
    );
  }
}
```

#### 4. Legal Holds / Compliance

```typescript
interface User {
  // ... other fields
  legalHold: boolean; // Set by admin for compliance
  legalHoldReason?: string;
  legalHoldUntil?: Date;
}

async validateDeletionEligibility(user: User) {
  if (user.legalHold && (!user.legalHoldUntil || user.legalHoldUntil > new Date())) {
    throw new Error(
      'Account deletion blocked: Legal hold active. ' +
      'Contact support for assistance.'
    );
  }
}
```

### Data to Delete vs. Anonymize vs. Retain

Per [GDPR data retention requirements](https://jetico.com/blog/how-right-erasure-applied-under-gdpr-complete-guide-organizational-compliance/):

> The method of deletion should match the sensitivity of the data. Physical deletion permanently removes data, while logical deletion (e.g., access controls or masking) makes it inaccessible. For highly sensitive information, physical deletion with secure wiping methods is the safest approach to prevent recovery.

**Categorization:**

| Data Type | Action | Reason |
|-----------|--------|--------|
| **PII (Personal Info)** | DELETE or ANONYMIZE | GDPR requirement |
| - Name, email, phone | Anonymize | Preserve record structure |
| - Password hash | DELETE | No legitimate need |
| - Avatar | DELETE | Image is PII |
| - Address | Anonymize | Could be required for invoices |
| **Financial Records** | RETAIN (anonymized) | Legal/tax requirement (7 years) |
| - Invoices | Keep invoice, anonymize customer | Tax compliance |
| - Payments | Keep transaction, anonymize payer | Financial audit |
| **Audit Logs** | RETAIN (with user ID) | Security/compliance (6 months) |
| - Login history | Keep for security investigations | |
| - Activity logs | Keep for audit trail | |
| **User-Generated Content** | ANONYMIZE | Preserve integrity of system |
| - Comments, notes | Replace author with "Deleted User" | Preserve context |
| - Created records | Keep records, anonymize creator | Business continuity |

### Cascade Deletion Strategy

From [Cascade Delete Best Practices](https://supabase.com/docs/guides/database/postgres/cascade-deletes):

> By employing a foreign key constraint with cascading behavior between these tables, deleting a project in the "Projects" table would automatically remove all associated tasks in the "Tasks" table. This helps maintain data integrity and consistency across the system by preventing orphaned records.

**Caution from Best Practices:**
> It is essential to carefully consider the implications of using DELETE CASCADE, as it may lead to unintended data loss if not handled with caution.

**Recommended Approach for Zorah CRM:**

```typescript
async hardDeleteUser(userId: string) {
  // Log deletion for audit trail
  await auditLog.create({
    action: 'USER_HARD_DELETE',
    userId,
    performedAt: new Date(),
    details: { deletedBy: 'system', reason: 'scheduled_deletion' }
  });

  // Use database transaction for atomicity
  await db.$transaction(async (tx) => {

    // 1. Anonymize financial records (MUST RETAIN for tax law)
    await tx.invoice.updateMany({
      where: { createdBy: userId },
      data: {
        // Keep invoice, anonymize customer
        // This is handled by contact anonymization below
      }
    });

    // 2. Anonymize contacts created by user (preserve business records)
    await tx.contact.updateMany({
      where: { createdBy: userId },
      data: {
        createdBy: 'SYSTEM', // System user ID
        // Don't delete contacts - business needs them
      }
    });

    // 3. Delete user-specific data (no business value)
    await tx.session.deleteMany({ where: { userId } });
    await tx.loginHistory.deleteMany({ where: { userId } });
    await tx.refreshToken.deleteMany({ where: { userId } });
    await tx.twoFactorAuth.delete({ where: { userId } });
    await tx.userPreferences.delete({ where: { userId } });

    // 4. Remove from tenants (but keep tenant)
    await tx.tenantUser.deleteMany({ where: { userId } });

    // 5. Anonymize user record (soft delete)
    const anonymizedId = crypto.randomBytes(8).toString('hex');
    await tx.user.update({
      where: { id: userId },
      data: {
        email: `deleted-${anonymizedId}@anonymized.local`,
        firstName: 'Deleted',
        lastName: 'User',
        passwordHash: '', // Clear password
        avatar: null,
        isActive: false,
        deletedAt: new Date(),
        // Optionally: keep ID for foreign key integrity
      }
    });

    // 6. Delete avatar from storage
    await deleteAvatarFromStorage(userId);
  });

  // 7. Notify third parties (email provider, analytics, etc.)
  await notifyThirdPartiesOfDeletion(userId);
}
```

**Foreign Key Considerations:**

Current schema uses `ON DELETE CASCADE` for:
- Session → User
- LoginHistory → User (implied by lack of foreign key)
- TwoFactorAuth → User

**Recommendation:**
- Change to `ON DELETE SET NULL` or `ON DELETE NO ACTION` for audit trails
- Use explicit deletion in application code (shown above)
- Preserve foreign key relationships with anonymized user records

### Third-Party Data Deletion

Per [GDPR third-party notification](https://usercentrics.com/knowledge-hub/gdpr-right-to-be-forgotten/):

> Erasure rights create complex obligations when personal data has been shared with third parties, requiring systematic approaches to downstream deletion. GDPR requires taking reasonable steps to inform third parties who have received personal data about erasure obligations.

**Third Parties in Zorah CRM:**
- Email provider (Resend, SendGrid)
- Storage provider (Google Cloud Storage)
- Analytics (if integrated)
- Chatwoot (live chat)
- Payment processor (Stripe)

**Deletion Checklist:**

```typescript
async notifyThirdPartiesOfDeletion(userId: string) {
  const user = await db.user.findUnique({ where: { id: userId } });

  // Email provider: Suppress/delete contact
  await emailProvider.deleteContact(user.email);

  // Storage: Delete all user files
  await storageProvider.deleteUserFiles(`users/${userId}/*`);

  // Analytics: Request deletion (if integrated)
  // await analytics.deleteUser(userId);

  // Chatwoot: Anonymize conversations
  const tenant = await db.tenant.findFirst({
    where: { tenantUsers: { some: { userId } } }
  });
  if (tenant?.chatwootAccountId) {
    await chatwoot.anonymizeContact(tenant.chatwootAccountId, user.email);
  }

  // Payment processor: Retain for compliance but mark as deleted
  // Stripe requires retaining payment records for 7 years
}
```

### Audit Trail Requirements

From [GDPR documentation requirements](https://www.reform.app/blog/right-to-erasure-gdpr-compliance-steps):

> The GDPR's accountability principle requires organizations to demonstrate compliance, and regulators encourage controllers to keep detailed records of data subject requests and their responses. Proper documentation is necessary to prove that requests were handled appropriately during audits.

**What to Log:**

```typescript
interface DeletionAuditLog {
  requestId: string;
  userId: string;
  userEmail: string; // Before deletion

  // Request details
  requestedAt: Date;
  requestedBy: 'self' | 'admin' | 'gdpr_request';
  requestMethod: 'ui' | 'email' | 'support_ticket';
  requestReason?: string;

  // Verification
  verificationMethod: 'password' | '2fa' | 'email_link';
  verifiedAt: Date;

  // Processing
  scheduledDeletionAt: Date;
  actualDeletionAt?: Date;
  deletionStatus: 'scheduled' | 'completed' | 'cancelled';
  cancelledAt?: Date;
  cancellationReason?: string;

  // What was deleted
  recordsDeleted: {
    sessions: number;
    loginHistory: number;
    contacts: number; // (anonymized, not deleted)
    // ... other counts
  };

  // Third parties notified
  thirdPartiesNotified: string[];

  // Compliance
  gdprCompliant: boolean;
  legalBasisForRetention?: string; // If partial deletion
}
```

### Recommended Implementation

**1. API Endpoints:**

```typescript
// Request deletion (authenticated)
POST /api/v1/settings/account/request-deletion
Body: { password: string, reason?: string }
Response: { scheduledFor: Date, confirmationSent: true }

// Confirm deletion (from email link)
GET /api/v1/settings/account/confirm-deletion?token=xxx
Response: 200 OK or error

// Cancel deletion (authenticated)
POST /api/v1/settings/account/cancel-deletion
Response: { cancelled: true }

// Check deletion status (authenticated)
GET /api/v1/settings/account/deletion-status
Response: { scheduled: true, scheduledFor: Date }
```

**2. UI Flow:**

```
Settings > Account > Delete Account
  ↓
"Delete Account" button (danger zone)
  ↓
Modal: "Are you sure?"
  - Explain consequences
  - Show data that will be deleted
  - Require password entry
  - Checkbox: "I understand this is permanent"
  ↓
Email sent with confirmation link
  ↓
User clicks link
  ↓
2FA prompt (if enabled)
  ↓
"Account deletion scheduled for [date]"
  - Show countdown
  - "Cancel Deletion" button
  ↓
After 30 days: Account deleted
  - Email confirmation sent
```

**3. Background Jobs:**

```typescript
// Daily: Process scheduled deletions
cron: '0 2 * * *' // 2 AM daily
async processScheduledDeletions() {
  const users = await db.user.findMany({
    where: {
      scheduledDeletionAt: { lte: new Date() },
      deletedAt: null
    }
  });

  for (const user of users) {
    await hardDeleteUser(user.id);
    await auditLog.create({
      action: 'USER_DELETED_SCHEDULED',
      userId: user.id,
      details: { scheduledFor: user.scheduledDeletionAt }
    });
  }
}

// Weekly: Send reminder emails (7 days before deletion)
cron: '0 8 * * 0' // Sundays at 8 AM
async sendDeletionReminders() {
  const users = await db.user.findMany({
    where: {
      scheduledDeletionAt: {
        gte: new Date(),
        lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      }
    }
  });

  for (const user of users) {
    await sendDeletionReminderEmail(user);
  }
}
```

**4. Admin Tools:**

```typescript
// Admin can view deletion requests
GET /api/v1/admin/deletion-requests
Response: [{ userId, requestedAt, scheduledFor, status }]

// Admin can cancel deletion (compliance hold)
POST /api/v1/admin/users/:id/cancel-deletion
Body: { reason: 'legal_hold', holdUntil: Date }

// Admin can expedite deletion (support request)
POST /api/v1/admin/users/:id/expedite-deletion
Body: { reason: 'user_request', verifiedBy: 'support_ticket_id' }
```

**5. Documentation:**

- Privacy Policy: Explain deletion process, timelines, what's retained
- Terms of Service: User obligations before deletion (settle invoices, etc.)
- Support Articles: Step-by-step deletion guide
- GDPR Compliance Page: List deletion rights and process

---

## 4. Two-Factor Authentication (2FA)

### Current State Analysis

**What exists:**
- `TwoFactorAuth` table in schema ✓
- TOTP implementation using `otpauth` library ✓
- Functions: `getTwoFactorStatus()`, `initiateTwoFactorSetup()`, `verifyAndEnableTwoFactor()`, `verifyTwoFactorToken()`, `disableTwoFactor()`, `regenerateBackupCodes()` ✓
- Backup codes: 10 codes, marked as used with `USED:` prefix ✓
- Configuration: SHA1, 6 digits, 30 second period ✓

**Potential Gaps:**
1. **Not called from auth flow** - 2FA verification needs to be integrated into login
2. **Rate limiting on 2FA attempts** - Not implemented (critical for security)
3. **Backup codes not hashed** - Stored in plain text (security concern)
4. **No recovery flow** - What if user loses device AND backup codes?
5. **Tenant-level enforcement** - No way to require 2FA for all tenant users

### RFC 6238 - TOTP Standard

From [RFC 6238 specification](https://datatracker.ietf.org/doc/html/rfc6238):

> The prover and verifier MUST use the same time-step value X. There MUST be a unique secret (key) for each prover. The keys SHOULD be randomly generated or derived using key derivation algorithms. The keys MAY be stored in a tamper-resistant device and SHOULD be protected against unauthorized access and usage.

**Current Implementation Compliance:**
- ✓ Time-step: 30 seconds (standard)
- ✓ Unique secret per user: Generated with `OTPAuth.Secret({ size: 20 })`
- ✓ Algorithm: SHA1 (standard, though SHA256 is preferred for new implementations)
- ✓ Digits: 6 (standard)
- ✓ Window: 1 (allows 30s clock drift)

**Standard Parameters:**

From [TOTP Algorithm Explained](https://www.protectimus.com/blog/totp-algorithm-explained/):

> 30 seconds is the standard timestep (RFC 6238 recommends 30s). 6 digits is standard; 8 digits adds entropy but reduces usability. The standard specifies the use of HMAC-SHA-1 for generating one-time passwords in TOTP.

### NIST SP 800-63B-4 Requirements (July 2025)

From [NIST SP 800-63B-4](https://csrc.nist.gov/pubs/sp/800/63/b/4/final):

> The decisive move to deprecate email OTP and significantly downgrade SMS-based authentication in NIST 800-63B directly reflects the understanding that these methods are no longer sufficient. The new requirements mandate phishing-resistant MFA (AAL2 and AAL3) and integrate Passkeys, solidifying FIDO2 as the gold standard for authentication.

**Key Updates (2025):**
1. **SMS-based 2FA downgraded** - No longer recommended for high-security
2. **Phishing-resistant MFA preferred** - FIDO2, WebAuthn, Passkeys
3. **TOTP still acceptable** - For AAL1, but not phishing-resistant
4. **Backup authenticators required** - Users must have recovery method

**Authenticator Assurance Levels (AAL):**

From [NIST AAL definitions](https://pages.nist.gov/800-63-3/sp800-63b.html):

> Authenticator Assurance Level 1 (AAL1) offers some assurance that the user controls an authenticator bound to the account being accessed. The requirement for AAL1 is the use of either single-factor or multi-factor authentication.

**For Zorah CRM (B2B SaaS):**
- Target: **AAL1** (TOTP is sufficient)
- Future consideration: **AAL2** (add WebAuthn/Passkeys)
- Not needed: **AAL3** (government/high-security only)

### Backup Codes Best Practices

#### Security Concerns with Current Implementation

**Issue:** Backup codes stored in plain text in database.

```typescript
// Current implementation (security risk)
backupCodes: ['A1B2C3D4', 'E5F6G7H8', ...] // Plain text!
```

**Risk:** Database breach exposes all backup codes.

**Solution:** Hash backup codes like passwords.

```typescript
// Recommended implementation
interface TwoFactorAuth {
  backupCodes: string[]; // Array of hashed codes
}

function generateBackupCodes(count: number): {
  plainCodes: string[];  // Show user once
  hashedCodes: string[]; // Store in DB
} {
  const plainCodes: string[] = [];
  const hashedCodes: string[] = [];

  for (let i = 0; i < count; i++) {
    // Generate 8-character alphanumeric code
    const code = crypto.randomBytes(4).toString('hex').toUpperCase();
    plainCodes.push(code);

    // Hash before storage (like password)
    const hash = crypto
      .createHash('sha256')
      .update(code)
      .digest('hex');
    hashedCodes.push(hash);
  }

  return { plainCodes, hashedCodes };
}

async function verifyBackupCode(userId: string, code: string): Promise<boolean> {
  const twoFactor = await db.twoFactorAuth.findUnique({ where: { userId } });
  if (!twoFactor) return false;

  // Hash provided code
  const codeHash = crypto.createHash('sha256').update(code).digest('hex');

  // Check if hash exists and not used
  const codeIndex = twoFactor.backupCodes.findIndex(
    stored => stored === codeHash
  );

  if (codeIndex >= 0) {
    // Mark as used by removing from array (one-time use)
    const updatedCodes = twoFactor.backupCodes.filter((_, i) => i !== codeIndex);
    await db.twoFactorAuth.update({
      where: { userId },
      data: { backupCodes: updatedCodes }
    });
    return true;
  }

  return false;
}
```

**Why Hash?**
- Same reason as passwords: database breach shouldn't expose codes
- One-time use: Remove after successful use (don't need "USED:" prefix)
- Compliance: Demonstrates security best practices

#### How Many Backup Codes?

Industry standard: **8-10 codes**

- **GitHub:** 16 codes
- **Google:** 10 codes
- **Microsoft:** 10 codes
- **Current implementation:** 10 codes ✓

**Best Practice:** 10 codes is ideal balance between usability and security.

#### Storage and Presentation

From [2FA Recovery Codes Best Practices](https://koofr.eu/blog/posts/2fa-recovery-codes-your-last-line-of-defence):

> Save your backup codes in a secure location offline. Don't save your recovery codes in the cloud, like your emails or notes. Your email or cloud storage accounts and devices can be hacked, lost, or stolen, and you would risk losing access to the codes.

**User Instructions:**

```
Your Backup Codes
-----------------
Save these codes in a safe place. Each code can only be used once.

A1B2C3D4
E5F6G7H8
I9J0K1L2
M3N4O5P6
Q7R8S9T0
U1V2W3X4
Y5Z6A7B8
C9D0E1F2

[Download as Text File]  [Print]

□ I have saved these codes securely

[Continue]
```

**Security Warning:**

```
⚠️ Important: Store backup codes securely

DO:
- Save them in a password manager (separate from your main password)
- Print and store in a safe place
- Keep them separate from your authentication device

DON'T:
- Save in email or cloud notes
- Screenshot and leave on your phone
- Share with others
```

### Rate Limiting on 2FA Attempts

**Critical Security Gap:** No rate limiting on `verifyTwoFactorToken()`.

From [OWASP Brute Force Protection](https://owasp.org/www-community/controls/Blocking_Brute_Force_Attacks):

> Setting the threshold to 20 gives real users plenty of opportunities to login, but will block a brute force login attack after 20 attempts.

**2FA Rate Limiting:**
- **Stricter than passwords:** 5-10 attempts max
- **Shorter window:** 5-10 minutes
- **Longer lockout:** 15-60 minutes
- **Progressive:** Increase lockout on repeated violations

**Implementation:**

```typescript
interface TwoFactorAttempt {
  userId: string;
  attemptsCount: number;
  windowStart: Date;
  lockedUntil?: Date;
}

async function verifyTwoFactorToken(
  userId: string,
  token: string
): Promise<boolean> {
  // Check rate limit first
  const attempts = await get2FAAttempts(userId);

  if (attempts.lockedUntil && attempts.lockedUntil > new Date()) {
    throw new Error(`2FA locked. Try again after ${attempts.lockedUntil.toISOString()}`);
  }

  // Verify token
  const isValid = await performTOTPVerification(userId, token);

  if (!isValid) {
    await recordFailedAttempt(userId);

    // Check if should lock
    const updatedAttempts = await get2FAAttempts(userId);
    if (updatedAttempts.attemptsCount >= 5) {
      await lock2FA(userId, 15); // 15 minute lockout
    }

    throw new Error('Invalid 2FA code');
  }

  // Success: reset attempts
  await reset2FAAttempts(userId);
  return true;
}

async function recordFailedAttempt(userId: string) {
  const key = `2fa:attempts:${userId}`;

  // Increment counter in Redis (5 minute window)
  await redis.incr(key);
  await redis.expire(key, 300); // 5 minutes

  // Also log to database for audit
  await db.twoFactorAttempt.create({
    data: {
      userId,
      success: false,
      attemptedAt: new Date()
    }
  });
}

async function lock2FA(userId: string, minutes: number) {
  const lockedUntil = new Date(Date.now() + minutes * 60 * 1000);

  await redis.set(
    `2fa:locked:${userId}`,
    lockedUntil.toISOString(),
    'EX',
    minutes * 60
  );

  // Send alert email
  await sendSecurityAlert(userId, {
    type: '2fa_locked',
    reason: 'Too many failed attempts',
    lockedUntil
  });
}
```

### Recovery Flows (Lost Device)

From [2FA Recovery Best Practices](https://www.twilio.com/en-us/blog/best-practices-multi-factor-authentication-mfa-account-recovery):

> We recommend adding a waiting period to deter hackers and give real users time to dispute takeover attempts. Remember that your solution will never perfectly prevent attacks, but in most cases you're trying to build something that will discourage people from trying. Companies like GitHub, Cloudflare, Authy, and Gemini publicly state that account recovery may involve up to a 5 day waiting period.

**Recovery Methods (in priority order):**

1. **Backup Codes** (primary recovery)
   - User stored codes when setting up 2FA
   - One-time use
   - No waiting period

2. **Recovery Email** (if configured)
   - Send one-time code to verified recovery email
   - 15-minute expiration
   - Rate limited (3 attempts per hour)

3. **Support Ticket** (last resort)
   - Manual verification by support team
   - Requires identity verification (last 4 of payment method, recent invoice, etc.)
   - 2-5 day waiting period (fraud prevention)

**Implementation:**

```typescript
// 1. Try backup code
POST /api/v1/auth/2fa/verify-backup-code
Body: { backupCode: string }
Response: { valid: true, remainingCodes: 8 }

// 2. Request recovery email
POST /api/v1/auth/2fa/request-recovery
Body: { email: string }
Response: { sent: true, expiresIn: '15m' }

GET /api/v1/auth/2fa/verify-recovery?token=xxx
Response: { tempToken: string } // Short-lived token to disable 2FA

// 3. Support ticket (external process)
// User contacts support, provides identity verification
// Support manually disables 2FA after 2-5 days
```

**Verification Requirements (Support Recovery):**

```typescript
interface SupportRecoveryRequest {
  userId: string;
  requestedAt: Date;
  verificationMethod: 'payment_method' | 'invoice' | 'government_id';
  verificationData: string; // e.g., "Last 4: 1234"
  verifiedBy: string; // Support agent ID
  approvedAt?: Date;
  rejectedAt?: Date;
  rejectionReason?: string;
}

// Support agent verifies identity
async function approveSupportRecovery(requestId: string, agentId: string) {
  const request = await db.supportRecoveryRequest.findUnique({ where: { id: requestId } });

  // Check waiting period (5 days)
  const waitingPeriod = 5 * 24 * 60 * 60 * 1000;
  const eligibleAt = new Date(request.requestedAt.getTime() + waitingPeriod);

  if (new Date() < eligibleAt) {
    throw new Error(`Cannot approve before ${eligibleAt.toISOString()}`);
  }

  // Disable 2FA
  await db.twoFactorAuth.delete({ where: { userId: request.userId } });

  // Send notification
  await sendSecurityAlert(request.userId, {
    type: '2fa_disabled_by_support',
    reason: 'Device recovery',
    verifiedBy: agentId
  });

  // Update request
  await db.supportRecoveryRequest.update({
    where: { id: requestId },
    data: {
      approvedAt: new Date(),
      verifiedBy: agentId
    }
  });
}
```

### Tenant-Level 2FA Enforcement

**Use Case:** Enterprise tenants want to require 2FA for all users (compliance).

**Schema Addition:**

```typescript
interface Tenant {
  // ... existing fields
  require2FA: boolean; // Enforce 2FA for all users
  require2FAFrom?: Date; // Grace period for rollout
}

interface TenantUser {
  // ... existing fields
  is2FAExempt: boolean; // Admin can exempt specific users (e.g., service accounts)
}
```

**Enforcement Middleware:**

```typescript
async function enforce2FA(request: FastifyRequest, reply: FastifyReply) {
  const { userId, tenantId } = request.user;

  // Check if tenant requires 2FA
  const tenant = await db.tenant.findUnique({ where: { id: tenantId } });

  if (tenant.require2FA) {
    // Check if user has 2FA enabled
    const twoFactor = await db.twoFactorAuth.findUnique({ where: { userId } });

    if (!twoFactor?.verified) {
      // Check if user is exempt
      const tenantUser = await db.tenantUser.findUnique({
        where: { tenantId_userId: { tenantId, userId } }
      });

      if (!tenantUser.is2FAExempt) {
        // Check grace period
        if (tenant.require2FAFrom && new Date() > tenant.require2FAFrom) {
          return reply.status(403).send({
            error: 'MFA_REQUIRED',
            message: 'Your organization requires multi-factor authentication. Please enable 2FA in settings.',
            setupUrl: '/settings/security/2fa'
          });
        }
      }
    }
  }

  // 2FA verified or not required
}
```

### Authentication Flow Integration

**Current Gap:** 2FA verification not integrated into login flow.

**Recommended Flow:**

```typescript
async function login(email: string, password: string) {
  // Step 1: Verify password
  const user = await verifyCredentials(email, password);

  // Step 2: Check if 2FA enabled
  const twoFactor = await db.twoFactorAuth.findUnique({
    where: { userId: user.id }
  });

  if (twoFactor?.verified) {
    // Generate temporary token (5 minutes)
    const tempToken = await generate2FAToken(user.id);

    return {
      require2FA: true,
      tempToken, // Used to submit 2FA code
      methods: ['totp', 'backup_code']
    };
  }

  // No 2FA: issue tokens immediately
  return await issueAuthTokens(user.id);
}

// Second step: Verify 2FA code
async function verify2FAAndLogin(tempToken: string, code: string) {
  // Validate temp token
  const { userId } = await validateTempToken(tempToken);

  // Verify 2FA code (with rate limiting)
  const isValid = await verifyTwoFactorToken(userId, code);

  if (!isValid) {
    throw new Error('Invalid 2FA code');
  }

  // Issue real auth tokens
  return await issueAuthTokens(userId);
}
```

**API Endpoints:**

```typescript
// Step 1: Login (returns require2FA if enabled)
POST /api/v1/auth/login
Body: { email, password }
Response: {
  require2FA: true,
  tempToken: 'temp_xxx',
  methods: ['totp', 'backup_code']
}

// Step 2: Verify 2FA
POST /api/v1/auth/2fa/verify
Body: { tempToken: 'temp_xxx', code: '123456' }
Response: { accessToken, refreshToken, user }

// Alternative: Verify backup code
POST /api/v1/auth/2fa/verify-backup
Body: { tempToken: 'temp_xxx', backupCode: 'A1B2C3D4' }
Response: { accessToken, refreshToken, user, remainingBackupCodes: 8 }
```

### Recommended Implementation Changes

**1. Hash Backup Codes:**
- Change storage from plain text to SHA256 hash
- Remove after use (don't mark as "USED:")
- Update `generateBackupCodes()` and `verifyTwoFactorToken()` functions

**2. Add Rate Limiting:**
- Implement Redis-based attempt tracking
- 5 attempts per 5 minutes
- 15-minute lockout, progressive to 60 minutes
- Alert user via email on lockout

**3. Integrate into Auth Flow:**
- Add 2FA check to `login()` in auth.service.ts
- Return `require2FA: true` instead of tokens
- Create temporary token for 2FA submission
- Add `verify2FAAndLogin()` endpoint

**4. Add Recovery Flows:**
- Document backup code importance during setup
- Add recovery email option (optional during setup)
- Create support recovery process with identity verification

**5. Tenant-Level Enforcement:**
- Add `require2FA` flag to Tenant table
- Add enforcement middleware
- Create admin UI to enable org-wide 2FA
- Grace period for rollout (e.g., 30 days)

**6. Monitoring & Alerts:**
- Track 2FA adoption rate per tenant
- Alert on repeated failed 2FA attempts
- Dashboard showing 2FA coverage

**7. Consider Future: WebAuthn/Passkeys:**
- NIST SP 800-63B-4 now strongly recommends phishing-resistant MFA
- Passkeys provide better UX and security
- Can coexist with TOTP (let users choose)

---

## 5. API Key Management

### Current State Analysis

**What exists:**
- `ApiKey` table in schema ✓
- Key generation with crypto.randomBytes(32) ✓
- Prefix pattern: `zrh_test_` and `zrh_live_` ✓
- SHA256 hashing for storage ✓
- Key suffix storage (last 6 chars) for identification ✓
- Functions: `createApiKey()`, `listApiKeys()`, `revokeApiKey()`, `deleteApiKey()`, `validateApiKey()` ✓
- Last used timestamp tracking ✓
- Environment separation (test vs. live) ✓

**Potential Gaps:**
1. **No scoped permissions** - All keys have full access (security risk)
2. **No rate limiting per key** - Can abuse API
3. **No key rotation workflow** - How to rotate without downtime?
4. **No key expiration** - Optional field but no enforcement
5. **No audit logging** - Who created key? Who used it? For what?

### Industry Standards: Stripe API Key Pattern

From [Stripe API Keys documentation](https://docs.stripe.com/keys):

> Test mode secret keys have the prefix `sk_test_` and live mode secret keys have the prefix `sk_live_`.

**Why Prefixes Matter:**

From [Designing APIs for Humans](https://dev.to/4thzoa/designing-apis-for-humans-object-ids-3o5a):

> There are less obvious benefits of prefixing, one being the ease of working with IDs when you can infer their type from the first few characters. For example, on the Stripe Discord server they use Discord's AutoMod feature to automatically flag and block messages that contain a Stripe live secret API key, which starts with `sk_live_`. Leaking such a sensitive key could have drastic consequences for your business, so they take steps to avoid this happening.

**Current Implementation:**
- ✓ Prefix pattern: `zrh_test_` and `zrh_live_`
- ✓ Environment distinction clear
- ✓ Easy to scan logs for leaked keys

**Recommendation:** Current prefix pattern is excellent. Consider adding type prefix too:

```typescript
// Current: zrh_live_ABC123...
// Enhanced: zrh_live_sk_ABC123... (sk = secret key)
// If you add public keys later: zrh_live_pk_ABC123... (pk = public key)
```

### Key Storage: Hash vs. Encrypt

From [API Key Storage Best Practices](https://www.serverion.com/uncategorized/10-api-key-management-best-practices/):

> When storing API keys in databases, organizations must choose between hashing and encryption based on their specific requirements. Hashing provides irreversible storage that prevents key recovery even if the database is compromised, but it requires storing the key in plaintext during validation. Encryption allows key recovery for operational purposes but requires secure key management for the encryption keys themselves.

**Current Implementation:** Uses SHA256 hashing ✓

**Trade-offs:**

| Method | Pros | Cons | Use Case |
|--------|------|------|----------|
| **Hashing (current)** | Cannot recover key if DB breached; Simple implementation | Cannot show key again after creation | API keys (show once) |
| **Encryption** | Can recover key for support; Can rotate encryption key | Need to secure encryption key; More complex | Recovery codes, PII |

**Verdict:** Hashing is correct for API keys. Users must save key at creation.

### Key Generation Best Practices

**Current Implementation:**

```typescript
function generateSecureKey(): string {
  return crypto.randomBytes(32).toString('base64url');
}
```

**Analysis:**
- ✓ Uses `crypto.randomBytes()` (cryptographically secure)
- ✓ 32 bytes = 256 bits of entropy (excellent)
- ✓ Base64url encoding (URL-safe)

**Entropy Calculation:**
- 32 bytes = 256 bits
- Base64url: 43 characters (after encoding)
- Full key: `zrh_live_` + 43 chars = ~52 characters

**Comparison:**
- Stripe: ~32 characters
- GitHub: ~40 characters
- AWS: ~40 characters

**Verdict:** Current implementation is excellent. No changes needed.

### Scoped Permissions (Critical Gap)

**Problem:** All API keys have full tenant access.

**Risk:**
- Compromised key can do anything
- Third-party integrations get full access
- Cannot grant limited access for specific use cases

**Solution: Scopes/Permissions System**

```typescript
interface ApiKey {
  // ... existing fields
  scopes: string[]; // e.g., ['contacts:read', 'contacts:write', 'deals:read']
}

// Predefined scopes
const API_SCOPES = {
  // Contacts
  'contacts:read': 'Read contacts',
  'contacts:write': 'Create and update contacts',
  'contacts:delete': 'Delete contacts',

  // Companies
  'companies:read': 'Read companies',
  'companies:write': 'Create and update companies',

  // Deals
  'deals:read': 'Read deals',
  'deals:write': 'Create and update deals',

  // Invoices
  'invoices:read': 'Read invoices',
  'invoices:write': 'Create invoices',

  // Webhooks
  'webhooks:read': 'Read webhook configuration',
  'webhooks:write': 'Manage webhooks',

  // Special
  'admin': 'Full access (use with caution)',
  'read': 'Read-only access to all resources',
};

// Check permission in middleware
async function requireScope(requiredScope: string) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const apiKey = request.apiKey; // Set by auth middleware

    if (!apiKey.scopes.includes(requiredScope) && !apiKey.scopes.includes('admin')) {
      return reply.status(403).send({
        error: 'INSUFFICIENT_PERMISSIONS',
        message: `This API key does not have the '${requiredScope}' permission`,
        required: requiredScope,
        granted: apiKey.scopes
      });
    }
  };
}

// Usage in routes
app.get('/api/v1/contacts', {
  preHandler: [authenticateApiKey, requireScope('contacts:read')]
}, async (request, reply) => {
  // Handler
});
```

**UI for Creating Scoped Keys:**

```
Create API Key
--------------

Name: "Zapier Integration"
Environment: [Test] [Live]

Permissions:
☑ contacts:read     Read contacts
☑ contacts:write    Create and update contacts
☐ contacts:delete   Delete contacts
☐ companies:read    Read companies
☐ companies:write   Create and update companies
...

[Create Key]
```

### Rate Limiting Per Key

From [API Rate Limiting Best Practices](https://developers.cloudflare.com/waf/rate-limiting-rules/best-practices/):

> One of the most critical functions of API keys is enabling effective rate limiting and usage monitoring. Without proper identification of API consumers, it becomes impossible to implement fair usage policies or protect backend systems from abuse.

**Current Gap:** No rate limiting per API key.

**Implementation:**

```typescript
interface ApiKeyRateLimit {
  keyId: string;
  requestsPerMinute: number;
  requestsPerHour: number;
  requestsPerDay: number;
}

// Different limits based on plan/key type
const DEFAULT_RATE_LIMITS = {
  free: {
    requestsPerMinute: 10,
    requestsPerHour: 100,
    requestsPerDay: 1000
  },
  paid: {
    requestsPerMinute: 100,
    requestsPerHour: 5000,
    requestsPerDay: 50000
  },
  enterprise: {
    requestsPerMinute: 1000,
    requestsPerHour: 50000,
    requestsPerDay: 1000000
  }
};

async function checkApiKeyRateLimit(apiKeyId: string, tenantPlan: string) {
  const limits = DEFAULT_RATE_LIMITS[tenantPlan] || DEFAULT_RATE_LIMITS.free;

  // Check minute limit
  const minuteKey = `ratelimit:api:${apiKeyId}:minute`;
  const minuteCount = await redis.incr(minuteKey);
  if (minuteCount === 1) await redis.expire(minuteKey, 60);
  if (minuteCount > limits.requestsPerMinute) {
    throw new RateLimitError('API key rate limit exceeded (per minute)', {
      limit: limits.requestsPerMinute,
      retryAfter: await redis.ttl(minuteKey)
    });
  }

  // Check hour limit
  const hourKey = `ratelimit:api:${apiKeyId}:hour`;
  const hourCount = await redis.incr(hourKey);
  if (hourCount === 1) await redis.expire(hourKey, 3600);
  if (hourCount > limits.requestsPerHour) {
    throw new RateLimitError('API key rate limit exceeded (per hour)', {
      limit: limits.requestsPerHour,
      retryAfter: await redis.ttl(hourKey)
    });
  }

  // Check day limit
  const dayKey = `ratelimit:api:${apiKeyId}:day`;
  const dayCount = await redis.incr(dayKey);
  if (dayCount === 1) await redis.expire(dayKey, 86400);
  if (dayCount > limits.requestsPerDay) {
    throw new RateLimitError('API key rate limit exceeded (per day)', {
      limit: limits.requestsPerDay,
      retryAfter: await redis.ttl(dayKey)
    });
  }

  // Add rate limit headers to response
  reply.headers({
    'X-RateLimit-Limit-Minute': limits.requestsPerMinute,
    'X-RateLimit-Remaining-Minute': limits.requestsPerMinute - minuteCount,
    'X-RateLimit-Limit-Hour': limits.requestsPerHour,
    'X-RateLimit-Remaining-Hour': limits.requestsPerHour - hourCount,
    'X-RateLimit-Limit-Day': limits.requestsPerDay,
    'X-RateLimit-Remaining-Day': limits.requestsPerDay - dayCount,
  });
}
```

### Key Rotation & Expiration

From [Stripe Key Management Best Practices](https://docs.stripe.com/keys-best-practices):

> It's a best practice to rotate your Stripe Secret Keys regularly, for example, every 90 days. This limits the window of exposure if a key is ever compromised. You should also rotate keys immediately if you suspect any unauthorized access.

**Key Rotation Workflow (Zero-Downtime):**

```typescript
// Step 1: Create new key
const newKey = await createApiKey(tenantId, userId, {
  name: `${oldKey.name} (rotated)`,
  environment: oldKey.environment,
  scopes: oldKey.scopes,
  // Copy all settings from old key
});

// Step 2: Overlap period (24-48 hours)
// Both old and new keys work
// User updates integration to use new key

// Step 3: Revoke old key after overlap
await revokeApiKey(tenantId, oldKey.id);

// Automated: Send reminder email after 24 hours
setTimeout(() => {
  sendKeyRotationReminder(userId, {
    oldKey: oldKey.keySuffix,
    newKey: newKey.keySuffix,
    revokeIn: '24 hours'
  });
}, 24 * 60 * 60 * 1000);
```

**Key Expiration Enforcement:**

```typescript
async function validateApiKey(fullKey: string) {
  const keyHash = hashKey(fullKey);

  const apiKey = await db.apiKey.findFirst({
    where: {
      keyHash,
      revokedAt: null,
      OR: [
        { expiresAt: null },
        { expiresAt: { gt: new Date() } }
      ]
    }
  });

  if (!apiKey) {
    return { valid: false };
  }

  // Warn if expiring soon (30 days)
  if (apiKey.expiresAt) {
    const daysUntilExpiry = Math.floor(
      (apiKey.expiresAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000)
    );

    if (daysUntilExpiry <= 30 && daysUntilExpiry > 0) {
      // Add warning header
      reply.header('X-API-Key-Expiring', `Key expires in ${daysUntilExpiry} days`);

      // Send email reminder (once per week)
      await sendExpiryReminder(apiKey);
    }
  }

  // Update last used
  await db.apiKey.update({
    where: { id: apiKey.id },
    data: { lastUsedAt: new Date() }
  });

  return {
    valid: true,
    tenantId: apiKey.tenantId,
    environment: apiKey.environment,
    scopes: apiKey.scopes,
  };
}
```

### Audit Logging for API Keys

**What to Log:**

```typescript
interface ApiKeyAuditLog {
  id: string;
  apiKeyId: string;
  tenantId: string;

  // Event
  event: 'created' | 'used' | 'revoked' | 'expired' | 'rotated' | 'deleted';

  // Context
  performedBy?: string; // userId if manual action
  ipAddress?: string;   // For 'used' events
  endpoint?: string;    // For 'used' events
  statusCode?: number;  // For 'used' events

  // Timestamps
  createdAt: Date;
}

// Log creation
async function createApiKey(tenantId: string, userId: string, input: CreateApiKeyInput) {
  const apiKey = await db.apiKey.create({ ... });

  await db.apiKeyAuditLog.create({
    data: {
      apiKeyId: apiKey.id,
      tenantId,
      event: 'created',
      performedBy: userId
    }
  });

  return apiKey;
}

// Log usage (in middleware)
async function logApiKeyUsage(apiKey: ApiKey, request: FastifyRequest) {
  // Use background job (don't block request)
  setImmediate(async () => {
    try {
      await db.apiKeyAuditLog.create({
        data: {
          apiKeyId: apiKey.id,
          tenantId: apiKey.tenantId,
          event: 'used',
          ipAddress: request.ip,
          endpoint: request.url,
          statusCode: reply.statusCode
        }
      });
    } catch (error) {
      logger.error({ error }, 'Failed to log API key usage');
    }
  });
}
```

**Usage Analytics:**

```typescript
// Get key usage stats
async function getApiKeyStats(apiKeyId: string, days: number = 30) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const logs = await db.apiKeyAuditLog.findMany({
    where: {
      apiKeyId,
      event: 'used',
      createdAt: { gte: since }
    }
  });

  return {
    totalRequests: logs.length,
    successfulRequests: logs.filter(l => l.statusCode < 400).length,
    failedRequests: logs.filter(l => l.statusCode >= 400).length,
    uniqueEndpoints: [...new Set(logs.map(l => l.endpoint))],
    uniqueIPs: [...new Set(logs.map(l => l.ipAddress))],
    averagePerDay: logs.length / days,
    lastUsed: logs[0]?.createdAt || null
  };
}
```

### Security Best Practices

From [API Key Security Best Practices 2026](https://dev.to/alixd/api-key-security-best-practices-for-2026-1n5d):

> Use environment variables and secret management tools. Never commit keys to version control. Add .env to your .gitignore. Once created, keys must be securely stored, ideally in encrypted environments. Keys should never be hardcoded in frontend code or version-controlled files like GitHub repos.

**Detection & Alerting:**

```typescript
// Monitor for suspicious patterns
async function detectSuspiciousApiKeyUsage(apiKeyId: string) {
  const recentLogs = await db.apiKeyAuditLog.findMany({
    where: {
      apiKeyId,
      event: 'used',
      createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } // Last hour
    }
  });

  // Alert conditions
  const alerts = [];

  // Multiple IPs in short time (possible key leak)
  const uniqueIPs = new Set(recentLogs.map(l => l.ipAddress));
  if (uniqueIPs.size > 5) {
    alerts.push({
      type: 'multiple_ips',
      message: `API key used from ${uniqueIPs.size} different IPs in the last hour`,
      severity: 'high'
    });
  }

  // High error rate (possible brute force or misconfiguration)
  const errorRate = recentLogs.filter(l => l.statusCode >= 400).length / recentLogs.length;
  if (errorRate > 0.5 && recentLogs.length > 10) {
    alerts.push({
      type: 'high_error_rate',
      message: `${Math.round(errorRate * 100)}% error rate in last hour`,
      severity: 'medium'
    });
  }

  // Unusual spike in traffic
  const baselineRPH = await getAverageRequestsPerHour(apiKeyId, 7); // 7 day average
  const currentRPH = recentLogs.length;
  if (currentRPH > baselineRPH * 3) {
    alerts.push({
      type: 'traffic_spike',
      message: `Traffic 3x above baseline (${currentRPH} vs ${baselineRPH} RPH)`,
      severity: 'medium'
    });
  }

  // Send alerts
  if (alerts.length > 0) {
    await sendApiKeySecurityAlert(apiKeyId, alerts);
  }
}
```

### Recommended Implementation

**1. Add Scoped Permissions:**
- Add `scopes` array field to ApiKey table
- Define standard scopes (contacts:read, deals:write, etc.)
- Create middleware to check scopes
- UI for selecting scopes when creating key

**2. Implement Rate Limiting:**
- Redis-based counters per key ID
- Different limits by plan tier (free/paid/enterprise)
- Add rate limit headers to responses
- Return 429 with retry-after when exceeded

**3. Add Key Rotation Workflow:**
- "Rotate Key" button in UI
- Create new key with same settings
- 48-hour overlap period
- Automated reminder emails
- Auto-revoke old key after overlap

**4. Enforce Expiration:**
- Check expiration in `validateApiKey()`
- Warn 30 days before expiry (email + header)
- Auto-revoke after expiration
- UI shows expiry date prominently

**5. Comprehensive Audit Logging:**
- Log all key lifecycle events (create, revoke, delete, rotate)
- Log all API usage (endpoint, IP, status code) - async, non-blocking
- Provide usage analytics dashboard
- Alert on suspicious patterns

**6. Security Monitoring:**
- Detect multiple IPs using same key
- Alert on high error rates
- Flag unusual traffic spikes
- Dashboard showing key health

**7. Documentation:**
- API docs explaining scopes
- Rate limit information
- Rotation best practices
- Security guidelines (never commit keys, use env vars)

---

## 6. Architecture Recommendations

### Should Features Be Separate Microservices?

**Analysis:**

| Feature | Microservice? | Rationale |
|---------|---------------|-----------|
| **Login History** | NO | Tightly coupled to auth; adds latency if separate |
| **Session Management** | NO | Core auth concern; needs to be fast |
| **Account Deletion** | MAYBE | Long-running job; could be async service. But current scale doesn't justify complexity. |
| **2FA** | NO | Part of auth flow; latency-sensitive |
| **API Keys** | NO | Needs fast validation; database call acceptable |

**Verdict:** Keep as modules within monolith for now. Microservices add operational complexity without clear benefit at current scale.

**When to Split:**
- Login history: If hitting >1M logins/day (high write volume)
- Sessions: If JWT validation becomes bottleneck (unlikely)
- Account deletion: If processing >1000 deletions/day (can queue)
- 2FA: Never - too latency-sensitive
- API keys: If managing >100K keys (can cache validation)

### Event-Driven Patterns

**Recommended: Publish Security Events**

Instead of microservices, use event bus for decoupling:

```typescript
// Event types
type SecurityEvent =
  | { type: 'user.login.success', userId: string, metadata: LoginMetadata }
  | { type: 'user.login.failed', email: string, reason: string, metadata: LoginMetadata }
  | { type: 'user.password.changed', userId: string }
  | { type: 'user.2fa.enabled', userId: string }
  | { type: 'user.2fa.disabled', userId: string }
  | { type: 'user.session.created', userId: string, sessionId: string }
  | { type: 'user.session.revoked', userId: string, sessionId: string }
  | { type: 'user.deletion.requested', userId: string }
  | { type: 'user.deletion.cancelled', userId: string }
  | { type: 'user.deleted', userId: string }
  | { type: 'apikey.created', apiKeyId: string, tenantId: string }
  | { type: 'apikey.revoked', apiKeyId: string, tenantId: string }
  | { type: 'apikey.suspicious', apiKeyId: string, reason: string };

// Publish event
async function publishSecurityEvent(event: SecurityEvent) {
  // In-process event bus (simple)
  eventEmitter.emit('security', event);

  // Or: External event bus (Redis, RabbitMQ, Kafka)
  // await redis.publish('security-events', JSON.stringify(event));
}

// Consumers subscribe
eventEmitter.on('security', (event) => {
  switch (event.type) {
    case 'user.login.success':
      recordLogin(event.userId, { success: true, ...event.metadata });
      break;

    case 'user.login.failed':
      recordLogin(event.userId, { success: false, ...event.metadata });
      checkForBruteForce(event.email);
      break;

    case 'user.password.changed':
      revokeAllSessions(event.userId);
      revokeAllRefreshTokens(event.userId);
      sendSecurityAlert(event.userId, 'password_changed');
      break;

    case 'apikey.suspicious':
      sendApiKeyAlert(event.apiKeyId, event.reason);
      break;
  }
});
```

**Benefits:**
- Decouple security logging from auth flow
- Easy to add new consumers (analytics, webhooks, etc.)
- Non-blocking (fire and forget)
- Testable (mock event bus)

### Caching Strategies

**What to Cache:**

| Data | Cache? | TTL | Invalidation |
|------|--------|-----|--------------|
| **User profile** | YES | 5 min | On update |
| **Session validation** | YES | 1 min | On revoke |
| **2FA status** | YES | 5 min | On enable/disable |
| **API key validation** | YES | 5 min | On revoke |
| **Rate limit counters** | YES | 1-60 min | Sliding window |
| **Login history** | NO | - | Always fresh |
| **Audit logs** | NO | - | Write-only |

**Implementation:**

```typescript
// Redis caching
async function validateApiKey(fullKey: string) {
  const keyHash = hashKey(fullKey);
  const cacheKey = `apikey:${keyHash}`;

  // Check cache first
  const cached = await redis.get(cacheKey);
  if (cached) {
    return JSON.parse(cached);
  }

  // Database lookup
  const apiKey = await db.apiKey.findFirst({ where: { keyHash } });

  if (!apiKey || apiKey.revokedAt || (apiKey.expiresAt && apiKey.expiresAt < new Date())) {
    // Cache negative result (prevent repeated lookups)
    await redis.set(cacheKey, JSON.stringify({ valid: false }), 'EX', 60);
    return { valid: false };
  }

  const result = {
    valid: true,
    tenantId: apiKey.tenantId,
    scopes: apiKey.scopes
  };

  // Cache positive result
  await redis.set(cacheKey, JSON.stringify(result), 'EX', 300); // 5 minutes

  return result;
}

// Invalidate on revoke
async function revokeApiKey(tenantId: string, keyId: string) {
  const apiKey = await db.apiKey.update({
    where: { id: keyId, tenantId },
    data: { revokedAt: new Date() }
  });

  // Invalidate cache
  const keyHash = hashKey(apiKey.keyHash); // We need to store original hash
  await redis.del(`apikey:${keyHash}`);

  return apiKey;
}
```

---

## 7. Comparison with Current Implementation

### What's Already Done Well

**Strong Foundations:**
1. ✅ Database schema is excellent (proper indexes, relationships)
2. ✅ API key hashing (SHA256) is secure
3. ✅ API key prefix pattern follows industry standard (Stripe-like)
4. ✅ 2FA implementation follows RFC 6238 correctly
5. ✅ Session tracking captures right data points
6. ✅ Non-blocking session creation (try/catch, don't fail auth)
7. ✅ Backup codes concept (10 codes, marked as used)
8. ✅ Key expiration field exists (just not enforced)
9. ✅ Contact anonymization pattern exists (good GDPR template)

### Critical Gaps to Address

**HIGH PRIORITY (Security Risks):**

1. 🔴 **Login history never recorded** - `recordLogin()` exists but not called
   - Impact: No audit trail, can't detect brute force
   - Fix: Call from auth flow (login, register, password reset)

2. 🔴 **2FA not integrated into auth flow** - Code exists but not used
   - Impact: Users can enable 2FA but it's never checked
   - Fix: Add 2FA verification step after password validation

3. 🔴 **No rate limiting on 2FA attempts** - Brute force vulnerability
   - Impact: Attacker can try unlimited codes
   - Fix: Redis-based attempt tracking, 5 attempts per 5 minutes

4. 🔴 **Backup codes not hashed** - Database breach exposes codes
   - Impact: Attacker with DB access can use backup codes
   - Fix: SHA256 hash before storage

5. 🔴 **No API key permissions** - All keys have full access
   - Impact: Compromised key = full account access
   - Fix: Add `scopes` field and enforcement middleware

6. 🔴 **No API key rate limiting** - Abuse potential
   - Impact: Single key can overwhelm system
   - Fix: Redis-based per-key rate limiting

**MEDIUM PRIORITY (Compliance & UX):**

7. 🟡 **No account deletion feature** - GDPR requirement
   - Impact: Legal compliance risk
   - Fix: Implement soft delete with 30-day grace period

8. 🟡 **Sessions created but never validated** - Wasted effort
   - Impact: Session tracking has no purpose
   - Fix: Hybrid JWT + Session approach (validate on refresh)

9. 🟡 **No GDPR-compliant IP storage** - Privacy risk
   - Impact: Potential GDPR violation for long-term storage
   - Fix: Anonymize IPs after 30 days, document retention policy

10. 🟡 **No 2FA recovery flows** - User lockout risk
    - Impact: Lost device = locked out permanently
    - Fix: Backup codes, recovery email, support ticket process

**LOW PRIORITY (Nice to Have):**

11. 🟢 **No tenant-level 2FA enforcement** - Enterprise feature
    - Impact: Enterprise customers may want mandatory 2FA
    - Fix: Add `require2FA` flag to Tenant

12. 🟢 **No key rotation workflow** - Operational burden
    - Impact: Hard to rotate keys without downtime
    - Fix: Zero-downtime rotation with overlap period

13. 🟢 **No suspicious activity detection** - Security monitoring
    - Impact: Attacks may go unnoticed
    - Fix: Event-driven alerts on unusual patterns

### Implementation Priority

**Phase 1: Critical Security (1-2 weeks)**
- Integrate login history recording
- Add 2FA to auth flow
- Implement 2FA rate limiting
- Hash backup codes
- Add API key scopes
- Add API key rate limiting

**Phase 2: Compliance (1-2 weeks)**
- Account deletion with grace period
- GDPR-compliant IP anonymization
- Cascade deletion strategy
- Audit logging for all security events

**Phase 3: Session Management (1 week)**
- Hybrid JWT + Session validation
- Session revocation on security events
- Concurrent session detection

**Phase 4: Recovery & UX (1 week)**
- 2FA recovery flows (backup codes, support)
- Key rotation workflow
- Expiration enforcement

**Phase 5: Monitoring (1 week)**
- Security event bus
- Suspicious activity detection
- Admin dashboards
- Alerting system

---

## 8. Code Examples & Pseudocode

### Login History Integration

```typescript
// In auth.service.ts - login() method

async login(input: LoginInput): Promise<LoginResponse> {
  const { email, password } = input;
  const normalizedEmail = email.toLowerCase().trim();

  try {
    // Find user
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail }
    });

    if (!user) {
      // Record failed login attempt (non-blocking)
      this.recordLoginAttempt(normalizedEmail, {
        success: false,
        method: 'password',
        failReason: 'user_not_found',
        ipAddress: this.request.ip,
        userAgent: this.request.headers['user-agent']
      }).catch(err => logger.error('Failed to record login attempt', err));

      throw new UnauthorizedError('Invalid email or password');
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.passwordHash);

    if (!isValidPassword) {
      // Record failed login (non-blocking)
      this.recordLoginAttempt(user.id, {
        success: false,
        method: 'password',
        failReason: 'invalid_password',
        ipAddress: this.request.ip,
        userAgent: this.request.headers['user-agent']
      }).catch(err => logger.error('Failed to record login attempt', err));

      throw new UnauthorizedError('Invalid email or password');
    }

    // Check if 2FA enabled
    const twoFactor = await prisma.twoFactorAuth.findUnique({
      where: { userId: user.id }
    });

    if (twoFactor?.verified) {
      // Generate temp token for 2FA step
      const tempToken = await this.generate2FAToken(user.id);

      return {
        require2FA: true,
        tempToken,
        methods: ['totp', 'backup_code']
      };
    }

    // No 2FA: complete login
    const { tokens, tenants } = await this.completeLogin(user);

    // Record successful login (non-blocking)
    this.recordLoginAttempt(user.id, {
      success: true,
      method: 'password',
      ipAddress: this.request.ip,
      userAgent: this.request.headers['user-agent']
    }).catch(err => logger.error('Failed to record login attempt', err));

    return { user: toUserResponse(user), tenants, tokens };

  } catch (error) {
    // Error handling
    throw error;
  }
}

// Helper method
private async recordLoginAttempt(
  userIdOrEmail: string,
  data: {
    success: boolean;
    method: string;
    failReason?: string;
    ipAddress?: string;
    userAgent?: string;
  }
) {
  // Resolve user ID if email provided
  let userId = userIdOrEmail;
  if (userIdOrEmail.includes('@')) {
    const user = await prisma.user.findUnique({
      where: { email: userIdOrEmail }
    });
    if (!user) return; // Don't log for non-existent users
    userId = user.id;
  }

  // Get first tenant for context
  const tenantUser = await prisma.tenantUser.findFirst({
    where: { userId }
  });

  // Record login
  await recordLogin(userId, tenantUser?.tenantId || 'unknown', {
    success: data.success,
    method: data.method as any,
    failureReason: data.failReason,
    ipAddress: data.ipAddress,
    userAgent: data.userAgent
  });
}
```

### 2FA Authentication Flow

```typescript
// New endpoint: POST /api/v1/auth/2fa/verify

interface Verify2FARequest {
  tempToken: string;  // From initial login
  code: string;       // 6-digit TOTP or backup code
  type: 'totp' | 'backup_code';
}

async verify2FAAndLogin(request: Verify2FARequest): Promise<LoginResponse> {
  // Validate temp token (5 minute TTL)
  const tempPayload = await this.validateTempToken(request.tempToken);
  const { userId } = tempPayload;

  // Rate limiting check
  await this.check2FARateLimit(userId);

  // Verify code based on type
  let isValid = false;

  if (request.type === 'totp') {
    isValid = await verifyTwoFactorToken(userId, request.code);
  } else if (request.type === 'backup_code') {
    isValid = await this.verifyBackupCode(userId, request.code);
  }

  if (!isValid) {
    // Record failed attempt
    await this.record2FAFailure(userId);

    // Record failed login
    this.recordLoginAttempt(userId, {
      success: false,
      method: '2fa',
      failReason: 'invalid_2fa_code',
      ipAddress: this.request.ip,
      userAgent: this.request.headers['user-agent']
    }).catch(err => logger.error('Failed to record login', err));

    throw new UnauthorizedError('Invalid verification code');
  }

  // Reset rate limit attempts
  await this.reset2FAAttempts(userId);

  // Complete login
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const { tokens, tenants } = await this.completeLogin(user);

  // Record successful login
  this.recordLoginAttempt(userId, {
    success: true,
    method: '2fa',
    ipAddress: this.request.ip,
    userAgent: this.request.headers['user-agent']
  }).catch(err => logger.error('Failed to record login', err));

  return { user: toUserResponse(user), tenants, tokens };
}

// Rate limiting helpers
private async check2FARateLimit(userId: string) {
  const key = `2fa:attempts:${userId}`;
  const attempts = await redis.get(key);

  if (attempts && parseInt(attempts) >= 5) {
    throw new TooManyRequestsError('Too many 2FA attempts. Try again in 5 minutes.');
  }
}

private async record2FAFailure(userId: string) {
  const key = `2fa:attempts:${userId}`;
  const current = await redis.incr(key);

  if (current === 1) {
    await redis.expire(key, 300); // 5 minutes
  }

  if (current >= 5) {
    // Send alert email
    await sendSecurityAlert(userId, {
      type: '2fa_locked',
      reason: 'Too many failed attempts',
      lockedUntil: new Date(Date.now() + 5 * 60 * 1000)
    });
  }
}

private async reset2FAAttempts(userId: string) {
  await redis.del(`2fa:attempts:${userId}`);
}
```

### API Key Scoped Validation

```typescript
// Middleware: authenticateApiKey

async function authenticateApiKey(
  request: FastifyRequest,
  reply: FastifyReply
) {
  // Extract API key from header
  const authHeader = request.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new UnauthorizedError('Missing API key');
  }

  const apiKey = authHeader.substring(7);

  // Validate key
  const validation = await validateApiKey(apiKey);

  if (!validation.valid) {
    throw new UnauthorizedError('Invalid API key');
  }

  // Check rate limit
  await checkApiKeyRateLimit(validation.apiKeyId, validation.tenantPlan);

  // Attach to request
  request.apiKey = {
    id: validation.apiKeyId,
    tenantId: validation.tenantId,
    environment: validation.environment,
    scopes: validation.scopes
  };

  // Set tenant context
  request.tenant = { id: validation.tenantId };

  // Log usage (async, non-blocking)
  logApiKeyUsage(validation.apiKeyId, request).catch(err =>
    logger.error({ err }, 'Failed to log API key usage')
  );
}

// Middleware: requireScope

function requireScope(requiredScope: string) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const apiKey = request.apiKey;

    if (!apiKey) {
      throw new UnauthorizedError('API key required');
    }

    // Check if key has required scope or admin
    const hasScope =
      apiKey.scopes.includes(requiredScope) ||
      apiKey.scopes.includes('admin') ||
      apiKey.scopes.includes('*');

    if (!hasScope) {
      throw new ForbiddenError(
        `This API key does not have the '${requiredScope}' permission. ` +
        `Required: ${requiredScope}. Granted: ${apiKey.scopes.join(', ')}`
      );
    }
  };
}

// Usage in routes
app.get('/api/v1/contacts', {
  preHandler: [authenticateApiKey, requireScope('contacts:read')]
}, async (request, reply) => {
  const { tenantId } = request.tenant;
  const contacts = await prisma.contact.findMany({ where: { tenantId } });
  return success(reply, { contacts });
});

app.post('/api/v1/contacts', {
  preHandler: [authenticateApiKey, requireScope('contacts:write')]
}, async (request, reply) => {
  // Handler
});

app.delete('/api/v1/contacts/:id', {
  preHandler: [authenticateApiKey, requireScope('contacts:delete')]
}, async (request, reply) => {
  // Handler
});
```

### Account Deletion Flow

```typescript
// 1. Request deletion
async requestAccountDeletion(
  userId: string,
  password: string,
  reason?: string
): Promise<{ scheduledFor: Date }> {
  // Verify password
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const isValid = await bcrypt.compare(password, user.passwordHash);

  if (!isValid) {
    throw new UnauthorizedError('Invalid password');
  }

  // Validate eligibility
  await this.validateDeletionEligibility(userId);

  // Schedule deletion (30 days)
  const scheduledFor = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  await prisma.user.update({
    where: { id: userId },
    data: {
      deletionRequestedAt: new Date(),
      scheduledDeletionAt: scheduledFor,
      deletionRequestedBy: userId,
      isActive: false // Immediately deactivate
    }
  });

  // Generate confirmation token
  const confirmToken = await this.generateDeletionConfirmToken(userId);

  // Send confirmation email
  await sendDeletionConfirmationEmail(user.email, {
    scheduledFor,
    confirmUrl: `${env.APP_URL}/confirm-deletion?token=${confirmToken}`,
    cancelUrl: `${env.APP_URL}/cancel-deletion`
  });

  // Audit log
  await prisma.deletionAuditLog.create({
    data: {
      userId,
      requestType: 'deletion',
      requestedBy: 'self',
      requestedAt: new Date(),
      scheduledFor,
      reason
    }
  });

  return { scheduledFor };
}

// 2. Confirm deletion (from email link)
async confirmAccountDeletion(token: string): Promise<void> {
  const payload = await this.validateDeletionConfirmToken(token);

  await prisma.user.update({
    where: { id: payload.userId },
    data: {
      deletionConfirmedAt: new Date()
    }
  });

  // Log confirmation
  await prisma.deletionAuditLog.update({
    where: { userId: payload.userId, status: 'pending' },
    data: { confirmedAt: new Date() }
  });
}

// 3. Cancel deletion
async cancelAccountDeletion(userId: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: {
      deletionRequestedAt: null,
      scheduledDeletionAt: null,
      deletionRequestedBy: null,
      deletionConfirmedAt: null,
      isActive: true // Reactivate
    }
  });

  // Audit log
  await prisma.deletionAuditLog.update({
    where: { userId, status: 'pending' },
    data: {
      status: 'cancelled',
      cancelledAt: new Date()
    }
  });

  // Send confirmation
  await sendDeletionCancelledEmail(userId);
}

// 4. Process scheduled deletions (background job)
async processScheduledDeletions(): Promise<void> {
  const usersToDelete = await prisma.user.findMany({
    where: {
      scheduledDeletionAt: { lte: new Date() },
      deletedAt: null,
      deletionConfirmedAt: { not: null } // Must be confirmed
    }
  });

  for (const user of usersToDelete) {
    try {
      await this.hardDeleteUser(user.id);

      logger.info({ userId: user.id }, 'User deleted successfully');
    } catch (error) {
      logger.error({ error, userId: user.id }, 'Failed to delete user');

      // Send alert to admin
      await sendAdminAlert({
        type: 'deletion_failed',
        userId: user.id,
        error: error.message
      });
    }
  }
}

// 5. Hard delete with cascade
async hardDeleteUser(userId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    // Delete user-specific data
    await tx.session.deleteMany({ where: { userId } });
    await tx.loginHistory.deleteMany({ where: { userId } });
    await tx.refreshToken.deleteMany({ where: { userId } });
    await tx.twoFactorAuth.deleteMany({ where: { userId } });
    await tx.userPreferences.deleteMany({ where: { userId } });

    // Remove from tenants
    await tx.tenantUser.deleteMany({ where: { userId } });

    // Anonymize user record
    const anonymizedId = crypto.randomBytes(8).toString('hex');
    await tx.user.update({
      where: { id: userId },
      data: {
        email: `deleted-${anonymizedId}@anonymized.local`,
        firstName: 'Deleted',
        lastName: 'User',
        passwordHash: '',
        avatar: null,
        isActive: false,
        deletedAt: new Date()
      }
    });

    // Audit log
    await tx.deletionAuditLog.update({
      where: { userId, status: 'pending' },
      data: {
        status: 'completed',
        completedAt: new Date()
      }
    });
  });

  // Delete files from storage
  await deleteUserFiles(userId);

  // Notify third parties
  await notifyThirdPartiesOfDeletion(userId);
}
```

---

## Sources & References

### OWASP Guidelines
- [Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [Logging Cheat Sheet](https://owasp.org/www-project-proactive-controls/v3/en/c9-security-logging)
- [Blocking Brute Force Attacks](https://owasp.org/www-community/controls/Blocking_Brute_Force_Attacks)

### NIST Standards
- [NIST SP 800-63B-4: Digital Identity Guidelines](https://csrc.nist.gov/pubs/sp/800/63/b/4/final)

### GDPR Compliance
- [Right to be Forgotten (Article 17)](https://gdpr.eu/right-to-be-forgotten/)
- [GDPR Right to Erasure Guide](https://complydog.com/blog/right-to-be-forgotten-gdpr-erasure-rights-guide)
- [IP Addresses as Personal Data](https://www.cookieyes.com/blog/ip-address-personal-data-gdpr/)

### Authentication Best Practices
- [Hybrid JWT + Session Management](https://medium.com/@pooja_patel/hybrid-approach-to-session-management-backend-sessions-with-token-based-delivery-bd86be2373c5)
- [Combining Session Tokens and JWTs (Clerk)](https://clerk.com/blog/combining-the-benefits-of-session-tokens-and-jwts)
- [JWTs vs Sessions (Stytch)](https://stytch.com/blog/jwts-vs-sessions-which-is-right-for-you/)

### 2FA Standards
- [RFC 6238: TOTP Standard](https://datatracker.ietf.org/doc/html/rfc6238)
- [TOTP Algorithm Explained](https://www.protectimus.com/blog/totp-algorithm-explained/)
- [2FA Recovery Best Practices (Twilio)](https://www.twilio.com/en-us/blog/best-practices-multi-factor-authentication-mfa-account-recovery)

### API Key Management
- [API Key Security Best Practices 2026](https://dev.to/alixd/api-key-security-best-practices-for-2026-1n5d)
- [Stripe API Keys Documentation](https://docs.stripe.com/keys)
- [10 API Key Management Best Practices](https://www.serverion.com/uncategorized/10-api-key-management-best-practices/)

### Device Fingerprinting & Privacy
- [Device Fingerprinting Guide 2026](https://www.coronium.io/blog/browser-fingerprint-detection-guide)
- [W3C Fingerprinting Guidance](https://w3c.github.io/fingerprinting-guidance/)

### Database Patterns
- [Cascade Delete Best Practices](https://supabase.com/docs/guides/database/postgres/cascade-deletes)
- [Microsoft Entra Deletion Management](https://learn.microsoft.com/en-us/entra/architecture/recover-from-deletions)

---

## Conclusion

This research provides comprehensive, production-grade guidance for implementing the remaining Settings features. The recommendations are based on:

1. **Official Standards**: OWASP, NIST SP 800-63B-4, RFC 6238, GDPR Article 17
2. **Enterprise Patterns**: Auth0, Okta, Firebase, Stripe, GitHub, Microsoft
3. **2026 Regulations**: Updated privacy laws, NIST 2025 updates, modern security requirements

**Key Takeaways:**

- **Security First**: Rate limiting, hashing, scoped permissions are non-negotiable
- **Privacy Compliance**: GDPR requires 30-day deletion, IP anonymization, audit trails
- **User Experience**: Multi-step verification, grace periods, recovery flows prevent lockouts
- **Operational Excellence**: Event-driven architecture, caching, monitoring enable scale
- **Industry Standards**: Following Stripe/GitHub/Microsoft patterns ensures familiarity

**Next Steps**: Use this research to create detailed implementation plan for Phase 20.14.
