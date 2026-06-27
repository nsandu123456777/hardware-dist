# Integrations Page Redesign Research

**Researched:** 2026-01-20
**Domain:** Integration marketplace UI patterns and existing functionality audit
**Confidence:** HIGH

## Summary

This research documents a comprehensive audit of the current integrations functionality in Zorah CRM and proposes a redesign following the Supabase Wrappers pattern - a card grid marketplace approach with detail pages instead of in-page dialogs.

**Current State:** Three separate integration sections (Email, Calendar/Zoom, Channels) rendered as in-page components with dialogs for configuration.

**Target State:** Unified card grid marketplace with individual detail pages for each integration type, displaying connection status with "Installed" badges, and preserving ALL existing functionality.

**Primary recommendation:** Migrate to a card grid layout on `/settings/integrations` with detail pages at `/settings/integrations/:integrationId`, implementing a unified "shared" checkbox pattern across all integration types.

## Key Findings

### 1. Supabase Wrappers UI Pattern Analysis

**Pattern Characteristics (2025/2026):**
- **New Integrations Page**: In 2025, Supabase consolidated database-related integrations into a dedicated page at Database → Platform → Integrations
- **Card Grid Layout**: Integrations displayed as cards with logos/icons
- **Installed Indicators**: Visual badges showing which integrations are currently connected
- **Detail Navigation**: Click on a card navigates to a detail page (not a popup/dialog)
- **Inline Configuration**: Detail pages contain overview information + configuration forms directly on the page

**Key Insight:** The Wrappers pattern prioritizes discoverability (card grid marketplace) with dedicated detail pages for configuration, rather than modal dialogs.

**Sources:**
- [Foreign Data Wrappers | Supabase Docs](https://supabase.com/docs/guides/database/extensions/wrappers/overview)
- [Supabase Changelog](https://supabase.com/changelog?next=Y3Vyc29yOnYyOpK0MjAyNS0wMS0xM1QyMDo1OTowOFrOAHdWlQ%3D%3D&restPage=2)

### 2. Current Integration Catalog

**Complete Integration List:**

| ID | Name | Category | Provider | OAuth Type | Connection Fields |
|----|------|----------|----------|------------|-------------------|
| `gmail` | Gmail | Email | Google | Popup OAuth | isPersonal |
| `outlook` | Outlook | Email | Microsoft | Popup OAuth | isPersonal |
| `imap` | IMAP/SMTP | Email | Custom | Form | email, imapHost, imapPort, smtpHost, smtpPort, password, useTls, isPersonal |
| `google-calendar` | Google Calendar | Calendar | Google | Redirect OAuth | calendarId, syncEnabled, checkConflicts, createEvents |
| `zoom` | Zoom | Calendar | Zoom | Redirect OAuth | - |
| `sms` | SMS (Twilio) | Messaging | Twilio | API Credentials | phoneNumber, accountSid, authToken |
| `whatsapp` | WhatsApp | Messaging | Twilio | API Credentials | phoneNumber, accountSid, authToken |
| `telegram` | Telegram | Messaging | Telegram | API Credentials | botToken |
| `webchat` | Web Chat | Messaging | Chatwoot | Form | websiteUrl, welcomeTitle, welcomeTagline, primaryColor |
| `facebook` | Facebook Messenger | Social | Meta | API Credentials | pageAccessToken, pageId |
| `instagram` | Instagram DM | Social | Meta | API Credentials | pageAccessToken, pageId |

**Total Integrations:** 11

### 3. Functionality Audit by Component

#### 3.1 EmailIntegrations.tsx

**Location:** `frontend/src/components/settings/EmailIntegrations.tsx`

**Hooks Used:**
- `useEmailConnections()` - List all email connections
- `useDeleteEmailConnection()` - Delete a connection
- `useTestEmailConnection()` - Test connection validity
- `useSetDefaultEmailConnection()` - Mark as default
- `useSyncEmailConnection()` - Trigger email sync
- `startOAuthFlow()` - Initiate OAuth popup flow

**OAuth Flow Pattern:**
1. User clicks "Connect Gmail" or "Connect Outlook"
2. `startOAuthFlow(provider, { isPersonal })` called
3. Backend `/email/oauth/{provider}/authorize` endpoint called to get OAuth URL
4. Popup window opened to OAuth provider
5. Provider redirects to backend callback
6. Backend redirects to frontend with `?connected=gmail&success=true`
7. Component detects URL params and shows toast

**Key Features:**
- **Personal vs Shared**: Separate sections for personal email (1 max) and shared emails (unlimited)
- **Connection Cards**: Display email, provider icon, "Personal" badge, "Default" badge with star, "Inactive" warning
- **Actions per Connection**:
  - Test (Check icon) - Validates credentials
  - Sync (RefreshCw icon) - Syncs emails (supports async queued or immediate response)
  - Set Default (Star icon) - Only shown if not default
  - Delete (Trash2 icon) - Removes connection with confirmation dialog
- **OAuth Connect**: Gmail, Outlook (popup flow with `isPersonal` flag)
- **IMAP Form**: Custom server connection via `ImapConnectionForm` dialog

**Form Fields (IMAP):**
- Email address (required)
- Display name (optional)
- IMAP host/port
- SMTP host/port
- Password
- Use TLS (checkbox, default true)
- Auto-fill presets for common providers (Gmail, Outlook, Yahoo, iCloud)

**Status Indicators:**
- `isDefault` - Star badge + "Default" label
- `isPersonal` - "Personal" badge
- `!isActive` - Yellow "Inactive" badge with warning icon
- Last sync timestamp - "Just now", "5 min ago", "2 hours ago", "3 days ago"

**Error Handling:**
- OAuth callback error params (`?error=google_calendar_denied`)
- Test connection failures
- Sync failures
- Delete failures

**Loading States:**
- Skeleton cards while loading
- Individual button spinners during test/sync operations
- Mutation pending states

#### 3.2 CalendarZoomIntegrations.tsx

**Location:** `frontend/src/components/settings/CalendarZoomIntegrations.tsx`

**Hooks Used:**
- `useIntegrationsStatus()` - Get status of all integrations
- `useGoogleCalendars()` - List available calendars (lazy loaded)
- `useConnectGoogleCalendar()` - Initiate OAuth redirect
- `useConnectZoom()` - Initiate OAuth redirect
- `useDisconnectGoogleCalendar()` - Remove connection
- `useDisconnectZoom()` - Remove connection
- `useUpdateGoogleCalendarSettings()` - Update calendar settings

**OAuth Flow Pattern (Redirect):**
1. User clicks "Connect"
2. Backend `/integrations/calendar/google/init` called with returnUrl
3. Returns `{ authUrl }` with encrypted state
4. Frontend redirects to `authUrl`
5. Provider redirects to backend callback
6. Backend redirects to frontend with `?connected=google_calendar`
7. Component detects URL params and shows toast

**Key Features:**
- **Connection Cards**: Google Calendar and Zoom displayed side-by-side
- **Status Display**:
  - Connected: Green checkmark + email address
  - Error: Red warning icon + "Error" label
  - Disconnected: "Connect" button
- **Google Calendar Settings Dialog**:
  - Calendar selection dropdown (primary, other calendars)
  - "Check for conflicts" toggle
  - "Create calendar events" toggle
- **Actions**:
  - Connect (ExternalLink icon) - Starts OAuth redirect
  - Settings (Settings2 icon) - Opens settings dialog (Google Calendar only)
  - Disconnect (X icon) - Removes connection

**Settings Fields (Google Calendar):**
- `calendarId` - Selected calendar (default: "primary")
- `syncEnabled` - Enable sync (always true in UI, not shown)
- `checkConflicts` - Block conflicting time slots (toggle)
- `createEvents` - Add bookings to calendar (toggle)

**Status Indicators:**
- `status === 'error'` - Red warning badge
- Connected - Green checkmark + email
- Disconnected - "Connect" button

**Error Handling:**
- OAuth callback errors (`?error=google_calendar_denied`, `?error=zoom_failed`)
- Disconnect failures
- Settings update failures

#### 3.3 ChannelsSettings.tsx

**Location:** `frontend/src/components/settings/ChannelsSettings.tsx`

**Hooks Used:**
- `useChannels()` - List all connected channels
- `useDisconnectChannel()` - Remove a channel
- `useSyncChannels()` - Sync channels from Chatwoot

**Channel Types Supported:**
- SMS (Twilio)
- WhatsApp (Twilio)
- Web Chat (Chatwoot)
- Telegram (Bot)
- Facebook Messenger (Meta)
- Instagram DM (Meta)

**Key Features:**
- **Connected Channels Section**: Grid of cards showing active channels
- **Channel Cards**: Icon, name, identifier (phone/URL), status badge, copy button, delete button
- **Add Channel Section**: Grid of available channel types to connect
- **Sync Button**: Manual sync from Chatwoot backend
- **Channel-Specific Dialogs**:
  - `ConnectSmsDialog`
  - `ConnectWhatsappDialog`
  - `ConnectWebChatDialog`
  - `ConnectTelegramDialog`
  - `ConnectFacebookDialog`
  - `ConnectInstagramDialog`

**Status Indicators:**
- `active` - Green checkmark badge
- `inactive` - Yellow warning badge
- `error` - Red X badge

**Channel Actions:**
- Copy identifier - Copies phone number or URL to clipboard
- Delete - Removes channel with browser confirm dialog
- Sync - Fetches channels from Chatwoot

**Form Fields by Channel:**

**SMS/WhatsApp (Twilio):**
- Phone number (E.164 format validation: `+12025551234`)
- Twilio Account SID (format: `AC[32 hex chars]`)
- Auth Token (min 32 chars)

**Web Chat (Chatwoot):**
- Website URL
- Welcome title (optional)
- Welcome tagline (optional)
- Primary color (optional)
- Returns: `widgetScript` and `widgetToken` for embedding

**Telegram:**
- Bot Token

**Facebook/Instagram:**
- Page Access Token
- Page ID

**Error Handling:**
- Form validation errors (E.164, SID format, etc.)
- API connection failures
- Delete failures

### 4. Database Schema Analysis

**EmailConnection Model:**
```prisma
model EmailConnection {
  id             String                @id @default(uuid())
  tenantId       String                @map("tenant_id")
  userId         String?               @map("user_id")  // PERSONAL emails tied to user
  name           String
  emailAddress   String                @map("email_address")
  provider       EmailProvider         // gmail | outlook | imap
  accessToken    String?               @map("access_token")
  refreshToken   String?               @map("refresh_token")
  tokenExpiresAt DateTime?             @map("token_expires_at")
  imapHost       String?               @map("imap_host")
  imapPort       Int?                  @map("imap_port")
  smtpHost       String?               @map("smtp_host")
  smtpPort       Int?                  @map("smtp_port")
  username       String?
  password       String?
  useTls         Boolean               @default(true) @map("use_tls")
  status         EmailConnectionStatus @default(pending)
  lastSyncAt     DateTime?             @map("last_sync_at")
  lastError      String?               @map("last_error")
  errorCount     Int                   @default(0) @map("error_count")
  isDefault      Boolean               @default(false) @map("is_default")
  syncEnabled    Boolean               @default(true) @map("sync_enabled")
  syncFromDate   DateTime?             @map("sync_from_date")
  createdAt      DateTime              @default(now()) @map("created_at")
  updatedAt      DateTime              @updatedAt @map("updated_at")
  createdBy      String?               @map("created_by")
}
```

**Key Fields for Redesign:**
- `userId` - NULL for shared, set for personal
- `isDefault` - Only one per tenant can be default
- `provider` - gmail | outlook | imap
- `status` - pending | active | error
- `lastSyncAt` - For "last synced X ago" display

**Integration Credentials:**
- No dedicated `IntegrationCredential` table found
- Calendar/Zoom credentials stored in separate tables (not in schema excerpt)
- Channels stored in `ChatwootChannel` table (not in schema excerpt)

**isShared Pattern:**
- Email: Implemented via `userId` NULL/non-null
- Calendar/Zoom: No shared concept (always user-specific)
- Channels: Always tenant-level (implicitly shared)

### 5. API Endpoints Audit

**Email Endpoints:**
- `GET /email/connections` - List all connections
- `POST /email/connections/imap` - Create IMAP connection
- `DELETE /email/connections/:id` - Delete connection
- `PATCH /email/connections/:id` - Update connection
- `POST /email/connections/:id/test` - Test connection
- `POST /email/connections/:id/sync` - Sync emails
- `POST /email/oauth/:provider/authorize` - Get OAuth URL (popup flow)

**Calendar/Zoom Endpoints:**
- `GET /integrations/status` - All integration statuses
- `POST /integrations/calendar/google/init` - Start OAuth redirect
- `DELETE /integrations/calendar/google` - Disconnect
- `PATCH /integrations/calendar/google` - Update settings
- `GET /integrations/calendar/google/calendars` - List calendars
- `POST /integrations/zoom/init` - Start OAuth redirect
- `DELETE /integrations/zoom` - Disconnect

**Channels Endpoints:**
- `GET /channels` - List all channels
- `POST /channels/sms` - Connect SMS
- `POST /channels/whatsapp` - Connect WhatsApp
- `POST /channels/chat` - Connect web chat
- `POST /channels/telegram` - Connect Telegram
- `POST /channels/facebook` - Connect Facebook
- `POST /channels/instagram` - Connect Instagram
- `DELETE /channels/:id` - Disconnect channel
- `POST /channels/sync` - Sync from Chatwoot
- `GET /channels/:id/widget` - Get embed code (web chat)

### 6. OAuth Flow Patterns

**Two Distinct Patterns:**

#### Pattern 1: Popup Flow (Email OAuth)
**Used by:** Gmail, Outlook email connections

**Flow:**
1. Frontend calls authenticated endpoint: `POST /email/oauth/:provider/authorize`
2. Backend returns `{ authUrl, expiresIn }` with encrypted state
3. Frontend opens popup window to `authUrl`
4. User authenticates on provider's domain
5. Provider redirects to backend callback
6. Backend processes tokens, stores connection
7. Backend redirects to frontend with success/error params
8. Popup closes, parent window detects closure via polling
9. Parent triggers refetch and shows toast

**Advantages:**
- User stays on same page
- No navigation disruption
- Can connect multiple accounts without losing context

**Implementation:**
- `startOAuthFlow()` helper in `useEmailConnections.ts`
- Popup polling with 500ms interval
- 10-minute timeout matching state expiration
- Cross-origin detection (popup still on OAuth provider)

#### Pattern 2: Redirect Flow (Calendar/Zoom OAuth)
**Used by:** Google Calendar, Zoom

**Flow:**
1. Frontend calls authenticated endpoint: `POST /integrations/:service/init`
2. Backend returns `{ authUrl }` with encrypted state
3. Frontend does full-page redirect: `window.location.href = authUrl`
4. User authenticates on provider's domain
5. Provider redirects to backend callback
6. Backend processes tokens, stores connection
7. Backend redirects to frontend with success/error params
8. Component detects URL params via `useEffect`

**Advantages:**
- Simpler implementation (no popup management)
- Works in environments that block popups
- More reliable for complex OAuth flows

**Disadvantages:**
- User loses page context
- Must handle returnUrl to get back to original page

**Why Two Patterns?**
- Email uses popup to allow multiple account connections in quick succession
- Calendar/Zoom use redirect (possibly due to OAuth provider requirements or historical reasons)

**Recommendation:** Standardize on redirect flow for consistency, or make popup vs redirect configurable per integration type.

### 7. Shared vs Personal Pattern

**Current Implementation:**

**Email:**
- **Personal**: Tied to `userId`, displayed in separate "Personal Email" section, max 1 per user
- **Shared**: `userId = NULL`, displayed in "Shared Email Connections" section, unlimited
- **UI Distinction**: Separate sections, "Personal" badge, different CTAs

**Calendar/Zoom:**
- Always personal (tied to user's OAuth account)
- No shared concept
- **Gap:** No way for team to share a "general support" calendar or Zoom account

**Channels:**
- Always shared (tenant-level)
- No personal concept
- **Rationale:** Channels are for team communication, not individual use

**Redesign Consideration:**
- Unified "Make this shared" checkbox pattern across all integrations
- Email: Already supports via `userId`
- Calendar/Zoom: Would need schema changes to support shared accounts
- Channels: Already shared, checkbox would always be checked/disabled

### 8. Logo & Icon Sources

**Current Icons:**
All integrations currently use Lucide icons (generic):
- Email: `Mail` icon (red/blue color coding)
- Calendar: `Calendar` icon
- Video: `Video` icon
- SMS: `MessageSquare` icon
- WhatsApp: `Phone` icon
- Telegram: `Send` icon
- Facebook: `Facebook` icon
- Instagram: `Instagram` icon
- Web Chat: `MessageCircle` icon

**Real Logos Needed:**
For a professional marketplace UI, should use actual brand logos:
- **Gmail**: Google logo or Gmail "M" icon
- **Outlook**: Microsoft logo or Outlook icon
- **Google Calendar**: Google Calendar icon
- **Zoom**: Zoom logo
- **Twilio**: Twilio logo (for SMS/WhatsApp)
- **Telegram**: Telegram logo
- **Meta**: Meta logo (for Facebook/Instagram)
- **Chatwoot**: Chatwoot logo (for Web Chat)

**Logo Sources:**
- **Simple Icons**: NPM package `simple-icons` (6000+ brand SVGs)
- **React Icons**: NPM package `react-icons` (includes Simple Icons)
- **Official CDNs**: Some providers offer logo CDNs
- **Manual SVG**: Download from official brand kits

**Recommendation:** Use `react-icons/si` (Simple Icons) for brand logos, fallback to Lucide for generic icons.

### 9. Current Page Structure

**IntegrationsMarketplace.tsx:**
- **Location:** `frontend/src/pages/settings/IntegrationsMarketplace.tsx`
- **Route:** `/settings/integrations`
- **Current Layout:**
  - Search input in header
  - View filter tabs: All | Installed | Available
  - Category badge chips: All Categories | Email | Calendar & Video | Messaging | Social
  - Integration sections (conditionally rendered based on filters)
  - Each section renders full component (`<EmailIntegrations />`, etc.)

**Current Limitations:**
- All functionality in-page with dialogs
- No dedicated detail pages
- Search doesn't actually filter (no implementation)
- View filter doesn't actually filter (no implementation)
- Category filter only shows/hides sections (no card grid)

**Current Route Structure:**
- `/settings/integrations` - Marketplace page

**No Detail Pages:**
- No `/settings/integrations/:id` routes exist
- All configuration happens via dialogs

## Proposed Architecture

### 1. Route Structure

**Marketplace:**
- `/settings/integrations` - Card grid of all integrations

**Detail Pages:**
- `/settings/integrations/gmail` - Gmail detail & connection
- `/settings/integrations/outlook` - Outlook detail & connection
- `/settings/integrations/imap` - IMAP detail & connection
- `/settings/integrations/google-calendar` - Google Calendar detail & settings
- `/settings/integrations/zoom` - Zoom detail & connection
- `/settings/integrations/sms` - SMS detail & connection
- `/settings/integrations/whatsapp` - WhatsApp detail & connection
- `/settings/integrations/telegram` - Telegram detail & connection
- `/settings/integrations/webchat` - Web Chat detail & connection
- `/settings/integrations/facebook` - Facebook detail & connection
- `/settings/integrations/instagram` - Instagram detail & connection

### 2. Marketplace Page Components

**Layout:**
```
┌─────────────────────────────────────────────────────┐
│ Search: [_________________]  [View: All ▾]          │
├─────────────────────────────────────────────────────┤
│ [All] [Email] [Calendar] [Messaging] [Social]       │
├─────────────────────────────────────────────────────┤
│ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐       │
│ │ Gmail  │ │Outlook │ │  IMAP  │ │G.Cal   │       │
│ │  [✓]   │ │        │ │  [✓]   │ │  [✓]   │       │
│ └────────┘ └────────┘ └────────┘ └────────┘       │
│ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐       │
│ │  Zoom  │ │  SMS   │ │WhatsApp│ │Telegram│       │
│ │        │ │  [✓]   │ │  [✓]   │ │        │       │
│ └────────┘ └────────┘ └────────┘ └────────┘       │
└─────────────────────────────────────────────────────┘
```

**Card Component:**
```typescript
interface IntegrationCard {
  id: string
  name: string
  description: string
  logo: ReactNode // Real brand logo
  category: 'email' | 'calendar' | 'messaging' | 'social'
  installed: boolean // Computed from hooks
  connectionCount?: number // "2 connected" for multiple
}
```

**Filtering Logic:**
- **Search**: Filter by name/description
- **View Filter**:
  - All: Show all cards
  - Installed: Only cards with `installed: true`
  - Available: Only cards with `installed: false`
- **Category Filter**: Show only matching category

### 3. Detail Page Structure

**Common Layout:**
```
┌─────────────────────────────────────────────────────┐
│ ← Back to Integrations                              │
├─────────────────────────────────────────────────────┤
│ [Logo] Gmail                                         │
│        Connect your Gmail account for email          │
├─────────────────────────────────────────────────────┤
│ ## Overview                                          │
│ Description of integration...                        │
│                                                      │
│ ## Connected Accounts (2)                            │
│ ┌─────────────────────────────────────────────┐    │
│ │ user@gmail.com          [Test] [Sync] [...] │    │
│ │ ✓ Default  ✓ Personal  Last sync: 5 min ago │    │
│ └─────────────────────────────────────────────┘    │
│ ┌─────────────────────────────────────────────┐    │
│ │ support@company.com     [Test] [Sync] [...] │    │
│ │ Last sync: 2 hours ago                       │    │
│ └─────────────────────────────────────────────┘    │
│                                                      │
│ ## Add New Connection                                │
│ [Connect Gmail]                                      │
│ [ ] Make this shared (available to all team)        │
│                                                      │
│ OR                                                   │
│                                                      │
│ [Connect with IMAP/SMTP]                             │
└─────────────────────────────────────────────────────┘
```

**For OAuth Integrations (Gmail, Outlook, Google Calendar, Zoom):**
- Overview section
- List of connected accounts (if multiple supported)
- "Connect" button that starts OAuth flow
- "Make this shared" checkbox (where applicable)
- Settings section (for Calendar)

**For Form Integrations (IMAP, SMS, Channels):**
- Overview section
- List of connected instances
- Inline form for adding new connection
- Form validation and error display

### 4. Unified Data Model

**Integration Definition (Static):**
```typescript
interface IntegrationDefinition {
  id: string
  name: string
  description: string
  category: 'email' | 'calendar' | 'messaging' | 'social'
  logo: ReactNode
  badge?: 'official' | 'beta'
  authType: 'oauth-popup' | 'oauth-redirect' | 'form'
  supportsMultiple: boolean
  supportsShared: boolean
}
```

**Integration Status (Runtime):**
```typescript
interface IntegrationStatus {
  integrationId: string
  installed: boolean
  connections: Connection[]
}

interface Connection {
  id: string
  identifier: string // email, phone, URL
  isDefault?: boolean
  isPersonal?: boolean
  status: 'active' | 'error' | 'pending'
  lastSyncAt?: string
  metadata?: Record<string, any>
}
```

**Unified Hook Pattern:**
```typescript
function useIntegrationStatus(integrationId: string) {
  // Delegates to appropriate hook based on integration type
  // Returns normalized IntegrationStatus
}

function useConnectIntegration(integrationId: string) {
  // Delegates to appropriate connection method
  // Handles OAuth or form submission
}

function useDisconnectIntegration(integrationId: string, connectionId: string) {
  // Delegates to appropriate disconnect method
}
```

### 5. Shared Checkbox Implementation

**For Integrations That Support Shared:**
- Email (Gmail, Outlook, IMAP): Checkbox sets `userId` to NULL (shared) or current user ID (personal)
- Future Calendar/Zoom: Would need schema changes

**UI Pattern:**
```
[ ] Make this shared
    Make this connection available to all team members
```

**When Checked:**
- Connection visible to all users
- Can be used as default for team communications
- Requires appropriate permissions

**When Unchecked:**
- Connection only visible to user who connected it
- Only available when that user sends emails
- Personal calendar/Zoom for that user's bookings

### 6. Migration Strategy

**Phase 1: Create Detail Pages**
- Add routes for all 11 integration types
- Create detail page components
- Keep existing functionality in dialogs
- Add "View Details" links from cards

**Phase 2: Move Configuration to Detail Pages**
- Migrate OAuth buttons to detail pages
- Migrate forms from dialogs to inline on detail pages
- Update hooks to work with new routing

**Phase 3: Remove Old Marketplace Sections**
- Remove `<EmailIntegrations />` component from marketplace
- Remove `<CalendarZoomIntegrations />` component
- Remove `<ChannelsSettings />` component
- Keep components for reuse in detail pages

**Phase 4: Implement Real Logos**
- Install `react-icons/si` for Simple Icons
- Replace Lucide icons with brand logos
- Add fallback for missing logos

**Phase 5: Implement Filtering**
- Add search functionality
- Implement view filter logic
- Enhance category filtering

## Logo Implementation

### Recommended Package

**react-icons/si (Simple Icons):**
```bash
npm install react-icons
```

**Usage:**
```typescript
import { SiGmail, SiMicrosoftoutlook, SiGooglecalendar, SiZoom, SiTwilio, SiTelegram, SiMeta } from 'react-icons/si'
```

**Mapping:**
```typescript
const integrationLogos = {
  gmail: SiGmail,
  outlook: SiMicrosoftoutlook,
  'google-calendar': SiGooglecalendar,
  zoom: SiZoom,
  sms: SiTwilio,
  whatsapp: SiTwilio, // Same as SMS (both Twilio)
  telegram: SiTelegram,
  facebook: SiMeta,
  instagram: SiMeta,
  // Fallback to Lucide for IMAP, Web Chat
}
```

## Don't Hand-Roll

**Problems that look simple but have existing solutions:**

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Brand logos | Manual SVG downloads | `react-icons/si` | 6000+ logos, auto-updated, tree-shakable |
| OAuth state management | Custom crypto | Backend encrypted state pattern | Already implemented, secure, expiration handling |
| Integration definitions | Hardcoded components | Static registry + dynamic rendering | Scalable, consistent, easy to add new integrations |
| Connection status | Multiple separate hooks | Unified status hook with delegation | Single source of truth, easier to debug |

## Common Pitfalls

### Pitfall 1: Losing Existing Functionality During Migration
**What goes wrong:** Moving to detail pages accidentally drops features like "Set Default", "Test Connection", "Sync"
**Why it happens:** Components are refactored without comprehensive audit of all actions
**How to avoid:** Use this research document as checklist, test each action on detail pages
**Warning signs:** User reports missing buttons, features that worked before don't work now

### Pitfall 2: OAuth Flow Breakage
**What goes wrong:** Changing routes breaks OAuth callbacks because returnUrl is wrong
**Why it happens:** OAuth flows redirect to hardcoded URLs
**How to avoid:** Always pass dynamic `returnUrl` to OAuth init endpoints, test both popup and redirect flows
**Warning signs:** OAuth completes but user ends up on wrong page, or callback fails

### Pitfall 3: Mixing Popup and Redirect Flows Inconsistently
**What goes wrong:** Some integrations use popup, others redirect, confusing UX
**Why it happens:** Historical reasons, different implementations
**How to avoid:** Standardize on redirect flow for all new integrations, or make it explicit in UI ("Opens in new window")
**Warning signs:** User expects popup but page redirects, or vice versa

### Pitfall 4: Not Handling Multiple Connections per Type
**What goes wrong:** UI assumes one connection per integration type (e.g., only one Gmail)
**Why it happens:** Not planning for "2 Gmail accounts" or "3 IMAP servers"
**How to avoid:** Detail pages should list ALL connections for that type, not just one
**Warning signs:** Second connection replaces first, or UI only shows one when multiple exist

### Pitfall 5: Shared vs Personal Logic Errors
**What goes wrong:** Personal connections shown to wrong users, or shared connections not visible
**Why it happens:** Mixing `userId` NULL checks, filtering logic errors
**How to avoid:** Clear rules: `userId === currentUser` for personal, `userId === null` for shared
**Warning signs:** User can see other user's personal Gmail, or shared email not showing up

## Open Questions

### 1. Should Calendar/Zoom Support Shared Accounts?
**What we know:** Currently always personal (tied to user OAuth)
**What's unclear:** Is there value in a team-shared "support@company.com" Google Calendar or Zoom account?
**Recommendation:** Not required for MVP, evaluate based on user feedback

### 2. Standardize OAuth Flow (Popup vs Redirect)?
**What we know:** Email uses popup, Calendar/Zoom use redirect
**What's unclear:** Should we standardize on one pattern?
**Recommendation:** Keep current behavior for compatibility, consider future standardization

### 3. Logo Licensing for Brand Icons
**What we know:** Simple Icons provides logos, but we need to verify usage rights
**What's unclear:** Are we allowed to use brand logos without permission?
**Recommendation:** Use Simple Icons (MIT licensed), add attribution if required, or use generic icons for sensitive brands

### 4. Search Implementation Scope
**What we know:** Search input exists but doesn't function
**What's unclear:** Should search also filter by category, connection status, etc.?
**Recommendation:** Start with simple name/description matching, enhance later

### 5. Widget Embed Codes for Web Chat
**What we know:** Web Chat returns `widgetScript` and `widgetToken`
**What's unclear:** Should detail page display embed instructions inline?
**Recommendation:** Yes, add "Installation" section with copy-paste embed code

## Sources

### Primary (HIGH confidence)
- Email Integration Component: `frontend/src/components/settings/EmailIntegrations.tsx`
- Calendar/Zoom Component: `frontend/src/components/settings/CalendarZoomIntegrations.tsx`
- Channels Component: `frontend/src/components/settings/ChannelsSettings.tsx`
- Marketplace Page: `frontend/src/pages/settings/IntegrationsMarketplace.tsx`
- Email Hooks: `frontend/src/hooks/api/useEmailConnections.ts`
- Integrations Hooks: `frontend/src/hooks/api/useIntegrations.ts`
- Channels Hooks: `frontend/src/hooks/api/useChannels.ts`
- Integration Types: `frontend/src/types/integrations.ts`
- Channel Types: `frontend/src/types/channels.ts`
- Database Schema: `backend/prisma/schema.prisma` (EmailConnection model)

### Secondary (MEDIUM confidence)
- [Foreign Data Wrappers | Supabase Docs](https://supabase.com/docs/guides/database/extensions/wrappers/overview)
- [Supabase Changelog - 2025 Integrations Page Update](https://supabase.com/changelog?next=Y3Vyc29yOnYyOpK0MjAyNS0wMS0xM1QyMDo1OTowOFrOAHdWlQ%3D%3D&restPage=2)
- [Supabase GitHub - Wrappers Framework](https://github.com/supabase/wrappers)
- [Supabase Partners - Find an Integration](https://supabase.com/partners/integrations)

### Tertiary (LOW confidence)
- Supabase UI Library - Mentioned as inspiration for design patterns but no specific Wrappers UI documentation found
- Simple Icons package - Not verified in codebase but standard solution for brand logos

## Metadata

**Confidence breakdown:**
- Existing functionality audit: HIGH - Directly read all source code
- Database schema: HIGH - Directly read schema.prisma
- API endpoints: HIGH - Inferred from hooks, verified patterns
- Supabase Wrappers pattern: MEDIUM - Based on documentation and changelog, no UI screenshots
- Logo sources: MEDIUM - Standard practice but not yet implemented
- Shared pattern implementation: HIGH - Existing email pattern documented

**Research date:** 2026-01-20
**Valid until:** 2026-02-20 (30 days, stable codebase)
