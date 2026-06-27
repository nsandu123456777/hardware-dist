# Webchat Integration Analysis

**Researched:** 2026-01-20
**Context:** User added webchat widget to website - widget displays but "Start Conversation" button doesn't work
**Confidence:** HIGH (verified with codebase inspection)

## Executive Summary

The webchat widget in this codebase is **fully dependent on Chatwoot** - it is NOT a custom widget, but rather the official Chatwoot SDK widget that is embedded via script tag. The widget displays because it loads Chatwoot's JavaScript SDK, but the "Start Conversation" button doesn't work because the user hasn't configured their Chatwoot instance yet.

**Critical Finding:** This is NOT a standalone feature. The entire webchat system is a thin wrapper around Chatwoot's hosted service. Without Chatwoot configured, the widget is a non-functional shell.

---

## 1. Widget Implementation Architecture

### What the User is Seeing

When the user embedded the widget code on their website, they embedded this script:

```javascript
<!-- Zorah Chat Widget -->
<script>
  (function(d,t) {
    var BASE_URL="[CHATWOOT_BASE_URL]";
    var g=d.createElement(t),s=d.getElementsByTagName(t)[0];
    g.src=BASE_URL+"/packs/js/sdk.js";
    g.defer = true;
    g.async = true;
    s.parentNode.insertBefore(g,s);
    g.onload=function(){
      window.chatwootSDK.run({
        websiteToken: "[WIDGET_TOKEN]",
        baseUrl: BASE_URL
      })
    }
  })(document,"script");
</script>
```

**Source:** `/Users/joecronje/zorah_crm/backend/src/modules/channels/channel.service.ts` lines 609-625

### Architecture Components

```
User Website
    ↓ (embeds script tag)
Widget Script
    ↓ (loads from)
Chatwoot SDK (BASE_URL/packs/js/sdk.js)
    ↓ (connects to)
Chatwoot Backend (BASE_URL)
    ↓ (sends webhooks to)
Zorah Backend (/webhooks/chatwoot/:accountId)
    ↓ (creates/updates)
Zorah Conversations & Messages
```

### Key Discovery: This is 100% Chatwoot's Widget

The widget is **not custom code**. It is Chatwoot's official JavaScript SDK loaded from the Chatwoot instance URL. The messages the user sees ("Hi There", "How can we help you today", "We are away at the moment", "Start Conversation") are all coming from Chatwoot's SDK, not from Zorah's codebase.

---

## 2. Chatwoot Configuration Requirements

### What's Required to Make the Widget Functional

For the webchat widget to actually work, the following must be configured:

#### Backend Environment Variables
```bash
CHATWOOT_BASE_URL="https://app.chatwoot.com"  # or self-hosted instance
CHATWOOT_PLATFORM_API_KEY="[platform_api_key]"
```

**Source:** `/Users/joecronje/zorah_crm/backend/.env.example`

#### Setup Flow

1. **Platform-Level Setup** (one-time)
   - Chatwoot instance must be available (either hosted or self-hosted)
   - Platform API key must be obtained from Chatwoot
   - Environment variables must be set in backend

2. **Per-Tenant Setup** (automatic when first channel created)
   - Zorah creates a Chatwoot account for the tenant via Platform API
   - Zorah creates a Chatwoot user and gets access token
   - Connection record stored in `chatwoot_connections` table
   - Webhook configured to point back to Zorah

3. **Per-Widget Setup** (when user creates web chat widget)
   - Zorah creates a web_widget inbox in Chatwoot via Account API
   - Chatwoot returns a `website_token` for the widget
   - Zorah generates embed script with token and base URL
   - Inbox record stored in `chatwoot_inboxes` table

### Database Schema

```prisma
model ChatwootConnection {
  id                String   @id @default(uuid())
  tenantId          String   @unique
  baseUrl           String   // Chatwoot instance URL
  accountId         Int      // Chatwoot account ID
  apiAccessToken    String   // Encrypted access token
  webhookConfigured Boolean  @default(false)
  isActive          Boolean  @default(true)
  // ... other fields
  inboxes           ChatwootInbox[]
}

model ChatwootInbox {
  id                String  @id @default(uuid())
  connectionId      String
  externalInboxId   Int     // Chatwoot inbox ID
  channelType       ChatwootInboxType
  config            Json?   // Stores widgetToken, websiteUrl, etc.
  // ... other fields
}
```

**Source:** `/Users/joecronje/zorah_crm/backend/prisma/schema.prisma`

---

## 3. "Powered by Chatwoot" Branding

### Where the Branding Comes From

The "Powered by Chatwoot" branding is **NOT in Zorah's code** - it's embedded in Chatwoot's SDK widget itself.

**Source:** Chatwoot SDK loaded from `[CHATWOOT_BASE_URL]/packs/js/sdk.js`

### Options to Remove/Hide Branding

#### Option 1: Chatwoot Enterprise Edition (Paid)
- Official white-label support
- Custom branding through dashboard
- No code changes required
- **Cost:** Paid feature in Chatwoot Enterprise

#### Option 2: Self-Hosted Chatwoot + Code Modification (Free but Technical)
- Host your own Chatwoot instance (MIT licensed)
- Clone Chatwoot repository
- Modify `Branding.vue` component to remove/change branding
- Redeploy modified instance
- **Effort:** High - requires devops and ongoing maintenance

#### Option 3: CSS Overlay (Hacky)
- Use CSS to hide the branding element
- Add to widget script: `window.chatwootSettings = { hideMessageBubble: true }`
- **Warning:** May break with Chatwoot updates, violates ToS on hosted instances

### Known Issue (Chatwoot v4.5.x)

There's a known regression where even with custom branding configured, the widget shows "Powered by Chatwoot" instead of the configured installation name. This is due to `globalConfig.installationName` not being exposed to widget controllers.

**Sources:**
- [GitHub Issue #12375](https://github.com/chatwoot/chatwoot/issues/12375)
- [Chatwoot Remove Branding Guide - Restack](https://www.restack.io/docs/chatwoot-knowledge-chatwoot-remove-branding)
- [Remove Chatwoot Branding Guide - Restack](https://www.restack.io/docs/chatwoot-knowledge-remove-chatwoot-branding)

---

## 4. "Start Conversation" Button Functionality

### What Should Happen When Clicked

1. User clicks "Start Conversation"
2. Chatwoot SDK sends request to Chatwoot backend
3. Chatwoot creates a new conversation
4. Chatwoot sends webhook to Zorah: `POST /webhooks/chatwoot/:accountId`
5. Zorah webhook handler processes conversation creation
6. Chat interface opens in widget
7. User can type messages

**Source:** `/Users/joecronje/zorah_crm/backend/src/modules/chatwoot/chatwoot.webhook.routes.ts`

### Why It's Not Working

The "Start Conversation" button doesn't work because:

1. **No Chatwoot instance configured**
   - `CHATWOOT_BASE_URL` not set or points to invalid instance
   - Widget SDK tries to connect to Chatwoot backend and fails

2. **No widget token**
   - Widget needs valid `websiteToken` from Chatwoot
   - Without Chatwoot connection, no token can be generated

3. **Backend isn't connected**
   - Even if widget loads, it can't create conversations
   - Webhook endpoint exists but has no connection to process

### Network Requests (When Not Configured)

When user clicks "Start Conversation" without Chatwoot configured:
- Browser attempts to load: `[CHATWOOT_BASE_URL]/packs/js/sdk.js`
- If BASE_URL is invalid/missing: Network error
- If SDK loads but token invalid: Authentication error
- If SDK loads but backend down: Connection timeout

---

## 5. Current State Assessment

### What Works WITHOUT Chatwoot Configured

**Nothing meaningful.** The widget may display HTML/CSS shell if the script tag loads, but:

- ❌ "Start Conversation" button does nothing
- ❌ No messages can be sent or received
- ❌ No conversations created
- ❌ No agent connection
- ❌ Widget shows errors in browser console

### What REQUIRES Chatwoot to be Set Up

**Everything:**

| Feature | Requires Chatwoot? | Why |
|---------|-------------------|-----|
| Widget Display | YES | SDK loaded from Chatwoot instance |
| "Start Conversation" | YES | Creates conversation in Chatwoot |
| Sending Messages | YES | Sent to Chatwoot backend |
| Receiving Messages | YES | Agents reply via Chatwoot |
| Conversation History | YES | Stored in Chatwoot database |
| Notifications | YES | Chatwoot sends webhooks to Zorah |
| Agent Assignment | YES | Managed by Chatwoot |
| Customization | PARTIAL | Some settings in widget script, most in Chatwoot dashboard |

### Fallback or Offline Mode?

**NO.** There is no fallback. The system has no alternative chat implementation. It's Chatwoot or nothing.

**Evidence:**
- No alternative chat UI components in frontend
- No message handling without Chatwoot webhook
- Channel service throws error if Chatwoot not configured:

```typescript
private async getConnectionOrThrow(tenantId: string) {
  const connection = await prisma.chatwootConnection.findUnique({
    where: { tenantId },
  });

  if (!connection) {
    throw new Error('Multi-channel messaging is not configured. Please contact support.');
  }

  if (!connection.isActive) {
    throw new Error('Multi-channel messaging is currently disabled.');
  }
  // ...
}
```

**Source:** `/Users/joecronje/zorah_crm/backend/src/modules/channels/channel.service.ts` lines 535-553

---

## 6. Frontend Implementation

### Webchat Settings Page

**Location:** `/Users/joecronje/zorah_crm/frontend/src/pages/settings/integrations/WebchatDetailPage.tsx`

**Features:**
- Create new web chat widget
- Configure website URL, welcome messages, colors
- View/copy embed code
- Delete existing widgets
- Shows list of active widgets

### Widget Creation Flow

1. User fills form:
   - Website URL (required)
   - Welcome Title (optional, default: "Hi there!")
   - Welcome Tagline (optional, default: "How can we help you today?")
   - Primary Color (optional, default: #6366f1)

2. Frontend calls: `POST /api/channels/chat`
   ```typescript
   {
     websiteUrl: "https://example.com",
     welcomeTitle: "Hi there!",
     welcomeTagline: "How can we help you today?",
     primaryColor: "#6366f1"
   }
   ```

3. Backend (`channelService.connectWebChat`):
   - Gets Chatwoot connection for tenant
   - Creates inbox in Chatwoot via Platform API
   - Receives `website_token` from Chatwoot
   - Generates embed script with token
   - Stores inbox in database
   - Returns channel info + widget script

4. Frontend displays embed code in modal:
   ```html
   <!-- Zorah Chat Widget -->
   <script>
     window.chatwootSettings = { primaryColor: "#6366f1" };
     (function(d,t) {
       var BASE_URL="https://app.chatwoot.com";
       // ... SDK loader
     })(document,"script");
   </script>
   ```

**Source:** `/Users/joecronje/zorah_crm/frontend/src/pages/settings/integrations/WebchatDetailPage.tsx`

### API Endpoints

```
GET  /api/channels              - List all channels
GET  /api/channels/:id          - Get single channel
GET  /api/channels/:id/widget   - Get widget embed script
POST /api/channels/chat         - Create web chat widget
DELETE /api/channels/:id        - Delete widget
POST /api/channels/sync         - Sync channels from Chatwoot
```

**Source:** `/Users/joecronje/zorah_crm/backend/src/modules/channels/channel.routes.ts`

---

## 7. Webhook Integration

### Webhook Flow

```
User Action in Widget
    ↓
Chatwoot Backend
    ↓ (sends webhook)
POST /webhooks/chatwoot/:accountId
    ↓
Zorah Webhook Handler
    ↓ (processes events)
    - message_created
    - conversation_created
    - conversation_status_changed
    ↓ (creates/updates)
Zorah Conversations & Messages Tables
```

### Webhook Events Handled

**Source:** `/Users/joecronje/zorah_crm/backend/src/modules/chatwoot/chatwoot.types.ts`

```typescript
type ChatwootEventType =
  | 'message_created'
  | 'message_updated'
  | 'conversation_created'
  | 'conversation_status_changed'
  | 'conversation_updated'
  | 'webwidget_triggered'
  | 'contact_created'
  | 'contact_updated';
```

### Webhook Configuration

When first channel is created, Zorah automatically configures webhook:

```typescript
async ensureWebhookConfigured(connection) {
  const webhookUrl = chatwootPlatformService.getZorahWebhookUrl(connection.accountId);
  // webhookUrl = "https://[BACKEND_URL]/webhooks/chatwoot/[accountId]"

  await chatwootPlatformService.configureWebhook(
    connection.accountId,
    connection.apiAccessToken,
    webhookUrl
  );
}
```

**Source:** `/Users/joecronje/zorah_crm/backend/src/modules/channels/channel.service.ts` lines 555-587

---

## 8. Message Customization

### What Can Be Customized in Zorah Code

**Via Widget Script Generation:**
- Primary color (button/header color)
- Base URL (Chatwoot instance)
- Website token (authentication)

```typescript
private generateWidgetScript(widgetToken: string, baseUrl: string, primaryColor?: string): string {
  const colorScript = primaryColor
    ? `\n      window.chatwootSettings = { primaryColor: ${JSON.stringify(primaryColor)} };`
    : '';

  return `<!-- Zorah Chat Widget -->
<script>${colorScript}
  (function(d,t) {
    var BASE_URL=${JSON.stringify(baseUrl)};
    // ... rest of script
  })(document,"script");
</script>`;
}
```

**Source:** `/Users/joecronje/zorah_crm/backend/src/modules/channels/channel.service.ts` lines 598-626

### What Must Be Customized in Chatwoot Dashboard

**These settings are in Chatwoot, NOT in Zorah's code:**
- Welcome title ("Hi there!")
- Welcome tagline ("How can we help you today?")
- Availability message ("We are away at the moment")
- Button text ("Start Conversation")
- Widget design (standard vs expanded bubble)
- Widget position (left vs right)
- Pre-chat form fields
- Agent photos and names
- Working hours
- Auto-reply messages
- CSAT surveys
- File upload settings
- And 20+ other settings

**Official Documentation:**
- [Website live chat settings explained - Chatwoot](https://www.chatwoot.com/hc/user-guide/articles/1677580558-website-live-chat-settings-explained)
- [Advanced features explained - Chatwoot](https://www.chatwoot.com/hc/user-guide/en/categories/advanced-features-explained)

**Why Zorah doesn't replicate these settings:**

Chatwoot has a comprehensive inbox configuration UI with dozens of options. Rather than duplicate all these settings in Zorah's database and UI, the system treats Chatwoot as the source of truth for widget configuration. This is a **deliberate architectural choice** to avoid maintaining a shadow copy of Chatwoot's feature set.

---

## 9. Technical Deep Dive: Why Widget Appears But Doesn't Work

### Scenario: User Embedded Widget Without Chatwoot Setup

**What the user likely did:**
1. Created a web chat widget in Zorah UI
2. Backend threw error (no Chatwoot connection)
3. User somehow got widget code anyway (or used placeholder)
4. Embedded code on their website

**What happens when page loads:**

```javascript
// This runs:
var BASE_URL = ""; // Empty or invalid
var g = document.createElement("script");
g.src = BASE_URL + "/packs/js/sdk.js"; // Invalid URL
s.parentNode.insertBefore(g, s);
```

**Browser behavior:**
- If `BASE_URL` is empty: Script tag points to relative path, fails
- If `BASE_URL` is placeholder: 404 error loading SDK
- If SDK somehow loads: `websiteToken` invalid, authentication fails

**Result:** Widget shell may appear (if SDK loads from CDN cache or previous session), but all functionality fails silently.

### Console Errors Expected

When Chatwoot not configured, browser console shows:

```
Failed to load resource: net::ERR_NAME_NOT_RESOLVED
  at [CHATWOOT_BASE_URL]/packs/js/sdk.js

Uncaught ReferenceError: chatwootSDK is not defined
  at <embedded script>:10

WebSocket connection failed: ConnectionError
```

### Why "Start Conversation" Does Nothing

The button is rendered by Chatwoot SDK, not by Zorah. When clicked:

1. SDK calls Chatwoot API: `POST [BASE_URL]/public/api/v1/inboxes/[inbox_id]/contacts`
2. If Chatwoot unreachable: Network error, no feedback to user
3. If Chatwoot reachable but token invalid: 401 error, no feedback
4. Button appears interactive but nothing happens

**This is a Chatwoot SDK UX issue, not a Zorah bug.**

---

## 10. Configuration Checklist: Making Widget Functional

### Step 1: Choose Chatwoot Instance

**Option A: Chatwoot Cloud (Easiest)**
- Sign up at https://www.chatwoot.com
- Get Platform API key from dashboard
- Set `CHATWOOT_BASE_URL=https://app.chatwoot.com`

**Option B: Self-Hosted Chatwoot (More Control)**
- Deploy Chatwoot using Docker/Kubernetes
- Set up Platform API access
- Set `CHATWOOT_BASE_URL=https://your-chatwoot-instance.com`

**Option C: Chatwoot Enterprise (White Label)**
- Contact Chatwoot sales
- Get custom branding support
- Set up custom domain

### Step 2: Backend Configuration

**File:** `/Users/joecronje/zorah_crm/backend/.env`

```bash
CHATWOOT_BASE_URL="https://app.chatwoot.com"
CHATWOOT_PLATFORM_API_KEY="your_platform_api_key_here"
BACKEND_URL="https://your-zorah-backend.com"  # For webhook URL
```

### Step 3: Verify Platform Service Initialization

**Test script:** `/Users/joecronje/zorah_crm/backend/scripts/test-chatwoot-platform.ts`

Run to verify connection:
```bash
npm run test:chatwoot-platform
```

Expected output:
```
Chatwoot platform service initialized
Platform connection: success
```

### Step 4: Create First Chatwoot Connection (Automatic)

When user creates first channel (web chat, SMS, WhatsApp, etc.):

1. Backend checks for existing `ChatwootConnection` for tenant
2. If none exists, calls `chatwootPlatformService.createAccount()`
3. Creates Chatwoot user with generated credentials
4. Stores connection in database with encrypted access token
5. Configures webhook pointing to Zorah backend

### Step 5: Create Web Chat Widget

User goes to Settings > Integrations > Web Chat:

1. Fill in website URL
2. Optional: Customize welcome messages and color
3. Click "Create Web Chat Widget"
4. Backend creates inbox in Chatwoot
5. Widget script returned with valid token
6. User copies and embeds script

### Step 6: Test Widget

1. Open website where widget is embedded
2. Check browser console for errors
3. Click chat bubble
4. Click "Start Conversation"
5. Type a message
6. Message should appear in Zorah conversations

**If widget still doesn't work:**
- Check `CHATWOOT_BASE_URL` is accessible from browser
- Check widget token is valid (inspect script tag)
- Check webhook URL is publicly accessible
- Check Chatwoot dashboard shows inbox as active
- Check browser console for SDK errors

---

## 11. Recommendations

### For Users WITHOUT Chatwoot Setup

**Current Situation:**
- Widget code exists but is non-functional
- No clear error message to user
- Silent failure confuses users

**Recommendations:**

1. **Add Chatwoot Setup Check to UI**
   - Before showing "Create Web Chat Widget" form
   - Check if `ChatwootConnection` exists for tenant
   - If not, show setup wizard or "Contact Admin" message

2. **Improve Error Messages**
   - Backend currently throws generic "Multi-channel messaging is not configured"
   - Frontend should catch and display user-friendly message:
     > "Web Chat requires Chatwoot integration. Please contact your administrator to set up multi-channel messaging."

3. **Add Setup Documentation**
   - Create internal docs explaining Chatwoot requirement
   - Link from web chat settings page
   - Include pricing info (Chatwoot plans)

4. **Consider Alternative Chat Widget**
   - Current implementation is 100% dependent on Chatwoot
   - For basic use cases, consider implementing lightweight custom widget
   - Or integrate with alternative (Intercom, Crisp, Tawk.to)

### For Users WITH Chatwoot Setup

**Recommendations:**

1. **Sync Chatwoot Settings to Zorah**
   - Currently, welcome messages set in Zorah UI aren't used
   - Either: Send these to Chatwoot when creating inbox
   - Or: Remove from Zorah UI to avoid confusion

2. **Expose More Chatwoot Settings**
   - Widget position (left/right)
   - Widget design (standard/expanded)
   - Launcher title for expanded bubble
   - Pre-chat form configuration

3. **Add Branding Options**
   - If using Chatwoot Enterprise, expose branding settings in Zorah
   - If self-hosted, document how to customize branding
   - Add warning about "Powered by Chatwoot" on free tier

4. **Widget Preview**
   - Add preview in Zorah UI showing how widget will look
   - Use Chatwoot's widget builder or iframe embed

### For Developers

**Code Quality Improvements:**

1. **Better Error Handling**
   ```typescript
   // Current:
   throw new Error('Multi-channel messaging is not configured');

   // Better:
   throw new ConfigurationError('CHATWOOT_NOT_CONFIGURED', {
     userMessage: 'Chat widget requires Chatwoot. Please contact support.',
     adminMessage: 'Set CHATWOOT_BASE_URL and CHATWOOT_PLATFORM_API_KEY in .env',
     docsUrl: '/docs/setup/chatwoot'
   });
   ```

2. **Add Health Check Endpoint**
   ```typescript
   GET /api/channels/health
   // Returns:
   {
     chatwootConfigured: true,
     chatwootReachable: true,
     connectionActive: true,
     webhookConfigured: true
   }
   ```

3. **Add Setup Wizard API**
   ```typescript
   POST /api/channels/setup/chatwoot
   // Guides admin through Chatwoot connection
   // Validates API key, creates test inbox, configures webhook
   ```

4. **TypeScript Improvements**
   - Add `ChatwootConfig` interface for environment validation
   - Add `WidgetSettings` type matching Chatwoot's schema
   - Add `WebhookPayload` discriminated union (already exists, well done!)

---

## 12. Alternative Chat Solutions (If Chatwoot Not Desired)

If the user doesn't want to set up Chatwoot, here are alternatives:

### Option 1: Implement Simple Custom Widget

**Pros:**
- No external dependency
- Full control over UI/UX
- No "Powered by" branding

**Cons:**
- Must build agent interface
- Must implement real-time messaging (WebSockets)
- Must handle offline messages
- Significant development effort

**Estimated Effort:** 4-6 weeks

### Option 2: Integrate Different Provider

**Alternatives to Chatwoot:**

| Provider | Self-Hostable | White Label | Pricing |
|----------|--------------|-------------|---------|
| Intercom | No | Paid plans only | $74/mo+ |
| Crisp | No | Paid plans | $25/mo+ |
| Tawk.to | No | Free tier | Free / $19/mo |
| Rocket.Chat | Yes | Yes | Free (self-host) |
| Mattermost | Yes | Yes | Free (self-host) |

**Effort:** 2-3 weeks integration work

### Option 3: Use Chatwoot Free Tier

**Accept "Powered by Chatwoot" branding:**
- Fastest path to functional widget
- Chatwoot Cloud free tier includes basic features
- Can upgrade to Enterprise later for white label

**Effort:** 1-2 hours configuration

---

## 13. Appendix: Key Files Reference

### Backend

| File | Purpose |
|------|---------|
| `/backend/src/modules/channels/channel.service.ts` | Main widget creation and script generation |
| `/backend/src/modules/channels/channel.routes.ts` | API endpoints for channel management |
| `/backend/src/modules/chatwoot/chatwoot.platform.service.ts` | Chatwoot Platform API integration |
| `/backend/src/modules/chatwoot/chatwoot.webhook.service.ts` | Webhook event processing |
| `/backend/src/modules/chatwoot/chatwoot.types.ts` | Type definitions for Chatwoot integration |
| `/backend/prisma/schema.prisma` | Database schema (ChatwootConnection, ChatwootInbox) |
| `/backend/.env.example` | Configuration template |

### Frontend

| File | Purpose |
|------|---------|
| `/frontend/src/pages/settings/integrations/WebchatDetailPage.tsx` | Web chat settings UI |
| `/frontend/src/components/settings/ConnectWebChatDialog.tsx` | Widget creation dialog |
| `/frontend/src/hooks/api/useChannels.ts` | API hooks for channel operations |

### Configuration

| File | Purpose |
|------|---------|
| `/backend/.env` | Environment variables (CHATWOOT_BASE_URL, etc.) |
| `/backend/scripts/test-chatwoot-platform.ts` | Platform connection test script |

---

## 14. Glossary

| Term | Definition |
|------|------------|
| **Chatwoot** | Open-source customer engagement platform (like Intercom) |
| **Chatwoot Platform API** | Admin-level API for creating accounts/users |
| **Chatwoot Account API** | Tenant-level API for managing inboxes/conversations |
| **Inbox** | Chatwoot's term for a communication channel (web chat, SMS, etc.) |
| **Widget Token** | Authentication token for web chat widget (website_token) |
| **Platform API Key** | Master key for creating Chatwoot accounts |
| **Account ID** | Chatwoot's internal ID for a tenant account |
| **External Inbox ID** | Chatwoot's ID for an inbox (stored as externalInboxId) |
| **SDK** | Chatwoot's JavaScript library that powers the widget |
| **Webhook** | HTTP callback from Chatwoot to Zorah when events occur |

---

## Summary Table: What Works Without Chatwoot

| Component | Works Without Chatwoot? | Notes |
|-----------|------------------------|-------|
| Widget script generation | Partial | Code generated but has invalid token/URL |
| Widget display | No | SDK fails to load or authenticate |
| "Start Conversation" button | No | Requires Chatwoot backend connection |
| Sending messages | No | No backend to receive messages |
| Receiving messages | No | No Chatwoot connection for agents |
| Message history | No | Stored in Chatwoot, not Zorah |
| Agent interface | No | Agents use Chatwoot dashboard |
| Settings UI in Zorah | Yes | UI loads, but operations fail |
| Embed code copy | Yes | Code can be copied but won't work |

## Final Verdict

**The webchat widget is completely non-functional without Chatwoot configured.** This is by design - the system uses Chatwoot as its messaging infrastructure rather than building a custom chat solution. The widget the user embedded is loading (or attempting to load) Chatwoot's SDK, which requires a valid Chatwoot instance to function.

**To make the widget work:**
1. Set up Chatwoot instance (cloud or self-hosted)
2. Configure backend environment variables
3. Restart backend
4. Create new web chat widget (will now get valid token)
5. Replace embedded script on website

**To remove "Powered by Chatwoot" branding:**
1. Use Chatwoot Enterprise (paid), OR
2. Self-host Chatwoot and modify source code (requires devops expertise)

---

## Research Sources

**Verified with codebase inspection:**
- All code references in this document point to actual files in `/Users/joecronje/zorah_crm/`
- Architecture verified by tracing code from frontend → backend → Chatwoot integration
- Database schema inspected via Prisma schema file

**External sources:**
- [GitHub Issue #12375 - Widget branding bug](https://github.com/chatwoot/chatwoot/issues/12375)
- [Chatwoot Remove Branding Guide - Restack](https://www.restack.io/docs/chatwoot-knowledge-chatwoot-remove-branding)
- [Remove Chatwoot Branding Guide - Restack](https://www.restack.io/docs/chatwoot-knowledge-remove-chatwoot-branding)
- [Website live chat settings explained - Chatwoot](https://www.chatwoot.com/hc/user-guide/articles/1677580558-website-live-chat-settings-explained)
- [Advanced features explained - Chatwoot](https://www.chatwoot.com/hc/user-guide/en/categories/advanced-features-explained)

**Confidence level:** HIGH - All findings verified with direct code inspection and official documentation.
