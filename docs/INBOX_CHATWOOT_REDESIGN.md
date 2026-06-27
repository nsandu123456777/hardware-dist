# Inbox Chatwoot-Style Redesign Plan

**Version:** 2.0
**Status:** In Progress
**Created:** January 2025
**Last Updated:** January 2025

## Summary

Redesign the Inbox page to match Chatwoot-style UI while preserving and enhancing platform-specific integrations (Quotes, Scheduler, Deals, Contacts).

## Platform Context

```
                    ┌─────────────┐
                    │   INBOX     │
                    │ (Chatwoot)  │
                    └──────┬──────┘
                           │
     ┌─────────────────────┼─────────────────────┐
     │                     │                     │
     ▼                     ▼                     ▼
┌─────────┐         ┌───────────┐         ┌──────────┐
│ Contact │         │   Quote   │         │ Scheduler│
│ Company │         │  Events   │         │ Meetings │
└────┬────┘         └─────┬─────┘         └────┬─────┘
     │                    │                    │
     └────────────┬───────┴───────┬────────────┘
                  │               │
                  ▼               ▼
             ┌─────────┐    ┌──────────┐
             │  Deal   │    │ Products │
             └─────────┘    └──────────┘
```

### Existing Quick Actions (PRESERVED)
- **Book** - Send booking link (uses scheduler meeting types)

### New Quick Actions (ADDED)
- **Quote** - Select existing OR create new quote for contact
- **Invoice** - Placeholder for future invoicing feature
- **Task** - Create task linked to contact/conversation
- **Deal** - Link conversation to existing deal or create new

### Activity Events (Already Working)
- Quote events (sent, viewed, accepted, rejected, comment)
- Meeting events (scheduled, completed, cancelled, no_show)

---

## User Requirements

| Requirement | Decision |
|-------------|----------|
| Nav Sidebar | Keep dropdown filter, add tabs "Mine / Unassigned / All" |
| Contact Panel | Right sidebar on desktop, sheet on mobile |
| Private Notes | Add Reply/Private Note tabs |
| Quote Action | Both "Select existing" AND "Create new quote" options |
| Contact Panel Content | Show associated deals with stage/value |
| Assignment | Team members + groundwork for AI agent |
| Features | Labels/Tags, Assignment, AI Assist |

---

## Implementation Phases

### Phase 1: Enhanced Quick Actions Bar
**Status:** Pending
**Complexity:** Medium
**Backend Required:** No

Enhance QuickActionsBar with platform-specific actions while preserving existing "Book" functionality.

#### New Actions
| Action | Behavior | Component |
|--------|----------|-----------|
| Book | (existing) Select meeting type, insert link | SendBookingLinkDialog |
| Quote | Select existing OR create new quote | SendQuoteDialog (NEW) |
| Invoice | Placeholder - "Coming soon" toast | - |
| Task | Create task linked to contact | CreateTaskDialog (NEW) |
| Deal | Link to deal or create new | LinkDealDialog (NEW) |

#### Files
**Modify:**
- `frontend/src/components/inbox/QuickActions/QuickActionsBar.tsx`

**Create:**
- `frontend/src/components/inbox/QuickActions/SendQuoteDialog.tsx`
- `frontend/src/components/inbox/QuickActions/CreateTaskDialog.tsx`
- `frontend/src/components/inbox/QuickActions/LinkDealDialog.tsx`

---

### Phase 2: Enhanced Conversation List Header
**Status:** Pending
**Complexity:** Medium
**Backend Required:** Partial (stats API)

Add "Mine | Unassigned | All" tabs with counts to filter conversations.

#### UI Changes
```
Before: [Inbox title] [Compose]
        [Search] [Filter dropdown]

After:  [Conversations] [Open badge] [sort] [filter]
        [Mine 11] [Unassigned 6] [All 19]  <- TABS
        [Search input]
```

#### Files
**Modify:**
- `frontend/src/hooks/api/useInbox.ts`
- `frontend/src/components/inbox/ConversationList/ConversationListHeader.tsx`
- `frontend/src/components/inbox/ConversationList/ConversationList.tsx`
- `frontend/src/pages/Inbox.tsx`

---

### Phase 3: Enhanced Conversation List Items
**Status:** Pending
**Complexity:** Medium
**Backend Required:** No

Add channel source text, colored label badges, better visual hierarchy.

#### UI Changes
```
Before: [Avatar] [Name]           [channel] [time]
                 [Subject]
                 [Preview]
                 [Company] [unread]

After:  [Avatar] [Name]           [channel] [time]
                 [Channel Source: "Zorah Email"]
                 [↩ Preview text...]
                 [label] [label]  [unread badge]
```

#### Files
**Modify:**
- `frontend/src/hooks/api/useInbox.ts`
- `frontend/src/components/inbox/ConversationList/ConversationListItem.tsx`

**Create:**
- `frontend/src/components/inbox/shared/ConversationLabelBadge.tsx`

---

### Phase 4: Enhanced Message Composer
**Status:** Pending
**Complexity:** Medium-High
**Backend Required:** Yes (private notes)

Add Reply/Private Note tabs, reorganize toolbar with quick actions.

#### UI Layout
```
┌─────────────────────────────────────────────────┐
│ [Reply] [Private Note]              [expand ↗]  │
├─────────────────────────────────────────────────┤
│ [B] [I] [U] [Link] [List] [Quote]  <- Rich text │
├─────────────────────────────────────────────────┤
│                                                 │
│ Type your message...                            │
│ Shift + enter for new line.                     │
│                                                 │
├─────────────────────────────────────────────────┤
│ [Attachments preview area]                      │
├─────────────────────────────────────────────────┤
│ [😊][📎][🎤][✍️]  [Book][Quote][Task]  [AI ✨]  │
│                                    [Send (↵)]   │
└─────────────────────────────────────────────────┘
```

#### Private Note Behavior
- Amber/yellow background in composer when active
- `isPrivate: true` sent with message
- Displayed differently in thread (amber bubble, "Private note" label)
- NOT sent to customer, only visible to team

#### Files
**Modify:**
- `frontend/src/components/inbox/ConversationDetail/MessageComposer.tsx`
- `frontend/src/components/inbox/ConversationDetail/MessageBubble.tsx`
- `frontend/src/hooks/api/useInbox.ts`

**Create:**
- `frontend/src/components/inbox/Composer/ComposerTabs.tsx`
- `frontend/src/components/inbox/Composer/ComposerToolbarBottom.tsx`

---

### Phase 5: Right-Side Contact Panel
**Status:** Pending
**Complexity:** High
**Backend Required:** No (uses existing APIs)

Create collapsible right sidebar with contact info, deals, and actions.

#### Layout Change
```
Before: [List 384px] [Detail flex-1]

After:  [List 320px] [Detail flex-1] [Panel 300px (collapsible)]

Mobile: Panel as Sheet overlay
```

#### Contact Panel Sections
```
┌─────────────────────────────────────┐
│ [Contact] [Copilot]        [Close]  │
├─────────────────────────────────────┤
│      [Avatar]                       │
│   Klaus Crawley  [↗][✏️]           │
│   Founder, Drift Burner             │
├─────────────────────────────────────┤
│ ✉️  email@example.com         [📋] │
│ 📞  +14155552398              [📋] │
│ 🏢  Drift Burner                    │
│ 📍  San Francisco, US               │
│ 🏷️  Customer • Score: 85           │
│ [LinkedIn] [Twitter]                │
├─────────────────────────────────────┤
│ ▸ Deals (2)                      + │
│   └ Enterprise Plan - $50k (Nego.) │
│   └ Support Contract - $12k (Won)  │
├─────────────────────────────────────┤
│ ▸ Conversation Actions           + │
│   [Create Task] [Add Note]          │
│   [Send Quote] [Link Deal]          │
├─────────────────────────────────────┤
│ ▸ Participants                   + │
│   [Avatar] Mathew M (Assigned)      │
├─────────────────────────────────────┤
│ ▸ Contact Attributes             + │
│   Source: Website                   │
│   Tags: [VIP] [Enterprise]          │
├─────────────────────────────────────┤
│ ▸ Conversation Info              + │
│   Created: Jan 15, 2024             │
│   Channel: Email                    │
│   Status: Open                      │
├─────────────────────────────────────┤
│ ▸ Previous Conversations (3)     + │
│   └ Re: Pricing inquiry (Closed)    │
│   └ Support request (Closed)        │
└─────────────────────────────────────┘
```

#### Files
**Modify:**
- `frontend/src/pages/Inbox.tsx`
- `frontend/src/components/inbox/ConversationDetail/ConversationHeader.tsx`

**Create:**
- `frontend/src/components/inbox/ContactPanel/ContactPanel.tsx`
- `frontend/src/components/inbox/ContactPanel/CollapsibleSection.tsx`
- `frontend/src/components/inbox/ContactPanel/sections/ContactInfoSection.tsx`
- `frontend/src/components/inbox/ContactPanel/sections/DealsSection.tsx`
- `frontend/src/components/inbox/ContactPanel/sections/ConversationActionsSection.tsx`
- `frontend/src/components/inbox/ContactPanel/sections/ParticipantsSection.tsx`
- `frontend/src/components/inbox/ContactPanel/sections/ContactAttributesSection.tsx`
- `frontend/src/components/inbox/ContactPanel/sections/ConversationInfoSection.tsx`
- `frontend/src/components/inbox/ContactPanel/sections/PreviousConversationsSection.tsx`
- `frontend/src/components/inbox/ContactPanel/index.ts`

---

### Phase 6: Labels/Tags and Assignment
**Status:** Pending
**Complexity:** High
**Backend Required:** Yes

Implement conversation labels and team member assignment with groundwork for AI agent.

#### AssigneeSelector Design (AI Agent Groundwork)
```typescript
interface AssigneeSelectorProps {
  conversationId: string
  currentAssignee: User | null
  onAssign: (assigneeId: string | null, assigneeType: 'user' | 'agent') => void
}

// Future: assigneeType allows AI agent assignment
// For now, only 'user' type supported
```

#### Backend Requirements
```
New endpoints:
- GET  /inbox/labels
- POST /inbox/labels
- PATCH /inbox/labels/:id
- DELETE /inbox/labels/:id
- POST /inbox/conversations/:id/labels
- DELETE /inbox/conversations/:id/labels
- PATCH /inbox/conversations/:id/assign

Database:
- ConversationLabel (id, name, color, description, orgId)
- ConversationToLabel (conversationId, labelId)
- Conversation.assignedToId (may exist)
- Conversation.assignedToType ('user' | 'agent') <- Groundwork
```

#### Files
**Create:**
- `frontend/src/hooks/api/useConversationLabels.ts`
- `frontend/src/components/inbox/shared/LabelSelector.tsx`
- `frontend/src/components/inbox/shared/AssigneeSelector.tsx`

**Modify:**
- `frontend/src/components/inbox/ConversationDetail/ConversationHeader.tsx`
- `frontend/src/components/inbox/ConversationActivityEvent.tsx`

---

### Phase 7: AI Assist Integration
**Status:** Pending
**Complexity:** Medium-High
**Backend Required:** Yes

Add AI-powered response suggestions.

#### Backend Requirements
```
Endpoint: POST /inbox/conversations/:id/ai-assist
Request: { context?: string, conversationType?: string }
Response: { suggestion: string, confidence: number }

Integration with Claude API for context-aware responses.
```

#### Files
**Create:**
- `frontend/src/hooks/api/useAIAssist.ts`
- `frontend/src/components/inbox/Composer/AIAssistDialog.tsx`

---

## Implementation Schedule

| Sprint | Phase | Description | Backend Required |
|--------|-------|-------------|------------------|
| 1 | Phase 1 | Enhanced Quick Actions (Quote, Task, Deal) | No |
| 1 | Phase 2 | List Header with Tabs | Partial |
| 1 | Phase 3 | Enhanced List Items | No |
| 2 | Phase 4 | Enhanced Composer | Yes |
| 2 | Phase 5 | Contact Panel with Deals | No |
| 3 | Phase 6 | Labels & Assignment | Yes |
| 3 | Phase 7 | AI Assist | Yes |

---

## API Hooks

### Existing (Reuse)
- `useConversation()` - Get conversation with contact
- `useContacts()` - Contact lookup
- `useDeals()` / `useContactDeals()` - Get deals for contact
- `useQuotes()` - Get quotes
- `useCreateTask()` - Create task (from useActivities)
- `useMeetingTypes()` - For booking (existing)
- `useTeamMembers()` - For assignment

### New (Create)
| Hook | Purpose |
|------|---------|
| `useContactQuotes(contactId)` | Quotes for specific contact |
| `useConversationLabels()` | Label CRUD |
| `useAIAssist()` | AI suggestions |

---

## Type Additions

```typescript
// useInbox.ts additions
export type AssignmentFilter = 'mine' | 'unassigned' | 'all'

export interface ConversationLabel {
  id: string
  name: string
  color: string
  description?: string
}

export interface InboxStats {
  // existing...
  mine: number
  unassigned: number
}

export interface Conversation {
  // existing...
  labels?: ConversationLabel[]
  channelSource?: string
  assignee?: User | null
  assigneeType?: 'user' | 'agent'  // Groundwork for AI agent
}

export interface Message {
  // existing...
  isPrivate?: boolean
}

export type ConversationActivityType =
  | 'quote_event'
  | 'meeting'
  | 'assignment_change'
  | 'label_change'
  | 'status_change'
```

---

## Files Summary

### Modify (13 files)
1. `frontend/src/pages/Inbox.tsx`
2. `frontend/src/hooks/api/useInbox.ts`
3. `frontend/src/components/inbox/QuickActions/QuickActionsBar.tsx`
4. `frontend/src/components/inbox/ConversationList/ConversationListHeader.tsx`
5. `frontend/src/components/inbox/ConversationList/ConversationList.tsx`
6. `frontend/src/components/inbox/ConversationList/ConversationListItem.tsx`
7. `frontend/src/components/inbox/ConversationDetail/ConversationHeader.tsx`
8. `frontend/src/components/inbox/ConversationDetail/MessageComposer.tsx`
9. `frontend/src/components/inbox/ConversationDetail/MessageBubble.tsx`
10. `frontend/src/components/inbox/ConversationActivityEvent.tsx`
11. `frontend/src/components/inbox/Composer/index.ts`
12. `frontend/src/components/inbox/shared/index.ts`
13. `frontend/src/components/inbox/index.ts`

### Create (21 files)

**Quick Actions (3)**
1. `frontend/src/components/inbox/QuickActions/SendQuoteDialog.tsx`
2. `frontend/src/components/inbox/QuickActions/CreateTaskDialog.tsx`
3. `frontend/src/components/inbox/QuickActions/LinkDealDialog.tsx`

**Composer (3)**
4. `frontend/src/components/inbox/Composer/ComposerTabs.tsx`
5. `frontend/src/components/inbox/Composer/ComposerToolbarBottom.tsx`
6. `frontend/src/components/inbox/Composer/AIAssistDialog.tsx`

**Contact Panel (10)**
7. `frontend/src/components/inbox/ContactPanel/ContactPanel.tsx`
8. `frontend/src/components/inbox/ContactPanel/CollapsibleSection.tsx`
9. `frontend/src/components/inbox/ContactPanel/sections/ContactInfoSection.tsx`
10. `frontend/src/components/inbox/ContactPanel/sections/DealsSection.tsx`
11. `frontend/src/components/inbox/ContactPanel/sections/ConversationActionsSection.tsx`
12. `frontend/src/components/inbox/ContactPanel/sections/ParticipantsSection.tsx`
13. `frontend/src/components/inbox/ContactPanel/sections/ContactAttributesSection.tsx`
14. `frontend/src/components/inbox/ContactPanel/sections/ConversationInfoSection.tsx`
15. `frontend/src/components/inbox/ContactPanel/sections/PreviousConversationsSection.tsx`
16. `frontend/src/components/inbox/ContactPanel/index.ts`

**Shared (3)**
17. `frontend/src/components/inbox/shared/ConversationLabelBadge.tsx`
18. `frontend/src/components/inbox/shared/LabelSelector.tsx`
19. `frontend/src/components/inbox/shared/AssigneeSelector.tsx`

**Hooks (2)**
20. `frontend/src/hooks/api/useConversationLabels.ts`
21. `frontend/src/hooks/api/useAIAssist.ts`

---

## Progress Log

### Phase 1 - Enhanced Quick Actions
- [ ] QuickActionsBar.tsx - Add new action buttons
- [ ] SendQuoteDialog.tsx - Create component
- [ ] CreateTaskDialog.tsx - Create component
- [ ] LinkDealDialog.tsx - Create component
- [ ] Test all actions work correctly
- [ ] Git commit

### Phase 2 - List Header with Tabs
- [ ] useInbox.ts - Add AssignmentFilter type
- [ ] ConversationListHeader.tsx - Add tabs UI
- [ ] ConversationList.tsx - Pass filter props
- [ ] Inbox.tsx - Add filter state
- [ ] Test filtering works
- [ ] Git commit

### Phase 3 - Enhanced List Items
- [ ] ConversationLabelBadge.tsx - Create component
- [ ] ConversationListItem.tsx - Add labels, channel source
- [ ] Test list item display
- [ ] Git commit

### Phase 4 - Enhanced Composer
- [ ] ComposerTabs.tsx - Create component
- [ ] ComposerToolbarBottom.tsx - Create component
- [ ] MessageComposer.tsx - Integrate tabs and toolbar
- [ ] MessageBubble.tsx - Private note styling
- [ ] Test composer functionality
- [ ] Git commit

### Phase 5 - Contact Panel
- [ ] ContactPanel components - Create all 10 files
- [ ] Inbox.tsx - 3-panel layout
- [ ] ConversationHeader.tsx - Panel toggle
- [ ] Test panel functionality
- [ ] Git commit

### Phase 6 - Labels & Assignment (Backend Required)
- [ ] Backend endpoints
- [ ] useConversationLabels.ts hook
- [ ] LabelSelector.tsx component
- [ ] AssigneeSelector.tsx component
- [ ] Test labels and assignment
- [ ] Git commit

### Phase 7 - AI Assist (Backend Required)
- [ ] Backend endpoint
- [ ] useAIAssist.ts hook
- [ ] AIAssistDialog.tsx component
- [ ] Test AI assist
- [ ] Git commit
