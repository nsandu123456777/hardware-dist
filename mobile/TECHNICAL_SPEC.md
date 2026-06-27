# Zorah CRM Mobile App - Technical Specification

## Executive Summary

A React Native mobile application for Zorah CRM, targeting iOS and Android. Primary users are automotive dealership sales representatives who need mobile access to leads, deals, inbox, and test drive scheduling.

---

## Table of Contents

1. [Technology Stack](#1-technology-stack)
2. [Architecture Overview](#2-architecture-overview)
3. [Authentication & Security](#3-authentication--security)
4. [Core Features & Screens](#4-core-features--screens)
5. [Push Notifications](#5-push-notifications)
6. [Offline-First Architecture](#6-offline-first-architecture)
7. [API Integration](#7-api-integration)
8. [Data Models](#8-data-models)
9. [Project Structure](#9-project-structure)
10. [Development Phases](#10-development-phases)
11. [Backend Changes Required](#11-backend-changes-required)

---

## 1. Technology Stack

### Core Framework

| Technology | Purpose | Rationale |
|------------|---------|-----------|
| **React Native 0.73+** | Cross-platform mobile | Share logic with web, team knows React/TS |
| **Expo SDK 50+** | Development tooling | Faster builds, OTA updates, managed services |
| **TypeScript 5.x** | Type safety | Match existing codebase patterns |

### State & Data

| Technology | Purpose | Rationale |
|------------|---------|-----------|
| **TanStack Query v5** | Server state | Same pattern as web app |
| **Zustand** | Client state | Same as web, lightweight |
| **WatermelonDB** | Offline database | SQLite-based, reactive, sync-friendly |
| **MMKV** | Secure storage | Fast, encrypted key-value (tokens) |

### Navigation & UI

| Technology | Purpose | Rationale |
|------------|---------|-----------|
| **Expo Router v3** | File-based routing | Familiar to Next.js/web devs |
| **NativeWind v4** | Styling | Tailwind syntax, matches web |
| **React Native Reanimated** | Animations | Smooth 60fps interactions |
| **Flash List** | Virtualized lists | Performance for large lists |

### Services

| Technology | Purpose | Rationale |
|------------|---------|-----------|
| **Firebase Cloud Messaging** | Push notifications | Industry standard, free tier |
| **Expo Notifications** | Local notifications | Scheduling, badges |
| **Expo Image** | Image handling | Caching, progressive loading |
| **Expo Camera** | Trade-in photos | Native camera access |

---

## 2. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        MOBILE APP                                │
├─────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐             │
│  │   Screens   │  │ Components  │  │   Hooks     │             │
│  │  (Expo      │  │  (Shared    │  │  (API +     │             │
│  │   Router)   │  │   UI Kit)   │  │   Logic)    │             │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘             │
│         │                │                │                     │
│  ┌──────┴────────────────┴────────────────┴──────┐             │
│  │              State Management                  │             │
│  │  ┌─────────────────┐  ┌─────────────────┐     │             │
│  │  │  TanStack Query │  │     Zustand     │     │             │
│  │  │  (Server State) │  │  (Client State) │     │             │
│  │  └────────┬────────┘  └────────┬────────┘     │             │
│  └───────────┼────────────────────┼──────────────┘             │
│              │                    │                             │
│  ┌───────────┴────────────────────┴──────────────┐             │
│  │              Data Layer                        │             │
│  │  ┌─────────────────┐  ┌─────────────────┐     │             │
│  │  │  WatermelonDB   │  │      MMKV       │     │             │
│  │  │ (Offline Data)  │  │ (Secure Store)  │     │             │
│  │  └────────┬────────┘  └────────┬────────┘     │             │
│  └───────────┼────────────────────┼──────────────┘             │
└──────────────┼────────────────────┼──────────────────────────────┘
               │                    │
┌──────────────┴────────────────────┴──────────────────────────────┐
│                      SYNC LAYER                                   │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │  Offline Queue │ Conflict Resolution │ Background Sync     │  │
│  └────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
               │                    │
               ▼                    ▼
┌──────────────────────────────────────────────────────────────────┐
│                      BACKEND API                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │
│  │  REST API    │  │  WebSocket   │  │  FCM/APNs   │           │
│  │  (Fastify)   │  │  (Socket.IO) │  │  (Push)     │           │
│  └──────────────┘  └──────────────┘  └──────────────┘           │
└──────────────────────────────────────────────────────────────────┘
```

### Key Architectural Decisions

1. **Offline-First**: All critical data cached locally, mutations queued when offline
2. **Optimistic Updates**: UI updates immediately, syncs in background
3. **Background Sync**: Periodic sync when app is backgrounded
4. **Push-to-Sync**: Push notifications trigger data refresh

---

## 3. Authentication & Security

### Token Management

```typescript
// Secure storage using MMKV (encrypted)
import { MMKV } from 'react-native-mmkv'

const secureStorage = new MMKV({
  id: 'zorah-secure',
  encryptionKey: 'device-generated-key' // From Keychain/Keystore
})

interface AuthTokens {
  accessToken: string
  refreshToken: string
  expiresAt: number // Unix timestamp
}

// Token storage
secureStorage.set('auth.tokens', JSON.stringify(tokens))
secureStorage.set('auth.tenantId', tenantId)
```

### Authentication Flow

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Launch    │────▶│ Check Token │────▶│  Valid?     │
└─────────────┘     └─────────────┘     └──────┬──────┘
                                               │
                         ┌─────────────────────┼─────────────────────┐
                         │ No/Expired          │ Yes                 │
                         ▼                     ▼                     │
                   ┌───────────┐         ┌───────────┐              │
                   │  Refresh  │         │   Home    │              │
                   │  Token    │         │  Screen   │              │
                   └─────┬─────┘         └───────────┘              │
                         │                                          │
              ┌──────────┼──────────┐                               │
              │ Failed   │ Success  │                               │
              ▼          ▼          │                               │
        ┌───────────┐  ┌───────────┐                               │
        │  Login    │  │   Home    │◀──────────────────────────────┘
        │  Screen   │  │  Screen   │
        └───────────┘  └───────────┘
```

### Login Screen

```typescript
// POST /auth/login
interface LoginRequest {
  email: string
  password: string
}

interface LoginResponse {
  success: true
  data: {
    user: User
    tenants: TenantUser[] // User may have multiple dealerships
    accessToken: string
    refreshToken: string
  }
}
```

### Biometric Authentication

```typescript
import * as LocalAuthentication from 'expo-local-authentication'

// Enable after first successful login
const enableBiometric = async () => {
  const compatible = await LocalAuthentication.hasHardwareAsync()
  const enrolled = await LocalAuthentication.isEnrolledAsync()

  if (compatible && enrolled) {
    // Store flag to enable biometric on next launch
    secureStorage.set('auth.biometricEnabled', true)
  }
}

// On app launch (if biometric enabled)
const authenticateWithBiometric = async () => {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Log in to Zorah CRM',
    fallbackLabel: 'Use password',
    disableDeviceFallback: false
  })

  if (result.success) {
    // Tokens already in secure storage, proceed to home
    return true
  }
  return false
}
```

### Multi-Tenant Support

```typescript
// User selects tenant after login (if multiple)
interface TenantSelection {
  tenantId: string
  tenantName: string
  role: string
  branches: Branch[]
}

// Store selected tenant
secureStorage.set('auth.tenantId', selectedTenant.tenantId)

// All API requests include tenant header
api.defaults.headers['X-Tenant-ID'] = tenantId
```

### Session Security

| Security Measure | Implementation |
|-----------------|----------------|
| Token encryption | MMKV with device keychain key |
| Token refresh | Auto-refresh 5 min before expiry |
| Biometric lock | Optional, on app resume |
| Session timeout | Configurable inactivity timeout |
| Remote logout | Clear tokens on 401 |
| Certificate pinning | Production builds only |

---

## 4. Core Features & Screens

### Navigation Structure

```
Tab Navigator (Bottom)
├── Home (Dashboard)
├── Inbox
├── Contacts
├── Deals
└── More
    ├── Test Drives
    ├── Trade-Ins
    ├── Vehicles
    ├── Activities
    ├── Team Chat
    └── Settings
```

### 4.1 Home Screen (Dashboard)

**Purpose**: Quick overview of today's priorities

**API**: `GET /v1/dashboard/v2`

```
┌─────────────────────────────────────┐
│ Good morning, John           🔔 3  │
├─────────────────────────────────────┤
│                                     │
│  ┌─────────┐ ┌─────────┐ ┌───────┐ │
│  │ Overdue │ │  Today  │ │ Inbox │ │
│  │    2    │ │    5    │ │   12  │ │
│  │  tasks  │ │  tasks  │ │  new  │ │
│  └─────────┘ └─────────┘ └───────┘ │
│                                     │
│  TODAY'S SCHEDULE                   │
│  ┌─────────────────────────────────┐│
│  │ 10:00  Test Drive - BMW X5     ││
│  │        John Smith              ││
│  └─────────────────────────────────┘│
│  ┌─────────────────────────────────┐│
│  │ 14:30  Trade-In Appraisal      ││
│  │        Sarah Johnson           ││
│  └─────────────────────────────────┘│
│                                     │
│  ACTION ITEMS                       │
│  ┌─────────────────────────────────┐│
│  │ 🔴 Follow up with Mike Chen    ││
│  │    Quote viewed 2 days ago     ││
│  └─────────────────────────────────┘│
│  ┌─────────────────────────────────┐│
│  │ 🟡 Call back David Lee         ││
│  │    Missed call today           ││
│  └─────────────────────────────────┘│
│                                     │
└─────────────────────────────────────┘
│  🏠    📥    👥    💰    ≡  │
└─────────────────────────────────────┘
```

**Features**:
- Greeting with time of day
- Notification badge (tap to see notifications)
- Summary cards (overdue, today, inbox unread)
- Today's test drives and appointments
- Priority action items (AI-sorted)
- Pull-to-refresh

### 4.2 Inbox

**Purpose**: Unified messaging across all channels

**APIs**:
- `GET /v1/inbox/conversations` - List conversations
- `GET /v1/inbox/conversations/:id` - Conversation detail with messages
- `POST /v1/inbox/conversations/:id/messages` - Send message
- WebSocket: `conversation:{id}` room for real-time

#### Conversation List Screen

```
┌─────────────────────────────────────┐
│ Inbox                    🔍  ⚙️    │
├─────────────────────────────────────┤
│ ┌─────┬─────┬─────┬─────┬───────┐  │
│ │ All │Open │Mine │Unread│ ▼More │  │
│ └─────┴─────┴─────┴─────┴───────┘  │
├─────────────────────────────────────┤
│ ┌─────────────────────────────────┐ │
│ │ JS  John Smith            2m   │ │
│ │     "I'd like to schedule a    │ │
│ │      test drive for the..."    │ │
│ │ 📧 Email  🚗 Test Drive Request│ │
│ │ ●                              │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ SJ  Sarah Johnson        15m   │ │
│ │     "What's the trade-in       │ │
│ │      value on my 2019..."      │ │
│ │ 💬 WhatsApp  🔄 Trade-In       │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ MC  Mike Chen             1h   │ │
│ │     "Thanks for the quote,     │ │
│ │      I have a few questions"   │ │
│ │ 📧 Email  💵 Ready to Buy      │ │
│ └─────────────────────────────────┘ │
│                                     │
│         Load more...                │
└─────────────────────────────────────┘
```

**Features**:
- Filter tabs: All, Open, Mine, Unread
- Channel icons (Email, SMS, WhatsApp, Chat, etc.)
- AI intent badges (Test Drive Request, Trade-In, Ready to Buy)
- Unread indicator (blue dot)
- Pull-to-refresh
- Infinite scroll pagination

#### Conversation Detail Screen

```
┌─────────────────────────────────────┐
│ ←  John Smith              📞  ⋮   │
│     📧 Email · Lead                 │
├─────────────────────────────────────┤
│                                     │
│         Thursday, Feb 3            │
│                                     │
│ ┌─────────────────────────────┐    │
│ │ Hi, I saw your listing for  │    │
│ │ the 2024 BMW X5. I'd like   │    │
│ │ to schedule a test drive    │    │
│ │ this weekend if possible.   │    │
│ │                    10:23 AM │    │
│ └─────────────────────────────┘    │
│                                     │
│    ┌─────────────────────────────┐ │
│    │ Hi John! Thanks for your   │ │
│    │ interest. I have slots     │ │
│    │ available Saturday 10am    │ │
│    │ or 2pm. Which works?       │ │
│    │ 10:45 AM            ✓ Sent │ │
│    └─────────────────────────────┘ │
│                                     │
│ ┌─────────────────────────────┐    │
│ │ Saturday 10am would be      │    │
│ │ perfect!                    │    │
│ │                    11:02 AM │    │
│ └─────────────────────────────┘    │
│                                     │
├─────────────────────────────────────┤
│ ┌───────────────────────────────┐  │
│ │ Type a message...         📎 │  │
│ └───────────────────────────────┘  │
│                          ▶ Send    │
└─────────────────────────────────────┘
```

**Features**:
- Message bubbles (inbound left, outbound right)
- Timestamps and delivery status
- Typing indicator (real-time via WebSocket)
- Attachment support (images, files)
- Quick actions menu (⋮): Assign, Close, Send Quote, Schedule Test Drive
- Tap contact name → Contact detail

### 4.3 Contacts

**Purpose**: Lead and contact management

**APIs**:
- `GET /v1/contacts` - List with search and filters
- `GET /v1/contacts/:id` - Contact detail
- `POST /v1/contacts` - Create contact
- `PATCH /v1/contacts/:id` - Update contact

#### Contact List Screen

```
┌─────────────────────────────────────┐
│ Contacts                    +  🔍  │
├─────────────────────────────────────┤
│ ┌─────────────────────────────────┐ │
│ │ 🔍 Search contacts...           │ │
│ └─────────────────────────────────┘ │
│ ┌─────┬─────┬─────┬─────────────┐  │
│ │ All │Leads│ Hot │  ▼ Filter   │  │
│ └─────┴─────┴─────┴─────────────┘  │
├─────────────────────────────────────┤
│                                     │
│ ┌─────────────────────────────────┐ │
│ │ JS  John Smith           🔥 92 │ │
│ │     john@example.com           │ │
│ │     Lead · Last: 2h ago        │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ SJ  Sarah Johnson        🟡 65 │ │
│ │     sarah@example.com          │ │
│ │     Lead · Last: 1d ago        │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ MC  Mike Chen            🟢 78 │ │
│ │     mike@example.com           │ │
│ │     Customer · Last: 3d ago    │ │
│ └─────────────────────────────────┘ │
│                                     │
└─────────────────────────────────────┘
```

**Features**:
- Search by name, email, phone
- Filter by status, tags, score range
- Lead score badge with color coding
- Quick contact via long-press (call, SMS, email)
- Infinite scroll
- FAB (+) for quick contact creation

#### Contact Detail Screen

```
┌─────────────────────────────────────┐
│ ←                           ⋮  ✏️  │
├─────────────────────────────────────┤
│         ┌─────────┐                 │
│         │   JS    │                 │
│         └─────────┘                 │
│        John Smith                   │
│     john.smith@email.com            │
│       +27 82 123 4567               │
│                                     │
│  ┌────────┐ ┌────────┐ ┌────────┐  │
│  │  📞    │ │  💬    │ │  📧    │  │
│  │  Call  │ │  SMS   │ │ Email  │  │
│  └────────┘ └────────┘ └────────┘  │
├─────────────────────────────────────┤
│ Lead Score                    🔥 92│
│ ████████████████████░░  Hot Lead   │
├─────────────────────────────────────┤
│ DETAILS                             │
│ Status         Lead                 │
│ Source         Website              │
│ Assigned To    You                  │
│ Created        Jan 15, 2026         │
├─────────────────────────────────────┤
│ ACTIVITY                    See All │
│ ┌─────────────────────────────────┐ │
│ │ 📧 Email received        2h ago │ │
│ │ "I'd like to schedule..."       │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ 🚗 Test Drive booked     1d ago │ │
│ │ 2024 BMW X5 - Sat 10am          │ │
│ └─────────────────────────────────┘ │
├─────────────────────────────────────┤
│ DEALS                       See All │
│ ┌─────────────────────────────────┐ │
│ │ 2024 BMW X5              R850K  │ │
│ │ Negotiation · 60% chance        │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

**Features**:
- Contact info with action buttons (call, SMS, email)
- Lead score visualization
- Contact details section
- Activity timeline (recent)
- Related deals
- Edit button → Edit screen

### 4.4 Deals

**Purpose**: Sales pipeline management

**APIs**:
- `GET /v1/deals` - List with pipeline/stage filters
- `GET /v1/deals/:id` - Deal detail
- `PATCH /v1/deals/:id` - Update deal (including stage)

#### Deal Pipeline Screen

```
┌─────────────────────────────────────┐
│ Deals                       +  ▼   │
├─────────────────────────────────────┤
│ ◀ Lead    Qualified   Proposal   ▶ │
│           █████████               │
├─────────────────────────────────────┤
│                                     │
│ QUALIFIED (3)              R2.1M   │
│ ┌─────────────────────────────────┐ │
│ │ 2024 BMW X5                     │ │
│ │ John Smith              R850K   │ │
│ │ 60% · Closes Feb 15             │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ 2023 Mercedes C300              │ │
│ │ Sarah Johnson           R620K   │ │
│ │ 40% · Closes Feb 20             │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ 2024 Audi Q5                    │ │
│ │ Mike Chen               R780K   │ │
│ │ 75% · Closes Feb 10             │ │
│ └─────────────────────────────────┘ │
│                                     │
└─────────────────────────────────────┘
```

**Features**:
- Horizontal swipe between pipeline stages
- Stage header with count and total value
- Deal cards with key info
- Tap card → Deal detail
- Drag deal card to change stage (optional, advanced)
- FAB (+) for new deal

#### Deal Detail Screen

```
┌─────────────────────────────────────┐
│ ←  2024 BMW X5              ⋮  ✏️  │
├─────────────────────────────────────┤
│                                     │
│  R850,000                          │
│  ┌─────────────────────────────────┐│
│  │ Lead → Qualified → [Proposal]  ││
│  │ ○──────○────────●───────○──────○││
│  └─────────────────────────────────┘│
│                                     │
│  ┌──────────────┐ ┌──────────────┐ │
│  │ ◀ Previous   │ │   Next ▶    │ │
│  │    Stage     │ │   Stage     │ │
│  └──────────────┘ └──────────────┘ │
├─────────────────────────────────────┤
│ CONTACT                             │
│ ┌─────────────────────────────────┐ │
│ │ JS  John Smith                  │ │
│ │     john@example.com     📞 💬 │ │
│ └─────────────────────────────────┘ │
├─────────────────────────────────────┤
│ DETAILS                             │
│ Probability        60%              │
│ Expected Close     Feb 15, 2026     │
│ Vehicle            2024 BMW X5      │
│ Trade-In           2019 Toyota      │
│ Assigned To        You              │
├─────────────────────────────────────┤
│ ACTIVITIES                  See All │
│ ┌─────────────────────────────────┐ │
│ │ + Add Note  📞 Log Call  📅 ... │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ 📝 Note added            1h ago │ │
│ │ "Customer interested in..."     │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

**Features**:
- Deal value prominently displayed
- Visual pipeline stage indicator
- Quick stage change buttons
- Contact card with quick actions
- Deal details
- Activity timeline with quick add

### 4.5 Test Drives

**Purpose**: Schedule and manage test drives

**APIs**:
- `GET /v1/automotive/test-drives` - List test drives
- `POST /v1/automotive/test-drives/scheduler` - Create booking
- `PATCH /v1/automotive/test-drives/:id` - Update status

#### Test Drive List Screen

```
┌─────────────────────────────────────┐
│ Test Drives                 +  📅  │
├─────────────────────────────────────┤
│ ┌─────┬─────────┬──────┬─────────┐ │
│ │Today│Tomorrow │ Week │Completed│ │
│ └─────┴─────────┴──────┴─────────┘ │
├─────────────────────────────────────┤
│                                     │
│ TODAY - Feb 3                       │
│ ┌─────────────────────────────────┐ │
│ │ 10:00 AM                        │ │
│ │ 2024 BMW X5 · White             │ │
│ │ John Smith · 082 123 4567       │ │
│ │ ┌─────────┐ ┌─────────────────┐ │ │
│ │ │ Started │ │ Mark Complete   │ │ │
│ │ └─────────┘ └─────────────────┘ │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ 02:30 PM                        │ │
│ │ 2023 Mercedes C300 · Black      │ │
│ │ Sarah Johnson · 082 456 7890    │ │
│ │ ┌─────────┐ ┌─────────────────┐ │ │
│ │ │  Start  │ │    Reschedule   │ │ │
│ │ └─────────┘ └─────────────────┘ │ │
│ └─────────────────────────────────┘ │
│                                     │
│ TOMORROW - Feb 4                    │
│ ┌─────────────────────────────────┐ │
│ │ 11:00 AM                        │ │
│ │ 2024 Audi Q5 · Grey             │ │
│ │ Mike Chen · 082 789 0123        │ │
│ └─────────────────────────────────┘ │
│                                     │
└─────────────────────────────────────┘
```

**Features**:
- Filter tabs: Today, Tomorrow, This Week, Completed
- Calendar view toggle
- Test drive cards with vehicle and customer info
- Quick action buttons (Start, Complete, Reschedule, Cancel)
- Tap customer name → Call
- FAB (+) for new booking

### 4.6 Trade-Ins

**Purpose**: Manage trade-in appraisals with photo capture

**APIs**:
- `GET /v1/automotive/trade-ins` - List trade-ins
- `POST /v1/automotive/trade-ins` - Create trade-in
- `POST /v1/automotive/trade-ins/:id/media` - Upload photos
- `PATCH /v1/automotive/trade-ins/:id` - Update appraisal

#### Trade-In List Screen

```
┌─────────────────────────────────────┐
│ Trade-Ins                   +  🔍  │
├─────────────────────────────────────┤
│ ┌───────┬────────┬────────┬──────┐ │
│ │Pending│Appraised│Approved│ All │ │
│ └───────┴────────┴────────┴──────┘ │
├─────────────────────────────────────┤
│                                     │
│ PENDING APPRAISAL (3)               │
│ ┌─────────────────────────────────┐ │
│ │ 2019 Toyota Corolla             │ │
│ │ John Smith · 85,000 km          │ │
│ │ Submitted: Today                │ │
│ │ ┌───────────────────────────┐   │ │
│ │ │      Start Appraisal      │   │ │
│ │ └───────────────────────────┘   │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ 2020 VW Golf GTI                │ │
│ │ Sarah Johnson · 62,000 km       │ │
│ │ Submitted: Yesterday            │ │
│ └─────────────────────────────────┘ │
│                                     │
│ APPRAISED (2)                       │
│ ┌─────────────────────────────────┐ │
│ │ 2018 Ford Ranger                │ │
│ │ Mike Chen · 120,000 km          │ │
│ │ Value: R285,000                 │ │
│ │ Awaiting approval               │ │
│ └─────────────────────────────────┘ │
│                                     │
└─────────────────────────────────────┘
```

#### Trade-In Appraisal Screen (Camera Integration)

```
┌─────────────────────────────────────┐
│ ←  Appraisal                   💾  │
├─────────────────────────────────────┤
│ 2019 Toyota Corolla                 │
│ John Smith · 85,000 km              │
├─────────────────────────────────────┤
│ PHOTOS (4/8)                        │
│ ┌───────┬───────┬───────┬───────┐  │
│ │ Front │ Rear  │ Left  │ Right │  │
│ │  ✓    │  ✓    │  ✓    │  ✓    │  │
│ └───────┴───────┴───────┴───────┘  │
│ ┌───────┬───────┬───────┬───────┐  │
│ │ Dash  │Engine │Interior│  +   │  │
│ │       │       │        │ Add  │  │
│ └───────┴───────┴───────┴───────┘  │
├─────────────────────────────────────┤
│ CONDITION                           │
│ ┌─────────────────────────────────┐ │
│ │ Exterior    ○ Ex ● Good ○ Fair │ │
│ │ Interior    ● Ex ○ Good ○ Fair │ │
│ │ Mechanical  ○ Ex ● Good ○ Fair │ │
│ │ Tyres       ○ Ex ○ Good ● Fair │ │
│ └─────────────────────────────────┘ │
├─────────────────────────────────────┤
│ NOTES                               │
│ ┌─────────────────────────────────┐ │
│ │ Minor scratch on rear bumper.   │ │
│ │ Service history complete.       │ │
│ │                                 │ │
│ └─────────────────────────────────┘ │
├─────────────────────────────────────┤
│ VALUATION                           │
│ ┌─────────────────────────────────┐ │
│ │ Estimated Value     R ▏185,000 │ │
│ └─────────────────────────────────┘ │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │        Submit Appraisal         │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

**Features**:
- Photo grid with required shots marked
- Camera integration with guidelines overlay
- Condition rating selectors
- Notes field
- Valuation input
- Submit for manager approval

### 4.7 Activities

**Purpose**: Task and activity management

**APIs**:
- `GET /v1/activities` - List activities
- `POST /v1/activities` - Create activity
- `POST /v1/activities/:id/complete` - Mark complete

#### Activity List Screen

```
┌─────────────────────────────────────┐
│ Activities                  +  🔍  │
├─────────────────────────────────────┤
│ ┌───────┬──────┬───────┬─────────┐ │
│ │ Tasks │Calls │Notes  │Meetings │ │
│ └───────┴──────┴───────┴─────────┘ │
├─────────────────────────────────────┤
│                                     │
│ OVERDUE (2)                    🔴  │
│ ┌─────────────────────────────────┐ │
│ │ ☐ Follow up with John Smith    │ │
│ │   Due: Yesterday · High        │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ ☐ Send quote to Mike Chen      │ │
│ │   Due: 2 days ago · Medium     │ │
│ └─────────────────────────────────┘ │
│                                     │
│ TODAY (3)                      🟡  │
│ ┌─────────────────────────────────┐ │
│ │ ☐ Call Sarah re: trade-in      │ │
│ │   Due: Today 2pm · High        │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ ☐ Prepare finance docs         │ │
│ │   Due: Today 5pm · Medium      │ │
│ └─────────────────────────────────┘ │
│                                     │
│ COMPLETED TODAY (5)            ✓   │
│ ┌─────────────────────────────────┐ │
│ │ ☑ Test drive with John Smith   │ │
│ │   Completed 10:45am            │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

**Features**:
- Filter by type (Tasks, Calls, Notes, Meetings)
- Grouped by urgency (Overdue, Today, Upcoming, Completed)
- Swipe to complete
- Tap to edit/view detail
- FAB (+) for quick add with type selector

### 4.8 Team Chat

**Purpose**: Internal team communication

**APIs**:
- `GET /v1/channels` - List team channels
- `GET /v1/channels/:id/messages` - Channel messages
- `POST /v1/channels/:id/messages` - Send message
- `GET /v1/direct-messages/conversations` - DM list
- WebSocket for real-time

```
┌─────────────────────────────────────┐
│ Team                         +  🔍 │
├─────────────────────────────────────┤
│ CHANNELS                            │
│ ┌─────────────────────────────────┐ │
│ │ #  general                  3  │ │
│ │ #  sales-team                  │ │
│ │ #  new-leads               12  │ │
│ └─────────────────────────────────┘ │
│                                     │
│ DIRECT MESSAGES                     │
│ ┌─────────────────────────────────┐ │
│ │ 👤 Sarah Johnson           2m  │ │
│ │    "Can you cover my 2pm?"     │ │
│ └─────────────────────────────────┘ │
│ ┌─────────────────────────────────┐ │
│ │ 👤 Manager Mike            1h  │ │
│ │    "Great work on the X5 deal" │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

### 4.9 Settings

```
┌─────────────────────────────────────┐
│ ←  Settings                         │
├─────────────────────────────────────┤
│                                     │
│ ACCOUNT                             │
│ ┌─────────────────────────────────┐ │
│ │ Profile                      ▶ │ │
│ │ Notification Preferences     ▶ │ │
│ │ Security                     ▶ │ │
│ └─────────────────────────────────┘ │
│                                     │
│ APP                                 │
│ ┌─────────────────────────────────┐ │
│ │ Appearance          System   ▶ │ │
│ │ Offline Storage     1.2 GB   ▶ │ │
│ │ Clear Cache                  ▶ │ │
│ └─────────────────────────────────┘ │
│                                     │
│ DEALERSHIP                          │
│ ┌─────────────────────────────────┐ │
│ │ Switch Dealership            ▶ │ │
│ │ Current: ABC Motors            │ │
│ └─────────────────────────────────┘ │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │           Sign Out              │ │
│ └─────────────────────────────────┘ │
│                                     │
│ Version 1.0.0 (Build 123)          │
└─────────────────────────────────────┘
```

---

## 5. Push Notifications

### Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         BACKEND                                  │
├─────────────────────────────────────────────────────────────────┤
│  Event Occurs                                                    │
│  (new message, deal update, etc.)                               │
│       │                                                          │
│       ▼                                                          │
│  ┌─────────────────────┐                                        │
│  │ NotificationDispatcher│                                       │
│  │ (existing service)    │                                       │
│  └──────────┬────────────┘                                       │
│             │                                                    │
│    ┌────────┴────────┬─────────────────┐                        │
│    ▼                 ▼                 ▼                        │
│ ┌──────────┐  ┌───────────┐  ┌─────────────────┐               │
│ │ In-App   │  │  Email    │  │ Push (NEW)      │               │
│ │(WebSocket)│  │ (Queue)   │  │                 │               │
│ └──────────┘  └───────────┘  │ ┌─────────────┐ │               │
│                              │ │ FCM Service │ │               │
│                              │ └──────┬──────┘ │               │
│                              └────────┼────────┘               │
│                                       │                         │
└───────────────────────────────────────┼─────────────────────────┘
                                        │
                                        ▼
                              ┌─────────────────┐
                              │ Firebase Cloud  │
                              │ Messaging       │
                              └────────┬────────┘
                                       │
                    ┌──────────────────┼──────────────────┐
                    ▼                  ▼                  ▼
              ┌──────────┐      ┌──────────┐      ┌──────────┐
              │   iOS    │      │ Android  │      │   Web    │
              │  (APNs)  │      │  (FCM)   │      │  (FCM)   │
              └──────────┘      └──────────┘      └──────────┘
```

### Device Registration

```typescript
// Mobile app registers device token on login
POST /v1/devices/register
{
  "token": "fcm-device-token-here",
  "platform": "ios" | "android",
  "deviceId": "unique-device-identifier",
  "appVersion": "1.0.0"
}

// Response
{
  "success": true,
  "data": {
    "id": "device-uuid",
    "registered": true
  }
}
```

### Notification Types & Payloads

```typescript
// New inbox message
{
  "notification": {
    "title": "New message from John Smith",
    "body": "I'd like to schedule a test drive..."
  },
  "data": {
    "type": "inbox_message",
    "conversationId": "conv-uuid",
    "contactId": "contact-uuid",
    "channel": "email"
  }
}

// Deal stage changed
{
  "notification": {
    "title": "Deal moved to Negotiation",
    "body": "2024 BMW X5 - John Smith"
  },
  "data": {
    "type": "deal_stage_changed",
    "dealId": "deal-uuid",
    "stage": "negotiation"
  }
}

// Task reminder
{
  "notification": {
    "title": "Task due in 1 hour",
    "body": "Follow up with John Smith"
  },
  "data": {
    "type": "task_reminder",
    "activityId": "activity-uuid",
    "contactId": "contact-uuid"
  }
}

// Test drive reminder
{
  "notification": {
    "title": "Test drive in 30 minutes",
    "body": "2024 BMW X5 with John Smith at 10:00 AM"
  },
  "data": {
    "type": "test_drive_reminder",
    "testDriveId": "test-drive-uuid",
    "vehicleId": "vehicle-uuid",
    "contactId": "contact-uuid"
  }
}

// Trade-in status update
{
  "notification": {
    "title": "Trade-in approved",
    "body": "2019 Toyota Corolla - R185,000"
  },
  "data": {
    "type": "trade_in_approved",
    "tradeInId": "trade-in-uuid"
  }
}

// Team message
{
  "notification": {
    "title": "#sales-team",
    "body": "Sarah: Can someone cover my 2pm?"
  },
  "data": {
    "type": "channel_message",
    "channelId": "channel-uuid"
  }
}

// Direct message
{
  "notification": {
    "title": "Sarah Johnson",
    "body": "Can you cover my 2pm test drive?"
  },
  "data": {
    "type": "direct_message",
    "conversationId": "dm-conv-uuid",
    "senderId": "user-uuid"
  }
}
```

### Deep Linking from Notifications

```typescript
// Notification tap handler
const handleNotificationTap = (data: NotificationData) => {
  switch (data.type) {
    case 'inbox_message':
      router.push(`/inbox/${data.conversationId}`)
      break
    case 'deal_stage_changed':
      router.push(`/deals/${data.dealId}`)
      break
    case 'task_reminder':
      router.push(`/activities/${data.activityId}`)
      break
    case 'test_drive_reminder':
      router.push(`/test-drives/${data.testDriveId}`)
      break
    case 'trade_in_approved':
      router.push(`/trade-ins/${data.tradeInId}`)
      break
    case 'channel_message':
      router.push(`/team/channels/${data.channelId}`)
      break
    case 'direct_message':
      router.push(`/team/dm/${data.conversationId}`)
      break
  }
}
```

### Badge Management

```typescript
// Update app badge count
import * as Notifications from 'expo-notifications'

// Set badge to unread count
await Notifications.setBadgeCountAsync(unreadCount)

// Clear badge on app open
await Notifications.setBadgeCountAsync(0)
```

---

## 6. Offline-First Architecture

### Data Sync Strategy

```
┌─────────────────────────────────────────────────────────────────┐
│                      SYNC ARCHITECTURE                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────────┐      ┌──────────────────┐                 │
│  │   UI Components  │◀────▶│  TanStack Query  │                 │
│  └──────────────────┘      └────────┬─────────┘                 │
│                                     │                            │
│                            ┌────────▼─────────┐                  │
│                            │  Query Functions │                  │
│                            └────────┬─────────┘                  │
│                                     │                            │
│         ┌───────────────────────────┼───────────────────────────┐│
│         │                           │                           ││
│         ▼                           ▼                           ▼│
│  ┌─────────────┐           ┌─────────────┐           ┌──────────┐│
│  │ WatermelonDB│           │  REST API   │           │ WebSocket││
│  │ (Local DB)  │           │  (Remote)   │           │(Realtime)││
│  └──────┬──────┘           └──────┬──────┘           └────┬─────┘│
│         │                         │                       │      │
│         │    ┌────────────────────┼───────────────────────┘      │
│         │    │                    │                              │
│         ▼    ▼                    ▼                              │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                      SYNC ENGINE                           │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐    │  │
│  │  │ Pull Sync   │  │ Push Sync   │  │ Conflict        │    │  │
│  │  │ (server→db) │  │ (db→server) │  │ Resolution      │    │  │
│  │  └─────────────┘  └─────────────┘  └─────────────────┘    │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### WatermelonDB Schema

```typescript
// database/schema.ts
import { appSchema, tableSchema } from '@nozbe/watermelondb'

export const schema = appSchema({
  version: 1,
  tables: [
    // Contacts
    tableSchema({
      name: 'contacts',
      columns: [
        { name: 'server_id', type: 'string', isIndexed: true },
        { name: 'first_name', type: 'string' },
        { name: 'last_name', type: 'string' },
        { name: 'email', type: 'string', isOptional: true },
        { name: 'phone', type: 'string', isOptional: true },
        { name: 'mobile', type: 'string', isOptional: true },
        { name: 'status', type: 'string' },
        { name: 'lead_score', type: 'number', isOptional: true },
        { name: 'source', type: 'string', isOptional: true },
        { name: 'assigned_to_id', type: 'string', isOptional: true },
        { name: 'last_activity_at', type: 'number', isOptional: true },
        { name: 'synced_at', type: 'number' },
        { name: 'is_dirty', type: 'boolean' }, // Local changes pending sync
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),

    // Deals
    tableSchema({
      name: 'deals',
      columns: [
        { name: 'server_id', type: 'string', isIndexed: true },
        { name: 'name', type: 'string' },
        { name: 'contact_id', type: 'string', isIndexed: true },
        { name: 'pipeline_id', type: 'string' },
        { name: 'stage_id', type: 'string' },
        { name: 'amount', type: 'number' },
        { name: 'probability', type: 'number', isOptional: true },
        { name: 'expected_close_date', type: 'number', isOptional: true },
        { name: 'assigned_to_id', type: 'string', isOptional: true },
        { name: 'synced_at', type: 'number' },
        { name: 'is_dirty', type: 'boolean' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),

    // Conversations (Inbox)
    tableSchema({
      name: 'conversations',
      columns: [
        { name: 'server_id', type: 'string', isIndexed: true },
        { name: 'contact_id', type: 'string', isOptional: true, isIndexed: true },
        { name: 'channel', type: 'string' },
        { name: 'status', type: 'string' },
        { name: 'subject', type: 'string', isOptional: true },
        { name: 'sender_name', type: 'string', isOptional: true },
        { name: 'sender_email', type: 'string', isOptional: true },
        { name: 'unread_count', type: 'number' },
        { name: 'last_message_at', type: 'number' },
        { name: 'last_message_preview', type: 'string', isOptional: true },
        { name: 'assigned_to_id', type: 'string', isOptional: true },
        { name: 'intent_type', type: 'string', isOptional: true },
        { name: 'synced_at', type: 'number' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),

    // Messages
    tableSchema({
      name: 'messages',
      columns: [
        { name: 'server_id', type: 'string', isIndexed: true },
        { name: 'conversation_id', type: 'string', isIndexed: true },
        { name: 'direction', type: 'string' }, // inbound | outbound
        { name: 'content', type: 'string' },
        { name: 'sent_by_id', type: 'string', isOptional: true },
        { name: 'attachments_json', type: 'string', isOptional: true },
        { name: 'is_pending', type: 'boolean' }, // Pending send
        { name: 'send_failed', type: 'boolean' },
        { name: 'synced_at', type: 'number' },
        { name: 'created_at', type: 'number' },
      ],
    }),

    // Activities
    tableSchema({
      name: 'activities',
      columns: [
        { name: 'server_id', type: 'string', isIndexed: true },
        { name: 'type', type: 'string' },
        { name: 'subject', type: 'string' },
        { name: 'description', type: 'string', isOptional: true },
        { name: 'priority', type: 'string', isOptional: true },
        { name: 'due_date', type: 'number', isOptional: true },
        { name: 'completed_at', type: 'number', isOptional: true },
        { name: 'contact_id', type: 'string', isOptional: true, isIndexed: true },
        { name: 'deal_id', type: 'string', isOptional: true, isIndexed: true },
        { name: 'assigned_to_id', type: 'string', isOptional: true },
        { name: 'synced_at', type: 'number' },
        { name: 'is_dirty', type: 'boolean' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),

    // Test Drives
    tableSchema({
      name: 'test_drives',
      columns: [
        { name: 'server_id', type: 'string', isIndexed: true },
        { name: 'contact_id', type: 'string', isIndexed: true },
        { name: 'vehicle_id', type: 'string' },
        { name: 'vehicle_name', type: 'string' },
        { name: 'scheduled_at', type: 'number', isIndexed: true },
        { name: 'status', type: 'string' },
        { name: 'notes', type: 'string', isOptional: true },
        { name: 'assigned_to_id', type: 'string', isOptional: true },
        { name: 'synced_at', type: 'number' },
        { name: 'is_dirty', type: 'boolean' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),

    // Trade-Ins
    tableSchema({
      name: 'trade_ins',
      columns: [
        { name: 'server_id', type: 'string', isIndexed: true },
        { name: 'contact_id', type: 'string', isIndexed: true },
        { name: 'year', type: 'number' },
        { name: 'make', type: 'string' },
        { name: 'model', type: 'string' },
        { name: 'mileage', type: 'number' },
        { name: 'condition_json', type: 'string', isOptional: true },
        { name: 'estimated_value', type: 'number', isOptional: true },
        { name: 'status', type: 'string' },
        { name: 'notes', type: 'string', isOptional: true },
        { name: 'photos_json', type: 'string', isOptional: true },
        { name: 'synced_at', type: 'number' },
        { name: 'is_dirty', type: 'boolean' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
      ],
    }),

    // Vehicles (read-only cache)
    tableSchema({
      name: 'vehicles',
      columns: [
        { name: 'server_id', type: 'string', isIndexed: true },
        { name: 'year', type: 'number' },
        { name: 'make', type: 'string' },
        { name: 'model', type: 'string' },
        { name: 'variant', type: 'string', isOptional: true },
        { name: 'price', type: 'number' },
        { name: 'status', type: 'string' },
        { name: 'thumbnail_url', type: 'string', isOptional: true },
        { name: 'synced_at', type: 'number' },
      ],
    }),

    // Offline mutation queue
    tableSchema({
      name: 'mutation_queue',
      columns: [
        { name: 'entity_type', type: 'string' },
        { name: 'entity_id', type: 'string' },
        { name: 'action', type: 'string' }, // create | update | delete
        { name: 'payload_json', type: 'string' },
        { name: 'attempts', type: 'number' },
        { name: 'last_error', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
      ],
    }),
  ],
})
```

### Sync Service

```typescript
// services/sync.service.ts
import { Database } from '@nozbe/watermelondb'
import { synchronize } from '@nozbe/watermelondb/sync'
import NetInfo from '@react-native-community/netinfo'

export class SyncService {
  private database: Database
  private isSyncing = false
  private lastSyncAt: number | null = null

  constructor(database: Database) {
    this.database = database
  }

  // Full sync - called on app launch and periodically
  async fullSync(): Promise<void> {
    if (this.isSyncing) return

    const netInfo = await NetInfo.fetch()
    if (!netInfo.isConnected) return

    this.isSyncing = true

    try {
      await synchronize({
        database: this.database,
        pullChanges: async ({ lastPulledAt }) => {
          const response = await api.get('/v1/sync/pull', {
            params: { lastPulledAt }
          })
          return response.data
        },
        pushChanges: async ({ changes }) => {
          await api.post('/v1/sync/push', { changes })
        },
        migrationsEnabledAtVersion: 1,
      })

      this.lastSyncAt = Date.now()
    } finally {
      this.isSyncing = false
    }
  }

  // Process offline mutation queue
  async processMutationQueue(): Promise<void> {
    const netInfo = await NetInfo.fetch()
    if (!netInfo.isConnected) return

    const mutations = await this.database
      .get('mutation_queue')
      .query()
      .fetch()

    for (const mutation of mutations) {
      try {
        await this.processMutation(mutation)
        await mutation.destroyPermanently()
      } catch (error) {
        await mutation.update((m) => {
          m.attempts += 1
          m.lastError = error.message
        })
      }
    }
  }

  private async processMutation(mutation: MutationRecord): Promise<void> {
    const payload = JSON.parse(mutation.payloadJson)

    switch (mutation.action) {
      case 'create':
        await api.post(`/v1/${mutation.entityType}`, payload)
        break
      case 'update':
        await api.patch(`/v1/${mutation.entityType}/${mutation.entityId}`, payload)
        break
      case 'delete':
        await api.delete(`/v1/${mutation.entityType}/${mutation.entityId}`)
        break
    }
  }
}
```

### Offline-Aware Mutations

```typescript
// hooks/useOfflineMutation.ts
import { useMutation, useQueryClient } from '@tanstack/react-query'
import NetInfo from '@react-native-community/netinfo'

export function useOfflineMutation<TData, TVariables>({
  mutationFn,
  entityType,
  onOptimisticUpdate,
  queryKey,
}: OfflineMutationOptions<TData, TVariables>) {
  const queryClient = useQueryClient()
  const database = useDatabase()

  return useMutation({
    mutationFn: async (variables: TVariables) => {
      const netInfo = await NetInfo.fetch()

      if (netInfo.isConnected) {
        // Online: send to server
        return mutationFn(variables)
      } else {
        // Offline: queue for later
        await database.write(async () => {
          await database.get('mutation_queue').create((m) => {
            m.entityType = entityType
            m.entityId = variables.id || generateTempId()
            m.action = variables.id ? 'update' : 'create'
            m.payloadJson = JSON.stringify(variables)
            m.attempts = 0
            m.createdAt = Date.now()
          })
        })

        // Return optimistic data
        return { ...variables, _offline: true }
      }
    },
    onMutate: async (variables) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey })

      // Snapshot previous value
      const previousData = queryClient.getQueryData(queryKey)

      // Optimistically update
      if (onOptimisticUpdate) {
        queryClient.setQueryData(queryKey, (old) =>
          onOptimisticUpdate(old, variables)
        )
      }

      return { previousData }
    },
    onError: (err, variables, context) => {
      // Rollback on error
      if (context?.previousData) {
        queryClient.setQueryData(queryKey, context.previousData)
      }
    },
    onSettled: () => {
      // Always refetch after mutation settles
      queryClient.invalidateQueries({ queryKey })
    },
  })
}
```

### Background Sync

```typescript
// services/backgroundSync.ts
import * as BackgroundFetch from 'expo-background-fetch'
import * as TaskManager from 'expo-task-manager'

const BACKGROUND_SYNC_TASK = 'ZORAH_BACKGROUND_SYNC'

// Define the background task
TaskManager.defineTask(BACKGROUND_SYNC_TASK, async () => {
  try {
    const syncService = getSyncService()

    // Process pending mutations
    await syncService.processMutationQueue()

    // Pull latest changes
    await syncService.fullSync()

    return BackgroundFetch.BackgroundFetchResult.NewData
  } catch (error) {
    return BackgroundFetch.BackgroundFetchResult.Failed
  }
})

// Register background task
export async function registerBackgroundSync() {
  await BackgroundFetch.registerTaskAsync(BACKGROUND_SYNC_TASK, {
    minimumInterval: 15 * 60, // 15 minutes
    stopOnTerminate: false,
    startOnBoot: true,
  })
}
```

### Conflict Resolution

```typescript
// services/conflictResolution.ts
export type ConflictResolution = 'server_wins' | 'client_wins' | 'merge'

export function resolveConflict<T extends { updatedAt: number }>(
  localRecord: T,
  serverRecord: T,
  strategy: ConflictResolution = 'server_wins'
): T {
  switch (strategy) {
    case 'server_wins':
      return serverRecord

    case 'client_wins':
      return localRecord

    case 'merge':
      // Last-write-wins per field
      if (serverRecord.updatedAt > localRecord.updatedAt) {
        return serverRecord
      }
      return localRecord
  }
}

// For inbox messages: always append, never overwrite
// For deals: server wins (manager may have changed)
// For activities: last-write-wins
// For trade-ins: merge (photos may be added offline)
```

---

## 7. API Integration

### API Client Setup

```typescript
// lib/api.ts
import axios from 'axios'
import { MMKV } from 'react-native-mmkv'

const secureStorage = new MMKV({ id: 'zorah-secure' })

export const api = axios.create({
  baseURL: process.env.EXPO_PUBLIC_API_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor - add auth headers
api.interceptors.request.use((config) => {
  const tokens = secureStorage.getString('auth.tokens')
  const tenantId = secureStorage.getString('auth.tenantId')

  if (tokens) {
    const { accessToken } = JSON.parse(tokens)
    config.headers.Authorization = `Bearer ${accessToken}`
  }

  if (tenantId) {
    config.headers['X-Tenant-ID'] = tenantId
  }

  return config
})

// Response interceptor - handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true

      try {
        const tokens = secureStorage.getString('auth.tokens')
        if (!tokens) throw new Error('No tokens')

        const { refreshToken } = JSON.parse(tokens)
        const response = await axios.post(
          `${process.env.EXPO_PUBLIC_API_URL}/auth/refresh`,
          { refreshToken }
        )

        const newTokens = response.data.data
        secureStorage.set('auth.tokens', JSON.stringify(newTokens))

        originalRequest.headers.Authorization = `Bearer ${newTokens.accessToken}`
        return api(originalRequest)
      } catch (refreshError) {
        // Refresh failed - logout
        secureStorage.delete('auth.tokens')
        secureStorage.delete('auth.tenantId')
        // Navigate to login
        return Promise.reject(refreshError)
      }
    }

    return Promise.reject(error)
  }
)
```

### API Hooks Pattern

```typescript
// hooks/api/useContacts.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useDatabase } from '@nozbe/watermelondb/hooks'

export const contactKeys = {
  all: ['contacts'] as const,
  lists: () => [...contactKeys.all, 'list'] as const,
  list: (params: ContactParams) => [...contactKeys.lists(), params] as const,
  detail: (id: string) => [...contactKeys.all, 'detail', id] as const,
}

export function useContacts(params?: ContactParams) {
  const database = useDatabase()

  return useQuery({
    queryKey: contactKeys.list(params || {}),
    queryFn: async () => {
      // Try to fetch from server
      try {
        const response = await api.get('/v1/contacts', { params })

        // Update local database
        await database.write(async () => {
          for (const contact of response.data.data) {
            await database.get('contacts').create((c) => {
              c.serverId = contact.id
              c.firstName = contact.firstName
              c.lastName = contact.lastName
              // ... map all fields
              c.syncedAt = Date.now()
              c.isDirty = false
            })
          }
        })

        return response.data.data
      } catch (error) {
        // Offline - return from local database
        const localContacts = await database
          .get('contacts')
          .query()
          .fetch()

        return localContacts.map(mapLocalToContact)
      }
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  })
}

export function useCreateContact() {
  return useOfflineMutation({
    mutationFn: async (data: CreateContactData) => {
      const response = await api.post('/v1/contacts', data)
      return response.data.data
    },
    entityType: 'contacts',
    queryKey: contactKeys.lists(),
    onOptimisticUpdate: (old, newContact) => {
      return [...(old || []), { ...newContact, id: `temp-${Date.now()}` }]
    },
  })
}
```

### WebSocket Integration

```typescript
// services/websocket.service.ts
import { io, Socket } from 'socket.io-client'
import { MMKV } from 'react-native-mmkv'
import { AppState, AppStateStatus } from 'react-native'

class WebSocketService {
  private socket: Socket | null = null
  private reconnectAttempts = 0
  private maxReconnectAttempts = 5

  connect() {
    const tokens = secureStorage.getString('auth.tokens')
    if (!tokens) return

    const { accessToken } = JSON.parse(tokens)

    this.socket = io(process.env.EXPO_PUBLIC_WS_URL, {
      auth: { token: accessToken },
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: this.maxReconnectAttempts,
      reconnectionDelay: 1000,
    })

    this.socket.on('connect', () => {
      this.reconnectAttempts = 0
      this.joinRooms()
    })

    this.socket.on('disconnect', () => {
      // Handle disconnect
    })

    // Message events
    this.socket.on('message:created', this.handleNewMessage)
    this.socket.on('conversation:updated', this.handleConversationUpdate)
    this.socket.on('typing_start', this.handleTypingStart)
    this.socket.on('typing_stop', this.handleTypingStop)
    this.socket.on('notification', this.handleNotification)

    // Handle app state changes
    AppState.addEventListener('change', this.handleAppStateChange)
  }

  private handleAppStateChange = (state: AppStateStatus) => {
    if (state === 'active') {
      this.socket?.connect()
    } else if (state === 'background') {
      // Keep connection for a bit, then disconnect
      setTimeout(() => {
        if (AppState.currentState !== 'active') {
          this.socket?.disconnect()
        }
      }, 30000) // 30 seconds
    }
  }

  private joinRooms() {
    const tenantId = secureStorage.getString('auth.tenantId')
    const userId = secureStorage.getString('auth.userId')

    if (tenantId) this.socket?.emit('join', `tenant:${tenantId}`)
    if (userId) this.socket?.emit('join', `user:${userId}`)
  }

  joinConversation(conversationId: string) {
    this.socket?.emit('join', `conversation:${conversationId}`)
  }

  leaveConversation(conversationId: string) {
    this.socket?.emit('leave', `conversation:${conversationId}`)
  }

  sendTypingStart(conversationId: string) {
    this.socket?.emit('typing_start', { conversationId })
  }

  sendTypingStop(conversationId: string) {
    this.socket?.emit('typing_stop', { conversationId })
  }

  disconnect() {
    this.socket?.disconnect()
    this.socket = null
  }
}

export const websocketService = new WebSocketService()
```

---

## 8. Data Models

### TypeScript Types (Shared with Web)

```typescript
// types/api.ts

// Base types
export interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  avatar?: string
  isActive: boolean
}

export interface TenantUser {
  tenantId: string
  tenantName: string
  role: string
  branches: Branch[]
}

export interface Branch {
  id: string
  name: string
  address?: string
  phone?: string
}

// Contact
export interface Contact {
  id: string
  firstName: string
  lastName: string
  email?: string
  phone?: string
  mobile?: string
  status: ContactStatus
  leadScore?: number
  source?: string
  assignedToId?: string
  assignedTo?: User
  companyId?: string
  company?: Company
  tags?: Tag[]
  lastActivityAt?: string
  createdAt: string
  updatedAt: string
}

export type ContactStatus = 'lead' | 'qualified' | 'customer' | 'churned'

// Deal
export interface Deal {
  id: string
  name: string
  amount: number
  probability?: number
  expectedCloseDate?: string
  contactId: string
  contact?: Contact
  pipelineId: string
  pipeline?: Pipeline
  stageId: string
  stage?: PipelineStage
  assignedToId?: string
  assignedTo?: User
  vehicleId?: string
  vehicle?: Vehicle
  tradeInId?: string
  tradeIn?: TradeIn
  createdAt: string
  updatedAt: string
}

// Conversation (Inbox)
export interface Conversation {
  id: string
  channel: Channel
  status: ConversationStatus
  subject?: string
  contactId?: string
  contact?: Contact
  senderName?: string
  senderEmail?: string
  senderPhone?: string
  unreadCount: number
  lastMessageAt: string
  lastMessagePreview?: string
  assignedToId?: string
  assignedTo?: User
  intentType?: IntentType
  intentConfidence?: number
  createdAt: string
}

export type Channel = 'email' | 'sms' | 'whatsapp' | 'chat' | 'facebook' | 'instagram' | 'telegram'
export type ConversationStatus = 'pending' | 'open' | 'closed' | 'archived'
export type IntentType =
  | 'VEHICLE_INQUIRY'
  | 'TEST_DRIVE_REQUEST'
  | 'TRADE_IN_INQUIRY'
  | 'READY_TO_BUY'
  | 'FINANCE_INQUIRY'
  | 'SERVICE_REQUEST'
  | 'GENERAL'

// Message
export interface Message {
  id: string
  conversationId: string
  direction: 'inbound' | 'outbound'
  content: string
  sentById?: string
  sentBy?: User
  attachments?: Attachment[]
  isPrivate?: boolean
  createdAt: string
}

export interface Attachment {
  name: string
  size: number
  contentType: string
  url: string
}

// Activity
export interface Activity {
  id: string
  type: ActivityType
  subject: string
  description?: string
  priority?: Priority
  dueDate?: string
  completedAt?: string
  contactId?: string
  contact?: Contact
  dealId?: string
  deal?: Deal
  assignedToId?: string
  assignedTo?: User
  createdAt: string
  updatedAt: string
}

export type ActivityType = 'task' | 'note' | 'call' | 'meeting' | 'email'
export type Priority = 'low' | 'medium' | 'high' | 'urgent'

// Test Drive
export interface TestDrive {
  id: string
  contactId: string
  contact?: Contact
  vehicleId: string
  vehicle?: Vehicle
  scheduledAt: string
  status: TestDriveStatus
  notes?: string
  assignedToId?: string
  assignedTo?: User
  createdAt: string
  updatedAt: string
}

export type TestDriveStatus = 'scheduled' | 'started' | 'completed' | 'cancelled' | 'no_show'

// Trade-In
export interface TradeIn {
  id: string
  contactId: string
  contact?: Contact
  year: number
  make: string
  model: string
  variant?: string
  mileage: number
  condition?: TradeInCondition
  estimatedValue?: number
  status: TradeInStatus
  notes?: string
  photos?: TradeInPhoto[]
  createdAt: string
  updatedAt: string
}

export interface TradeInCondition {
  exterior: ConditionRating
  interior: ConditionRating
  mechanical: ConditionRating
  tyres: ConditionRating
}

export type ConditionRating = 'excellent' | 'good' | 'fair' | 'poor'
export type TradeInStatus = 'pending' | 'appraised' | 'approved' | 'rejected' | 'converted'

export interface TradeInPhoto {
  id: string
  type: 'front' | 'rear' | 'left' | 'right' | 'dashboard' | 'engine' | 'interior' | 'other'
  url: string
}

// Vehicle
export interface Vehicle {
  id: string
  year: number
  make: string
  model: string
  variant?: string
  vin?: string
  stockNumber?: string
  price: number
  status: VehicleStatus
  color?: string
  mileage?: number
  transmission?: string
  fuelType?: string
  thumbnailUrl?: string
  images?: string[]
}

export type VehicleStatus = 'available' | 'reserved' | 'sold' | 'incoming'

// Notification
export interface Notification {
  id: string
  type: NotificationType
  title: string
  message: string
  link?: string
  isRead: boolean
  metadata?: Record<string, unknown>
  createdAt: string
}

export type NotificationType =
  | 'task_assigned'
  | 'task_due'
  | 'deal_won'
  | 'deal_stage_changed'
  | 'conversation_assigned'
  | 'email_received'
  | 'meeting_booked'
  | 'test_drive_reminder'
  | 'trade_in_submitted'
  | 'trade_in_approved'
  | 'channel_message'
  | 'direct_message'
  | 'system'
```

---

## 9. Project Structure

```
zorah-mobile/
├── app/                          # Expo Router screens
│   ├── (auth)/                   # Auth group (unauthenticated)
│   │   ├── login.tsx
│   │   ├── forgot-password.tsx
│   │   └── _layout.tsx
│   ├── (tabs)/                   # Main tab navigator
│   │   ├── index.tsx             # Home/Dashboard
│   │   ├── inbox/
│   │   │   ├── index.tsx         # Conversation list
│   │   │   └── [id].tsx          # Conversation detail
│   │   ├── contacts/
│   │   │   ├── index.tsx         # Contact list
│   │   │   ├── [id].tsx          # Contact detail
│   │   │   └── new.tsx           # Create contact
│   │   ├── deals/
│   │   │   ├── index.tsx         # Deal pipeline
│   │   │   ├── [id].tsx          # Deal detail
│   │   │   └── new.tsx           # Create deal
│   │   ├── more/
│   │   │   ├── index.tsx         # More menu
│   │   │   ├── test-drives/
│   │   │   │   ├── index.tsx
│   │   │   │   └── [id].tsx
│   │   │   ├── trade-ins/
│   │   │   │   ├── index.tsx
│   │   │   │   ├── [id].tsx
│   │   │   │   └── appraisal.tsx
│   │   │   ├── activities/
│   │   │   │   ├── index.tsx
│   │   │   │   └── [id].tsx
│   │   │   ├── team/
│   │   │   │   ├── index.tsx
│   │   │   │   ├── channels/[id].tsx
│   │   │   │   └── dm/[id].tsx
│   │   │   ├── vehicles/
│   │   │   │   └── index.tsx
│   │   │   └── settings/
│   │   │       ├── index.tsx
│   │   │       ├── profile.tsx
│   │   │       ├── notifications.tsx
│   │   │       └── security.tsx
│   │   └── _layout.tsx           # Tab navigator
│   ├── notifications.tsx         # Notifications screen
│   └── _layout.tsx               # Root layout
│
├── components/                   # Shared components
│   ├── ui/                       # Base UI components
│   │   ├── Button.tsx
│   │   ├── Input.tsx
│   │   ├── Card.tsx
│   │   ├── Badge.tsx
│   │   ├── Avatar.tsx
│   │   ├── Skeleton.tsx
│   │   └── ...
│   ├── layout/                   # Layout components
│   │   ├── Screen.tsx
│   │   ├── Header.tsx
│   │   ├── TabBar.tsx
│   │   └── FAB.tsx
│   ├── contacts/                 # Contact-specific components
│   │   ├── ContactCard.tsx
│   │   ├── ContactList.tsx
│   │   ├── LeadScoreBadge.tsx
│   │   └── ContactForm.tsx
│   ├── deals/                    # Deal-specific components
│   │   ├── DealCard.tsx
│   │   ├── PipelineView.tsx
│   │   └── StageIndicator.tsx
│   ├── inbox/                    # Inbox-specific components
│   │   ├── ConversationCard.tsx
│   │   ├── MessageBubble.tsx
│   │   ├── MessageComposer.tsx
│   │   ├── ChannelIcon.tsx
│   │   └── IntentBadge.tsx
│   ├── activities/               # Activity components
│   │   ├── ActivityCard.tsx
│   │   ├── ActivityList.tsx
│   │   └── QuickAddActivity.tsx
│   ├── test-drives/              # Test drive components
│   │   ├── TestDriveCard.tsx
│   │   └── SchedulePicker.tsx
│   ├── trade-ins/                # Trade-in components
│   │   ├── TradeInCard.tsx
│   │   ├── PhotoCapture.tsx
│   │   └── ConditionRating.tsx
│   └── team/                     # Team chat components
│       ├── ChannelCard.tsx
│       └── MessageThread.tsx
│
├── hooks/                        # Custom hooks
│   ├── api/                      # API hooks (React Query)
│   │   ├── useContacts.ts
│   │   ├── useDeals.ts
│   │   ├── useConversations.ts
│   │   ├── useActivities.ts
│   │   ├── useTestDrives.ts
│   │   ├── useTradeIns.ts
│   │   ├── useVehicles.ts
│   │   ├── useNotifications.ts
│   │   ├── useChannels.ts
│   │   └── index.ts
│   ├── useAuth.ts                # Authentication hook
│   ├── useOfflineMutation.ts     # Offline-aware mutations
│   ├── useWebSocket.ts           # WebSocket connection
│   ├── useSync.ts                # Sync status
│   └── usePushNotifications.ts   # Push notification setup
│
├── services/                     # Business logic services
│   ├── api.ts                    # Axios client
│   ├── auth.service.ts           # Auth operations
│   ├── sync.service.ts           # Data sync
│   ├── websocket.service.ts      # WebSocket client
│   ├── notification.service.ts   # Push notifications
│   └── storage.service.ts        # Secure storage
│
├── database/                     # WatermelonDB
│   ├── schema.ts                 # Database schema
│   ├── models/                   # Model definitions
│   │   ├── Contact.ts
│   │   ├── Deal.ts
│   │   ├── Conversation.ts
│   │   ├── Message.ts
│   │   ├── Activity.ts
│   │   ├── TestDrive.ts
│   │   ├── TradeIn.ts
│   │   └── Vehicle.ts
│   ├── migrations.ts             # Schema migrations
│   └── index.ts                  # Database setup
│
├── store/                        # Zustand stores
│   ├── auth.store.ts             # Auth state
│   ├── sync.store.ts             # Sync state
│   └── ui.store.ts               # UI state (modals, etc.)
│
├── types/                        # TypeScript types
│   ├── api.ts                    # API response types
│   ├── navigation.ts             # Navigation types
│   └── database.ts               # Database types
│
├── lib/                          # Utilities
│   ├── constants.ts              # App constants
│   ├── formatters.ts             # Date, currency formatters
│   ├── validators.ts             # Form validation
│   └── utils.ts                  # General utilities
│
├── assets/                       # Static assets
│   ├── images/
│   └── fonts/
│
├── app.json                      # Expo config
├── eas.json                      # EAS Build config
├── tailwind.config.js            # NativeWind config
├── tsconfig.json
├── package.json
└── README.md
```

---

## 10. Development Phases

### Phase 1: Foundation (Weeks 1-3)

**Goals**: App shell, authentication, basic navigation

| Task | Priority | Est. Days |
|------|----------|-----------|
| Project setup (Expo, TypeScript, NativeWind) | P0 | 1 |
| Authentication flow (login, token management) | P0 | 3 |
| Biometric authentication | P1 | 1 |
| Multi-tenant selection | P0 | 1 |
| Tab navigation structure | P0 | 1 |
| Base UI components (Button, Input, Card, etc.) | P0 | 3 |
| API client setup with interceptors | P0 | 1 |
| Secure storage (MMKV) | P0 | 1 |
| Error handling & offline detection | P0 | 2 |

**Deliverable**: Working app with login and navigation shell

---

### Phase 2: Core Features (Weeks 4-7)

**Goals**: Contacts, Deals, Dashboard

| Task | Priority | Est. Days |
|------|----------|-----------|
| Dashboard home screen | P0 | 3 |
| Contact list with search/filter | P0 | 3 |
| Contact detail screen | P0 | 2 |
| Contact create/edit | P0 | 2 |
| Deal pipeline view | P0 | 3 |
| Deal detail screen | P0 | 2 |
| Deal stage changes | P0 | 1 |
| Deal create/edit | P1 | 2 |
| Activity list | P0 | 2 |
| Activity quick add | P0 | 2 |
| Quick actions (call, SMS, email intents) | P0 | 1 |
| Pull-to-refresh everywhere | P0 | 1 |

**Deliverable**: Fully functional CRM core features

---

### Phase 3: Inbox & Communication (Weeks 8-10)

**Goals**: Multi-channel inbox with real-time

| Task | Priority | Est. Days |
|------|----------|-----------|
| Conversation list with filters | P0 | 3 |
| Conversation detail with messages | P0 | 3 |
| Message composer | P0 | 2 |
| Attachment handling | P1 | 2 |
| WebSocket integration | P0 | 3 |
| Real-time message updates | P0 | 2 |
| Typing indicators | P1 | 1 |
| Channel icons and intent badges | P0 | 1 |
| Conversation assignment | P1 | 1 |
| Quick reply actions | P1 | 2 |

**Deliverable**: Working unified inbox with real-time

---

### Phase 4: Automotive Features (Weeks 11-13)

**Goals**: Test drives, trade-ins, vehicles

| Task | Priority | Est. Days |
|------|----------|-----------|
| Test drive list | P0 | 2 |
| Test drive detail | P0 | 1 |
| Test drive status updates | P0 | 1 |
| Test drive scheduling | P1 | 2 |
| Trade-in list | P0 | 2 |
| Trade-in detail | P0 | 1 |
| Trade-in appraisal form | P0 | 3 |
| Camera integration for photos | P0 | 3 |
| Photo upload with progress | P0 | 2 |
| Vehicle inventory browse | P1 | 2 |
| Vehicle search | P1 | 1 |

**Deliverable**: Full automotive feature set

---

### Phase 5: Push Notifications (Weeks 14-15)

**Goals**: Native push notifications

| Task | Priority | Est. Days |
|------|----------|-----------|
| FCM/APNs setup | P0 | 2 |
| Device token registration | P0 | 1 |
| Backend notification service | P0 | 3 |
| Notification handling (foreground) | P0 | 1 |
| Notification handling (background) | P0 | 2 |
| Deep linking from notifications | P0 | 2 |
| Badge count management | P1 | 1 |
| Notification preferences UI | P1 | 1 |

**Deliverable**: Working push notifications with deep linking

---

### Phase 6: Offline & Sync (Weeks 16-18)

**Goals**: Offline-first architecture

| Task | Priority | Est. Days |
|------|----------|-----------|
| WatermelonDB setup | P0 | 2 |
| Database models | P0 | 3 |
| Sync service implementation | P0 | 4 |
| Offline mutation queue | P0 | 3 |
| Conflict resolution | P0 | 2 |
| Background sync | P1 | 2 |
| Sync status UI | P1 | 1 |
| Offline indicator | P0 | 1 |
| Data migration strategy | P1 | 2 |

**Deliverable**: Full offline capability

---

### Phase 7: Team Chat (Weeks 19-20)

**Goals**: Internal team communication

| Task | Priority | Est. Days |
|------|----------|-----------|
| Channel list | P1 | 2 |
| Channel messages | P1 | 2 |
| Direct message list | P1 | 2 |
| DM conversation | P1 | 2 |
| Real-time team messages | P1 | 2 |

**Deliverable**: Team communication features

---

### Phase 8: Polish & Launch (Weeks 21-24)

**Goals**: Production readiness

| Task | Priority | Est. Days |
|------|----------|-----------|
| Performance optimization | P0 | 3 |
| Memory leak fixes | P0 | 2 |
| Error tracking (Sentry) | P0 | 1 |
| Analytics integration | P1 | 2 |
| App Store assets | P0 | 2 |
| Play Store assets | P0 | 2 |
| Beta testing | P0 | 5 |
| Bug fixes from beta | P0 | 5 |
| Documentation | P1 | 2 |
| Launch preparation | P0 | 2 |

**Deliverable**: Production-ready app on both stores

---

## 11. Backend Changes Required

### New Endpoints

```typescript
// Device registration for push notifications
POST   /v1/devices/register
DELETE /v1/devices/:token

// Sync endpoints
GET    /v1/sync/pull?lastPulledAt=timestamp
POST   /v1/sync/push
```

### New Database Models

```prisma
// prisma/schema.prisma additions

model Device {
  id          String   @id @default(uuid())
  userId      String
  user        User     @relation(fields: [userId], references: [id])
  tenantId    String
  tenant      Tenant   @relation(fields: [tenantId], references: [id])
  token       String   // FCM/APNs token
  platform    String   // 'ios' | 'android'
  deviceId    String   // Unique device identifier
  appVersion  String
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  lastSeenAt  DateTime @default(now())

  @@unique([userId, deviceId])
  @@index([token])
  @@index([userId, isActive])
}
```

### New Services

```typescript
// backend/src/services/push-notification.service.ts
import * as admin from 'firebase-admin'

export class PushNotificationService {
  private fcm: admin.messaging.Messaging

  constructor() {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    })
    this.fcm = admin.messaging()
  }

  async sendToUser(userId: string, notification: PushPayload): Promise<void> {
    const devices = await prisma.device.findMany({
      where: { userId, isActive: true }
    })

    const messages = devices.map((device) => ({
      token: device.token,
      notification: {
        title: notification.title,
        body: notification.body,
      },
      data: notification.data,
      apns: {
        payload: {
          aps: {
            badge: notification.badge,
            sound: 'default',
          },
        },
      },
      android: {
        priority: 'high' as const,
        notification: {
          sound: 'default',
          channelId: notification.channelId || 'default',
        },
      },
    }))

    const results = await this.fcm.sendEach(messages)

    // Handle failed tokens (unregistered devices)
    results.responses.forEach((response, index) => {
      if (!response.success) {
        const error = response.error
        if (
          error?.code === 'messaging/registration-token-not-registered' ||
          error?.code === 'messaging/invalid-registration-token'
        ) {
          // Mark device as inactive
          prisma.device.update({
            where: { id: devices[index].id },
            data: { isActive: false }
          })
        }
      }
    })
  }

  async sendToTenant(tenantId: string, notification: PushPayload): Promise<void> {
    const devices = await prisma.device.findMany({
      where: { tenantId, isActive: true }
    })
    // ... similar to sendToUser
  }
}
```

### Modify Notification Dispatcher

```typescript
// backend/src/services/notification-dispatcher.service.ts
// Add push notification delivery

async dispatch(notification: NotificationPayload): Promise<void> {
  const preferences = await this.getPreferences(notification.userId, notification.type)

  // Existing: In-app (WebSocket)
  if (preferences.inApp) {
    this.websocketService.emitToUser(notification.userId, 'notification', notification)
  }

  // Existing: Email
  if (preferences.email) {
    await this.queueNotificationEmail(notification)
  }

  // NEW: Push notification
  if (preferences.push !== false) { // Default to true for mobile
    await this.pushNotificationService.sendToUser(notification.userId, {
      title: notification.title,
      body: notification.message,
      data: {
        type: notification.type,
        ...notification.metadata,
        link: notification.link,
      },
      badge: await this.getUnreadCount(notification.userId),
    })
  }
}
```

### Sync Endpoints Implementation

```typescript
// backend/src/modules/sync/sync.routes.ts

// Pull changes since last sync
GET /v1/sync/pull
Query: { lastPulledAt: number } // Unix timestamp
Response: {
  changes: {
    contacts: { created: [], updated: [], deleted: [] },
    deals: { created: [], updated: [], deleted: [] },
    conversations: { created: [], updated: [], deleted: [] },
    // ... other entities
  },
  timestamp: number // Current server timestamp
}

// Push local changes
POST /v1/sync/push
Body: {
  changes: {
    contacts: { created: [], updated: [], deleted: [] },
    // ... other entities
  }
}
Response: {
  success: true,
  conflicts: [] // Any conflicts that need resolution
}
```

---

## Appendix A: Environment Variables

```bash
# .env (mobile app)

# API
EXPO_PUBLIC_API_URL=https://api.zorahcrm.com/v1
EXPO_PUBLIC_WS_URL=wss://api.zorahcrm.com

# Firebase (for push notifications)
EXPO_PUBLIC_FIREBASE_API_KEY=xxx
EXPO_PUBLIC_FIREBASE_PROJECT_ID=xxx
EXPO_PUBLIC_FIREBASE_APP_ID=xxx

# Sentry (error tracking)
EXPO_PUBLIC_SENTRY_DSN=xxx

# Feature flags
EXPO_PUBLIC_ENABLE_OFFLINE=true
EXPO_PUBLIC_ENABLE_BIOMETRIC=true
```

---

## Appendix B: Testing Strategy

### Unit Tests
- Jest for hooks and services
- React Native Testing Library for components

### Integration Tests
- Detox for E2E testing
- Test critical flows: login, create contact, send message

### Manual Testing
- Device matrix: iPhone 12+, Android 10+
- Offline scenarios
- Push notification deep links
- Background sync

---

## Appendix C: App Store Requirements

### iOS (App Store)
- Privacy policy URL
- App privacy details (data collection)
- Screenshots: 6.5" and 5.5" displays
- App icon: 1024x1024

### Android (Play Store)
- Privacy policy URL
- Data safety form
- Screenshots: Phone and tablet
- Feature graphic: 1024x500
- App icon: 512x512

---

## Appendix D: Security Checklist

- [ ] Tokens stored in encrypted storage (MMKV with keychain)
- [ ] Certificate pinning enabled in production
- [ ] Biometric authentication available
- [ ] Session timeout configurable
- [ ] Sensitive data not logged
- [ ] ProGuard/R8 enabled for Android release
- [ ] No sensitive data in app bundle
- [ ] Secure WebSocket connection (WSS)
- [ ] API requests over HTTPS only

---

*Document Version: 1.0*
*Last Updated: February 2026*
