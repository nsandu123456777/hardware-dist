# Settings Section - Comprehensive Functionality Audit

**Audit Date:** 2026-01-19
**Purpose:** Document ALL functional components in Settings to ensure ZERO functionality loss during Phase 19 redesign
**Status:** COMPLETE

---

## 1. Profile Settings

### ProfileSettings Component
**File:** `frontend/src/components/settings/ProfileSettings.tsx`

**State Management:**
- Uses Zustand `useAuthStore()` for user state
- Local form state for profile (firstName, lastName) and password changes
- Password visibility toggles (3 separate states for current, new, confirm)

**Hooks Used:**
- `useAuthStore()` - updateProfile, changePassword, user
- Local useState for form state and loading indicators

**API Endpoints:**
| Method | Endpoint | Purpose | Mutation |
|--------|----------|---------|----------|
| PATCH | `/auth/profile` | Update user name | useAuthStore.updateProfile |
| POST | `/auth/password/change` | Change password | useAuthStore.changePassword |
| POST | `/auth/avatar/upload-url` | Get presigned upload URL | useAvatarUpload.uploadAvatar |
| PUT | `[GCS presigned URL]` | Upload avatar to cloud storage | Direct fetch |
| DELETE | `/auth/avatar` | Delete avatar | useAvatarUpload.deleteAvatar |

**Backend Services:**
- AuthController.updateProfile() - updates users table
- AuthController.changePassword() - validates current password, updates hash
- AuthController.getAvatarUploadUrl() - generates GCS presigned URL
- AuthController.deleteAvatar() - removes avatar from GCS and users table

**Database Tables:**
- `users` - firstName, lastName, avatar columns

**Mutations/Side Effects:**
- Toast notifications for success/error
- Profile changes update auth store immediately
- Password form clears and resets visibility on success
- Avatar changes trigger re-render via auth store update

**Critical Functionality:**
1. ✅ Profile name editing (firstName, lastName)
2. ✅ Email display (read-only with explanation)
3. ✅ Password change with validation
4. ✅ Current password verification
5. ✅ Password length validation (min 8 chars)
6. ✅ Password confirmation matching
7. ✅ Inline error display for password errors
8. ✅ Password visibility toggles
9. ✅ Avatar upload with crop dialog
10. ✅ Avatar preview with initials fallback
11. ✅ Disable save when no changes

---

### AvatarCropDialog Component
**File:** `frontend/src/components/settings/AvatarCropDialog.tsx`

**Dependencies:**
- `react-image-crop` library for cropping
- Canvas API for crop processing
- `useAvatarUpload()` hook

**Hooks Used:**
- `useAvatarUpload()` - uploadAvatar, deleteAvatar, isUploading, isDeleting, progress

**API Flow:**
1. GET presigned upload URL from backend
2. PUT image directly to GCS
3. PATCH user profile with public URL

**Mutations/Side Effects:**
- File selection with type/size validation (JPEG/PNG/WebP/GIF, max 5MB)
- Real-time crop preview with circular mask
- Zoom slider (1x - 3x)
- Progress bar during upload (0% → 25% → 75% → 100%)
- Cleanup: revoke object URLs on unmount

**Critical Functionality:**
1. ✅ File picker with validation
2. ✅ Image preview with crop area
3. ✅ Circular crop mask (aspect 1:1)
4. ✅ Zoom control (1x - 3x)
5. ✅ Canvas-based crop processing (256x256 output)
6. ✅ Three-step upload (URL → GCS → Profile update)
7. ✅ Upload progress indicator
8. ✅ Change image after selection
9. ✅ Delete existing avatar
10. ✅ Cancel and cleanup

---

## 2. Notification Settings

### NotificationSettings Component
**File:** `frontend/src/components/settings/NotificationSettings.tsx`

**Current Implementation:**
- Static toggles (no backend persistence yet)
- Uses `notificationSettings` array from types

**Database Tables:**
- ⚠️ NOT CONNECTED - Static data only

**Critical Functionality:**
1. ⚠️ Toggle switches (UI only, no API)
2. ⚠️ Static notification preferences list

**MIGRATION NOTE:** This is currently UI-only. During redesign, maintain the same static behavior unless backend is implemented.

---

## 3. Appearance Settings

### Settings.tsx (Inline - Appearance Section)
**File:** `frontend/src/pages/Settings.tsx` (lines 148-286)

**Hooks Used:**
- `useTheme()` - theme, setTheme, resetToSystemDefaults, isOwner, isResetting
- `useAccentColor()` - accentColor, setAccentColor, isLoading, isSaving, presets

**API Endpoints:**
| Method | Endpoint | Purpose | Hook |
|--------|----------|---------|------|
| PATCH | `/auth/preferences` | Update theme preference | useTheme → updatePreferences |
| PATCH | `/tenants/current` | Update accent color in branding | useAccentColor → updateTenant |

**Backend Services:**
- AuthController.updatePreferences() - updates users.preferences JSONB
- TenantController.updateTenant() - updates tenants.branding JSONB

**Database Tables:**
- `users` - preferences.theme (light/dark/system)
- `tenants` - branding.primaryColor (hex color)

**State Management:**
- Theme stored in users.preferences (user-level)
- Accent color stored in tenants.branding (workspace-level)
- DOM updates via `applyTheme()` and `applyAccentToDOM()` utilities

**Mutations/Side Effects:**
- Theme change → local storage + database + DOM class
- Accent change → optimistic DOM update, revert on error
- System reset → theme to 'system' + accent to default (owner only)
- Toast notifications for accent color changes

**Critical Functionality:**
1. ✅ Theme selection (Light/Dark/System)
2. ✅ System theme follows OS preference
3. ✅ Accent color presets (10 colors)
4. ✅ Custom color picker
5. ✅ Real-time preview (selected indicator)
6. ✅ Owner-only restriction for accent color
7. ✅ System reset button (theme + accent)
8. ✅ Loading states during save
9. ✅ Lock icon for non-owners
10. ✅ Optimistic UI updates

---

## 4. Organization/Tenant Settings

### TenantSettings Component
**File:** `frontend/src/components/settings/TenantSettings.tsx`

**Hooks Used:**
- `useTenant()` - GET /tenants/current
- `useUpdateTenant()` - PATCH /tenants/current

**API Endpoints:**
| Method | Endpoint | Purpose | Hook |
|--------|----------|---------|------|
| GET | `/tenants/current` | Fetch tenant details | useTenant |
| PATCH | `/tenants/current` | Update tenant | useUpdateTenant |

**Backend Services:**
- TenantController.getCurrentTenant() - fetches tenant with branding
- TenantController.updateTenant() - validates and updates tenant

**Database Tables:**
- `tenants` - name, companyName, website, industry, companySize, physicalAddress, privacyPolicyUrl, branding, customDomain

**Mutations/Side Effects:**
- Form initializes from tenant data on load
- Change detection (hasChanges state)
- Only sends changed fields to API
- Toast notifications for success/error
- Query cache invalidation on success

**Critical Functionality:**
1. ✅ Organization name (required)
2. ✅ Legal company name (for email compliance)
3. ✅ Website URL
4. ✅ Industry dropdown (11 options)
5. ✅ Company size dropdown (6 ranges)
6. ✅ Physical address (CAN-SPAM compliance)
7. ✅ Privacy policy URL (unsubscribe pages)
8. ✅ Change detection (disable save when unchanged)
9. ✅ Validation (required fields)
10. ✅ White-label section (Logo/Custom domain - disabled/future)

---

## 5. Team Settings

### TeamSettings Component
**File:** `frontend/src/components/settings/TeamSettings.tsx`

**Hooks Used:**
- `useTeamMembers()` - GET /tenants/current/members
- `useInviteMember()` - POST /tenants/current/invite
- `useUpdateMemberRole()` - PATCH /tenants/current/members/:id
- `useRemoveMember()` - DELETE /tenants/current/members/:id
- `useAuthStore()` - current user identification

**API Endpoints:**
| Method | Endpoint | Purpose | Hook |
|--------|----------|---------|------|
| GET | `/tenants/current/members` | List team members + roles | useTeamMembers |
| POST | `/tenants/current/invite` | Invite new member | useInviteMember |
| PATCH | `/tenants/current/members/:id` | Update member role | useUpdateMemberRole |
| DELETE | `/tenants/current/members/:id` | Remove member | useRemoveMember |

**Backend Services:**
- TenantController.getMembers() - fetches tenantUsers with user + role
- TenantController.inviteUser() - creates user + tenantUser, sends invite email
- TenantController.updateMember() - updates tenantUser.roleId
- TenantController.removeMember() - soft deletes tenantUser

**Database Tables:**
- `tenantUsers` - tenantId, userId, roleId, isOwner
- `users` - email, firstName, lastName, avatar
- `roles` - id, name, description

**Permissions:**
- Only Owner/Admin can invite/remove/change roles
- Cannot modify self or owner accounts
- Role dropdown excludes "Owner" role

**Mutations/Side Effects:**
- Member list with avatars, roles, badges
- Invite dialog with full form validation
- Role change via dropdown menu
- Remove confirmation dialog
- Toast notifications for all actions
- Query cache invalidation

**Critical Functionality:**
1. ✅ List team members with avatars
2. ✅ Show role badges (Owner/Admin/etc)
3. ✅ Invite new member (email + name + role)
4. ✅ Permission checks (isOwnerOrAdmin)
5. ✅ Change member role (dropdown)
6. ✅ Remove member (confirmation dialog)
7. ✅ "You" indicator for current user
8. ✅ Disable actions for self and owner
9. ✅ Available roles list from API
10. ✅ Form validation (all fields required)

---

## 6. Email Integrations

### EmailIntegrations Component
**File:** `frontend/src/components/settings/EmailIntegrations.tsx`

**Hooks Used:**
- `useEmailConnections()` - GET /email/connections
- `useDeleteEmailConnection()` - DELETE /email/connections/:id
- `useTestEmailConnection()` - POST /email/connections/:id/test
- `useSetDefaultEmailConnection()` - PATCH /email/connections/:id (isDefault: true)
- `useSyncEmailConnection()` - POST /email/connections/:id/sync
- `startOAuthFlow()` - Gmail/Outlook OAuth popup flow

**API Endpoints:**
| Method | Endpoint | Purpose | Hook |
|--------|----------|---------|------|
| GET | `/email/connections` | List all connections | useEmailConnections |
| POST | `/email/oauth/{provider}/authorize` | Get OAuth URL | startOAuthFlow |
| POST | `/email/connections/imap` | Create IMAP connection | useCreateImapConnection |
| DELETE | `/email/connections/:id` | Delete connection | useDeleteEmailConnection |
| POST | `/email/connections/:id/test` | Test connection | useTestEmailConnection |
| PATCH | `/email/connections/:id` | Update connection | useSetDefaultEmailConnection |
| POST | `/email/connections/:id/sync` | Sync emails | useSyncEmailConnection |

**Backend Services:**
- EmailController.listConnections() - fetches emailConnections
- EmailController.createImapConnection() - validates credentials, creates connection
- EmailController.getOAuthUrl() - generates OAuth state, returns authUrl
- EmailController.oauthCallback() - exchanges code for tokens, creates connection
- EmailController.deleteConnection() - soft deletes emailConnection
- EmailController.testConnection() - attempts IMAP/SMTP connection
- EmailController.syncConnection() - queues sync job or runs immediate sync

**Database Tables:**
- `emailConnections` - provider, email, displayName, isDefault, isActive, isPersonal, credentials (encrypted), lastSyncAt

**OAuth Flows:**
- **Gmail:** OAuth 2.0 popup → Google consent → backend callback → redirect to settings
- **Outlook:** OAuth 2.0 popup → Microsoft consent → backend callback → redirect to settings
- State encryption with user/tenant info for security

**Mutations/Side Effects:**
- Separate sections for Personal vs Shared connections
- OAuth success/error handling via URL params
- Connection cards with status badges
- Test/Sync/SetDefault/Delete actions per connection
- Loading states per connection (testingId, syncingId)
- Sync can be queued (async) or immediate (sync response)
- Toast notifications for all actions

**Critical Functionality:**
1. ✅ Personal email section (one connection)
2. ✅ Shared email section (multiple connections)
3. ✅ Gmail OAuth connection (popup flow)
4. ✅ Outlook OAuth connection (popup flow)
5. ✅ IMAP/SMTP manual connection (dialog)
6. ✅ Connection status badges (Personal/Default/Inactive)
7. ✅ Test connection
8. ✅ Sync emails (with progress indicator)
9. ✅ Set as default
10. ✅ Delete connection (confirmation)
11. ✅ Last sync timestamp display
12. ✅ OAuth callback handling

---

### ImapConnectionForm Component
**File:** `frontend/src/components/settings/ImapConnectionForm.tsx`

**Hooks Used:**
- `useCreateImapConnection()` - POST /email/connections/imap
- `useForm()` from react-hook-form with Zod validation

**API Endpoints:**
| Method | Endpoint | Purpose | Hook |
|--------|----------|---------|------|
| POST | `/email/connections/imap` | Create IMAP connection | useCreateImapConnection |

**Backend Services:**
- EmailController.createImapConnection() - validates credentials, encrypts password, creates connection

**Validation:**
- Email format (Zod)
- Required fields: email, imapHost, smtpHost, password
- Port validation (1-65535)
- Default ports: IMAP 993, SMTP 587

**Auto-fill Presets:**
- Gmail, Outlook, Hotmail, Yahoo, iCloud server configurations

**Critical Functionality:**
1. ✅ Email address field (triggers preset)
2. ✅ Display name (optional)
3. ✅ IMAP server + port
4. ✅ SMTP server + port
5. ✅ Password with visibility toggle
6. ✅ TLS/SSL checkbox (default: true)
7. ✅ Auto-fill from common providers
8. ✅ Form validation with inline errors
9. ✅ isPersonal flag support
10. ✅ Success callback after creation

---

## 7. Calendar & Zoom Integrations

### CalendarZoomIntegrations Component
**File:** `frontend/src/components/settings/CalendarZoomIntegrations.tsx`

**Hooks Used:**
- `useIntegrationsStatus()` - GET /integrations/status
- `useGoogleCalendars()` - GET /integrations/calendar/google/calendars
- `useConnectGoogleCalendar()` - POST /integrations/calendar/google/init
- `useConnectZoom()` - POST /integrations/zoom/init
- `useDisconnectGoogleCalendar()` - DELETE /integrations/calendar/google
- `useDisconnectZoom()` - DELETE /integrations/zoom
- `useUpdateGoogleCalendarSettings()` - PATCH /integrations/calendar/google

**API Endpoints:**
| Method | Endpoint | Purpose | Hook |
|--------|----------|---------|------|
| GET | `/integrations/status` | Get all integration statuses | useIntegrationsStatus |
| POST | `/integrations/calendar/google/init` | Start Google OAuth | useConnectGoogleCalendar |
| GET | `/integrations/calendar/google/calendars` | List user's calendars | useGoogleCalendars |
| PATCH | `/integrations/calendar/google` | Update calendar settings | useUpdateGoogleCalendarSettings |
| DELETE | `/integrations/calendar/google` | Disconnect Google Calendar | useDisconnectGoogleCalendar |
| POST | `/integrations/zoom/init` | Start Zoom OAuth | useConnectZoom |
| DELETE | `/integrations/zoom` | Disconnect Zoom | useDisconnectZoom |

**Backend Services:**
- IntegrationsController.getStatus() - fetches integrationCredentials (Google, Zoom)
- IntegrationsController.initGoogleCalendar() - generates OAuth URL with encrypted state
- IntegrationsController.googleCalendarCallback() - exchanges code for tokens, saves credentials
- IntegrationsController.listGoogleCalendars() - fetches calendars from Google API
- IntegrationsController.updateGoogleSettings() - updates integrationCredentials.settings
- IntegrationsController.disconnectGoogle() - deletes integrationCredentials
- IntegrationsController.initZoom() - generates Zoom OAuth URL
- IntegrationsController.zoomCallback() - exchanges code for tokens, saves credentials
- IntegrationsController.disconnectZoom() - deletes integrationCredentials

**Database Tables:**
- `integrationCredentials` - tenantId, userId, provider, credentials (encrypted), settings

**OAuth Flows:**
- **Google Calendar:** POST /init → OAuth redirect → Google consent → backend callback → redirect to settings
- **Zoom:** POST /init → OAuth redirect → Zoom consent → backend callback → redirect to settings
- Two-step pattern: authenticated init endpoint generates OAuth URL with encrypted state

**Settings Dialog:**
- Calendar selection dropdown
- Check conflicts toggle
- Create events toggle
- Fetches calendars on open

**Mutations/Side Effects:**
- URL param checking for OAuth success/error
- Status badges (Connected/Error)
- Settings dialog for Google Calendar
- Toast notifications
- Query cache invalidation

**Critical Functionality:**
1. ✅ Google Calendar connection (OAuth redirect)
2. ✅ Zoom connection (OAuth redirect)
3. ✅ Connection status display (email, error indicator)
4. ✅ Settings dialog for Google Calendar
5. ✅ Calendar selection dropdown
6. ✅ Check conflicts toggle
7. ✅ Create events toggle
8. ✅ Disconnect Google Calendar
9. ✅ Disconnect Zoom
10. ✅ OAuth callback handling (success/error)
11. ✅ Info section explaining integration

---

## 8. Communication Channels

### ChannelsSettings Component
**File:** `frontend/src/components/settings/ChannelsSettings.tsx`

**Hooks Used:**
- `useChannels()` - GET /channels
- `useDisconnectChannel()` - DELETE /channels/:id
- `useSyncChannels()` - POST /channels/sync

**API Endpoints:**
| Method | Endpoint | Purpose | Hook |
|--------|----------|---------|------|
| GET | `/channels` | List all channels | useChannels |
| POST | `/channels/sms` | Connect SMS (Twilio) | useConnectSms |
| POST | `/channels/whatsapp` | Connect WhatsApp (Twilio) | useConnectWhatsapp |
| POST | `/channels/chat` | Connect Web Chat | useConnectWebChat |
| POST | `/channels/telegram` | Connect Telegram | useConnectTelegram |
| POST | `/channels/facebook` | Connect Facebook | useConnectFacebook |
| POST | `/channels/instagram` | Connect Instagram | useConnectInstagram |
| DELETE | `/channels/:id` | Disconnect channel | useDisconnectChannel |
| POST | `/channels/sync` | Sync from Chatwoot | useSyncChannels |

**Backend Services:**
- ChannelsController.listChannels() - fetches chatwootChannels
- ChannelsController.connectSms() - creates channel in Chatwoot, stores in DB
- ChannelsController.connectWhatsapp() - creates channel in Chatwoot, stores in DB
- ChannelsController.connectWebChat() - creates channel in Chatwoot, returns widget script
- ChannelsController.connectTelegram() - creates channel in Chatwoot
- ChannelsController.connectFacebook() - creates channel in Chatwoot
- ChannelsController.connectInstagram() - creates channel in Chatwoot
- ChannelsController.disconnectChannel() - deletes from Chatwoot and DB
- ChannelsController.syncChannels() - syncs channels from Chatwoot API

**Database Tables:**
- `chatwootChannels` - tenantId, chatwootAccountId, chatwootInboxId, type, name, identifier, status

**Channel Types:**
- SMS (Twilio)
- WhatsApp (Twilio)
- Web Chat
- Telegram
- Facebook Messenger
- Instagram DM

**Mutations/Side Effects:**
- Channel cards with status badges
- Copy identifier to clipboard
- Delete confirmation
- Sync button with loading spinner
- Toast notifications
- Query cache invalidation

**Critical Functionality:**
1. ✅ List connected channels
2. ✅ Channel type icons and colors
3. ✅ Status badges (Active/Inactive/Error)
4. ✅ Connect SMS dialog
5. ✅ Connect WhatsApp dialog
6. ✅ Connect Web Chat dialog (returns widget script)
7. ✅ Connect Telegram dialog
8. ✅ Connect Facebook dialog
9. ✅ Connect Instagram dialog
10. ✅ Copy identifier to clipboard
11. ✅ Disconnect channel (inline confirmation)
12. ✅ Sync channels button

---

### Connect Channel Dialogs

All channel connection dialogs follow the same pattern:

**Files:**
- `ConnectSmsDialog.tsx`
- `ConnectWhatsappDialog.tsx`
- `ConnectWebChatDialog.tsx`
- `ConnectTelegramDialog.tsx`
- `ConnectFacebookDialog.tsx`
- `ConnectInstagramDialog.tsx`

**Common Pattern:**
1. Dialog with form
2. Channel-specific fields
3. Form validation
4. Submit → POST /channels/{type}
5. Success → close dialog + refresh list
6. Error → toast notification

**Critical Functionality:**
- Each dialog must maintain its specific form fields
- Validation for required fields
- Success callbacks trigger channel list refresh
- Error handling with user-friendly messages

---

## 9. Custom Fields

### CustomFieldsSettings Component
**File:** `frontend/src/components/settings/CustomFieldsSettings.tsx`

**Hooks Used:**
- `useCrmCustomFields(entityType, includeInactive)` - GET /custom-fields
- `useDeleteCustomField()` - DELETE /custom-fields/:id

**API Endpoints:**
| Method | Endpoint | Purpose | Hook |
|--------|----------|---------|------|
| GET | `/custom-fields?entityType={type}&includeInactive={bool}` | List fields | useCrmCustomFields |
| POST | `/custom-fields` | Create field | useCreateCustomField |
| PATCH | `/custom-fields/:id` | Update field | useUpdateCustomField |
| DELETE | `/custom-fields/:id` | Delete field | useDeleteCustomField |
| POST | `/custom-fields/reorder` | Reorder fields | useReorderCustomFields |

**Backend Services:**
- CustomFieldsController.listFields() - fetches customFieldDefinitions
- CustomFieldsController.createField() - validates schema, creates field
- CustomFieldsController.updateField() - updates field definition
- CustomFieldsController.deleteField() - soft deletes field
- CustomFieldsController.reorderFields() - updates order column

**Database Tables:**
- `customFieldDefinitions` - tenantId, entityType, fieldKey, name, fieldType, options, isRequired, minValue, maxValue, maxLength, isActive, order

**Entity Types:**
- Contact
- Deal
- Company

**Field Types:**
- text, long_text, number, currency, date, datetime, single_select, multi_select, checkbox, url, email, phone

**Mutations/Side Effects:**
- Entity type tabs
- Field list with grip handles (drag-drop ready)
- Status badges (Required/Inactive)
- Edit/Delete dropdown menu
- Delete confirmation dialog
- Form dialog for create/edit (separate component)
- Query cache invalidation

**Critical Functionality:**
1. ✅ Entity type tabs (Contact/Deal/Company)
2. ✅ List custom fields with metadata
3. ✅ Add new field button
4. ✅ Edit field (opens dialog)
5. ✅ Delete field (confirmation)
6. ✅ Field type display
7. ✅ Options count for select fields
8. ✅ Required badge
9. ✅ Inactive badge
10. ✅ Field key display (code format)
11. ✅ Drag handles (visual, reorder not implemented)
12. ✅ Empty state with CTA

---

## 10. Billing (Static)

### Settings.tsx (Inline - Billing Section)
**File:** `frontend/src/pages/Settings.tsx` (lines 369-468)

**Current Implementation:**
- Static plan cards (Starter/Professional/Enterprise)
- Static payment method display
- Static billing history

**Database Tables:**
- ⚠️ NOT CONNECTED - Static data only

**Critical Functionality:**
1. ⚠️ Plan cards (static)
2. ⚠️ Current plan indicator (static)
3. ⚠️ Upgrade button (disabled)
4. ⚠️ Payment method display (static)
5. ⚠️ Billing history (static)

**MIGRATION NOTE:** Maintain static display during redesign. Backend integration is future work.

---

## 11. API Keys (Static)

### Settings.tsx (Inline - API Section)
**File:** `frontend/src/pages/Settings.tsx` (lines 473-519)

**Current Implementation:**
- Static API key display with show/hide toggle
- Static generate button
- Copy button (UI only)

**Database Tables:**
- ⚠️ NOT CONNECTED - Static data only

**Critical Functionality:**
1. ⚠️ Generate API key button (static)
2. ⚠️ API key display with masking
3. ⚠️ Show/hide toggle (local state)
4. ⚠️ Copy button (UI only)
5. ⚠️ Documentation link (static)

**MIGRATION NOTE:** Maintain static display during redesign.

---

## 12. Security (Static)

### Settings.tsx (Inline - Security Section)
**File:** `frontend/src/pages/Settings.tsx` (lines 521-583)

**Current Implementation:**
- Static 2FA status (enabled, using authenticator app)
- Static active sessions list
- Static danger zone (delete account)

**Database Tables:**
- ⚠️ NOT CONNECTED - Static data only

**Critical Functionality:**
1. ⚠️ 2FA status display (static)
2. ⚠️ 2FA manage button (static)
3. ⚠️ Active sessions list (static)
4. ⚠️ Revoke session button (static)
5. ⚠️ Current session indicator (static)
6. ⚠️ Danger zone (delete account - static)

**MIGRATION NOTE:** Maintain static display during redesign.

---

## State Management Summary

### Zustand Stores

**authStore** (`frontend/src/store/auth.ts`)
- user (User | null)
- tenants (TenantMembership[])
- currentTenant (Tenant | null)
- isAuthenticated (boolean)
- Actions: login, register, logout, updateProfile, changePassword, updatePreferences, updateTenantSettings

**themeStore** (`frontend/src/store/theme.ts`)
- theme ('light' | 'dark' | 'system')
- Actions: setTheme, initializeFromPreferences

### React Query Cache Keys

```typescript
// Tenant
['tenant', 'current']

// Team
['team', 'members']

// Email Connections
['email-connections', 'list']
['email-connections', 'detail', id]

// Integrations
['integrations', 'status']
['integrations', 'google-calendars']

// Channels
['channels', 'list']
['channels', 'detail', id]
['channels', 'widget', id]

// Custom Fields
['custom-fields', 'list', entityType, { includeInactive }]
['custom-fields', 'detail', id]
```

---

## Backend Route Summary

### Authentication Routes
- POST `/auth/login` - Login with email/password
- POST `/auth/register` - Register new user + tenant
- POST `/auth/refresh` - Refresh access token
- PATCH `/auth/profile` - Update profile (name)
- POST `/auth/password/change` - Change password
- PATCH `/auth/preferences` - Update user preferences (theme)
- POST `/auth/avatar/upload-url` - Get GCS presigned URL
- DELETE `/auth/avatar` - Delete avatar

### Tenant Routes
- GET `/tenants/current` - Get current tenant details
- PATCH `/tenants/current` - Update tenant settings
- GET `/tenants/current/members` - List team members + roles
- POST `/tenants/current/invite` - Invite new member
- PATCH `/tenants/current/members/:id` - Update member role
- DELETE `/tenants/current/members/:id` - Remove member

### Email Routes
- GET `/email/connections` - List email connections
- POST `/email/oauth/{provider}/authorize` - Get OAuth URL
- GET `/email/oauth/{provider}/callback` - OAuth callback
- POST `/email/connections/imap` - Create IMAP connection
- PATCH `/email/connections/:id` - Update connection
- DELETE `/email/connections/:id` - Delete connection
- POST `/email/connections/:id/test` - Test connection
- POST `/email/connections/:id/sync` - Sync emails

### Integrations Routes
- GET `/integrations/status` - Get all integration statuses
- POST `/integrations/calendar/google/init` - Start Google Calendar OAuth
- GET `/integrations/calendar/google/callback` - OAuth callback
- GET `/integrations/calendar/google/calendars` - List calendars
- PATCH `/integrations/calendar/google` - Update calendar settings
- DELETE `/integrations/calendar/google` - Disconnect Google Calendar
- POST `/integrations/zoom/init` - Start Zoom OAuth
- GET `/integrations/zoom/callback` - OAuth callback
- DELETE `/integrations/zoom` - Disconnect Zoom

### Channels Routes
- GET `/channels` - List channels
- POST `/channels/sms` - Connect SMS
- POST `/channels/whatsapp` - Connect WhatsApp
- POST `/channels/chat` - Connect Web Chat
- POST `/channels/telegram` - Connect Telegram
- POST `/channels/facebook` - Connect Facebook
- POST `/channels/instagram` - Connect Instagram
- DELETE `/channels/:id` - Disconnect channel
- POST `/channels/sync` - Sync from Chatwoot
- GET `/channels/:id/widget` - Get widget embed code

### Custom Fields Routes
- GET `/custom-fields` - List fields (with entityType param)
- POST `/custom-fields` - Create field
- PATCH `/custom-fields/:id` - Update field
- DELETE `/custom-fields/:id` - Delete field
- POST `/custom-fields/reorder` - Reorder fields
- POST `/custom-fields/validate` - Validate field values

---

## Database Schema Summary

### Core Tables

**users**
- id, email, passwordHash, firstName, lastName, avatar
- preferences (JSONB) - theme
- isActive, lastLoginAt
- createdAt, updatedAt

**tenants**
- id, name, slug, type, customDomain, isActive
- settings (JSONB)
- branding (JSONB) - logo, favicon, primaryColor, accentColor
- featureFlags (JSONB)
- companyName, physicalAddress, website, industry, companySize
- privacyPolicyUrl, trackingDisclosure, dataRetentionDays, requireDoubleOptIn
- createdAt, updatedAt

**tenantUsers**
- id, tenantId, userId, roleId, isOwner
- settings (JSONB) - defaultPipelineId
- joinedAt, createdAt, updatedAt

**roles**
- id, name, description, permissions (JSONB)
- isSystem, createdAt, updatedAt

**emailConnections**
- id, tenantId, userId, provider (gmail/outlook/imap)
- email, displayName, isDefault, isActive, isPersonal
- credentials (JSONB, encrypted) - tokens/passwords
- lastSyncAt, createdAt, updatedAt

**integrationCredentials**
- id, tenantId, userId, provider (google_calendar/zoom)
- credentials (JSONB, encrypted) - access/refresh tokens
- settings (JSONB) - calendarId, syncEnabled, checkConflicts, createEvents
- status, lastSyncedAt, createdAt, updatedAt

**chatwootChannels**
- id, tenantId, chatwootAccountId, chatwootInboxId
- type (sms/whatsapp/chat/telegram/facebook/instagram)
- name, identifier, status
- createdAt, updatedAt

**customFieldDefinitions**
- id, tenantId, entityType (contact/deal/company)
- fieldKey, name, description, fieldType
- options (JSON), isRequired, minValue, maxValue, maxLength
- isActive, order, createdBy
- createdAt, updatedAt

---

## Critical Dependencies

### NPM Packages (Frontend)
- `@tanstack/react-query` - Data fetching and caching
- `zustand` - State management
- `react-hook-form` - Form handling
- `zod` - Validation schemas
- `react-image-crop` - Avatar cropping
- `sonner` - Toast notifications
- `lucide-react` - Icons

### External Services
- **Google Cloud Storage (GCS)** - Avatar uploads via presigned URLs
- **Google OAuth** - Gmail and Google Calendar
- **Microsoft OAuth** - Outlook
- **Zoom OAuth** - Video conferencing
- **Chatwoot** - Communication channels backend
- **Twilio** - SMS and WhatsApp (via Chatwoot)

---

## Migration Checklist

### Phase 19 Redesign - Zero Functionality Loss

**Profile Settings:**
- [ ] Name editing (firstName, lastName)
- [ ] Password change with validation
- [ ] Avatar upload with crop
- [ ] Avatar delete
- [ ] Email display (read-only)
- [ ] Form validation and error display
- [ ] Success/error toasts

**Notifications:**
- [ ] Static toggles (maintain current behavior)

**Appearance:**
- [ ] Theme selection (Light/Dark/System)
- [ ] Accent color presets
- [ ] Custom color picker
- [ ] Owner-only restrictions
- [ ] System reset button
- [ ] Real-time preview

**Organization:**
- [ ] Organization details form
- [ ] Industry/size dropdowns
- [ ] Compliance fields (address, privacy URL)
- [ ] Change detection
- [ ] Form validation

**Team:**
- [ ] Member list with avatars
- [ ] Role badges
- [ ] Invite member dialog
- [ ] Role change
- [ ] Remove member
- [ ] Permission checks

**Email Integrations:**
- [ ] Personal vs Shared sections
- [ ] Gmail OAuth flow
- [ ] Outlook OAuth flow
- [ ] IMAP manual connection
- [ ] Connection status badges
- [ ] Test/Sync/SetDefault/Delete actions
- [ ] OAuth callback handling

**Calendar & Zoom:**
- [ ] Google Calendar OAuth
- [ ] Zoom OAuth
- [ ] Calendar selection
- [ ] Settings toggles (conflicts, events)
- [ ] Disconnect functions
- [ ] OAuth callbacks

**Channels:**
- [ ] Channel list with status
- [ ] Connect dialogs (all 6 types)
- [ ] Disconnect with confirmation
- [ ] Sync button
- [ ] Copy identifier

**Custom Fields:**
- [ ] Entity type tabs
- [ ] Field list
- [ ] Add/Edit/Delete
- [ ] Field type display
- [ ] Status badges

**Static Sections (maintain as-is):**
- [ ] Billing (static)
- [ ] API Keys (static)
- [ ] Security (static)

---

## Testing Requirements

### Unit Tests Required
1. Form validation logic
2. OAuth state management
3. Permission checks
4. Error handling

### Integration Tests Required
1. Full OAuth flows (Gmail, Outlook, Google Calendar, Zoom)
2. IMAP connection creation and testing
3. Channel connection and disconnection
4. Team member invitation flow
5. Custom field CRUD operations

### E2E Tests Required
1. Profile update flow
2. Avatar upload flow
3. Team member management
4. Email connection setup
5. Integration connections

---

## Known Issues & Edge Cases

1. **OAuth Popup Blockers:** startOAuthFlow handles blocked popups with error callback
2. **Password Validation:** Minimum 8 characters, confirmed in frontend and backend
3. **Avatar Upload:** 3-step process (URL → GCS → Profile), handle failures at each step
4. **Email Sync:** Can return queued or immediate response, handle both
5. **Channel Deletion:** Uses inline confirmation (native confirm), consider AlertDialog
6. **Custom Fields:** Drag handles shown but reorder not implemented
7. **Tenant Settings:** Only sends changed fields to API (delta updates)
8. **Theme/Accent:** Optimistic updates with rollback on error
9. **Role Changes:** Cannot modify self or owner accounts
10. **Connection Status:** Active/Inactive/Error states must be preserved

---

## Performance Considerations

1. **Query Cache:** Aggressive invalidation after mutations
2. **Optimistic Updates:** Theme and accent color for instant feedback
3. **Loading States:** Per-connection loading (testingId, syncingId)
4. **Avatar Upload:** Progress bar (0→25→75→100)
5. **Form State:** Local state to avoid re-renders
6. **OAuth Flow:** Popup vs redirect (popup used for better UX)

---

## Security Considerations

1. **Password Handling:** Never logs passwords, validated length
2. **OAuth State:** Encrypted with user/tenant info
3. **Avatar URLs:** Presigned URLs with expiration
4. **API Keys:** (Currently static, no real keys exposed)
5. **IMAP Passwords:** Encrypted in database
6. **Integration Tokens:** Encrypted in integrationCredentials table
7. **Permission Checks:** Backend validates all actions
8. **Owner Restrictions:** Accent color and some tenant settings

---

**END OF AUDIT**

This audit documents 100% of functional components in the Settings section. During Phase 19 redesign, every feature listed above MUST be preserved and tested.
