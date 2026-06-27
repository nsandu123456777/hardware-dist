# Product Gap Analysis - Reflection & Prioritization

**Date**: 2026-01-19
**Context**: User-provided gap analysis notes + codebase exploration

---

## Clarifications: What's Actually Missing vs. In Progress

### Already Being Built (By Colleagues)
| Feature | Notes Status | Reality |
|---------|-------------|---------|
| AI Features | "Zero AI" | Being built, not merged yet |
| Knowledge Base | "Mocked" | Being built, not merged yet |
| Automations | "Non-functional" | Prompt-based builder in progress |

**Important**: The gap analysis doesn't account for parallel development work. AI, knowledge base, and automations are NOT gaps to address - they're in-flight.

---

## Scheduler Issues - Detailed Analysis

Based on codebase exploration, here are the **actual** scheduler gaps:

### 1. Color Settings Not Fully Working on Landing Page
**Current State**:
- `brandColor` exists in `UserAvailability.brandColor` (hex picker in Settings)
- `backgroundTheme` has 6 options: light/dark/grey/slate/warm/blue
- Applied via `SchedulerSettings.tsx` → saved to user availability defaults

**Likely Issue**: Brand color may not be flowing through to all public page elements. Need to verify CSS variable application in `PublicBookingPage.tsx`.

**Fix Effort**: ~2-4 hours (CSS debugging)

### 2. Mobile Optimization
**Current State**:
- Responsive web design exists
- Public booking pages use responsive components
- No explicit mobile-specific testing noted

**Gap**: Need to verify:
- Touch targets (buttons, slots) are 44px minimum
- Date/time pickers work well on mobile
- Form inputs don't zoom on iOS

**Fix Effort**: ~4-8 hours (mobile QA + fixes)

### 3. User vs Workspace Availability
**Current State**:
- Availability is per-user (`UserAvailability` tied to `userId`)
- Meeting types belong to individual users
- No workspace-level (shared) availability

**Gap**: Cannot have a team booking page where any available team member gets assigned.

**Options**:
1. **Round-robin booking**: Meeting type can have multiple hosts, system picks next available
2. **Workspace availability**: Shared schedule for the whole team
3. **Pooled slots**: Show union of all hosts' availability

**Fix Effort**: 2-3 weeks (significant feature)

### 4. Calendar Sync
**Current State**:
- `googleEventId` and `zoomMeetingId` fields exist on Booking
- No actual calendar sync implementation found
- Meeting link generation not automated

**Gap**:
- No Google Calendar OAuth flow
- No automatic event creation in user's calendar
- No busy time blocking from external calendars

**Dependency**: This overlaps with **Phase 13 (OAuth Provider Setup)** which is deferred.

**Fix Effort**: 3-4 weeks (requires OAuth + Calendar API integration)

### 5. In-Person Location - Customer Address Input
**Current State**:
- Location type: `in_person`, `video`, `phone`, `custom`
- Location details stored as text
- No structured address input for customer

**Gap**: For mobile services (plumbers, photographers, etc.), the customer needs to specify THEIR address, not just see the provider's address.

**Fix**:
- Add `requiresCustomerAddress` boolean to MeetingType
- Add address fields to booking form (or integrate Google Places autocomplete)
- Store on Booking as `customerAddress`

**Fix Effort**: 1-2 weeks

### 6. Dynamic Price Configuration
**Current State**:
- Meeting types can link to Products (`productId`)
- Products have dynamic pricing variables
- `perAttendeeVariable` links to product variable for per-person pricing
- `durationOptions` supports custom durations
- Price calculation happens in `calculateBookingPrice()`

**What Works**:
- Base product price
- Per-attendee pricing (via product variables)
- Variable duration pricing

**Gap**: No UI for complex pricing rules like:
- Peak hours pricing (weekends, evenings)
- Add-on services during booking
- Package/bundle selection
- Dynamic surge pricing

**Assessment**: Current dynamic pricing is actually quite capable. The gap is more about UX for complex scenarios.

**Fix Effort**: Variable - simple add-ons (2 weeks), full package builder (6+ weeks)

---

## Website Integration Gaps - Prioritized

### Tier 1: Quick Wins (Leverage Existing Backend)

#### 1. Booking Widget Embed (2-3 weeks)
**What Exists**: Full public booking pages at `/book/:tenant/:meeting`
**What's Missing**: Embeddable version

**Deliverables**:
```
Embed Code Generator:
├── iFrame embed (show full booking in iframe)
├── JavaScript popup widget (button triggers modal)
├── Query params for pre-fill (?name=&email=&phone=)
├── Webhook config (booking.created, booking.cancelled)
└── Style customization params (?primaryColor=&theme=)
```

#### 2. Chat Widget Embed (1-2 weeks)
**What Exists**: Chatwoot integration on backend
**What's Missing**: Widget code generator in Zorah UI

**Deliverables**:
- Settings → Channels → Live Chat → "Get embed code"
- Copy-paste JavaScript snippet
- Pre-chat form configuration
- Style customization

### Tier 2: Forms & Lead Capture (6-8 weeks)

#### 3. Form Builder
**What Exists**: Nothing
**Why Critical**: Can't capture leads from websites without external tools

**Deliverables**:
```
Form Builder:
├── Drag-drop field builder (text, email, phone, dropdown, checkbox)
├── Auto-create Contact on submission
├── Embed code generator (iFrame + JS)
├── Webhook on submission
├── Thank you page/redirect
└── Form analytics (views, submissions, conversion %)
```

### Tier 3: Attribution & Tracking (4-6 weeks)

#### 4. UTM Parameter Capture
**What Exists**: Contact.source field (manual text)
**What's Missing**: Automatic UTM parsing

**Deliverables**:
- Auto-capture utm_source, utm_medium, utm_campaign from booking/form URLs
- Store on Contact record
- First touch vs. last touch tracking
- Source attribution reports

#### 5. JavaScript Tracking Pixel
**What's Missing**: No website visitor tracking

**Deliverables**:
- Lightweight JS snippet for customer websites
- Page view tracking
- Event tracking (button clicks)
- Contact association (when email known via form/booking)

---

## What's NOT Worth Building (Strategic Assessment)

### 1. Landing Page Builder
**Effort**: 8-10 weeks
**Competition**: Webflow, Carrd, WordPress, Framer
**Assessment**: **Skip**. Users have better options. Focus on making Zorah embeddable INTO their existing pages.

### 2. Native Mobile App
**Effort**: 10-12 weeks
**Assessment**: **Defer**. PWA features can cover 80% of mobile needs. Native app is a v3.0 feature.

### 3. LinkedIn/Twitter Integration
**Effort**: 4-6 weeks each
**Assessment**: **Defer**. Low ROI for SMB market. Email + WhatsApp + SMS covers primary channels.

### 4. Funnel Analytics
**Effort**: 3-4 weeks
**Assessment**: **Build later** - needs forms and tracking first. Without lead capture infrastructure, funnel analytics has nothing to measure.

---

## Recommended Phase 14: Lead Capture & Embeds

### Phase 14A: Embeddable Booking (2-3 weeks)
**Success Criteria**:
1. Settings → Scheduler → Embed Code page
2. iFrame embed code with height/width options
3. JavaScript popup widget (button trigger)
4. URL parameters for pre-fill (name, email, phone)
5. Webhook configuration for booking events
6. Style customization (primary color, theme)

### Phase 14B: Chat Widget Embed (1-2 weeks)
**Success Criteria**:
1. Settings → Channels → Live Chat → Embed Code
2. Copy-paste JavaScript snippet
3. Widget position options (bottom-right, bottom-left)
4. Pre-chat form toggle (collect name/email before chat)
5. Business hours / offline message config

### Phase 14C: Form Builder (6-8 weeks)
**Success Criteria**:
1. Drag-drop form builder UI
2. Field types: text, email, phone, dropdown, checkbox, textarea
3. Auto-create Contact on submission
4. Embed code generator (iFrame + JavaScript)
5. Thank you page / redirect configuration
6. Webhook on submission
7. Form analytics dashboard

### Phase 14D: UTM Tracking (2-3 weeks)
**Success Criteria**:
1. Auto-capture UTM params from booking URLs
2. Auto-capture UTM params from form submissions
3. Store on Contact (first touch, last touch)
4. Source attribution in Contact detail
5. Basic source report (leads by source)

---

## Scheduler Fixes - Recommended Priority

| Issue | Priority | Effort | Phase |
|-------|----------|--------|-------|
| Color settings on landing page | High | 2-4 hours | Quick fix |
| Mobile optimization | High | 4-8 hours | Quick fix |
| Customer address for in-person | Medium | 1-2 weeks | 14E |
| Round-robin/team booking | Medium | 2-3 weeks | 15 |
| Calendar sync (Google/Outlook) | Medium | 3-4 weeks | Needs Phase 13 first |
| Advanced pricing rules | Low | Variable | Future |

---

## Summary: What to Build Next

### Immediate (This Week)
1. Fix scheduler color settings (CSS debugging)
2. Mobile optimization pass on public booking pages

### Phase 14: Lead Capture & Embeds (4-6 weeks total)
1. **14A**: Booking widget embeds (2-3 weeks)
2. **14B**: Chat widget embeds (1-2 weeks)
3. **14C**: Form builder (6-8 weeks) - can run in parallel
4. **14D**: UTM tracking (2-3 weeks)
5. **14E**: Customer address for in-person bookings (1-2 weeks)

### Phase 15: Team Scheduling (Future)
1. Round-robin booking
2. Team availability pooling
3. Requires: Phase 13 (OAuth) for calendar sync

---

## What Colleagues Are Building (Don't Duplicate)
- AI features (lead scoring, email drafts, summarization)
- Knowledge base (document storage, AI search)
- Automations (prompt-based workflow builder)

These are **not gaps** - they're in parallel development.
