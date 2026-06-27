# Production Architecture Patterns

This document describes key architectural patterns, known issues, and solutions implemented in Zorah CRM. It serves as a guide for developers to understand design decisions and avoid common pitfalls.

---

## Table of Contents

1. [Authentication Event System](#authentication-event-system)
2. [State Persistence & Hydration](#state-persistence--hydration)
3. [Multi-Tenant Architecture](#multi-tenant-architecture)
4. [API Interceptor Patterns](#api-interceptor-patterns)
5. [API Error Handling](#api-error-handling)
6. [Reusable UI Components](#reusable-ui-components)
7. [Layout Patterns](#layout-patterns)
8. [Drag-and-Drop List Pattern](#drag-and-drop-list-pattern)
9. [Inbox Optimistic Message Pattern](#inbox-optimistic-message-pattern)
10. [Scheduler Calendar Pattern](#scheduler-calendar-pattern)
11. [Known Issues & Resolutions](#known-issues--resolutions)

---

## Authentication Event System

### Problem Solved

Avoiding circular dependencies between `api.ts` and auth stores while ensuring proper cleanup when authentication fails.

### Architecture

```
┌─────────────┐     dispatches      ┌──────────────────┐
│   api.ts    │ ─────────────────▶  │  auth-events.ts  │
│ (interceptor)│                    │  (event bus)     │
└─────────────┘                     └────────┬─────────┘
                                             │ listens
                                             ▼
                          ┌──────────────────────────────────┐
                          │         Event Listeners           │
                          │  ┌─────────┐  ┌─────────────────┐│
                          │  │ auth.ts │  │ (future stores) ││
                          │  └─────────┘  └─────────────────┘│
                          └──────────────────────────────────┘
```

### Files Involved

- `frontend/src/lib/auth-events.ts` - Event definitions and dispatch functions
- `frontend/src/lib/api.ts` - Dispatches events on auth failures
- `frontend/src/store/auth.ts` - Listens for events and clears state

### Event Types

| Event | Trigger | Purpose |
|-------|---------|---------|
| `zorah:auth:logout` | 401 error, refresh failure | Clear all auth state |
| `zorah:auth:session-expired` | Session timeout | Clear state, show message |
| `zorah:auth:token-refreshed` | Successful token refresh | Retry failed requests |

### Usage Example

```typescript
// Dispatching (in api.ts)
import { dispatchLogout } from './auth-events'

// When authentication fails:
dispatchLogout('refresh_failed')

// Listening (in stores)
import { AUTH_EVENTS, type LogoutEventDetail } from '@/lib/auth-events'

window.addEventListener(AUTH_EVENTS.LOGOUT, (event) => {
  const { reason } = (event as CustomEvent<LogoutEventDetail>).detail
  // Clear store state
})
```

### Why Events Instead of Direct Imports?

1. **No circular dependencies** - `api.ts` imports from auth, auth imports from api
2. **Scalable** - New stores (partner, workspace) just add listeners
3. **Testable** - Dispatch events in tests without mocking stores
4. **Side effects** - Listeners can do analytics, cleanup WebSockets, etc.

---

## State Persistence & Hydration

### Zustand Persist Pattern

The auth store uses Zustand's `persist` middleware to survive page refreshes:

```typescript
export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      // ... state and actions
    }),
    {
      name: 'zorah-auth',
      partialize: (state) => ({
        user: state.user,
        tenants: state.tenants,
        currentTenant: state.currentTenant,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
)
```

### Critical Consideration

When tokens are cleared (logout, 401), the persisted `isAuthenticated` must also be cleared. Otherwise:

1. Token is cleared from localStorage
2. Page redirects/refreshes
3. Zustand hydrates `isAuthenticated: true` from persist storage
4. API calls fire with no token
5. 401 → redirect → repeat (infinite loop)

### Solution

The event system ensures when the API interceptor clears tokens, it also dispatches an event that the auth store listens to, clearing `isAuthenticated`.

---

## Multi-Tenant Architecture

### Current Structure

```
Tenant (Organization)
├── Users (with roles/permissions)
├── Contacts
├── Companies
├── Deals
├── Pipelines
└── ... other data
```

### Tenant Context Flow

1. User logs in → receives list of tenant memberships
2. First tenant (or last used) is set as `currentTenant`
3. `X-Tenant-ID` header sent with all API requests
4. Backend validates user has access to tenant

### Tenant Switching

When switching tenants (via Header dropdown):

```typescript
// In Header.tsx
onClick={() => {
  if (currentTenant?.id !== membership.tenantId) {
    // Clear all React Query cache to prevent cross-tenant data leakage
    queryClient.clear()
    setCurrentTenant(membership.tenant)
    navigate('/')
  }
}}
```

**Critical**: Always clear React Query cache when switching tenants to prevent data leakage.

### Future: Partner Layer

The architecture is designed to support:

```
Partner (White-Label)
├── Custom Domain
├── Branding
├── Billing
└── Workspaces (current "tenants")
    ├── Workspace 1
    └── Workspace 2
```

The event-based auth system supports this by allowing multiple stores to listen for logout events.

---

## API Interceptor Patterns

### Request Interceptor

Adds authentication and tenant context to all requests:

```typescript
api.interceptors.request.use((config) => {
  const token = tokenStorage.getAccessToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  const tenant = tenantStorage.getTenant()
  if (tenant?.id) {
    config.headers['X-Tenant-ID'] = tenant.id
  }

  return config
})
```

### Response Interceptor - Token Refresh

Handles 401 errors with automatic token refresh:

```typescript
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401 && !originalRequest._retry) {
      // Queue concurrent requests while refreshing
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`
          return api(originalRequest)
        })
      }

      // Attempt refresh
      originalRequest._retry = true
      isRefreshing = true

      try {
        const newToken = await refreshToken()
        processQueue(null, newToken)
        return api(originalRequest)
      } catch {
        processQueue(error, null)
        dispatchLogout('refresh_failed')
        window.location.href = '/login'
      } finally {
        isRefreshing = false
      }
    }
    return Promise.reject(error)
  }
)
```

### Key Features

1. **Request queuing** - Concurrent 401s wait for single refresh
2. **Retry original request** - After successful refresh
3. **Clean logout** - On refresh failure, proper state cleanup

### Response Interceptor - Error Enhancement

All API errors are enhanced with parsed error information for easier downstream access:

```typescript
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    // Enhance error with parsed API response data
    const enhancedError = enhanceAxiosError(error)

    // ... 401 handling ...

    return Promise.reject(enhancedError)
  }
)
```

The enhanced error includes:
- `apiMessage` - User-friendly message from backend (e.g., "A contact group with this name already exists")
- `apiCode` - Error code from backend (e.g., "CONFLICT", "NOT_FOUND")

---

## API Error Handling

### Problem Solved

Generic error messages like "Failed to create group" don't tell users what went wrong. The backend returns specific messages, but they weren't being displayed.

### Architecture

```
┌──────────────┐     enhances      ┌────────────────────┐
│    api.ts    │ ─────────────────▶│  Enhanced Error    │
│ (interceptor)│                   │ + apiMessage       │
└──────────────┘                   │ + apiCode          │
                                   └─────────┬──────────┘
                                             │
                                             ▼
                                   ┌────────────────────┐
                                   │   Components use   │
                                   │ getApiErrorMessage │
                                   └────────────────────┘
```

### Files Involved

- `frontend/src/lib/api-errors.ts` - Error types and extraction utilities
- `frontend/src/lib/api.ts` - Enhances errors in response interceptor
- `backend/src/utils/errors.ts` - AppError classes (source of error codes)

### Backend Error Format

All backend errors follow this structure:

```typescript
{
  success: false,
  error: {
    code: 'CONFLICT',           // Error code
    message: 'A contact group with this name already exists',  // User-friendly message
    details?: unknown           // Optional additional details
  }
}
```

### Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `NOT_FOUND` | 404 | Resource doesn't exist |
| `UNAUTHORIZED` | 401 | Authentication required |
| `FORBIDDEN` | 403 | Permission denied |
| `VALIDATION_ERROR` | 400 | Invalid input data |
| `BAD_REQUEST` | 400 | Malformed request |
| `CONFLICT` | 409 | Duplicate or conflicting data |
| `TENANT_ERROR` | 400 | Tenant-related issue |

### Usage Examples

**Basic usage - show API error message:**

```typescript
import { getApiErrorMessage } from '@/lib/api-errors'

try {
  await createGroup.mutateAsync(data)
  toast.success('Group created')
} catch (error) {
  toast.error(getApiErrorMessage(error, 'Failed to create group'))
}
```

**Check for specific error type:**

```typescript
import { isApiErrorCode } from '@/lib/api-errors'

try {
  await createGroup.mutateAsync(data)
} catch (error) {
  if (isApiErrorCode(error, 'CONFLICT')) {
    setNameError('This name is already in use')
  } else {
    toast.error(getApiErrorMessage(error, 'Failed to create group'))
  }
}
```

**Get error code for conditional handling:**

```typescript
import { getApiErrorCode, getApiErrorMessage } from '@/lib/api-errors'

try {
  await saveData()
} catch (error) {
  const code = getApiErrorCode(error)

  switch (code) {
    case 'CONFLICT':
      setFieldError('name', 'Already exists')
      break
    case 'VALIDATION_ERROR':
      setFieldError('form', getApiErrorMessage(error))
      break
    default:
      toast.error(getApiErrorMessage(error, 'Save failed'))
  }
}
```

### Available Utilities

| Function | Purpose |
|----------|---------|
| `getApiErrorMessage(error, fallback)` | Extract user-friendly message |
| `getApiErrorCode(error)` | Get error code string |
| `isApiErrorCode(error, code)` | Check if error matches code |
| `isEnhancedApiError(error)` | Type guard for enhanced errors |
| `isAxiosError(error)` | Type guard for axios errors |

### Migration Guide

**Before (generic message):**
```typescript
} catch {
  toast.error('Failed to create group')
}
```

**After (specific message):**
```typescript
} catch (error) {
  toast.error(getApiErrorMessage(error, 'Failed to create group'))
}
```

The fallback message is shown only if no API message is available (e.g., network error).

### Known Issue (TODO)

**Status:** The error message extraction is not working as expected. When a 409 Conflict occurs, the fallback message is shown instead of the backend's user-friendly message (e.g., "A contact group with this name already exists").

**Symptoms:**
- User sees "Failed to create group" instead of "A contact group with this name already exists"
- The `getApiErrorMessage` function falls through to the fallback

**Suspected cause:** The axios error response data structure may not match `ApiErrorResponse` at runtime, or the interceptor enhancement isn't being applied before the error reaches the component.

**To investigate:**
1. Add console logging in `getApiErrorMessage` to inspect the actual error structure
2. Verify the interceptor in `api.ts` is running before the error reaches components
3. Check if axios is parsing the JSON response correctly into `error.response.data`

---

## Reusable UI Components

### DashboardCard Component

**Location:** `frontend/src/components/ui/dashboard-card.tsx`

**Purpose:** Provides a consistent, reusable card component for dashboard widgets with built-in support for loading states, empty states, and scrollable content areas.

### Problem Solved

Before this component, each dashboard widget manually implemented the same pattern:
- Card with header (icon + title + action)
- Loading spinner centered in card
- Empty state with icon and message
- Scrollable content area

This led to ~45 lines of duplicated code per widget and inconsistent styling (e.g., Recent Activity used a dropdown menu where others used "View all" links).

### API Reference

```typescript
interface DashboardCardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Card title displayed in the header */
  title: string
  /** Icon component to display next to the title */
  icon: React.ElementType
  /** Action element in header (typically a Link) */
  headerAction?: React.ReactNode
  /** Whether data is loading */
  isLoading?: boolean
  /** Whether the list is empty (no items to display) */
  isEmpty?: boolean
  /** Icon to show in empty state (defaults to the header icon) */
  emptyIcon?: React.ElementType
  /** Message to show in empty state */
  emptyMessage?: string
  /** Link href for empty state action button */
  emptyActionHref?: string
  /** Label for empty state action button */
  emptyActionLabel?: string
  /** Maximum height of the content area (default: 400px) */
  maxHeight?: string
}
```

### Usage Example

```tsx
import { DashboardCard } from '@/components/ui/dashboard-card'
import { CalendarCheck } from 'lucide-react'
import { Link } from 'react-router-dom'

// Basic usage with all states
<DashboardCard
  title="Upcoming Tasks"
  icon={CalendarCheck}
  headerAction={
    <Link to="/tasks" className="text-sm text-muted-foreground hover:text-foreground">
      View all
    </Link>
  }
  isLoading={isLoading}
  isEmpty={tasks.length === 0}
  emptyMessage="No pending tasks"
  emptyActionHref="/tasks"
  emptyActionLabel="Create a task"
>
  {tasks.map((task) => (
    <TaskItem key={task.id} task={task} />
  ))}
</DashboardCard>
```

### Design Patterns

1. **forwardRef** - Allows parent components to get a ref to the root div
2. **Composable content** - Children render in the scrollable content area
3. **Consistent empty states** - Reuses header icon by default, supports custom empty icon
4. **Action flexibility** - `headerAction` accepts any ReactNode for maximum flexibility

### States

| State | Display |
|-------|---------|
| `isLoading={true}` | Centered spinner |
| `isEmpty={true}` | Icon + message + optional action button |
| Default | Renders children in scrollable area |

### Styling

- Uses `bg-card` for consistent theming
- Border and shadow via Tailwind
- Content area scrolls with max height (default 400px, configurable)
- Header separated from content with `border-b`

---

### useTheme Hook

**Location:** `frontend/src/hooks/useTheme.ts`

**Purpose:** Manages theme (light/dark/system) with database persistence and provides system defaults reset functionality.

### Problem Solved

The "System" option in the theme dropdown was inconsistent:
- **Header dropdown**: Only changed theme to follow OS preference
- **Settings page**: Changed theme AND reset accent color to default

This created a confusing UX where the same "System" option behaved differently depending on where it was clicked.

### API Reference

```typescript
const {
  theme,                  // Current theme: 'light' | 'dark' | 'system'
  setTheme,              // Set specific theme
  resetToSystemDefaults, // Reset theme to 'system' AND accent color to default
  isOwner,               // Whether user can modify accent color
  isResetting,           // Loading state during reset
} = useTheme()
```

### Usage Example

```tsx
import { useTheme } from '@/hooks/useTheme'

function ThemeToggle() {
  const { theme, setTheme, resetToSystemDefaults, isResetting } = useTheme()

  return (
    <DropdownMenu>
      <DropdownMenuItem onClick={() => setTheme('light')}>Light</DropdownMenuItem>
      <DropdownMenuItem onClick={() => setTheme('dark')}>Dark</DropdownMenuItem>
      <DropdownMenuItem
        onClick={() => resetToSystemDefaults()}
        disabled={isResetting}
      >
        System
      </DropdownMenuItem>
    </DropdownMenu>
  )
}
```

### Behavior

| Function | Theme | Accent Color |
|----------|-------|--------------|
| `setTheme('light')` | Sets to light | No change |
| `setTheme('dark')` | Sets to dark | No change |
| `setTheme('system')` | Follows OS | No change |
| `resetToSystemDefaults()` | Follows OS | Resets to default green (if owner) |

### Architecture Notes

- Theme is a **user-level** preference (stored per user in database)
- Accent color is a **workspace-level** setting (stored per tenant)
- Only workspace owners can modify accent color
- Non-owners clicking "System" only get theme reset, not accent color

---

### Entity Combobox Components

**Locations:**
- `frontend/src/components/companies/CompanyCombobox.tsx`
- `frontend/src/components/contacts/ContactCombobox.tsx`
- `frontend/src/components/deals/DealCombobox.tsx`

**Purpose:** Provide consistent, searchable entity selection with inline creation and smart cascading/filtering logic.

### Problem Solved

Activities, calls, and other records need to be linked to contacts, companies, and deals. Previously, entity selection was either missing or used basic dropdowns without:
- Search functionality
- Inline creation
- Smart filtering based on related entity selection
- Cascading auto-fill

### Smart Entity Linking Logic

These components implement bidirectional cascading:

| Selection | Auto-fills | Filters |
|-----------|------------|---------|
| **Deal** | Company (from deal), Contact (from deal) | - |
| **Contact** | Company (from contact's company) | Deals to this contact |
| **Company** | - | Contacts at company, Deals for company |

### Clearing Logic

| Clear | Effect |
|-------|--------|
| Clear Company | Clears Contact AND Deal (cascade) |
| Clear Contact | Keeps Company, unlocks Deal filter |
| Clear Deal | Keeps Contact AND Company |

### API Reference

```typescript
// All three comboboxes share similar props pattern
interface EntityComboboxProps {
  value?: string | null          // Selected entity ID
  onChange: (id: string | null, entity?: Entity) => void
  companyId?: string | null      // Filter by company (Contact, Deal only)
  contactId?: string | null      // Filter by contact (Deal only)
  placeholder?: string
  disabled?: boolean
  allowClear?: boolean
  className?: string
}
```

### Usage Example

```tsx
import { CompanyCombobox } from '@/components/companies'
import { ContactCombobox } from '@/components/contacts'
import { DealCombobox } from '@/components/deals'

// In a form with smart linking
const [companyId, setCompanyId] = useState<string>()
const [contactId, setContactId] = useState<string>()
const [dealId, setDealId] = useState<string>()

// Handle deal change with auto-fill
const handleDealChange = (id: string | null, deal?: Deal) => {
  setDealId(id ?? undefined)
  if (deal) {
    setCompanyId(deal.companyId ?? companyId)
    setContactId(deal.contactId ?? contactId)
  }
}

<DealCombobox
  value={dealId}
  onChange={handleDealChange}
  companyId={companyId}    // Filters deals by company
  contactId={contactId}    // Filters deals by contact
/>

<ContactCombobox
  value={contactId}
  onChange={handleContactChange}
  companyId={companyId}    // Filters contacts by company
/>

<CompanyCombobox
  value={companyId}
  onChange={handleCompanyChange}
/>
```

### Inline Creation

`ContactCombobox` and `CompanyCombobox` support inline creation:
- "Create new contact" option appears in dropdown
- If company is already selected, new contact is auto-linked to that company
- Search text pre-fills the creation dialog

### Files Using These Components

- `frontend/src/components/activities/ActivityForm.tsx`
- `frontend/src/pages/Calls.tsx`
- `frontend/src/components/deals/CreateDealDialog.tsx`
- `frontend/src/components/deals/EditDealDialog.tsx`

---

### ContactFormDialog Component

**Location:** `frontend/src/components/contacts/ContactFormDialog.tsx`

**Purpose:** Provides a unified dialog component for both creating and editing contacts, ensuring field parity and consistent UX across both operations.

### Problem Solved

Previously, the "Add Contact" and "Edit Contact" dialogs had significant field mismatches:
- **Add Contact**: Only 6 fields (firstName, lastName, email, phone, jobTitle, company)
- **Edit Contact**: 18+ fields organized in sections (Basic Info, Job Info, Address, Social, Custom Fields)

This created a confusing UX where users had to create a contact with minimal info, then immediately edit it to add full details.

### API Reference

```typescript
interface ContactFormDialogProps {
  /** Whether the dialog is open */
  open: boolean
  /** Callback when dialog open state changes */
  onOpenChange: (open: boolean) => void
  /** Dialog mode - 'create' or 'edit' */
  mode: 'create' | 'edit'
  /** Contact data to edit (only required in edit mode) */
  contact?: Contact | null
  /** Submit handler - receives form data, should return promise */
  onSubmit: (data: CreateContactData) => Promise<unknown>
  /** Whether form submission is in progress */
  isSubmitting: boolean
}
```

### Usage Examples

```tsx
import { ContactFormDialog } from '@/components/contacts'

// Create mode
<ContactFormDialog
  open={isCreateDialogOpen}
  onOpenChange={setIsCreateDialogOpen}
  mode="create"
  onSubmit={handleCreateContact}
  isSubmitting={createMutation.isPending}
/>

// Edit mode
<ContactFormDialog
  open={isEditDialogOpen}
  onOpenChange={setIsEditDialogOpen}
  mode="edit"
  contact={selectedContact}
  onSubmit={handleUpdateContact}
  isSubmitting={updateMutation.isPending}
/>
```

### Form Sections

| Section | Fields |
|---------|--------|
| **Basic Info** | First Name*, Last Name*, Email, Phone, Mobile, Source |
| **Job Info** | Job Title, Department, Company (CompanyCombobox) |
| **Address** | Address Line 1, Address Line 2, City, State, Postal Code, Country |
| **Social** | LinkedIn URL, Twitter Handle |
| **Custom Fields** | Dynamic fields from CustomFieldsSection |

### Features

1. **Mode-aware titles**: "Add New Contact" vs "Edit Contact"
2. **Form pre-population**: In edit mode, all fields populate from contact data
3. **Form reset**: Form resets when dialog opens/closes or contact changes
4. **Required field validation**: First name and last name are required
5. **Custom fields integration**: Uses CustomFieldsSection component
6. **Company linking**: Uses CompanyCombobox for company selection with inline creation

### Files Using This Component

- `frontend/src/pages/Contacts.tsx` - Create contact from list page
- `frontend/src/pages/ContactDetail.tsx` - Edit contact from detail page

### Bundle Size Impact

Consolidating the duplicate edit dialog from ContactDetail.tsx reduced bundle size from 23.81KB to 17.76KB (25% reduction).

---

### Contact Information Display Section

**Location:** `frontend/src/pages/ContactDetail.tsx` (lines ~180-280)

**Purpose:** Displays all contact fields in an organized, read-only section above the Activity timeline on contact detail pages.

### Problem Solved

The contact detail page was only showing basic info (name, email, phone) in the sidebar. Other fields captured in the form (address, social links, etc.) were not displayed anywhere, making the detailed contact form seem pointless.

### Layout Structure

```
┌─────────────────────────────────────────────────────────────┐
│ Contact Information                                    [Edit]│
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────────────────┐  ┌─────────────────────────┐  │
│  │ Communication           │  │ Work                    │  │
│  │ Email: john@example.com │  │ Job Title: CEO          │  │
│  │ Phone: +1 555-1234      │  │ Department: Sales       │  │
│  │ Mobile: +1 555-5678     │  │ Company: Acme Inc →     │  │
│  └─────────────────────────┘  └─────────────────────────┘  │
│  ┌─────────────────────────┐  ┌─────────────────────────┐  │
│  │ Address                 │  │ Social                  │  │
│  │ 123 Main St             │  │ LinkedIn: View Profile →│  │
│  │ Suite 100               │  │ Twitter: @johnsmith →   │  │
│  │ New York, NY 10001      │  │                         │  │
│  │ United States           │  │                         │  │
│  └─────────────────────────┘  └─────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

### Conditional Rendering

Each section only renders if at least one field has data:

```tsx
{/* Communication - renders if any of email, phone, mobile exist */}
{(contact.email || contact.phone || contact.mobile) && (
  <div>
    <h4 className="text-xs font-medium text-muted-foreground mb-2">
      Communication
    </h4>
    {/* fields */}
  </div>
)}
```

### Social Link Formatting

Special handling for social profile links:

1. **LinkedIn**: Strips URL prefix for display, links to full URL
   ```tsx
   // Display: "johnsmith" (from https://linkedin.com/in/johnsmith)
   // Links to: https://linkedin.com/in/johnsmith
   ```

2. **Twitter**: Ensures @ prefix, links to twitter.com
   ```tsx
   // Display: "@johnsmith" (handles with or without @ input)
   // Links to: https://twitter.com/johnsmith
   ```

### Link Security

All external links use proper security attributes:
```tsx
<a
  href={url}
  target="_blank"
  rel="noopener noreferrer"  // Prevents security vulnerabilities
  className="text-primary hover:underline"
>
```

### Icons Used

| Section | Icon |
|---------|------|
| Header | `User` |
| Email | `Mail` |
| Phone | `Phone` |
| Mobile | `Smartphone` |
| Job/Department | `Briefcase` |
| Company | `Building2` |
| Address | `MapPin` |
| LinkedIn | `Linkedin` |
| Twitter | `Twitter` |

---

### CalendarZoomIntegrations Component

**Location:** `frontend/src/components/settings/CalendarZoomIntegrations.tsx`

**Purpose:** Reusable component for managing Google Calendar and Zoom OAuth integrations. Used in both Settings and Scheduler pages.

### Problem Solved

Calendar integration UI was duplicated:
- **Settings > Integrations**: Full-featured OAuth integration with real API
- **Scheduler > Settings**: Static placeholder with non-functional buttons

By making `CalendarZoomIntegrations` reusable with props for customization, both pages share the same component and functionality.

### API Reference

```typescript
interface CalendarZoomIntegrationsProps {
  /** Additional CSS classes for the outer container */
  className?: string
  /** Return URL for OAuth callbacks (defaults to current path) */
  returnUrl?: string
}
```

### Usage Examples

```tsx
// In Settings page (default behavior)
<CalendarZoomIntegrations />

// In Scheduler Settings (with grid span and return URL)
<CalendarZoomIntegrations
  className="lg:col-span-2"
  returnUrl="/scheduler"
/>
```

### Features

| Feature | Description |
|---------|-------------|
| **Google Calendar** | Connect/disconnect, select calendar, toggle conflict checking and event creation |
| **Zoom** | Connect/disconnect for automatic meeting link generation |
| **OAuth Flow** | Two-step pattern with encrypted state for security |
| **Return URL** | Configurable redirect after OAuth completion |
| **Loading States** | Shows spinner during API calls |
| **Error Handling** | Toast notifications for success/failure |

### Files Using This Component

- `frontend/src/pages/Settings.tsx` - Main integrations settings
- `frontend/src/components/scheduler/SchedulerSettings.tsx` - Scheduler calendar settings

---

## Layout Patterns

### PageContainer Component (January 2026 Refactor)

**Location:** `frontend/src/components/layout/PageContainer.tsx`

**Purpose:** A centralized page wrapper component that provides consistent layout structure across all pages. This replaces the previous conditional layout switching in Layout.tsx, eliminating white flash during navigation.

### Problem Solved

The previous implementation used conditional wrapper switching in `Layout.tsx`:
- Layout checked the route and rendered different wrapper divs
- When navigating between page types (standard vs full-height), the wrapper would unmount/remount
- Combined with React Suspense, this caused visible white flashes during page transitions

The solution: **Pages control their own layout via PageContainer**, while Layout provides a stable outer shell.

### Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  Layout.tsx (STABLE - never changes during navigation)      │
│  ┌───────────────────────────────────────────────────────┐  │
│  │  Sidebar    │         Header                          │  │
│  ├─────────────┼─────────────────────────────────────────┤  │
│  │             │  <main ref={mainRef}>                   │  │
│  │             │    <Suspense fallback={<PageLoader />}> │  │
│  │             │      <Outlet /> ───────────┐            │  │
│  │             │    </Suspense>             │            │  │
│  └─────────────┴─────────────────────────────┼───────────┘  │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
         ┌────────────────────────────────────────┐
         │  PageContainer (page controls layout)   │
         │  - variant="default" → container+padding│
         │  - variant="full" → fills height        │
         │  - variant="narrow" → max-w-3xl         │
         │  - variant="wide" → max-w-7xl           │
         └────────────────────────────────────────┘
```

**Suspense Boundary Placement:**
- The `<Outlet />` is wrapped in a `<Suspense>` boundary inside Layout.tsx
- When lazy-loaded pages suspend, only the main content area shows the fallback
- Sidebar and Header remain visible during all page transitions
- This prevents the jarring "full page flash" during navigation

### PageContainer Variants

| Variant | CSS Classes | Use Case |
|---------|-------------|----------|
| `default` | `container mx-auto px-4 py-6 sm:px-6 lg:px-8` | Most pages (Contacts, Settings, Dashboard) |
| `full` | `h-full` | Full-height pages (Inbox, TableView, Knowledge) |
| `narrow` | `max-w-3xl mx-auto px-4 py-6 sm:px-6` | Focused content (wizards, forms) |
| `wide` | `max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8` | Data-heavy pages |

### Layout.tsx Structure

```tsx
export function Layout() {
  const { isCollapsed } = useSidebarStore()
  const location = useLocation()
  const mainRef = useRef<HTMLDivElement>(null)

  // Reset scroll on navigation
  useEffect(() => {
    mainRef.current?.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <div className="h-screen overflow-hidden bg-background">
      <Sidebar />
      <Header />
      <main
        ref={mainRef}
        className={cn(
          'h-[calc(100vh-4rem)] mt-16 transition-all duration-300 overflow-auto',
          isCollapsed ? 'ml-16' : 'ml-64'
        )}
      >
        <Suspense fallback={<PageLoader />}>
          <Outlet />  {/* Pages render here via PageContainer */}
        </Suspense>
      </main>
      <CommandPalette />
    </div>
  )
}
```

**Note:** The Suspense boundary is inside `<main>`, which means Sidebar and Header are outside it and will never be affected by lazy loading.

### Dual Suspense Architecture (App.tsx + Layout.tsx)

The application uses two Suspense boundaries:

1. **Outer Suspense (App.tsx)**: Catches public page lazy loads (booking, quotes, unsubscribe). These pages don't have a sidebar/header, so a full-page loader is appropriate.

2. **Inner Suspense (Layout.tsx)**: Catches protected page lazy loads. Since this boundary is inside the Layout shell, the Sidebar and Header remain visible during transitions.

```
App.tsx Suspense (outer)
└── Routes
    ├── /login (eager) - no suspense needed
    ├── /book/* (lazy) - caught by outer Suspense
    └── ProtectedRoute
        └── Layout
            └── Layout.tsx Suspense (inner)  ← catches protected pages
                └── Outlet → lazy pages
```

### Page Template Patterns

**Standard Page Template:**
```tsx
import { PageContainer } from '@/components/layout'

export default function MyPage() {
  return (
    <PageContainer className="space-y-6">
      <PageTitle
        title="Page Title"
        description="Page description"
        actions={<Button>Action</Button>}
      />
      {/* Page content */}
    </PageContainer>
  )
}
```

**Full-Height Page Template:**
```tsx
import { PageContainer } from '@/components/layout'

export default function MyTablePage() {
  return (
    <PageContainer variant="full" className="flex flex-col">
      {/* Header with own padding */}
      <div className="flex items-center justify-between p-4 border-b">
        {/* Header content */}
      </div>
      {/* Scrollable content area */}
      <div className="flex-1 overflow-auto">
        {/* Table/spreadsheet content */}
      </div>
    </PageContainer>
  )
}
```

**Full-Height Two-Column Layout (e.g., Inbox):**
```tsx
import { PageContainer } from '@/components/layout'

export default function InboxPage() {
  return (
    <PageContainer variant="full" className="flex">
      {/* Sidebar */}
      <div className="w-96 border-r flex flex-col">
        {/* Sidebar content */}
      </div>
      {/* Main content */}
      <div className="flex-1 overflow-auto">
        {/* Content */}
      </div>
    </PageContainer>
  )
}
```

### Adding New Pages

When adding new pages:

1. **Standard page** (default): Use `<PageContainer>` or `<PageContainer className="space-y-6">`
2. **Full-height page**: Use `<PageContainer variant="full">`
3. **Narrow/focused page**: Use `<PageContainer variant="narrow">`
4. **No configuration needed in Layout.tsx** - pages are self-contained

### Key Benefits

1. **No white flash** - Layout never changes during navigation
2. **Self-documenting** - Page structure is visible in the page file itself
3. **Type-safe** - TypeScript variants ensure correct usage
4. **Centralized styling** - Change padding/container in one place
5. **Scroll restoration** - Layout handles scroll reset automatically

### Files Involved

- `frontend/src/components/layout/PageContainer.tsx` - Page wrapper component
- `frontend/src/components/layout/Layout.tsx` - Stable outer shell
- `frontend/src/components/layout/index.ts` - Exports PageContainer
- `frontend/src/components/ui/page-loader.tsx` - Full-screen loading fallback
- All pages in `frontend/src/pages/` - Use PageContainer

---

## Drag-and-Drop List Pattern

### Using @dnd-kit for Sortable Lists

**Libraries:** `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`

**Purpose:** Enable drag-and-drop reordering of list items with optimistic updates and accessibility support.

### Where This Pattern Is Used

| Location | What's Draggable | Save Strategy |
|----------|------------------|---------------|
| `SequenceDetail.tsx` | Sequence Steps | Immediate (auto-saves on drop) |
| `PipelineBuilderDialog.tsx` | Pipeline Stages | Deferred (saves on form submit) |
| `DataTableSettings.tsx` | Custom Fields | Deferred (saves on "Save Changes") |

### Save Strategies

**Immediate Save (SequenceDetail):**
- Drag-drop calls mutation immediately
- Good for standalone reorder operations
- Uses optimistic updates with rollback

**Deferred Save (PipelineBuilderDialog, DataTableSettings):**
- Drag-drop updates local state only
- Changes tracked in `hasChanges` state
- Persisted when user clicks "Save Changes"
- More consistent with form-based settings pages

### Standard Implementation

**1. Imports:**
```typescript
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
```

**2. Sensors Setup:**
```typescript
const sensors = useSensors(
  useSensor(PointerSensor, {
    activationConstraint: { distance: 8 }, // 8px drag threshold
  }),
  useSensor(KeyboardSensor, {
    coordinateGetter: sortableKeyboardCoordinates,
  })
)
```

**3. Sortable Item Component:**
```typescript
function SortableItem({ item, ...props }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 1000 : 'auto',
  }

  return (
    <div ref={setNodeRef} style={style} className={cn(isDragging && 'shadow-lg ring-2 ring-primary')}>
      {/* Drag handle - only this triggers drag */}
      <button
        type="button"
        className="cursor-grab active:cursor-grabbing touch-none"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-5 w-5 text-muted-foreground" />
      </button>
      {/* Rest of item content */}
    </div>
  )
}
```

**4. DndContext Wrapper:**
```typescript
<DndContext
  sensors={sensors}
  collisionDetection={closestCenter}
  onDragEnd={handleDragEnd}
>
  <SortableContext
    items={items.map((item) => item.id)}
    strategy={verticalListSortingStrategy}
  >
    {items.map((item) => (
      <SortableItem key={item.id} item={item} />
    ))}
  </SortableContext>
</DndContext>
```

**5. Drag End Handler:**
```typescript
const handleDragEnd = (event: DragEndEvent) => {
  const { active, over } = event

  if (!over || active.id === over.id) return

  const oldIndex = items.findIndex((i) => i.id === active.id)
  const newIndex = items.findIndex((i) => i.id === over.id)

  if (oldIndex === -1 || newIndex === -1) return

  // Calculate new order
  const reordered = [...items]
  const [moved] = reordered.splice(oldIndex, 1)
  reordered.splice(newIndex, 0, moved)

  // Call mutation with new order
  reorderMutation.mutate({
    entityId: parentId,
    itemIds: reordered.map((i) => i.id),
  })
}
```

### Optimistic Updates

Reorder mutations should use optimistic updates for smooth UX:

```typescript
export function useReorderItems() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ parentId, itemIds }) => {
      const response = await api.put(`/entities/${parentId}/items/reorder`, { itemIds })
      return response.data.data.items
    },
    onSuccess: (reorderedItems, { parentId }) => {
      // Update cache with server response
      queryClient.setQueriesData(
        { queryKey: ['entities', parentId] },
        (old) => old ? { ...old, items: reorderedItems } : old
      )
      // Invalidate to ensure consistency
      queryClient.invalidateQueries({ queryKey: ['entities'] })
    },
  })
}
```

### Deferred Save Implementation (DataTableSettings Pattern)

For settings pages where reorder should save with other changes:

```typescript
// 1. Local state for order
const [localFieldOrder, setLocalFieldOrder] = useState<string[]>([])

// 2. Initialize from server data
useEffect(() => {
  if (table) {
    setLocalFieldOrder(table.fields?.map((f) => f.id) || [])
  }
}, [table])

// 3. Track order changes in hasChanges
useEffect(() => {
  const originalOrder = table?.fields?.map((f) => f.id) || []
  const orderChanged = localFieldOrder.some((id, i) => id !== originalOrder[i])
  setHasChanges(/* other changes */ || orderChanged)
}, [localFieldOrder, table])

// 4. Drag handler updates local state only
const handleDragEnd = (event: DragEndEvent) => {
  const { active, over } = event
  if (!over || active.id === over.id) return

  const oldIndex = localFieldOrder.indexOf(active.id as string)
  const newIndex = localFieldOrder.indexOf(over.id as string)

  const newOrder = [...localFieldOrder]
  const [moved] = newOrder.splice(oldIndex, 1)
  newOrder.splice(newIndex, 0, moved)

  setLocalFieldOrder(newOrder) // Local only, no API call
}

// 5. Save handler persists order with other changes
const handleSaveChanges = async () => {
  // Save other settings...
  if (orderChanged) {
    await reorderMutation.mutateAsync({ tableId, fieldIds: localFieldOrder })
  }
}

// 6. Render items in local order
const fields = localFieldOrder
  .map((id) => fieldMap.get(id))
  .filter((f): f is Field => f !== undefined)
```

### Key Design Decisions

1. **Drag handle pattern**: Only the grip icon triggers drag, not the entire item. This allows clicks/interactions on other elements.

2. **Distance constraint**: 8px threshold prevents accidental drags on mobile.

3. **Keyboard support**: `KeyboardSensor` with `sortableKeyboardCoordinates` for accessibility.

4. **Visual feedback**: `isDragging` state for opacity, shadow, and ring highlighting.

5. **Touch support**: `touch-none` class on drag handle prevents scroll conflicts.

6. **Save strategy consistency**: On settings pages, use deferred save to match other form fields. On standalone lists, use immediate save.

---

## Known Issues & Resolutions

### Issue #1: Login Page Infinite Redirect Loop

**Symptoms:**
- Login page flashes repeatedly
- Nothing is clickable
- Console shows repeated 401 errors

**Root Cause:**
The axios interceptor cleared tokens but not the Zustand persisted state. On page reload, `isAuthenticated: true` was hydrated, causing API calls with no token → 401 → redirect → repeat.

**Resolution:**
Implemented event-based auth system where interceptor dispatches `zorah:auth:logout` event, and auth store listens and clears `isAuthenticated`.

**Files Changed:**
- `frontend/src/lib/auth-events.ts` (new)
- `frontend/src/lib/api.ts`
- `frontend/src/store/auth.ts`

**Commit:** `fix: Resolve login page infinite redirect loop with auth events`

---

### Issue #2: Cross-Tenant Data Leakage on Switch

**Symptoms:**
- After switching workspaces, old data briefly appears
- Recent Activity shows items from previous tenant

**Root Cause:**
React Query cache was not cleared when switching tenants. Query keys didn't include tenant ID, causing cache collisions.

**Resolution:**
Clear entire React Query cache on tenant switch:

```typescript
queryClient.clear()
setCurrentTenant(membership.tenant)
```

**Files Changed:**
- `frontend/src/components/layout/Header.tsx`

---

### Issue #3: Dashboard Performance - 10+ Second Load

**Symptoms:**
- Dashboard takes 10+ seconds to load after login
- Multiple spinners, sequential loading

**Root Cause:**
7 parallel API calls on mount, short staleTime causing refetches, sequential dependencies for some data.

**Resolution:**
Created aggregated `/dashboard` endpoint that returns all data in single request. Added prefetching on login and hover.

**Files Changed:**
- `backend/src/modules/dashboard/` (new module)
- `frontend/src/hooks/api/useDashboard.ts` (new)
- `frontend/src/pages/Dashboard.tsx`
- `frontend/src/main.tsx` (query client config)

---

### Issue #4: Dashboard Pipeline Overview Shows Wrong Pipeline

**Symptoms:**
- Dashboard Pipeline Overview shows tenant's default pipeline
- User's preferred pipeline (set on Deals page) not reflected on Dashboard

**Root Cause:**
The `DashboardService.getPipelineData()` method was using tenant's default pipeline (`Pipeline.isDefault = true`) instead of the user's preferred pipeline stored in `TenantUser.settings.defaultPipelineId`.

**Resolution:**
Updated `getPipelineData()` to:
1. Query `TenantUser.settings` for user's `defaultPipelineId`
2. Use user's preferred pipeline if valid
3. Fall back to tenant's default pipeline if user preference not set or invalid

**Files Changed:**
- `backend/src/modules/dashboard/dashboard.service.ts`

**Commit:** `fix: Dashboard pipeline overview uses user's preferred pipeline`

---

### Issue #5: Contact-Company Relationship Missing in UI

**Symptoms:**
- No way to assign a company when creating a contact
- Contact edit dialog had no company field
- Contacts assigned to companies didn't appear correctly linked

**Root Cause:**
The frontend UI for creating and editing contacts was missing the company selector field. The backend API and database schema fully supported `companyId` on contacts, but the Contacts page and ContactDetail edit dialog simply omitted the field.

**Resolution:**
1. Created a reusable `CompanyCombobox` component with:
   - Searchable dropdown using shadcn/ui Command + Popover pattern
   - Inline company creation dialog
   - Clear selection option
   - Keyboard navigation support
2. Added `CompanyCombobox` to the create contact dialog in `Contacts.tsx`
3. Added `CompanyCombobox` to the edit contact dialog in `ContactDetail.tsx`

**Files Created:**
- `frontend/src/components/companies/CompanyCombobox.tsx`

**Files Modified:**
- `frontend/src/components/companies/index.ts` - Export new component
- `frontend/src/pages/Contacts.tsx` - Add company selector to create dialog
- `frontend/src/pages/ContactDetail.tsx` - Add company selector to edit dialog

**Component Usage:**
```tsx
import { CompanyCombobox } from '@/components/companies'

<CompanyCombobox
  value={companyId}
  onChange={(id, company) => setCompanyId(id)}
  placeholder="Select or create company..."
  allowClear={true}
/>
```

---

### Issue #6: Company Detail Page Not Showing Associated Contacts

**Symptoms:**
- Company detail page shows "No contacts associated with this company"
- Contacts with `companyId` set to the company don't appear in the contacts list
- The count shows 0 even when contacts exist

**Root Cause:**
The frontend `useCompanyContacts` hook expected a different response shape than what the backend returns.

**Backend returns:**
```typescript
{
  success: true,
  data: {
    contacts: [...],
    pagination: {...}
  }
}
```

**Frontend expected:**
```typescript
{
  success: true,
  data: Contact[]  // Direct array
}
```

The hook was doing `response.data.data` expecting an array, but got an object with `contacts` and `pagination` properties. When checking `contacts?.length`, it was checking the length of an object (undefined), not an array.

**Resolution:**
Updated `useCompanyContacts` hook to:
1. Define proper `CompanyContactsListResponse` interface matching backend structure
2. Extract `response.data.data.contacts` instead of `response.data.data`

**Files Modified:**
- `frontend/src/hooks/api/useCompanies.ts` - Fixed response type and extraction

**Before:**
```typescript
const response = await api.get<ApiResponse<Contact[]>>(`/companies/${id}/contacts`)
return response.data.data  // Returned { contacts: [...], pagination: {...} }
```

**After:**
```typescript
const response = await api.get<CompanyContactsListResponse>(`/companies/${id}/contacts`)
return response.data.data.contacts  // Returns Contact[]
```

---

### Issue #7: Add Deal Dialog - Linked Company-Contact Selection

**Symptoms:**
- When creating a deal, selecting a company doesn't filter the contacts dropdown
- Selecting a contact doesn't auto-fill the company field
- Users can accidentally assign contacts to deals with unrelated companies

**Root Cause:**
The `CreateDealDialog` component had independent Company and Contact dropdowns with no interaction between them. The local `Contact` interface also didn't include the `company` field.

**Resolution:**
Updated `CreateDealDialog` to implement bidirectional linking:

1. **Company → Contact filtering**: When a company is selected, the contacts dropdown only shows contacts belonging to that company
2. **Contact → Company auto-fill**: When a contact with a company is selected, the company field is automatically populated
3. **Contact clearing on company change**: If the user changes the company and the selected contact doesn't belong to the new company, the contact selection is cleared
4. **Clear selection option**: Added a "Clear selection" option to the company dropdown
5. **Helpful UI feedback**: Shows count of filtered contacts when a company is selected

**Files Modified:**
- `frontend/src/components/deals/CreateDealDialog.tsx`

**Key Changes:**
```typescript
// Added company to local Contact interface
interface Contact {
  id: string
  firstName: string
  lastName: string
  company?: { id: string; name: string } | null
}

// Filter contacts based on selected company
const filteredContacts = useMemo(() => {
  if (!watchedCompanyId) return contacts
  return contacts.filter((contact) => contact.company?.id === watchedCompanyId)
}, [contacts, watchedCompanyId])

// Auto-fill company when contact is selected
useEffect(() => {
  if (watchedContactId) {
    const selectedContact = contacts.find((c) => c.id === watchedContactId)
    if (selectedContact?.company?.id && !watchedCompanyId) {
      setValue('companyId', selectedContact.company.id)
    }
  }
}, [watchedContactId, contacts, watchedCompanyId, setValue])

// Clear contact when company changes (if contact doesn't belong to new company)
useEffect(() => {
  if (watchedCompanyId && watchedContactId) {
    const selectedContact = contacts.find((c) => c.id === watchedContactId)
    if (selectedContact && selectedContact.company?.id !== watchedCompanyId) {
      setValue('contactId', undefined)
    }
  }
}, [watchedCompanyId, watchedContactId, contacts, setValue])
```

**User Experience:**
- Selecting company first → contacts dropdown shows only contacts from that company
- Selecting contact first → if contact belongs to a company, company field auto-fills
- Changing company → clears contact if they don't match
- UI shows "Showing X contacts from selected company" when filtered

---

### Issue #8: CompanyCombobox Styling Inconsistencies

**Symptoms:**
- Company dropdown was wider than the trigger button
- Company input had different height/padding than other Select inputs
- Clear selection wasn't working (visual state didn't update)

**Root Causes:**
1. `PopoverContent` had hardcoded `w-[300px]` instead of matching trigger width
2. Button default `h-9` vs SelectTrigger's `h-10`
3. Radix Select doesn't support clearing to `undefined` - it keeps showing the last value

**Resolutions:**

1. **Dropdown width:** Changed to `w-[var(--radix-popover-trigger-width)]` to match trigger
2. **Height/padding:** Added `h-10 px-3 hover:bg-background` to match SelectTrigger styling
3. **Clear selection:** Replaced Select with CompanyCombobox (Command+Popover pattern supports clearing)

**Files Modified:**
- `frontend/src/components/companies/CompanyCombobox.tsx`
- `frontend/src/components/deals/CreateDealDialog.tsx`

---

### Issue #9: CommandInput Focus Ring Override

**Symptoms:**
- Green outline appeared on CommandInput when focused
- Redundant since cursor caret already indicates focus

**Root Cause:**
Global CSS rule `:focus-visible { outline: 2px solid hsl(var(--ring)); }` in `globals.css` was overriding the component's `outline-none` class due to CSS specificity.

**Resolution:**
Added `focus-visible:outline-none` to CommandInput in `command.tsx` to properly override the global rule.

**Files Modified:**
- `frontend/src/components/ui/command.tsx`

---

### Issue #10: Focus Ring Color Not Following Workspace Accent

**Symptoms:**
- Focus rings (outlines on buttons, inputs, etc.) always showed green regardless of workspace accent color
- Other accent elements (buttons, links) correctly used the workspace color

**Root Cause:**
The `applyAccentToDOM` function in both `AccentColorProvider.tsx` and `useAccentColor.ts` was updating `--primary` and `--brand` CSS variables, but NOT `--ring` or `--sidebar-ring`. These remained hardcoded as green (`127 46% 44%`) in `globals.css`.

**Resolution:**
Added `--ring` and `--sidebar-ring` to the CSS variables updated by `applyAccentToDOM`:

```typescript
root.style.setProperty('--ring', cssVar)
root.style.setProperty('--sidebar-ring', cssVar)
```

**Files Modified:**
- `frontend/src/providers/AccentColorProvider.tsx`
- `frontend/src/hooks/useAccentColor.ts`

**CSS Variables Now Updated by Accent System:**
| Variable | Purpose |
|----------|---------|
| `--primary` | Primary accent color |
| `--primary-foreground` | Contrast color for primary |
| `--ring` | Focus outline color |
| `--sidebar-ring` | Sidebar focus outline color |
| `--brand` | Explicit brand color alias |
| `--brand-foreground` | Contrast color for brand |

---

### Issue #11: Pipeline Stages Not Draggable

**Symptoms:**
- Pipeline stages in the Create/Edit Pipeline dialog could not be reordered
- Users had to delete and recreate stages to change order
- No visual feedback for drag operations

**Root Cause:**
The `PipelineBuilderDialog` component was missing the drag-and-drop implementation. While `@dnd-kit/core` and `@dnd-kit/sortable` were already installed, the component wasn't using them.

**Resolution:**
Implemented full drag-and-drop functionality using @dnd-kit:

1. **Added DnD imports and sensors:**
   - `DndContext`, `closestCenter`, `KeyboardSensor`, `PointerSensor` from `@dnd-kit/core`
   - `SortableContext`, `useSortable`, `verticalListSortingStrategy` from `@dnd-kit/sortable`
   - `CSS` from `@dnd-kit/utilities` for transforms

2. **Created `SortableStageItem` component** with:
   - `useSortable` hook for drag state and handlers
   - Drag handle with `GripVertical` icon
   - CSS transform for smooth optimistic visual feedback
   - Visual indicators during drag (opacity, shadow, ring)

3. **Wrapped stages list** in `DndContext` and `SortableContext`

4. **Used `move()` from `useFieldArray`** - React Hook Form's built-in array reordering function

**Files Modified:**
- `frontend/src/components/pipelines/PipelineBuilderDialog.tsx`

**Key Implementation Details:**
```typescript
// Sensors for pointer and keyboard accessibility
const sensors = useSensors(
  useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
)

// Drag end handler using useFieldArray's move()
const handleDragEnd = (event: DragEndEvent) => {
  const { active, over } = event
  if (over && active.id !== over.id) {
    const oldIndex = fields.findIndex((f) => f.id === active.id)
    const newIndex = fields.findIndex((f) => f.id === over.id)
    if (oldIndex !== -1 && newIndex !== -1) {
      move(oldIndex, newIndex)
    }
  }
}

// SortableStageItem uses useSortable for optimistic UI
const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
const style = {
  transform: CSS.Transform.toString(transform),
  transition,
  opacity: isDragging ? 0.5 : 1,
}
```

**User Experience:**
- Drag handle appears on the left of each stage
- Smooth visual feedback during drag (opacity change, shadow)
- Keyboard accessible (Tab to handle, Space/Enter to pick up, arrows to move)
- Order is preserved when saving the pipeline

---

### Issue #12: Pipeline Stage Colors Not Displaying on Kanban

**Symptoms:**
- Pipeline stages created with custom colors (e.g., blue, purple, orange)
- Kanban board shows all stage dots with the same default color
- Colors set in Pipeline Builder dialog are ignored

**Root Cause:**
The kanban board was using a hardcoded `getStageColor(stage.name)` function that mapped stage names to Tailwind CSS classes. This function:
1. Only recognized a fixed set of stage names ("Qualification", "Discovery", "Proposal", etc.)
2. Returned a hardcoded Tailwind class based on exact name match
3. Fell back to `bg-primary` for unrecognized names
4. **Completely ignored** the `stage.color` hex value from the database

```typescript
// BEFORE: Hardcoded stage color mapping (PROBLEM)
export const STAGE_COLORS: Record<string, string> = {
  Qualification: 'bg-slate-500',
  Discovery: 'bg-blue-500',
  Proposal: 'bg-violet-500',
  // ...
}

export function getStageColor(stageName: string): string {
  return STAGE_COLORS[stageName] || 'bg-primary'  // Ignores actual color!
}
```

**Data Flow Analysis:**
```
PipelineBuilderDialog → stage.color (#3b82f6)
                      ↓
Backend validates & stores → DB (PipelineStage.color)
                      ↓
GET /deals/kanban → Response includes color
                      ↓
KanbanColumn.color = "#3b82f6" ← Correct!
                      ↓
getStageColor(stage.name) → Ignores color, returns 'bg-primary' ← BUG!
```

**Resolution:**
Replaced `getStageColor(stage.name)` with inline style using the actual hex color:

```typescript
// BEFORE
<div className={cn('h-2 w-2 rounded-full', getStageColor(stage.name))} />

// AFTER
<div className="h-2 w-2 rounded-full" style={{ backgroundColor: stage.color }} />
```

**Files Modified:**
- `frontend/src/pages/Deals.tsx` - Line 363: Kanban stage header color dot
- `frontend/src/components/deals/KanbanBoard.tsx` - Line 86: Same fix
- `frontend/src/components/deals/DealsTable.tsx` - Line 60: Deal row stage color dot (uses `deal.stage?.color`)

**Why Inline Style Over Tailwind?**
- Stage colors are dynamic, user-defined hex values (e.g., `#3b82f6`)
- Tailwind classes are compiled at build time
- Can't use `bg-[${color}]` syntax dynamically
- Inline `style={{ backgroundColor: color }}` is the correct pattern for dynamic colors

**Cleanup:**
- Removed `getStageColor` imports from modified files
- Removed unused `cn` import from DealsTable.tsx
- Kept `STAGE_COLORS` and `getStageColor` exports in types.ts for backward compatibility

---

### Issue #13: Select Placeholder Text Not Styled as Muted/Grey

**Symptoms:**
- Select dropdowns (Pipeline, Stage, Contact) showed placeholder text in full black
- Input fields showed placeholder text in muted grey
- Visual inconsistency between form field types

**Root Cause:**
The shadcn/ui `SelectTrigger` component used `placeholder:text-muted-foreground` CSS selector, which is a pseudo-element that **only works for HTML `<input>` elements**. Since `SelectTrigger` renders as a `<button>` element, this selector had no effect.

**Resolution:**
Changed the CSS selector to use Radix UI's data attribute:

```typescript
// BEFORE (doesn't work on buttons)
"placeholder:text-muted-foreground"

// AFTER (uses Radix data attribute)
"data-[placeholder]:text-muted-foreground"
```

Radix UI automatically adds the `data-placeholder` attribute to `SelectTrigger` when the placeholder is being shown (no value selected).

**Files Modified:**
- `frontend/src/components/ui/select.tsx` - Line 19: Updated SelectTrigger className

**Global Impact - Components Using This Fix:**

This single-line fix automatically applies to all 35+ files using the Select component:

| Category | Files Affected |
|----------|---------------|
| Deals | `CreateDealDialog.tsx`, `DealCard.tsx`, `Deals.tsx`, `DealDetail.tsx` |
| Contacts | `ContactDetail.tsx` |
| Companies | `CompanyDetail.tsx`, `EditCompanyDialog.tsx`, `AddDealToCompanyDialog.tsx` |
| Products | `ProductDetail.tsx` |
| Quotes | `Quotes.tsx`, `QuoteBuilder.tsx`, `QuoteTemplateBuilder.tsx` |
| Sequences | `Sequences.tsx`, `SequenceDetail.tsx` |
| Data Builder | `FilterBuilder.tsx`, `ImportModal.tsx`, `RecordModal.tsx`, `AddFieldModal.tsx`, `FieldEditorModal.tsx` |
| Knowledge Base | `Knowledge.tsx`, `KnowledgeDetail.tsx`, `KnowledgeSettings.tsx`, `UploadDialog.tsx` |
| Settings | `TeamSettings.tsx`, `TenantSettings.tsx` |
| Scheduler | `SchedulerSettings.tsx`, `AvailabilityEditor.tsx`, `MeetingTypeForm.tsx` |
| Other | `Inbox.tsx`, `ImportExport.tsx`, `Calls.tsx`, `Activities/ActivityForm.tsx`, `CustomFieldInput.tsx`, `CustomFieldFormDialog.tsx` |

**Note on Other Dropdown Patterns:**

1. **CompanyCombobox** - Uses Button+Popover+Command pattern, handles placeholder styling manually via `!selectedCompany && 'text-muted-foreground'`
2. **Native `<select>` elements** - Found in `Products.tsx` and `Companies.tsx`, these have default values and don't require placeholder styling
3. **ColorPicker** - Specialized color selection component, not a dropdown selector

**Reference:**
- [Radix UI Select Documentation](https://www.radix-ui.com/primitives/docs/components/select)
- [shadcn/ui Issue #574](https://github.com/shadcn-ui/ui/issues/574)
- [shadcn/ui PR #6060](https://github.com/shadcn-ui/ui/pull/6060)

---

### Issue #14: DealDetail Edit Button Crash (Missing Route)

**Symptom:**
Clicking the "Edit" button on individual deal pages (`/deals/:id`) caused the app to crash/show a blank page.

**Root Cause:**
The DealDetail page contained a `<Link to={`/deals/${deal.id}/edit`}>` but no corresponding route existed in App.tsx. Routes only had `<Route path="deals/:id" element={<DealDetail />} />`.

**Analysis:**
- QuoteBuilder has a proper edit route: `/quotes/:id/edit`
- DealDetail was trying to follow the same pattern but the route was never created
- Pattern mismatch: some entities use inline/modal editing, others use dedicated pages

**Solution:**
Implement inline modal editing for deals (consistent with Add Deal pattern):

1. Created `EditDealDialog` component (`frontend/src/components/deals/EditDealDialog.tsx`)
   - Reuses same field structure as `CreateDealDialog`
   - Pre-populates form with existing deal data
   - Uses `useUpdateDeal` mutation hook

2. Updated `DealDetail.tsx`:
   - Changed Edit button from `<Link>` to `<Button onClick={...}>`
   - Added `editDialogOpen` state
   - Added `handleUpdateDeal` handler
   - Added `EditDealDialog` component

3. Added required data hooks:
   - `useCompanies`, `useContacts`, `useTeamMembers` for dialog dropdowns

**Files Modified:**
- `frontend/src/components/deals/EditDealDialog.tsx` (new)
- `frontend/src/components/deals/index.ts`
- `frontend/src/pages/DealDetail.tsx`

**Pattern Established:**
For entity detail pages, prefer inline modal editing when:
- The edit form is relatively simple (single dialog fits)
- The create form already exists as a dialog
- Avoiding route complexity is preferred

Use dedicated edit pages/routes when:
- The edit form is complex (multi-step, tabs, etc.)
- The entity has significant nested editing (like QuoteBuilder with line items)

---

### Issue #15: Custom Fields Not Appearing in Deal/Company Forms

**Symptom:**
Custom fields defined in Settings > Custom Fields were not visible or editable on:
- Add Deal dialog
- Edit Deal dialog
- Deal detail page (display)
- Edit Company dialog
- Company detail page (display)

**Root Cause:**
The custom fields UI infrastructure existed (`CustomFieldsSection`, `CustomFieldsDisplay`, `useCrmCustomFields`) but was only integrated into Contacts. Deals and Companies were missing the integration.

**Backend Support:**
- Already present: `customFields: Record<string, unknown>` in Prisma schema
- Already present: `customFields` in create/update Zod schemas
- Already present: API endpoints for custom field definitions

**Solution:**
Followed the existing pattern from ContactDetail/ContactEditDialog:

**For Deals:**
1. `CreateDealDialog.tsx`:
   - Added `useState` for `customFields`
   - Added `CustomFieldsSection` component in form
   - Extended `CreateDealFormData` type to include `customFields`
   - Pass `customFields` to parent on submit

2. `EditDealDialog.tsx`:
   - Added `customFields` state initialized from `deal.customFields`
   - Added `CustomFieldsSection` component in form
   - Extended `EditDealFormData` type
   - Reset `customFields` when deal changes

3. `DealDetail.tsx`:
   - Added `CustomFieldsDisplay` in sidebar
   - Pass `customFields` in update handler

4. `Deals.tsx`:
   - Include `customFields` in create deal API call

**For Companies:**
1. `EditCompanyDialog.tsx`:
   - Added `customFields` state
   - Added `CustomFieldsSection` component
   - Include in update payload

2. `CompanyDetail.tsx`:
   - Added `CustomFieldsDisplay` in sidebar

**Files Modified:**
- `frontend/src/components/deals/CreateDealDialog.tsx`
- `frontend/src/components/deals/EditDealDialog.tsx`
- `frontend/src/components/deals/index.ts`
- `frontend/src/pages/Deals.tsx`
- `frontend/src/pages/DealDetail.tsx`
- `frontend/src/components/companies/EditCompanyDialog.tsx`
- `frontend/src/pages/CompanyDetail.tsx`

**Pattern Established:**
For CRM entities supporting custom fields:

1. **Display (read-only)**: Use `CustomFieldsDisplay` component
   ```tsx
   {entity.customFields && Object.keys(entity.customFields).length > 0 && (
     <CustomFieldsDisplay
       entityType="deal" // or "company" or "contact"
       values={entity.customFields}
     />
   )}
   ```

2. **Edit (forms)**: Use `CustomFieldsSection` component with state
   ```tsx
   const [customFields, setCustomFields] = useState(entity.customFields || {})

   // In form:
   <CustomFieldsSection
     entityType="deal"
     values={customFields}
     onChange={setCustomFields}
   />

   // On submit:
   await onSubmit({ ...formData, customFields })
   ```

---

### Issue #16: Custom Field Label Text Size Mismatch

**Symptom:**
Custom field labels (e.g., "Sentiment") appeared larger than native field labels (e.g., "Expected Close", "Weighted Value") on entity detail pages. The inconsistency was visible on Deal, Company, and Contact detail pages.

**Root Cause:**
The `CustomFieldDisplay` component in `frontend/src/components/custom-fields/CustomFieldDisplay.tsx` used `text-sm` (14px) for label styling, while the detail pages use `text-xs` (12px) for their native field labels.

**Styling Pattern on Detail Pages:**
- Labels: `text-xs text-muted-foreground` (12px, gray)
- Values: `text-sm` (14px)

**Solution:**
Changed both `<dt>` label elements in `CustomFieldDisplay.tsx` from `text-sm` to `text-xs`:

```tsx
// Line 23 (empty value state):
<dt className="text-xs text-muted-foreground">{name}</dt>

// Line 115 (main return):
<dt className="text-xs text-muted-foreground">{name}</dt>
```

**Files Modified:**
- `frontend/src/components/custom-fields/CustomFieldDisplay.tsx` (lines 23, 115)

**Impact:**
This single-file fix ensures consistent label sizing across all three entity types (Contacts, Deals, Companies) since they all use the same `CustomFieldDisplay` component.

---

### Issue #17: ColorPicker Spamming API on Drag

**Symptom:**
In Settings > Appearance, dragging the custom color picker selector caused the system to become unresponsive. Every pixel movement of the color selector triggered an API call to save the accent color, causing:
- Hundreds of API requests in seconds
- Toast notification spam ("Accent color updated")
- Backend overload
- Poor user experience

**Root Cause:**
The `ColorPicker` component called `onChange` on every mouse drag movement:

1. User drags selector in saturation/lightness canvas or hue slider
2. `onMouseMove` → `handleMouseEvent` → internal `onChange(s, l)`
3. `handleHslChange` converts HSL to hex and calls the prop `onChange(hex)`
4. In Settings.tsx, `onChange={handleAccentColorChange}` triggers `setAccentColor(hexColor)`
5. `setAccentColor` calls `updateTenantMutation.mutateAsync()` - an API call

**Solution:**
Modified `ColorPicker` to defer `onChange` until the popover closes:

1. **Removed immediate `onChange` calls** from:
   - `handleHslChange` - now only updates local state (HSL + hex input)
   - `handleHexInputChange` - now only updates local state
   - `handlePresetClick` - now only updates local state

2. **Added `handleOpenChange` callback** that commits the color when popover closes:
   ```tsx
   const handleOpenChange = useCallback(
     (open: boolean) => {
       if (!open && isValidHex(hexInput) && hexInput.toLowerCase() !== value.toLowerCase()) {
         // Closing with a valid, changed color - commit it
         onChange(hexInput)
       }
       setIsOpen(open)
     },
     [hexInput, value, onChange]
   )
   ```

3. **Popover uses new handler**: `<Popover open={isOpen} onOpenChange={handleOpenChange}>`

**Behavior After Fix:**
- **Dragging**: Updates local preview only (no API calls)
- **"Done" button**: Closes popover → triggers single `onChange` → single API save
- **Click outside**: Closes popover → triggers single `onChange` → single API save
- **Preset buttons in Settings.tsx** (outside the ColorPicker): Still save immediately (separate click handlers)

**Files Modified:**
- `frontend/src/components/ui/color-picker.tsx`

**Note:**
The separate `ColorPicker` component in `QuoteTemplateBuilder.tsx` is unaffected - it's a simpler text input + preset buttons, not a canvas-based drag picker, and doesn't trigger API saves on change.

**Follow-up Fix (Issue #17b):**
The initial fix had a bug where the "Done" button didn't save the color. The button was calling `setIsOpen(false)` directly, which bypasses `handleOpenChange`. When state is set directly, Radix Popover's `onOpenChange` callback is not triggered - it only fires when the Popover itself initiates the close (click outside, Escape key, etc.).

**Solution:** Changed the Done button from `onClick={() => setIsOpen(false)}` to `onClick={() => handleOpenChange(false)}` to ensure the commit logic runs.

**Lesson Learned:** When using controlled Radix UI components with custom close logic in `onOpenChange`, always call the handler function rather than setting state directly.

---

### Issue #18: System Theme Not Resetting to Defaults

**Symptom:**
In Settings > Appearance, clicking "System" only changed the theme to follow OS preference (same behavior as selecting Light when OS is in light mode). It did not reset the workspace accent color to the default green (#10b981).

**Expected Behavior:**
"System" should reset to full system defaults:
1. Theme follows OS preference (light/dark based on system setting)
2. Accent color resets to default green (#10b981) - workspace-level, owner-only

**Root Cause:**
The System button was using the same `onClick={() => setTheme('system')}` handler as Light and Dark. It only changed the user-level theme preference without touching the workspace-level accent color.

**Solution:**
Created a dedicated `handleSystemReset` function that:
1. Sets theme to 'system' (user-level, always applied)
2. Calls `resetAccentColor()` if user is owner (workspace-level)

```tsx
const handleSystemReset = async () => {
  // Always set theme to system (user-level preference)
  setTheme('system')

  // Reset accent color to default if owner (workspace-level)
  if (isOwner) {
    try {
      await resetAccentColor()
      toast.success('Reset to system defaults')
    } catch (error) {
      toast.error('Failed to reset accent color')
    }
  }
}
```

**UI Changes:**
- System button now uses `handleSystemReset` instead of `setTheme('system')`
- System button shows "Resets accent color" hint for owners
- System button is disabled during accent color save operation

**Files Modified:**
- `frontend/src/pages/Settings.tsx`

**Behavior After Fix:**

| User Role | Theme Change | Accent Color Change |
|-----------|--------------|---------------------|
| Owner | Sets to 'system' | Resets to #10b981 |
| Non-owner | Sets to 'system' | No change (no permission) |

**Architecture Note:**
This maintains the separation of concerns:
- Theme: User-level preference stored in `user.preferences.theme`
- Accent Color: Workspace-level setting stored in `tenant.branding.primaryColor`

The `resetAccentColor()` function (from `useAccentColor` hook) sets `primaryColor: null`, which causes the system to fall back to the default green (#10b981).

---

### Issue #19: Apply User Preferences Immediately After Login

**Symptom:**
After logging in, users would briefly see the default theme (system/light) and accent color (green) before their actual preferences were applied. This caused a visual "flash" when navigating to the dashboard.

**Root Cause:**
The login response contains all necessary preference data:
- `user.preferences.theme` - user's light/dark/system preference
- `tenants[0].tenant.branding.primaryColor` - workspace accent color

However, preferences were only applied after:
1. Navigation to dashboard completed
2. `useTheme` hook initialized from user preferences
3. `AccentColorProvider` fetched tenant data via API

This caused a delay where default styling was visible.

**Solution:**
Apply preferences immediately in the auth store's `login` and `register` functions, right after setting state but before navigation:

```tsx
// In auth.ts login function, after set({...})

// Apply user preferences immediately after login
if (user.preferences?.theme) {
  applyTheme(user.preferences.theme)
}

// Apply workspace accent color from tenant branding
const accentColor = defaultTenant?.branding?.primaryColor
if (accentColor && isValidHex(accentColor)) {
  applyAccentToDOM(accentColor)
} else {
  applyAccentToDOM(DEFAULT_ACCENT_HEX)
}
```

**Code Consolidation:**
The `applyAccentToDOM` function was duplicated in:
- `hooks/useAccentColor.ts`
- `providers/AccentColorProvider.tsx`

Extracted to `utils/colors.ts` as a shared utility:
- `applyAccentToDOM(hexColor: string): void`
- `DEFAULT_ACCENT_HEX = '#10b981'`

**Files Modified:**
- `frontend/src/utils/colors.ts` - Added `applyAccentToDOM` and `DEFAULT_ACCENT_HEX`
- `frontend/src/hooks/useAccentColor.ts` - Import from utils instead of local definition
- `frontend/src/providers/AccentColorProvider.tsx` - Import from utils instead of local definition
- `frontend/src/store/auth.ts` - Apply preferences in `login` and `register` functions

**Behavior After Fix:**
1. User enters credentials and clicks "Sign in"
2. Login API returns user + tenant data with preferences
3. **Immediately** apply theme and accent color to DOM
4. Navigate to dashboard with correct styling already active
5. No visual flash of default colors

**Architecture Note:**
This approach keeps the existing hooks and providers for ongoing preference management (changes, tenant switching), while ensuring immediate application at the authentication boundary.

---

## Best Practices

### 1. State Management

- Use Zustand for client-side state
- Use React Query for server state
- Clear caches appropriately on context switches
- Never persist sensitive tokens in Zustand (use localStorage directly)

### 2. Authentication

- Dispatch events for auth state changes
- Listen in stores that need to respond
- Always clear all auth state together (tokens + Zustand)

### 3. Multi-Tenancy

- Always include tenant ID in API requests
- Clear caches when switching tenants
- Consider tenant ID in query keys for critical data

### 4. Error Handling

- Centralize auth error handling in axios interceptor
- Use event-based communication for cross-cutting concerns
- Log errors in development, not production

### 5. Performance

- Aggregate endpoints for dashboard-style pages
- Use staleTime appropriately (5 minutes default)
- Prefetch on login and hover for common routes
- Disable refetchOnWindowFocus for most queries

### 6. User Preferences

- Store user-level preferences in `TenantUser.settings` (per-tenant, per-user)
- Backend services should check user preferences before falling back to tenant/system defaults
- Priority order: User preference → Tenant default → System default
- Example: Dashboard pipeline shows user's preferred pipeline, not tenant's default

### 7. Reusable UI Components

#### The Power of Centralized Components

One of the most impactful architectural decisions is maintaining a single source of truth for UI components. When components are properly centralized in `components/ui/`, a single fix or enhancement automatically propagates to every usage across the application.

**Key Principle:** Fix once, benefit everywhere.

#### Case Study: Select Placeholder Styling

A single character change in `select.tsx` fixed placeholder styling across 35+ files:

```typescript
// One line changed in components/ui/select.tsx
"data-[placeholder]:text-muted-foreground"

// Automatically fixed in:
// - CreateDealDialog, DealCard, Deals, DealDetail
// - ContactDetail, CompanyDetail, EditCompanyDialog
// - Quotes, QuoteBuilder, QuoteTemplateBuilder
// - TeamSettings, TenantSettings
// - ...and 25+ more files
```

Without centralization, this would have required 35+ individual file edits.

#### Guidelines for Component Architecture

| Do | Don't |
|----|-------|
| Import from `@/components/ui/` | Copy component code into feature files |
| Extend via `className` prop | Modify base components for specific use cases |
| Create wrapper components for specialized behavior | Add feature-specific logic to base components |
| Use consistent prop patterns (`value`, `onChange`) | Invent new prop names for each component |

#### When to Create a Wrapper vs Extend Base

**Create a wrapper component when:**
- You need domain-specific behavior (e.g., `CompanyCombobox` wraps Command+Popover)
- The component needs to fetch its own data
- You're combining multiple base components into a reusable pattern

**Extend the base component when:**
- You only need styling changes (use `className` prop)
- You need to add a single prop or behavior that benefits all usages

#### Component Inventory Pattern

When fixing a UI issue, always audit the full impact:

```bash
# Find all usages of a component
grep -r "SelectTrigger\|SelectValue" frontend/src --include="*.tsx" -l

# Check for alternative patterns that might be missed
grep -r "role=\"combobox\"\|<select" frontend/src --include="*.tsx"
```

This ensures:
1. The fix applies to all intended usages
2. You identify any custom implementations that might need separate fixes
3. Documentation accurately reflects the scope of changes

#### Consistency Checklist for UI Components

When modifying shared components, verify:

- [ ] All usages receive the fix (search codebase)
- [ ] No custom implementations bypass the component
- [ ] Styling is consistent with similar components
- [ ] Accessibility attributes are preserved
- [ ] Dark mode compatibility is maintained
- [ ] The change doesn't break existing customizations via `className`

### 8. Centralization Principles

Beyond UI components, centralization applies to configuration, constants, styling, and shared utilities. The core principle is **single source of truth** - every piece of information should be defined once and referenced everywhere.

#### Why Centralize?

| Problem | Impact | Centralized Solution |
|---------|--------|---------------------|
| Hardcoded values in multiple files | Values drift out of sync | Define in `constants.ts`, import everywhere |
| Inconsistent styling (sizes, spacing, colors) | Visual inconsistency, harder maintenance | Shared components or Tailwind `@apply` classes |
| Duplicated configuration (navigation, routes) | Updates require multiple file edits | Single config object, derive variations |
| Copy-pasted logic | Bug fixes don't propagate | Shared hooks or utility functions |

#### Case Study: Navigation Configuration

The navigation menu items were defined in two places:
1. `Sidebar.tsx` - Main navigation array with icons
2. `Header.tsx` - Page titles mapping for breadcrumbs

When new pages were added, both had to be updated. If one was missed, the header showed "Page" instead of the actual page name.

**Solution:** Single source of truth in `constants.ts`:

```typescript
// frontend/src/lib/constants.ts
export const NAVIGATION_ITEMS = [
  { name: 'Dashboard', href: '/' },
  { name: 'Inbox', href: '/inbox' },
  { name: 'Contacts', href: '/contacts' },
  // ... all items
] as const

export function getPageTitle(pathname: string): string {
  // Derive from navigation items, never hardcode
}
```

Now `Sidebar.tsx` adds icons, `Header.tsx` uses `getPageTitle()`, and adding a page requires only one file change.

#### Case Study: PageTitle Component

Page headers across 17+ pages had inconsistent text sizes:
- `text-3xl font-bold tracking-tight` (8 pages)
- `text-2xl font-bold` (12 pages)
- `text-xl font-bold` (1 page)

**Solution:** Centralized `PageTitle` component:

```tsx
// frontend/src/components/ui/page-title.tsx
const PageTitle = React.forwardRef<HTMLDivElement, PageTitleProps>(
  ({ title, description, actions, className, ...props }, ref) => (
    <div className={cn('flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between', className)}>
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {description && <p className="text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  )
)
```

Now all pages import this component. Changing the heading size system-wide requires editing one line.

#### When to Centralize

| Scenario | Action |
|----------|--------|
| Same value appears in 2+ files | Extract to `constants.ts` |
| Same styling pattern in 3+ places | Create component or Tailwind utility |
| Same API response transformation | Create typed hook or utility |
| Same validation logic | Create shared validator function |
| Same UI pattern with variations | Create component with props |

#### Where to Put Shared Code

| Type | Location | Example |
|------|----------|---------|
| Constants & config | `src/lib/constants.ts` | Navigation items, feature flags |
| UI components | `src/components/ui/` | Button, Card, PageTitle |
| Utility functions | `src/utils/` | `cn()`, `formatCurrency()` |
| API hooks | `src/hooks/api/` | `useContacts()`, `useDashboard()` |
| Type definitions | `src/types/` | API response types |

#### Anti-Patterns to Avoid

1. **Inline magic numbers**
   ```tsx
   // Bad
   <div className="max-w-4xl">

   // Good - define in constants if used multiple times
   <div className={CONTENT_MAX_WIDTH}>
   ```

2. **Copy-pasting components**
   ```tsx
   // Bad - copied the entire Button into a feature folder
   // Good - import from ui/ and extend via className
   ```

3. **Inconsistent prop names**
   ```tsx
   // Bad - different names for same concept
   <MyComponent onUpdate={...} />
   <OtherComponent handleChange={...} />
   <ThirdComponent setValue={...} />

   // Good - consistent naming
   <MyComponent onChange={...} />
   <OtherComponent onChange={...} />
   ```

4. **Feature-specific constants**
   ```tsx
   // Bad - defining in the component
   const COLORS = ['red', 'blue', 'green']

   // Good - if used elsewhere, extract
   import { AVAILABLE_COLORS } from '@/lib/constants'
   ```

#### Benefits Summary

- **Consistency:** UI looks and behaves uniformly
- **Maintainability:** One change propagates everywhere
- **Discoverability:** Developers know where to find things
- **Testability:** Shared logic can be unit tested once
- **Onboarding:** New developers learn one pattern, not many

---

### Issue #20: Change Password UX - Inline Errors and Visibility Toggles

**Symptom:**
The Change Password form in Settings > Profile had poor UX:
1. Validation errors only shown as toast notifications, not inline under fields
2. Backend error "Current password is incorrect" shown as generic toast
3. No way to toggle password visibility (all fields were `type="password"`)

**Root Cause:**
The original implementation used simple validation with `toast.error()` for all feedback:

```tsx
// Old pattern - toast only
if (!currentPassword) {
  toast.error('Current password is required')
  return
}
```

This follows an anti-pattern where:
- Users can't see which field has the error
- Error messages disappear after toast timeout
- No visual indication on the input itself
- Backend errors aren't mapped to specific fields

**Solution:**
Implemented inline validation with visibility toggles:

1. **Added error state interface:**
```tsx
interface PasswordErrors {
  currentPassword?: string
  newPassword?: string
  confirmPassword?: string
}
const [passwordErrors, setPasswordErrors] = useState<PasswordErrors>({})
```

2. **Added visibility toggle state for each field:**
```tsx
const [showCurrentPassword, setShowCurrentPassword] = useState(false)
const [showNewPassword, setShowNewPassword] = useState(false)
const [showConfirmPassword, setShowConfirmPassword] = useState(false)
```

3. **Updated validation to set inline errors:**
```tsx
const errors: PasswordErrors = {}

if (!currentPassword) {
  errors.currentPassword = 'Current password is required'
}
if (newPassword.length < 8) {
  errors.newPassword = 'Password must be at least 8 characters'
}
if (newPassword !== confirmPassword) {
  errors.confirmPassword = 'Passwords do not match'
}

if (Object.keys(errors).length > 0) {
  setPasswordErrors(errors)
  return
}
```

4. **Backend error mapping:**
```tsx
catch (error: unknown) {
  const err = error as { response?: { data?: { message?: string; error?: { message?: string } } } }
  // Backend returns message at data.message OR data.error.message depending on error type
  const message = err.response?.data?.message || err.response?.data?.error?.message || 'Failed to change password'

  // Map backend error to inline display
  if (message.toLowerCase().includes('current password is incorrect')) {
    setPasswordErrors({ currentPassword: 'Current password is incorrect' })
  } else {
    toast.error(message)  // Only toast for unexpected errors
  }
}
```

**Important:** The backend error response structure varies:
- Fastify's error handler returns: `{ statusCode, code, error, message }` (message at root level)
- Some errors wrap in: `{ success: false, error: { code, message } }` (message nested)
The extraction logic handles both patterns.

5. **Visibility toggle pattern (from Login.tsx):**
```tsx
<div className="relative">
  <Input
    type={showCurrentPassword ? 'text' : 'password'}
    className={passwordErrors.currentPassword ? 'border-destructive' : ''}
    onChange={(e) => {
      setCurrentPassword(e.target.value)
      clearPasswordError('currentPassword')  // Clear on typing
    }}
  />
  <Button
    type="button"
    variant="ghost"
    size="icon"
    className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
  >
    {showCurrentPassword ? <EyeOff /> : <Eye />}
  </Button>
</div>
{passwordErrors.currentPassword && (
  <p className="text-sm text-destructive">{passwordErrors.currentPassword}</p>
)}
```

**Industry Standard Error Messages:**
- Current password incorrect: "Current password is incorrect"
- Password too short: "Password must be at least 8 characters"
- Passwords don't match: "Passwords do not match"

**UX Improvements:**
- Errors appear inline under the relevant field
- Input border turns red (`border-destructive`) when field has error
- Errors clear automatically when user starts typing in that field
- Eye icon toggles password visibility for all 3 fields
- Success still clears form and resets visibility states
- Toast only used for unexpected backend errors
- ARIA labels on visibility toggle buttons for screen reader accessibility

**Files Modified:**
- `frontend/src/components/settings/ProfileSettings.tsx`

**Related Backend (no changes needed):**
- `backend/src/modules/auth/auth.service.ts` line 706-708 already returns "Current password is incorrect"

---

### Issue #21: Sequence Wait Steps - Hours Support

**Date:** January 2026

**Feature Request:**
Sequence "wait" steps previously only supported days. Users needed more granular control with hours support for time-sensitive outreach campaigns.

**Implementation:**

1. **Database Schema** (`backend/prisma/schema.prisma`):
   ```prisma
   model SequenceStep {
     // ... existing fields
     waitDays    Int?      @map("wait_days")
     waitHours   Int?      @map("wait_hours")  // NEW
   }
   ```
   - Applied via `prisma db push` (additive, nullable column)
   - Migration documented in `backend/prisma/migrations/20260105_add_wait_hours_to_sequence_steps/migration.sql`

2. **Backend Validation** (`backend/src/modules/sequences/sequences.schema.ts`):
   ```typescript
   export const createStepSchema = z
     .object({
       waitDays: z.number().int().min(0).optional().nullable(),
       waitHours: z.number().int().min(0).max(23).optional().nullable(),
     })
     .refine(
       (data) => data.type !== 'wait' ||
         (data.waitDays || 0) > 0 || (data.waitHours || 0) > 0,
       { message: 'Wait step must have at least 1 hour or 1 day' }
     );
   ```

3. **Backend Execution** (`backend/src/modules/tasks/tasks.routes.ts`):
   ```typescript
   const delayDays = nextStep.waitDays || 0;
   const delayHours = nextStep.waitHours || 0;
   const delaySeconds = (delayDays * 24 * 60 * 60) + (delayHours * 60 * 60);
   ```

4. **Frontend Types** (`frontend/src/hooks/api/useSequences.ts`):
   - Added `waitHours: number | null` to `SequenceStep`, `CreateStepData`, `UpdateStepData`

5. **Frontend UI** (`frontend/src/pages/SequenceDetail.tsx`):
   - Split wait duration input into Days + Hours fields
   - Frontend validation: at least 1 hour or 1 day required
   - Display format: "Wait 2 days 4 hours" instead of just days
   - State: `newStepWaitHours`, `editWaitHours` added

**Backward Compatibility:**
- Existing sequences with only `waitDays` continue working (hours defaults to 0)
- Migration is non-breaking (nullable column addition)

**Files Modified:**
- `backend/prisma/schema.prisma`
- `backend/src/modules/sequences/sequences.schema.ts`
- `backend/src/modules/sequences/sequences.service.ts`
- `backend/src/modules/tasks/tasks.routes.ts`
- `frontend/src/hooks/api/useSequences.ts`
- `frontend/src/pages/SequenceDetail.tsx`

---

### Issue #22: Meeting Types Not Appearing After Creation - Zod Query Param Transform Bug

**Date:** January 2026

**Symptom:**
When creating a meeting type in the Scheduler:
1. Success toast appeared ("Meeting type created successfully")
2. Backend returned 201 (created)
3. Meeting type saved to database correctly
4. List API returned empty array
5. UI showed "No meeting types"

**Investigation:**
Backend logs showed the meeting type was created, followed by an immediate GET request that returned 200 but with an empty array. The SQL query included an unexpected filter:

```sql
WHERE "public"."meeting_types"."tenant_id" = $1
  AND "public"."meeting_types"."user_id" = $2
  AND "public"."meeting_types"."is_active" = $3  -- Filtering for is_active = false!
```

The `is_active = false` filter was unexpected since the frontend wasn't passing `isActive` param.

**Root Cause:**
In `scheduler.schema.ts`, the query schema used a problematic Zod transform:

```typescript
// BROKEN - transforms undefined to false
export const listMeetingTypesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  isActive: z.enum(['true', 'false']).optional().transform(v => v === 'true'),
});
```

The issue:
1. `.optional()` allows `undefined` to pass through
2. `.transform(v => v === 'true')` then evaluates `undefined === 'true'`
3. Result: `false` (not `undefined`)
4. Service sees `isActive = false` and adds it to WHERE clause
5. Query returns only inactive meeting types (there were none)

**Correct Pattern (from product.schema.ts):**
```typescript
// CORRECT - preserves undefined
isActive: z.coerce.boolean().optional(),
```

With `z.coerce.boolean().optional()`:
- `"true"` → `true`
- `"false"` → `false`
- `undefined` → `undefined` (preserved, not filtered)

**Resolution:**
Changed line 40 in `backend/src/modules/scheduler/scheduler.schema.ts`:

```typescript
// Before (broken)
isActive: z.enum(['true', 'false']).optional().transform(v => v === 'true'),

// After (correct)
isActive: z.coerce.boolean().optional(),
```

**Files Modified:**
- `backend/src/modules/scheduler/scheduler.schema.ts`

**Why This Is a Common Pitfall:**
The broken pattern *looks* reasonable - it's trying to convert string query params to booleans. But the transform function doesn't account for `undefined`:

```typescript
// What developer intended:
"true" → true
"false" → false

// What actually happens:
"true" → true
"false" → false
undefined → false  // BUG! Should remain undefined
```

**Key Lesson:**
When using `.transform()` after `.optional()` in Zod, always handle `undefined` explicitly:

```typescript
// Option 1: Use z.coerce.boolean().optional() (preferred for query params)
isActive: z.coerce.boolean().optional(),

// Option 2: Explicit undefined handling in transform
isActive: z.enum(['true', 'false']).optional().transform(v => v === undefined ? undefined : v === 'true'),
```

---

## Zod Schema Best Practices

### Query Parameter Schemas

Query parameters arrive as strings from HTTP requests. Proper handling requires coercion and careful treatment of optional values.

#### Boolean Query Parameters

**Problem:** Boolean query params come as strings (`"true"`, `"false"`) and may be omitted entirely.

**Anti-Pattern (causes bugs):**
```typescript
// DON'T DO THIS - transforms undefined to false
isActive: z.enum(['true', 'false']).optional().transform(v => v === 'true'),

// DON'T DO THIS - string "false" becomes truthy in JS
isEnabled: z.string().optional().transform(v => !!v),
```

**Correct Pattern:**
```typescript
// DO THIS - z.coerce handles string-to-boolean, optional preserves undefined
isActive: z.coerce.boolean().optional(),
```

How `z.coerce.boolean()` works:
| Input | Output |
|-------|--------|
| `"true"` | `true` |
| `"false"` | `false` |
| `"1"` | `true` |
| `"0"` | `false` |
| `""` | `false` |
| `undefined` | validation error (unless `.optional()`) |

With `.optional()`:
| Input | Output |
|-------|--------|
| `"true"` | `true` |
| `"false"` | `false` |
| `undefined` | `undefined` |

#### Numeric Query Parameters

**Correct Pattern:**
```typescript
page: z.coerce.number().int().min(1).optional().default(1),
limit: z.coerce.number().int().min(1).max(100).optional().default(20),
```

#### String Enum Query Parameters

**Correct Pattern:**
```typescript
status: z.enum(['pending', 'active', 'completed']).optional(),
sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
```

### Service Layer Handling

When the schema outputs `undefined` for optional fields, handle it explicitly in the service:

```typescript
// Good - explicit undefined check
const where = {
  tenantId,
  userId,
  ...(isActive !== undefined && { isActive }),  // Only add if explicitly provided
};

// Also good - typeof check
const where = {
  tenantId,
  userId,
  ...(typeof isActive === 'boolean' && { isActive }),
};
```

### Transform Safety

If you must use `.transform()` after `.optional()`, always handle `undefined`:

```typescript
// Safe transform pattern
myField: z.string().optional().transform(v => {
  if (v === undefined) return undefined;  // CRITICAL: preserve undefined
  return v.toUpperCase();
}),
```

### Complete Example: List Query Schema

```typescript
export const listItemsQuerySchema = z.object({
  // Pagination - always have defaults
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),

  // Boolean filters - use z.coerce.boolean()
  isActive: z.coerce.boolean().optional(),
  isArchived: z.coerce.boolean().optional(),

  // Enum filters - z.enum with optional
  status: z.enum(['draft', 'published', 'archived']).optional(),

  // Search - simple optional string
  search: z.string().max(200).optional(),

  // Sorting - enums with defaults
  sortBy: z.enum(['createdAt', 'updatedAt', 'name']).optional().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
});

export type ListItemsQuery = z.infer<typeof listItemsQuerySchema>;
```

### Testing Zod Schemas

Always test your schema with these cases:

```typescript
// Test optional boolean behavior
describe('listItemsQuerySchema', () => {
  it('should preserve undefined for optional boolean', () => {
    const result = listItemsQuerySchema.parse({});
    expect(result.isActive).toBeUndefined();  // NOT false
  });

  it('should coerce string "true" to boolean true', () => {
    const result = listItemsQuerySchema.parse({ isActive: 'true' });
    expect(result.isActive).toBe(true);
  });

  it('should coerce string "false" to boolean false', () => {
    const result = listItemsQuerySchema.parse({ isActive: 'false' });
    expect(result.isActive).toBe(false);
  });
});
```

---

### Issue #23: Data Builder Fields Not Updating After Creation

**Symptoms:**
- Add a new field to a custom table in the Data Builder
- Field creation succeeds (toast shows "Field created")
- New field does NOT appear in the table UI
- Page reload shows the field correctly

**Root Cause:**
Query key mismatch between how the table is fetched vs how it's invalidated:

1. **TableView** fetches table using `slug` (e.g., `"my-table"`)
   - Cache key: `['data-builder', 'tables', 'my-table']`

2. **useCreateField** invalidates using `tableId` (UUID)
   - Invalidates: `['data-builder', 'tables', 'uuid-here']`

The mutation invalidates the wrong cache key because the table is cached under the slug, not the UUID.

**Resolution:**
Implemented optimistic updates with broader cache invalidation:

```typescript
export function useCreateField() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ tableId, data }) => {
      const response = await api.post(`/data/tables/${tableId}/fields`, data)
      return response.data.data.field
    },
    onSuccess: (newField, { tableId }) => {
      // Optimistically update any cached table data that includes this table
      // This handles both slug-based and UUID-based cache keys
      queryClient.setQueriesData<CustomTable>(
        { queryKey: dataBuilderKeys.tables() },
        (oldData) => {
          if (!oldData || oldData.id !== tableId) return oldData
          return {
            ...oldData,
            fields: [...(oldData.fields || []), newField],
          }
        }
      )

      // Invalidate all table queries to ensure consistency across slug/UUID keys
      queryClient.invalidateQueries({ queryKey: dataBuilderKeys.tables() })
    },
  })
}
```

**Key Changes:**
1. **Optimistic update** - Field appears instantly without waiting for refetch
2. **setQueriesData** with parent key - Updates ALL cached tables, matching by `tableId`
3. **Broader invalidation** - Invalidates `dataBuilderKeys.tables()` instead of specific table

**Files Modified:**
- `frontend/src/hooks/api/useDataBuilder.ts` - Updated `useCreateField`, `useUpdateField`, `useDeleteField`, `useReorderFields`

**Pattern Applied:**
This follows the "Optimistic UI" strategy - show the result immediately, sync with server in background. The user sees instant feedback while the background invalidation ensures data consistency.

**Why `setQueriesData` Instead of `setQueryData`:**
- `setQueryData` - Updates ONE specific query by exact key match
- `setQueriesData` - Updates ALL queries matching a key prefix

Since we don't know if the table is cached under its slug or UUID, we use `setQueriesData` with the parent `tables()` key to update all matching queries.

---

### Issue #24: QuoteBuilder - Contact Requires Company Selection & Uses Wrong Components

**Symptoms:**
- On the "Create Quote" page, users must select a company before they can select a contact
- Contacts without companies cannot be selected at all
- Deals are only filtered by company, not by contact
- Contact dropdown opens upward instead of downward
- No search functionality in entity dropdowns
- No inline creation of new contacts/companies

**Root Cause:**
The QuoteBuilder component was using raw `Select` components instead of the existing `ContactCombobox`, `CompanyCombobox`, and `DealCombobox` components that are used throughout the rest of the application.

The raw Select components:
1. Use Radix Select which auto-positions based on viewport (opens upward when space is limited)
2. Don't support search/filtering
3. Don't support inline entity creation
4. Required manual data fetching and filtering logic

**Resolution:**
Replaced all entity Select components with the existing Combobox components:

1. **ContactCombobox** - Searchable, supports inline creation, opens downward
2. **CompanyCombobox** - Searchable, supports inline creation, has clear option
3. **DealCombobox** - Searchable, filters by `contactId` and/or `companyId`

**Key Changes:**

```typescript
// Replaced raw hooks with Combobox components that fetch their own data
// BEFORE:
const { data: companiesData } = useCompanies({ limit: 100 })
const { data: contactsData } = useContacts({ limit: 100 })
const { data: dealsData } = useDeals({ limit: 100 })

// AFTER: Removed - Comboboxes fetch their own data

// Handlers now receive entity object from Combobox callback
const handleContactChange = (contactId: string | null, contact?: Contact) => {
  if (contactId && contact) {
    setSelectedContact(contactId)
    setSelectedContactData(contact)
    if (contact.company?.id) {
      setSelectedCompany(contact.company.id)
    }
    setSelectedDeal('')
  } else {
    setSelectedContact('')
    setSelectedContactData(null)
  }
}

// UI uses Combobox components
<ContactCombobox
  value={selectedContact || null}
  onChange={handleContactChange}
  placeholder="Select contact..."
  allowClear
/>

<DealCombobox
  value={selectedDeal || null}
  onChange={handleDealChange}
  contactId={selectedContact || null}
  companyId={selectedCompany || null}
  placeholder="Link to deal..."
  allowClear
/>
```

**Benefits:**
- Dropdown always opens downward (uses Popover, not Radix Select)
- Searchable lists for all entities
- Inline creation of new contacts/companies
- Built-in clear selection option
- Consistent UX across the entire application
- Reduced code duplication (removed 3 data fetching hooks)
- Better keyboard navigation

**Files Modified:**
- `frontend/src/pages/QuoteBuilder.tsx`

**User Experience:**
- Select contact first → company auto-fills if contact has one
- Search within dropdowns to find entities
- Create new contacts/companies inline without leaving the page
- Clear selections easily with built-in clear option
- Deals filter by contact OR company (or both)

---

### Issue #25: Scheduler Availability Tab - Unsaved Changes Persist After Tab Switch

**Symptoms:**
- User edits availability on the Scheduler page's "Availability" tab
- User clicks to another tab (e.g., Calendar) without saving
- User clicks back to Availability tab
- The unsaved changes are still visible, which may confuse the user into thinking changes were saved

**Root Cause:**
The `Scheduler.tsx` component manages availability state (`schedule`, `timezone`) at the parent level. When `availabilityData` loads from the API, a `useEffect` syncs it to local state. However:

1. The `useEffect` only runs when `availabilityData` changes (initial load or after mutation)
2. When user edits availability, `setSchedule()` updates local state immediately
3. Switching tabs doesn't unmount the component - local state persists
4. Returning to the availability tab shows the stale local state with unsaved edits

```typescript
// BEFORE: Only syncs on initial load
useEffect(() => {
  if (availabilityData) {
    setSchedule(availabilityData.schedule || DEFAULT_EMPTY_SCHEDULE)
  }
}, [availabilityData])

// Problem: No reset when switching tabs - unsaved changes persist
```

**Resolution:**
Added a `useRef` to track the previous tab and a `useEffect` that resets availability state to server state when navigating away from the availability tab:

```typescript
// Track previous tab to detect when leaving availability
const prevTabRef = useRef<TabType>(activeTab)

// Reset availability state when leaving the availability tab
// This discards any unsaved changes to prevent user confusion
useEffect(() => {
  const prevTab = prevTabRef.current
  prevTabRef.current = activeTab

  // If we just navigated away from the availability tab, reset to server state
  if (prevTab === 'availability' && activeTab !== 'availability') {
    if (availabilityData) {
      setSchedule(availabilityData.schedule || DEFAULT_EMPTY_SCHEDULE)
      setTimezone(availabilityData.timezone || 'Africa/Johannesburg')
    }
  }
}, [activeTab, availabilityData])
```

**Why This Approach:**
- Uses `useRef` to track previous tab without causing re-renders
- Only resets when transitioning FROM availability TO another tab
- Doesn't interfere with initial load or post-save sync
- No confirmation dialog needed - auto-discard matches user expectation

**Files Modified:**
- `frontend/src/pages/Scheduler.tsx` - Added `useRef` import and tab switch reset effect

**User Experience:**
- Unsaved changes are automatically discarded when leaving the availability tab
- Returning to the tab shows the current server state
- No confusion about whether changes were saved

---

### Issue #26: QuoteBuilder Discount Calculation - Frontend/Backend Mismatch

**Symptoms:**
- User enters a R10,000 discount on a R100,000 product
- Expected total: R90,000 (subtotal) + VAT
- Actual total: -R11,385,000 (negative!)
- Discount shown as R10,000,000 instead of R10,000

**Root Cause:**
Frontend and backend had different interpretations of the `discount` field:

| Component | Interpretation | Formula |
|-----------|---------------|---------|
| Backend `calculateLineItemTotal` | **Percentage** | `subtotal * (discount / 100)` |
| Backend `calculateQuoteTotals` | **Percentage** | `subtotal * (discount / 100)` |
| Frontend `QuoteBuilder` calculation | **Absolute (Rands)** | `subtotal - discount` |
| Frontend `QuoteBuilder` UI | Showed "R" prefix | Implied absolute value |
| Frontend `QuoteTemplateBuilder` | **Percentage** | Label said "Discount %", max=100 |

When user entered `10000` as discount:
- Frontend displayed: R100,000 - R10,000 = R90,000 ✓
- Backend calculated: R100,000 × (10,000 ÷ 100) = R100,000 × 100 = **R10,000,000 discount** ✗

**Resolution:**
Aligned QuoteBuilder with the rest of the system (percentage-based discount):

1. **Fixed calculation function:**
```typescript
// BEFORE (wrong - treated as absolute)
function calculateLineTotal(item: LineItemState): number {
  const subtotal = item.quantity * item.unitPrice
  return subtotal - item.discount
}

// AFTER (correct - percentage)
function calculateLineTotal(item: LineItemState): number {
  const subtotal = item.quantity * item.unitPrice
  const discountAmount = subtotal * (item.discount / 100)
  return subtotal - discountAmount
}
```

2. **Fixed input UI:**
```typescript
// BEFORE (implied Rands)
<span className="absolute left-3 ...">R</span>
<Input min="0" className="pl-7 w-24" />

// AFTER (shows percentage)
<Input min="0" max="100" step="0.1" className="pr-7 w-24" />
<span className="absolute right-3 ...">%</span>
```

**Files Modified:**
- `frontend/src/pages/QuoteBuilder.tsx` - Fixed calculation and input UI

**Why Percentage (Not Absolute)?**
- Backend already uses percentage (would require migration to change)
- QuoteTemplateBuilder already uses percentage
- Percentage is more intuitive for discounts (e.g., "10% off")
- Prisma schema has no max constraint, but Zod could add `max(100)` for validation

---

### Issue #27: QuoteBuilder Contact Dropdown Not Filtering by Company

**Symptoms:**
- User selects a company in QuoteBuilder
- Opens the contact dropdown
- All contacts shown, not just contacts belonging to the selected company

**Root Cause:**
The `ContactCombobox` component already supports a `companyId` prop for filtering (used in `Calls.tsx` and `ActivityForm.tsx`), but this prop was not being passed in `QuoteBuilder.tsx`.

```tsx
// BEFORE - No company filtering
<ContactCombobox
  value={selectedContact || null}
  onChange={handleContactChange}
  placeholder="Select contact..."
  disabled={isLoading}
  allowClear
/>
```

**Resolution:**
Added the `companyId` prop to pass the selected company:

```tsx
// AFTER - Filters contacts by selected company
<ContactCombobox
  value={selectedContact || null}
  onChange={handleContactChange}
  companyId={selectedCompany || null}
  placeholder="Select contact..."
  disabled={isLoading}
  allowClear
/>
```

**Files Modified:**
- `frontend/src/pages/QuoteBuilder.tsx` - Added `companyId` prop

**Existing Pattern:**
This aligns with the established pattern used in:
- `frontend/src/pages/Calls.tsx:699` - `companyId={formData.companyId}`
- `frontend/src/components/activities/ActivityForm.tsx:271` - `companyId={formData.companyId}`

**Edge Cases Handled:**
- Company cleared → Contact also cleared (existing logic in `handleCompanyChange`)
- Contact selected first → Company auto-filled (existing logic in `handleContactChange`)
- Contact without company selected, then company changed → Contact remains (user explicitly selected)

---

### Issue #28: Add Product Selection to Create Deal Dialog

**Date:** 2026-01-08
**Severity:** Feature Enhancement
**Status:** Resolved

**Problem:**
Users wanted to associate a Product with a Deal at creation time, with the product's price auto-populating the deal value.

**Solution:**
Added `productId` field to the Deal model and created a `ProductCombobox` component for the Create Deal dialog.

**Database Changes:**
```prisma
// backend/prisma/schema.prisma
model Deal {
  // ... existing fields
  productId         String?   @map("product_id")
  product           Product?  @relation(fields: [productId], references: [id])
}

model Product {
  // ... existing fields
  deals             Deal[]
}
```

**Backend Changes:**
- `backend/src/modules/deals/deal.schema.ts` - Added `productId` to create/update schemas and `DealResponse` type
- `backend/src/modules/deals/deal.service.ts` - Added product validation, included product in all Prisma queries, added product to response transformation

**Frontend Changes:**
- `frontend/src/types/api.ts` - Added `productId` and `product` to `Deal` and `CreateDealData` interfaces
- `frontend/src/components/products/ProductCombobox.tsx` - New searchable combobox component
- `frontend/src/components/deals/CreateDealDialog.tsx` - Added ProductCombobox with auto-fill value feature

**Auto-Fill Logic:**
When a product is selected, the deal value is automatically populated with the product's price:

```tsx
const handleProductChange = (productId: string | null, product?: Product) => {
  setValue('productId', productId ?? undefined)
  if (product?.price) {
    setValue('value', product.price)
  }
}
```

**UI Layout:**
Changed Deal Name from full-width to half-width, added Product dropdown on the same row:

```
| Deal Name *          | Product              |
| Value *              | Probability (%)      |
```

**ProductCombobox Features:**
- Searchable by product name, SKU, and description
- Shows price and SKU in dropdown
- Only shows active products
- Supports clear selection
- Follows existing Combobox pattern (Command + Popover)

---

### Issue #29: Deal Create/Edit Dialog Field Duplication

**Date:** 2026-01-08
**Severity:** Code Quality / DRY Violation
**Status:** Resolved

**Problem:**
`CreateDealDialog` and `EditDealDialog` had duplicated field definitions, validation logic, and UI components. When adding the Product field to CreateDealDialog (Issue #28), it needed to be manually added to EditDealDialog as well, violating DRY principle.

**Previous State:**
- Same form fields duplicated in both dialogs
- Same company/contact filtering logic duplicated
- Product field only in CreateDealDialog
- Any future field changes needed to be made twice

**Solution:**
Created a shared `DealFormFields` component that encapsulates all common form fields and logic.

**Files Created:**
- `frontend/src/components/deals/DealFormFields.tsx` - Shared form fields component

**Files Modified:**
- `frontend/src/components/deals/CreateDealDialog.tsx` - Refactored to use DealFormFields
- `frontend/src/components/deals/EditDealDialog.tsx` - Refactored to use DealFormFields with productId support
- `frontend/src/components/deals/index.ts` - Export new component and types
- `frontend/docs/FRONTEND_PATTERNS.md` - Documented Shared Form Fields Pattern

**DealFormFields Features:**
- Product selection with auto-fill value from product price
- Company/Contact filtering (contacts filtered by selected company)
- Auto-fill company when selecting a contact with a company
- Pipeline/Stage selection (create mode only via `showPipelineSelector` prop)
- Owner assignment
- All fields now consistent between Create and Edit dialogs

**Usage:**

```tsx
// CreateDealDialog - with pipeline selector
<DealFormFields
  form={form}
  stages={[]}  // Stages come from selected pipeline
  contacts={contacts}
  teamMembers={teamMembers}
  pipelines={pipelines}
  showPipelineSelector
/>

// EditDealDialog - without pipeline selector
<DealFormFields
  form={form}
  stages={stages}
  contacts={contacts}
  teamMembers={teamMembers}
/>
```

**Component Props:**

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `form` | `UseFormReturn<any>` | Yes | React Hook Form instance |
| `stages` | `Stage[]` | Yes | Available pipeline stages |
| `contacts` | `Contact[]` | Yes | Available contacts |
| `teamMembers` | `TeamMember[]` | Yes | Team members for owner selection |
| `pipelines` | `Pipeline[]` | No | Pipelines (only for create mode) |
| `showPipelineSelector` | `boolean` | No | Show pipeline dropdown (create mode) |

**Pattern Applicability:**
This pattern should be applied when:
- Multiple dialogs share >3 form fields
- Complex field interactions (auto-fill, filtering, validation)
- Fields must stay in sync between create/edit dialogs

---

## Inbox Optimistic Message Pattern

### Overview

The Inbox uses optimistic updates for sending messages, providing instant visual feedback before the API confirms the send. This creates a responsive, native-app-like messaging experience with a subtle pop-in animation.

### Architecture

```
┌────────────────────┐      optimistic      ┌─────────────────────┐
│  MessageComposer   │ ───────────────────▶ │   useSendMessage    │
│  (user clicks send)│                      │   onMutate callback │
└────────────────────┘                      └──────────┬──────────┘
                                                       │
                                                       ▼
                                            ┌─────────────────────┐
                                            │ queryClient.setData │
                                            │ (add temp message)  │
                                            └──────────┬──────────┘
                                                       │
         ┌─────────────────────────────────────────────┴───────────┐
         │                                                         │
         ▼                                                         ▼
┌─────────────────────┐                               ┌─────────────────────┐
│   MessageThread     │                               │   API Call          │
│ (instant display)   │                               │   (background)      │
│ + pop-in animation  │                               │                     │
└─────────────────────┘                               └──────────┬──────────┘
                                                                 │
                                     success ────────────────────┼──────────── error
                                         │                                        │
                                         ▼                                        ▼
                                ┌─────────────────┐                    ┌─────────────────┐
                                │ invalidateQueries│                   │ restore previous│
                                │ (sync real data) │                   │ (rollback)      │
                                └─────────────────┘                    └─────────────────┘
```

### Files Involved

- `frontend/src/hooks/api/useInbox.ts` - Contains `useSendMessage` with optimistic update
- `frontend/src/components/inbox/ConversationDetail/ConversationDetail.tsx` - Passes sender info
- `frontend/src/components/inbox/ConversationDetail/MessageThread.tsx` - Tracks new messages for animation
- `frontend/src/components/inbox/ConversationDetail/MessageBubble.tsx` - Renders with animation class
- `frontend/tailwind.config.js` - Defines `message-pop-in` keyframes and animation

### Optimistic Update Implementation

```typescript
// In useSendMessage (useInbox.ts)
export function useSendMessage() {
  const queryClient = useQueryClient()

  return useMutation<Message, Error, SendMessageVariables, SendMessageContext>({
    mutationFn: async ({ conversationId, data }) => {
      const response = await api.post(`/inbox/conversations/${conversationId}/messages`, data)
      return response.data.data.message
    },

    // 1. Before API call - add optimistic message
    onMutate: async ({ conversationId, data, sender, channel }) => {
      // Cancel refetches to prevent overwriting optimistic data
      await queryClient.cancelQueries({ queryKey: inboxKeys.conversation(conversationId) })

      // Snapshot for rollback
      const previousConversation = queryClient.getQueryData<Conversation>(
        inboxKeys.conversation(conversationId)
      )

      // Create temporary message with `optimistic-` prefix ID
      const optimisticMessage: Message = {
        id: `optimistic-${Date.now()}`,
        conversationId,
        direction: 'outbound',
        channel: channel || previousConversation?.channel || 'email',
        content: data.content,
        sentBy: sender?.id || null,
        createdAt: new Date().toISOString(),
        sender: sender ? { id: sender.id, firstName: sender.firstName, lastName: sender.lastName } : null,
        attachments: data.attachments?.map(att => ({
          name: att.filename,
          size: att.size,
          contentType: att.contentType,
          url: '',
          key: att.key,
        })),
      }

      // Add to cache immediately
      queryClient.setQueryData<Conversation>(
        inboxKeys.conversation(conversationId),
        (old) => old ? {
          ...old,
          messages: [...(old.messages || []), optimisticMessage],
          lastMessageAt: optimisticMessage.createdAt,
        } : old
      )

      return { previousConversation }
    },

    // 2. On error - rollback
    onError: (_error, { conversationId }, context) => {
      if (context?.previousConversation) {
        queryClient.setQueryData(
          inboxKeys.conversation(conversationId),
          context.previousConversation
        )
      }
    },

    // 3. Always sync with server after
    onSettled: (_, __, { conversationId }) => {
      queryClient.invalidateQueries({ queryKey: inboxKeys.conversation(conversationId) })
      queryClient.invalidateQueries({ queryKey: inboxKeys.conversations() })
    },
  })
}
```

### Animation Implementation

**Tailwind Config (keyframes and animation):**

```javascript
// tailwind.config.js
keyframes: {
  "message-pop-in": {
    "0%": {
      opacity: "0",
      transform: "scale(0.95) translateY(4px)",
    },
    "100%": {
      opacity: "1",
      transform: "scale(1) translateY(0)",
    },
  },
},
animation: {
  "message-pop-in": "message-pop-in 200ms ease-out forwards",
},
```

**MessageThread tracks new messages using ID-based detection:**

The animation tracking uses a "seen IDs" pattern that:
1. Tracks all message IDs that have been rendered at least once
2. Detects truly new messages by comparing current IDs against seen IDs
3. Handles optimistic→real ID transitions without double-animating
4. Resets state when switching conversations

```typescript
// Track all message IDs that have been "seen" (rendered at least once)
const seenIdsRef = useRef<Set<string>>(new Set())

// Track optimistic IDs to handle optimistic→real transition
const optimisticIdsRef = useRef<Set<string>>(new Set())

// IDs currently animating
const [animatingIds, setAnimatingIds] = useState<Set<string>>(new Set())

// Helper to identify optimistic messages
function isOptimisticId(id: string): boolean {
  return id.startsWith('optimistic-')
}

// Process messages to detect new ones for animation
const processNewMessages = useCallback(() => {
  const currentIds = new Set(messages.map((m) => m.id))
  const seenIds = seenIdsRef.current
  const optimisticIds = optimisticIdsRef.current
  const newIds: string[] = []

  // Count optimistic IDs that have been replaced by real IDs
  const removedOptimisticCount = [...optimisticIds].filter((id) => !currentIds.has(id)).length
  let replacementCount = removedOptimisticCount

  for (const message of messages) {
    const id = message.id

    if (isOptimisticId(id)) {
      // Track and animate new optimistic messages
      if (!optimisticIds.has(id) && !seenIds.has(id)) {
        optimisticIds.add(id)
        newIds.push(id)
      }
    } else {
      // Real message - check if it's replacing an optimistic one
      if (!seenIds.has(id)) {
        if (replacementCount > 0) {
          // Replacement for optimistic - don't animate
          replacementCount--
          seenIds.add(id)
        } else if (seenIds.size > 0) {
          // Truly new message (not initial load)
          newIds.push(id)
        }
      }
    }
  }

  // Mark all current IDs as seen
  for (const message of messages) {
    seenIds.add(message.id)
  }

  return newIds
}, [messages])

// Pass isNew prop to MessageBubble
<MessageBubble message={message} isNew={animatingIds.has(message.id)} />
```

**Why ID-based tracking instead of count-based:**

| Issue | Count-based (old) | ID-based (new) |
|-------|-------------------|----------------|
| Double animation | Triggered when optimistic→real transition changed array | Detects replacements and skips animation |
| Wrong messages animate | `slice(prevCount)` assumed order stability | Compares actual IDs against seen set |
| Conversation switch | State persisted across switches | Resets when `conversation.id` changes |

**MessageBubble applies animation:**

```tsx
<div className={cn(
  'flex gap-3',
  isOutbound && 'flex-row-reverse',
  isNew && 'animate-message-pop-in'  // Animation applied to new messages
)}>
```

### Component Communication

The component must pass sender info for the optimistic message:

```typescript
// ConversationDetail.tsx
const user = useAuthStore((state) => state.user)

const handleSendMessage = async (content, attachments, htmlContent) => {
  await sendMessageMutation.mutateAsync({
    conversationId,
    data: { content, attachments, htmlContent },
    sender: user ? {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
    } : undefined,
    channel: conversation?.channel,
  })
}
```

### UX Characteristics

| Aspect | Behavior |
|--------|----------|
| Instant feedback | Message appears immediately on send |
| Animation | Subtle scale + fade + rise effect (200ms) |
| Error handling | Message removed if send fails, toast shown |
| Real data sync | Server data replaces optimistic on success |
| Scroll behavior | Auto-scrolls to new message |

### When to Apply This Pattern

Use optimistic updates for:
- Send operations where users expect instant feedback
- Operations with high success rate (>95%)
- UI that benefits from perceived performance

Avoid optimistic updates when:
- Success rate is low or unpredictable
- Rollback would confuse the user
- Complex server-side validation is required

---

## Scheduler Calendar Pattern

### Overview

The Scheduler Calendar is a month-view calendar for viewing and managing bookings. It includes:
- Visual calendar grid showing bookings color-coded by status
- Slide-over detail panel (Sheet component) for booking management
- Multi-channel messaging dialog to contact guests
- Integration with Google Calendar sync status

### Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                        Scheduler Page                                │
│  ┌─────────────────────────────────────────────────────────────────┐│
│  │ Tabs: Calendar | Meeting Types | Bookings | Availability | ...  ││
│  └─────────────────────────────────────────────────────────────────┘│
│                                                                       │
│  ┌─────────────────────────────────────────────────────────────────┐│
│  │                   SchedulerCalendar                              ││
│  │  ┌─────────────────────────────────────────────────────────────┐││
│  │  │  Month Grid with BookingPill components                     │││
│  │  │  - Color-coded by status (confirmed, pending, cancelled)    │││
│  │  │  - Click to open detail panel                               │││
│  │  └─────────────────────────────────────────────────────────────┘││
│  └─────────────────────────────────────────────────────────────────┘│
│                                                                       │
│  ┌─────────────┐                    ┌────────────────────────────────┐│
│  │BookingDetail│                    │   BookingMessageDialog         ││
│  │   Panel     │◀── onSendMessage ──│   - Channel selection          ││
│  │ (Sheet)     │                    │   - Message composition        ││
│  └─────────────┘                    │   - Inbox integration          ││
│                                     └────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────────┘
```

### Files Involved

**Frontend Components:**
- `frontend/src/components/scheduler/SchedulerCalendar.tsx` - Month view calendar grid
- `frontend/src/components/scheduler/BookingDetailPanel.tsx` - Slide-over details sheet
- `frontend/src/components/scheduler/BookingMessageDialog.tsx` - Multi-channel messaging
- `frontend/src/components/scheduler/types.ts` - Type definitions
- `frontend/src/components/scheduler/index.ts` - Component exports

**Frontend Hooks:**
- `frontend/src/hooks/api/useScheduler.ts` - Added `useCalendarBookings` hook

**Backend:**
- `backend/src/modules/scheduler/scheduler.routes.ts` - Calendar booking route
- `backend/src/modules/scheduler/scheduler.controller.ts` - `getCalendarBookings` handler
- `backend/src/modules/scheduler/scheduler.service.ts` - `getCalendarBookings` service
- `backend/src/modules/scheduler/scheduler.schema.ts` - `calendarBookingsQuerySchema`
- `backend/prisma/schema.prisma` - Added `contact` relation to Booking model

### Key Types

```typescript
// Booking with contact details for calendar display
export interface CalendarBooking extends Booking {
  contact?: {
    id: string
    firstName: string
    lastName: string
    email: string | null
    phone: string | null
  } | null
}

// Calendar view modes
export type CalendarViewMode = 'month' | 'week'

// Bookings grouped by date string
export interface BookingsByDate {
  [dateKey: string]: CalendarBooking[]
}
```

### API Endpoint

```
GET /scheduler/bookings/calendar
Query params:
  - startDate: ISO datetime (required)
  - endDate: ISO datetime (required)
  - status: 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'no_show' (optional)

Response:
{
  success: true,
  data: {
    bookings: CalendarBooking[]
  }
}
```

### Component Integration

```typescript
// In Scheduler.tsx
const [selectedBooking, setSelectedBooking] = useState<CalendarBooking | null>(null)
const [isDetailPanelOpen, setIsDetailPanelOpen] = useState(false)
const [isMessageDialogOpen, setIsMessageDialogOpen] = useState(false)
const [calendarDateRange, setCalendarDateRange] = useState(...)

const { data: calendarBookings } = useCalendarBookings(
  calendarDateRange.startDate,
  calendarDateRange.endDate
)

// Calendar Tab - uses server data (not local form state)
<SchedulerCalendar
  bookings={calendarBookings || []}
  serverAvailability={availabilityData || []}
  isLoading={calendarLoading}
  onBookingClick={handleBookingClick}
  onDateChange={handleCalendarDateChange}
/>

// Detail Panel (renders outside tabs)
<BookingDetailPanel
  booking={selectedBooking}
  open={isDetailPanelOpen}
  onClose={handleCloseDetailPanel}
  onCancel={handleCancelCalendarBooking}
  onMarkComplete={handleMarkComplete}
  onMarkNoShow={handleMarkNoShow}
  onSendMessage={handleSendMessage}
  isCancelling={cancelBookingMutation.isPending}
  isUpdating={updateBookingMutation.isPending}
/>

// Message Dialog
<BookingMessageDialog
  booking={selectedBooking}
  open={isMessageDialogOpen}
  onClose={handleCloseMessageDialog}
/>
```

### Booking Status Colors

| Status | Color | CSS Class |
|--------|-------|-----------|
| confirmed | Green | `bg-green-100 border-green-400` |
| pending | Yellow | `bg-yellow-100 border-yellow-400` |
| cancelled | Gray | `bg-gray-100 border-gray-400` |
| completed | Blue | `bg-blue-100 border-blue-400` |
| no_show | Red | `bg-red-100 border-red-400` |

### Multi-Channel Messaging

The `BookingMessageDialog` detects available channels based on contact information:

1. **Email** - Always available if guest has email
2. **SMS** - Available if guest has phone number
3. **WhatsApp** - Available if guest has phone number

Messages are sent via the Inbox service, creating a conversation that appears in the Inbox for follow-up.

### Date Range Calculation

The calendar requests bookings for the visible date range plus overflow days:

```typescript
// Calculate visible range (including overflow from adjacent months)
const startDate = new Date(year, month, 1)
startDate.setDate(startDate.getDate() - startDate.getDay()) // First visible Sunday

const endDate = new Date(year, month + 1, 0)
endDate.setDate(endDate.getDate() + (6 - endDate.getDay())) // Last visible Saturday
```

### Database Relations

The Booking model now has a relation to Contact:

```prisma
model Booking {
  // ... other fields
  contactId  String?   @map("contact_id")
  contact    Contact?  @relation(fields: [contactId], references: [id], onDelete: SetNull)
}

model Contact {
  // ... other fields
  bookings  Booking[]
}
```

This allows the calendar to display contact details without additional queries.

### Server vs Local State Separation

**Important Pattern:** The Scheduler uses two different data sources for availability:

1. **Server Data (`availabilityData`)** - From `useAvailability()` hook, represents committed/saved availability
2. **Local Form State (`availability`)** - Draft state used by `AvailabilityEditor` for unsaved changes

**Why This Matters:**

The `SchedulerCalendar` component uses `serverAvailability` (server data) instead of local form state. This ensures:
- Calendar always shows the actual saved availability
- Users don't see confusing "preview" of unsaved changes in the Calendar
- Clear separation between "what's saved" vs "what's being edited"

```typescript
// AvailabilityEditor - uses local draft state (can have unsaved changes)
<AvailabilityEditor
  availability={availability}  // Local state
  onChange={setAvailability}   // Updates draft
  onSave={handleSaveAvailability}  // Commits to server
/>

// SchedulerCalendar - uses server data (committed state only)
<SchedulerCalendar
  serverAvailability={availabilityData || []}  // Server data
  // ...
/>
```

**Data Flow:**
```
Server (DB) ──useAvailability()──▶ availabilityData ──▶ SchedulerCalendar
                                         │
                                         ▼ (synced on load)
                                   availability (local) ──▶ AvailabilityEditor
                                         │
                                         ▼ (on save)
                              setAvailabilityMutation ──▶ Server (DB)
```

### Booking Cancellation Cleanup

**Problem:** Booking cancellations require multiple cleanup actions beyond updating the database:
- Notifying the guest via email
- Deleting Google Calendar events
- Deleting Zoom meetings
- Updating CRM activity records
- Notifying the host (if guest cancelled)

**Solution:** A shared helper function `performBookingCancellationCleanup()` handles all cleanup operations consistently.

**Files Involved:**
- `backend/src/modules/scheduler/scheduler.service.ts` - Helper function and cancelBooking

**Cleanup Operations:**
```
┌─────────────────────────────────────────────────────────────────┐
│              performBookingCancellationCleanup()                │
├─────────────────────────────────────────────────────────────────┤
│  1. Delete Google Calendar Event (if googleEventId exists)      │
│  2. Delete Zoom Meeting (if zoomMeetingId exists)               │
│  3. Send cancellation email to guest                            │
│  4. If cancelled by guest:                                      │
│     - Send email notification to host                           │
│     - Create in-app notification for host                       │
│  5. Update linked CRM activity status                           │
│  6. Log the cancellation                                        │
└─────────────────────────────────────────────────────────────────┘
```

**Usage:**
```typescript
// In cancelBooking (host cancels)
await performBookingCancellationCleanup(booking, {
  cancelledBy: 'host',
  cancellationReason: reason,
})

// In cancelBookingByToken (guest cancels)
await performBookingCancellationCleanup(booking, {
  cancelledBy: 'guest',
  cancellationReason: reason,
})
```

**Why a Shared Helper?**
- **DRY principle**: Both host and guest cancellation paths need the same cleanup
- **Consistency**: Ensures all side effects happen regardless of who cancelled
- **Maintainability**: Single place to add new cleanup operations

---

## Scheduler Timezone Handling (January 2026)

### Overview

The scheduler handles availability and bookings across multiple timezones. All dates are stored in UTC in the database, but availability is defined in the user's local timezone.

### Core Principle

```
User sets availability as "09:00-17:00" in their timezone
→ Slots are generated respecting that timezone
→ Bookings are stored in UTC
→ Displayed in guest's local timezone on public pages
```

### Timezone Utility Module

**Location:** `backend/src/utils/timezone.ts`

**Functions:**
- `getDayStartInTimezone(date, timezone)` - Get midnight in a timezone as UTC
- `getDayEndInTimezone(date, timezone)` - Get end-of-day in a timezone as UTC
- `getTimeInTimezone(date, time, timezone)` - Convert local HH:mm to UTC Date
- `getDayOfWeekInTimezone(date, timezone)` - Get day of week in a timezone

**Usage in Slot Generation:**
```typescript
// WRONG (ignores timezone - bug fixed in Jan 2026):
const dayStart = new Date(date);
dayStart.setHours(0, 0, 0, 0);  // Always UTC midnight

// CORRECT (respects timezone):
const dayStart = getDayStartInTimezone(date, timezone);  // Midnight in user's tz
const dayEnd = getDayEndInTimezone(date, timezone);

// Converting availability window to UTC:
const windowStart = getTimeInTimezone(date, "09:00", "Africa/Johannesburg");
// Returns 07:00 UTC (9am SAST = 7am UTC)
```

### Availability Conflict Detection

When a user updates their availability, the system checks if existing bookings would fall outside the new schedule.

**Flow:**
```
1. User changes availability (e.g., removes Tuesday)
2. Backend queries future pending/confirmed bookings
3. For each booking, check if it falls within new availability windows
4. If conflicts exist and force=false: Return 409 with conflict list
5. If conflicts exist and force=true: Update anyway, log warning
6. If no conflicts: Update normally
```

**Response on Conflict (409):**
```json
{
  "success": false,
  "error": "3 existing booking(s) would fall outside the new availability.",
  "conflicts": [
    {
      "id": "booking-uuid",
      "startTime": "2025-01-20T09:00:00.000Z",
      "guestName": "John Doe",
      "meetingTypeName": "30 Minute Meeting"
    }
  ]
}
```

**Frontend Handling:**
```typescript
try {
  await setAvailabilityMutation.mutateAsync({ schedule, timezone })
} catch (error) {
  if (error instanceof AvailabilityConflictError) {
    // Show conflict dialog to user
    setBookingConflicts(error.conflicts)
    setConflictDialogOpen(true)
  }
}
```

### Files Involved

**Backend:**
- `backend/src/utils/timezone.ts` - Timezone utilities
- `backend/src/modules/scheduler/scheduler.service.ts` - Slot generation & conflict detection
- `backend/src/modules/scheduler/scheduler.schema.ts` - `BookingConflict` type

**Frontend:**
- `frontend/src/hooks/api/useScheduler.ts` - `AvailabilityConflictError` class
- `frontend/src/pages/Scheduler.tsx` - Conflict dialog UI

### Testing Timezone Handling

When testing timezone functionality:
1. Set user timezone to non-UTC timezone (e.g., Africa/Johannesburg)
2. Create availability window (e.g., 09:00-17:00)
3. Verify slots are generated at correct times
4. Create booking at edge of availability
5. Try to remove that day from availability
6. Verify conflict is detected
