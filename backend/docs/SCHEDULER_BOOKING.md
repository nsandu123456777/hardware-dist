# Scheduler & Booking System

## Overview

The Zorah CRM scheduler allows users to create meeting types and share public booking links with external guests. Guests can view available time slots and book appointments without needing an account.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        PUBLIC BOOKING FLOW                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Option A: Guest visits /book/{tenant-slug}                     │
│  (Shows all available meeting types for the tenant)             │
│                           │                                      │
│                           ▼                                      │
│  ┌─────────────────────────────────────────┐                    │
│  │  GET /api/scheduler/public/:tenant                           │
│  │  Returns: Tenant info + list of meeting types                │
│  └─────────────────────────────────────────┘                    │
│                           │                                      │
│                           ▼ (user selects a meeting type)        │
│                                                                  │
│  Option B: Guest visits /book/{tenant-slug}/{meeting-slug}      │
│  (Direct link to specific meeting type)                         │
│                           │                                      │
│                           ▼                                      │
│  ┌─────────────────────────────────────────┐                    │
│  │  GET /api/scheduler/public/:tenant/:meeting                  │
│  │  Returns: Meeting type details + host info                   │
│  └─────────────────────────────────────────┘                    │
│                           │                                      │
│                           ▼                                      │
│  ┌─────────────────────────────────────────┐                    │
│  │  GET /api/scheduler/public/:tenant/:meeting/slots            │
│  │  Query: ?date=YYYY-MM-DD&timezone=...                        │
│  │  Returns: Available time slots                               │
│  └─────────────────────────────────────────┘                    │
│                           │                                      │
│                           ▼                                      │
│  ┌─────────────────────────────────────────┐                    │
│  │  POST /api/scheduler/public/:tenant/:meeting/book            │
│  │  Body: { guestName, guestEmail, startTime, notes }           │
│  │  Returns: Booking confirmation                               │
│  └─────────────────────────────────────────┘                    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

## Database Models

### MeetingType
- `id`: UUID primary key
- `tenantId`: Foreign key to Tenant
- `userId`: Owner of the meeting type
- `name`: Display name (e.g., "30 Minute Consultation")
- `slug`: URL-safe identifier (e.g., "30-min-consultation")
- `description`: Optional description shown to guests
- `duration`: Meeting length in minutes
- `bufferBefore`: Minutes blocked before meeting
- `bufferAfter`: Minutes blocked after meeting
- `minNotice`: Minimum minutes notice required
- `maxAdvance`: Maximum days in advance bookable
- `isActive`: Whether booking link is live

### UserAvailability
- `id`: UUID primary key
- `tenantId`: Foreign key to Tenant
- `userId`: Foreign key to User
- `schedule`: JSON object with weekly availability (keys 0-6, values are arrays of time windows)
- `timezone`: Timezone for this availability

#### User-Level Scheduler Defaults
These fields store user-level defaults that are applied when creating new meeting types:
- `defaultBufferBefore`: Minutes of buffer before meetings (0-120, default: 0)
- `defaultBufferAfter`: Minutes of buffer after meetings (0-120, default: 0)
- `defaultMinNotice`: Minimum notice in minutes (0-10080, default: 60)
- `defaultMaxAdvance`: Maximum days in advance (1-365, default: 60)
- `brandColor`: Hex color for booking page branding (default: '#3da44a')

### Booking
- `id`: UUID primary key
- `tenantId`: Foreign key to Tenant
- `meetingTypeId`: Foreign key to MeetingType
- `hostUserId`: Host user being booked
- `contactId`: Foreign key to Contact (auto-created on booking)
- `guestName`: Guest's name
- `guestEmail`: Guest's email
- `guestPhone`: Optional guest phone
- `guestNotes`: Optional notes from guest
- `startTime`: Booking start datetime
- `endTime`: Booking end datetime
- `timezone`: Timezone of the booking
- `status`: pending | confirmed | cancelled | completed | no_show
- `cancelledAt`: When cancelled
- `cancelledBy`: host | guest
- `cancellationReason`: If cancelled, why

## API Endpoints

### Authenticated Endpoints (require JWT)

| Method | Path | Description |
|--------|------|-------------|
| GET | /scheduler/meeting-types | List user's meeting types |
| POST | /scheduler/meeting-types | Create meeting type |
| GET | /scheduler/meeting-types/:id | Get meeting type |
| PATCH | /scheduler/meeting-types/:id | Update meeting type |
| DELETE | /scheduler/meeting-types/:id | Delete meeting type |
| GET | /scheduler/availability | Get user's availability |
| PUT | /scheduler/availability | Update availability |
| PATCH | /scheduler/availability/defaults | Update user scheduler defaults |
| GET | /scheduler/bookings | List user's bookings |
| POST | /scheduler/bookings | Create booking (internal) |
| GET | /scheduler/bookings/:id | Get booking details |
| PATCH | /scheduler/bookings/:id | Update booking |
| POST | /scheduler/bookings/:id/cancel | Cancel booking |
| GET | /scheduler/available-slots | Get available slots (internal) |

### Public Endpoints (no auth required)

| Method | Path | Description |
|--------|------|-------------|
| GET | /scheduler/public/:tenantSlug | Get tenant landing page with all meeting types |
| GET | /scheduler/public/:tenantSlug/:meetingSlug | Get meeting type for booking |
| GET | /scheduler/public/:tenantSlug/:meetingSlug/slots | Get available slots |
| POST | /scheduler/public/:tenantSlug/:meetingSlug/book | Create booking |

## Security Considerations

1. **Rate Limiting**: Public endpoints are rate limited to prevent abuse
   - Meeting type fetch: 30 requests/minute per IP
   - Slot fetch: 30 requests/minute per IP
   - Booking creation: 5 bookings/hour per IP

2. **Input Validation**: All inputs validated with Zod schemas
   - Email format validation
   - Required field validation
   - String length limits

3. **Tenant Isolation**: Guests can only access active meeting types for valid tenants
   - Invalid tenant slugs return 404
   - Inactive meeting types return 404
   - No internal data exposed in public responses

4. **No Data Leakage**: Error messages don't reveal internal details
   - Generic "not found" for invalid slugs
   - No stack traces in production

5. **Email Validation**: Guest email is validated before booking

## Frontend Routes

| Route | Component | Auth Required | Description |
|-------|-----------|---------------|-------------|
| /scheduler | Scheduler.tsx | Yes | Internal scheduler management |
| /book/:tenantSlug | TenantBookingPage.tsx | No | Tenant landing page with all meeting types |
| /book/:tenantSlug/:meetingSlug | PublicBookingPage.tsx | No | Direct booking for specific meeting type |

## Configuration

### Environment Variables
- `VITE_API_URL`: Backend API URL (default: http://localhost:4000)
- `VITE_PUBLIC_BOOKING_URL`: Base URL for booking links (default: window.location.origin)

### Local Development

When developing locally:
- Booking links use `window.location.origin` by default
- Links will be `http://localhost:5173/book/{tenant}/{meeting}` (Vite default port)
- Frontend dev server must be running to access booking pages
- Links only work on the same machine where dev server runs

```bash
# Start frontend dev server
cd frontend
npm run dev
# Now booking links at http://localhost:5173/book/... will work
```

### Production Deployment

For production, set the `VITE_PUBLIC_BOOKING_URL` environment variable:

**Options:**
- Same domain: `https://app.zorahcrm.com`
- Subdomain: `https://book.zorahcrm.com`
- Custom domain per tenant (advanced - requires additional routing)

**Environment files:**

```bash
# frontend/.env.local (development)
VITE_API_URL=http://localhost:4000
# VITE_PUBLIC_BOOKING_URL not set = uses window.location.origin

# frontend/.env.production
VITE_API_URL=https://api.zorahcrm.com
VITE_PUBLIC_BOOKING_URL=https://app.zorahcrm.com
```

### Troubleshooting

| Issue | Cause | Solution |
|-------|-------|----------|
| "localhost refused to connect" | Frontend not running or wrong port | Start `npm run dev` in frontend folder (uses port 5173) |
| Booking link shows 404 | Wrong port in URL | Use port 5173 (Vite), not 3000 |
| API errors on public page | Backend URL misconfigured | Check VITE_API_URL points to running backend (port 4000) |
| Booking link 404 in production | Route not deployed or wrong URL | Check VITE_PUBLIC_BOOKING_URL and deployment |
| "Page Not Found" on valid tenant | Tenant slug incorrect or no active meeting types | Verify tenant slug exists and has active meetings |

## Usage

### Creating a Booking Link

1. Navigate to Scheduler in the CRM
2. Click "New Meeting Type"
3. Fill in details (name, duration, description)
4. Set your availability in the Availability tab
5. Copy the booking link and share with guests

### Booking Link Formats

**Tenant Landing Page** (shows all meeting types):
```
https://{domain}/book/{tenant-slug}

Example:
https://app.zorahcrm.com/book/acme-corp
```

**Direct Meeting Link** (goes straight to booking):
```
https://{domain}/book/{tenant-slug}/{meeting-slug}

Example:
https://app.zorahcrm.com/book/acme-corp/30-min-consultation
```

Both formats are valid and can be shared with guests. The tenant landing page is useful when you want guests to choose from multiple meeting types.

## Implementation Details

### Frontend Components

#### TenantBookingPage.tsx
Location: `frontend/src/pages/public/TenantBookingPage.tsx`

A landing page showing all available meeting types for a tenant. Features:
- Lists all active meeting types with host names
- Shows duration, location type, and description
- Click-through to individual booking pages
- Mobile-responsive card layout
- Handles empty state gracefully

#### PublicBookingPage.tsx
Location: `frontend/src/pages/public/PublicBookingPage.tsx`

A standalone page for external guests to book meetings. Features:
- Three-step wizard: Date -> Time -> Details
- Mobile-responsive design
- Timezone-aware slot display
- Form validation with clear error messages
- Loading and error states
- Confirmation display with booking details

#### usePublicBooking.ts
Location: `frontend/src/hooks/api/usePublicBooking.ts`

React Query hooks for public booking API:
- `usePublicTenantBookingPage(tenantSlug)` - Fetch tenant landing page with meeting types
- `usePublicMeetingType(tenantSlug, meetingSlug)` - Fetch meeting details
- `usePublicAvailableSlots(tenantSlug, meetingSlug, date)` - Fetch available slots
- `useCreatePublicBooking(tenantSlug, meetingSlug)` - Create booking mutation

### Backend Service Methods

#### getPublicTenantBookingPage(tenantSlug)
- Finds tenant by slug
- Lists all active meeting types for the tenant
- Returns tenant info and meeting types with host names (no internal IDs exposed)

#### getPublicMeetingType(tenantSlug, meetingSlug)
- Finds tenant by slug
- Finds active meeting type by slug within tenant
- Returns public-safe meeting type data with tenant branding and host name

#### getPublicAvailableSlots(tenantSlug, meetingSlug, date, timezone)
- Gets meeting type via getPublicMeetingType
- Calculates available slots for the given date
- Considers user availability, existing bookings, buffer times
- Returns slots in the guest's timezone

#### createPublicBooking(tenantSlug, meetingSlug, input)
- Validates meeting type exists and is active
- Validates selected slot is available
- **CRM Integration:**
  - Finds or creates Contact from guest email
  - Links booking to Contact
  - Creates Activity (type: 'meeting') for tracking
- **Email Confirmation:**
  - Sends confirmation email to guest with meeting details
  - Uses tenant's configured email provider or system SMTP
- Creates booking with status 'confirmed'
- Sends in-app notification to host
- Returns booking confirmation

### Automatic Features

#### Default Availability Creation
When a user creates their first meeting type, the system automatically creates default availability:
- Monday-Friday: 9:00 AM - 5:00 PM (available)
- Saturday-Sunday: Not available
- Timezone: Africa/Johannesburg (default)

This prevents the "all slots unavailable" issue for new users who haven't configured their availability yet. Users can modify this in the Availability tab of the Scheduler page.

#### User Scheduler Defaults
Users can configure default settings that apply to new meeting types:
- **Buffer Before/After**: Minutes blocked before/after meetings (0-120)
- **Minimum Notice**: Minimum minutes notice required for bookings (0-10080)
- **Maximum Advance**: Maximum days in advance that can be booked (1-365)
- **Brand Color**: Hex color for styling the public booking page

These defaults are stored in `UserAvailability` and are applied when creating new meeting types. When a meeting type is created:
1. System fetches user's availability settings
2. If user has configured defaults, those are used
3. Otherwise, system defaults apply (0, 0, 60, 60)

#### Per-Meeting-Type Scheduling Rules
Each meeting type stores its own scheduling rules that can be edited independently:
- **Buffer Before/After**: Time blocked before/after this specific meeting type
- **Minimum Notice**: How much notice is required for this meeting type
- **Maximum Advance**: How far in advance this meeting type can be booked

These per-meeting-type rules take precedence over user defaults. To edit:
1. Go to Scheduler → Meeting Types
2. Click on a meeting type to edit
3. Scroll to "Scheduling Rules" section
4. Adjust buffer, notice, or advance settings
5. Save changes

This allows different meeting types to have different booking windows (e.g., a "Quick Call" might be bookable same-day, while a "Strategy Session" requires 2 days notice).

#### Host Brand Color on Booking Pages
The host's brand color is exposed on public booking pages and applied via CSS custom property override. This ensures all Tailwind `text-primary`, `bg-primary`, `border-primary`, etc. classes use the host's brand color instead of the app's default accent.

**Implementation:**
- Uses `getBrandColorStyles()` from `frontend/src/utils/colors.ts`
- Sets `--primary`, `--primary-foreground`, and `--ring` CSS variables at container level
- All descendant elements inherit the brand color automatically

**Applied to:**
- **PublicBookingPage** (`/book/:tenant/:meeting`): Accent stripe, submit button, icons
- **CancelBookingPage** (`/booking/cancel/:token`): Status badges, buttons
- **RescheduleBookingPage** (`/booking/reschedule/:token`): Calendar, buttons, icons
- **TenantBookingPage** (`/book/:tenant`): Header icon, meeting card accents, hover states

**Priority:** Host's `brandColor` > Meeting type `color` > Tenant branding `accentColor` > Default primary color (#3da44a)

#### CRM Contact Integration
When a guest books a meeting:
1. System checks if a Contact exists with the guest's email
2. If found: Links booking to existing Contact
3. If not found: Creates new Contact with:
   - First/Last name parsed from guest name
   - Email and phone from booking form
   - Source: 'scheduler'
   - Lifecycle Stage: 'lead'
   - Tag: 'scheduler-booking'
   - Owner: Host user
4. Creates Activity record linked to Contact:
   - Type: 'meeting'
   - Subject: "{Meeting Name} with {Guest Name}"
   - Meeting details (start time, end time, location)
   - Status: 'scheduled'

#### Guest Confirmation Email
After successful booking:
1. System sends confirmation email to guest
2. Email includes:
   - Meeting name, date, time, duration
   - Host name and organization
   - Location/meeting link (for video calls)
   - Timezone information
3. Uses tenant's default email connection if configured
4. Falls back to system SMTP if no tenant email available

### Security Measures

1. **Rate Limiting**
   - Meeting type fetch: 30/minute per IP
   - Slot fetch: 30/minute per IP
   - Booking creation: 5/hour per IP

2. **Input Validation**
   - Email format validation (frontend + backend)
   - Name required and trimmed (frontend + backend)
   - Notes length limited
   - Valid ISO datetime for startTime

3. **Tenant Isolation**
   - Guests can only access active meeting types
   - Invalid tenant/meeting slugs return generic 404
   - No internal IDs or sensitive data in public responses

## Testing

### Manual Testing Checklist
- [ ] Valid booking flow completes successfully
- [ ] Invalid tenant slug shows "not found" error
- [ ] Invalid meeting slug shows "not found" error
- [ ] Inactive meeting type shows "not found" error
- [ ] Rate limiting triggers after threshold
- [ ] Form validation prevents invalid submissions
- [ ] Timezone displays correctly for guest's location
- [ ] Confirmation shows correct details
- [ ] Back navigation works between steps
- [ ] Mobile responsive layout works

### API Testing
```bash
# Get tenant landing page with all meeting types
curl http://localhost:4000/scheduler/public/acme-corp

# Get specific meeting type (replace with valid slugs)
curl http://localhost:4000/scheduler/public/acme-corp/discovery-call

# Get available slots
curl "http://localhost:4000/scheduler/public/acme-corp/discovery-call/slots?date=2025-01-15"

# Create booking
curl -X POST http://localhost:4000/scheduler/public/acme-corp/discovery-call/book \
  -H "Content-Type: application/json" \
  -d '{
    "guestName": "John Doe",
    "guestEmail": "john@example.com",
    "startTime": "2025-01-15T10:00:00Z",
    "timezone": "Africa/Johannesburg"
  }'
```

## Changelog

| Date | Change | Author |
|------|--------|--------|
| 2024-12-29 | Initial documentation | Claude |
| 2024-12-29 | Added public booking page implementation | Claude |
| 2024-12-29 | Added tenant landing page (/book/:tenantSlug) | Claude |
| 2024-12-29 | Added rate limiting for public endpoints | Claude |
| 2024-12-29 | Dynamic booking URLs based on tenant slug | Claude |
| 2024-12-29 | Added URL configuration and troubleshooting guide | Claude |
| 2026-01-06 | Auto-create default availability on first meeting type | Claude |
| 2026-01-06 | CRM integration: auto-create Contact and Activity on booking | Claude |
| 2026-01-06 | Guest confirmation email via SystemEmailService | Claude |
| 2026-01-06 | Theme tokens consistency in TenantBookingPage | Claude |
| 2026-01-06 | Tenant branding support (logo, accent color) on booking pages | Claude |
| 2026-01-06 | Fix: isActive query param schema - use z.coerce.boolean().optional() | Claude |
| 2026-01-10 | Add maxAdvance validation in slot generation (returns empty slots beyond limit) | Claude |
| 2026-01-10 | Add user-level scheduler defaults (buffer, notice, advance, brandColor) | Claude |
| 2026-01-10 | Add PATCH /scheduler/availability/defaults endpoint | Claude |
| 2026-01-10 | Settings tab now persists to database via user availability | Claude |
| 2026-01-10 | Apply user defaults when creating new meeting types (buffers, notice, advance) | Claude |
| 2026-01-10 | Expose host.brandColor in public booking API responses | Claude |
| 2026-01-10 | Display brand color accent stripe on PublicBookingPage | Claude |
| 2026-01-10 | Use host's brandColor for card accents on TenantBookingPage | Claude |
| 2026-01-10 | Add Scheduling Rules UI to MeetingTypeForm (buffer, notice, maxAdvance) | Claude |
| 2026-01-10 | Add backend validation for maxAdvance and minNotice in createBooking | Claude |
| 2026-01-11 | Fix: Availability conflict detection now correctly uses user's local timezone | Claude |
| 2026-01-11 | Fix: Save Availability button was passing click event instead of calling handler correctly | Claude |
| 2026-01-11 | Add CSS variable override for brand color theming on all public booking pages | Claude |
| 2026-01-11 | Return brandColor from cancel/reschedule token endpoints | Claude |
