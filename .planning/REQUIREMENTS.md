# Requirements: v2.0 Inbox 2.0 - Unified Communications

**Version:** 1.0
**Created:** 2026-01-16
**Status:** Draft

## Overview

Transform the inbox from a basic message viewer into a powerful team collaboration hub with smart organization, cross-channel intelligence, and proper workflow management.

**Core Value:** Enable teams to collaborate on customer conversations without losing context.

---

## P0: Core Collaboration (Must Have)

### REQ-P0-01: Conversation Assignment UI

**Current State:** `assignedTo` field exists on Conversation model but no UI to assign.

**Requirements:**

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-P0-01.1 | Assignment dropdown in conversation header | User can click assignee area to see dropdown of team members |
| REQ-P0-01.2 | Assign to self quick action | Single-click "Assign to me" button visible when unassigned |
| REQ-P0-01.3 | Unassign action | User can set conversation to unassigned |
| REQ-P0-01.4 | Assignment persists to database | PATCH `/inbox/conversations/:id` with `assignedTo` |
| REQ-P0-01.5 | Real-time assignment updates | Other users see assignment change via WebSocket |
| REQ-P0-01.6 | Filter by assignment | Existing filter works: mine/unassigned/all |

**Technical Notes:**
- API already supports `assignedTo` field updates
- Need WebSocket event for assignment changes
- UI component needed in ConversationHeader

---

### REQ-P0-02: Notification Click-Through

**Current State:** Notifications exist with `link` field storing `/inbox/{conversationId}` but click behavior unverified.

**Requirements:**

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-P0-02.1 | Notification links to conversation | Clicking notification navigates to `/inbox?conversation={id}` |
| REQ-P0-02.2 | Conversation auto-opens | Target conversation expands/opens in conversation view |
| REQ-P0-02.3 | Scroll to conversation | If conversation not visible, list scrolls to show it |
| REQ-P0-02.4 | Mark notification read on click | Notification marked read when clicked |
| REQ-P0-02.5 | Deep link works from URL | Direct URL `/inbox?conversation={id}` opens correct conversation |

**Technical Notes:**
- May need URL query param handling in Inbox.tsx
- Consider conversation ID in URL state

---

### REQ-P0-03: Assignment Notifications

**Current State:** No notification triggered on conversation assignment.

**Requirements:**

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-P0-03.1 | Notify on assignment | When assigned, user receives notification |
| REQ-P0-03.2 | Notification type | Type: `conversation_assigned` (new type needed) |
| REQ-P0-03.3 | Notification content | Title: "Conversation assigned", Message: "{assigner} assigned you a conversation from {contact/sender}" |
| REQ-P0-03.4 | Notification link | Links to specific conversation |
| REQ-P0-03.5 | Real-time delivery | Notification appears immediately via WebSocket |
| REQ-P0-03.6 | No self-assignment notification | Don't notify if user assigns to themselves |

**Technical Notes:**
- Add `conversation_assigned` to NotificationType enum
- Trigger in inbox.service.ts updateConversation when assignedTo changes

---

### REQ-P0-04: Private Notes

**Current State:** No private notes feature exists. Messages are visible to all workspace users.

**Requirements:**

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-P0-04.1 | Private note message type | Message model extended with `isPrivate: boolean` field |
| REQ-P0-04.2 | Toggle in composer | User can switch between "Reply" and "Note" mode before sending |
| REQ-P0-04.3 | Visual distinction | Private notes have amber/yellow background, clearly labeled "Internal Note" |
| REQ-P0-04.4 | Always visible to team | Private notes visible to all tenant users (not external) |
| REQ-P0-04.5 | Not sent externally | Private notes never sent to email/Chatwoot/any external channel |
| REQ-P0-04.6 | Note indicator on message | Icon or label shows message is private note |
| REQ-P0-04.7 | Persist note type | API stores and returns `isPrivate` flag |

**Technical Notes:**
- Add `isPrivate` Boolean field to Message model (default: false)
- Frontend composer already has mode toggle (needs to persist)
- Ensure email/Chatwoot send methods skip private notes

---

### REQ-P0-05: @Mentions in Private Notes

**Current State:** No @mention system exists.

**Requirements:**

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-P0-05.1 | @mention trigger | Typing `@` in note mode shows user autocomplete |
| REQ-P0-05.2 | User autocomplete | Dropdown shows tenant team members matching typed text |
| REQ-P0-05.3 | Insert mention | Selecting user inserts `@username` with special formatting |
| REQ-P0-05.4 | Parse mentions on send | Backend extracts mentioned user IDs from content |
| REQ-P0-05.5 | Notify mentioned users | Each mentioned user receives notification |
| REQ-P0-05.6 | Notification type | Type: `mention` (exists in enum) |
| REQ-P0-05.7 | Notification content | Title: "You were mentioned", Message: "{author} mentioned you in a conversation" |
| REQ-P0-05.8 | @mentions only in notes | Only available in private note mode (not replies) |
| REQ-P0-05.9 | Mentioned user highlight | @mentions render as styled chips/badges in message view |

**Technical Notes:**
- Use existing `mention` notification type
- Consider storing mentions in message metadata JSON
- Frontend: Use Tiptap mention extension or similar
- Scope: Inbox only (design for expansion to activities later)

---

## P1: Organization & Intelligence

### REQ-P1-01: Conversation Folders

**Current State:** No folder/category system exists on conversations.

**Requirements:**

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-P1-01.1 | Folder model | New `InboxFolder` model with: id, tenantId, name, color, order, type (manual/smart/inherited) |
| REQ-P1-01.2 | Folder-conversation junction | ConversationFolder junction table (many-to-many) |
| REQ-P1-01.3 | Create folder | User can create custom folder with name and optional color |
| REQ-P1-01.4 | Rename/delete folder | User can edit or remove folders |
| REQ-P1-01.5 | Add conversation to folder | User can add conversation to one or more folders |
| REQ-P1-01.6 | Remove from folder | User can remove conversation from folder |
| REQ-P1-01.7 | Folder sidebar | Inbox shows folder list in sidebar/panel |
| REQ-P1-01.8 | Filter by folder | Clicking folder shows only conversations in that folder |
| REQ-P1-01.9 | Folder count badges | Each folder shows conversation count |
| REQ-P1-01.10 | Drag-drop to folder | User can drag conversation to folder in sidebar |

**Technical Notes:**
- New Prisma models: InboxFolder, ConversationFolder
- New API endpoints under `/inbox/folders/*`
- Frontend: Folder sidebar component

---

### REQ-P1-02: Conversation Tags

**Current State:** No tags/labels exist on conversations.

**Requirements:**

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-P1-02.1 | Tag model | New `InboxTag` model with: id, tenantId, name, color |
| REQ-P1-02.2 | Tag-conversation junction | ConversationTag junction table (many-to-many) |
| REQ-P1-02.3 | Create tag | User can create new tag with name and color |
| REQ-P1-02.4 | Edit/delete tag | User can rename, change color, or delete tags |
| REQ-P1-02.5 | Apply tag to conversation | User can add multiple tags to a conversation |
| REQ-P1-02.6 | Remove tag | User can remove tag from conversation |
| REQ-P1-02.7 | Tags visible in list | Conversation list item shows applied tags as colored chips |
| REQ-P1-02.8 | Filter by tag | User can filter conversation list by one or more tags |
| REQ-P1-02.9 | Tag in conversation header | Applied tags visible in conversation detail header |
| REQ-P1-02.10 | Quick-add tag | Tag button in conversation header opens tag picker |

**Technical Notes:**
- Similar pattern to folders but simpler (just labels)
- Consider max tags per conversation (suggest: 10)
- Tags tenant-scoped, not user-scoped

---

### REQ-P1-03: Contact Group Folder Inheritance

**Current State:** Contact groups exist, but no link to inbox organization.

**Requirements:**

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-P1-03.1 | Link folder to contact group | When creating folder, option to "Mirror contact group" |
| REQ-P1-03.2 | Store group reference | InboxFolder.contactGroupId optional foreign key |
| REQ-P1-03.3 | Auto-populate folder | Inherited folder automatically shows conversations from contacts in that group |
| REQ-P1-03.4 | Real-time sync | When contact added to group, their conversations appear in folder |
| REQ-P1-03.5 | Visual distinction | Inherited folders show "Smart" or "Auto" badge |
| REQ-P1-03.6 | Cannot manually add/remove | Inherited folders don't allow manual conversation management |

**Technical Notes:**
- Query: Join conversations via contactId -> contact -> contactGroupMemberships -> contactGroup
- Performance consideration: May need materialized view or caching

---

### REQ-P1-04: Cross-Channel Contact Detection

**Current State:** Contacts can link to conversations via `contactId`, but no automatic detection across channels.

**Requirements:**

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-P1-04.1 | Detect same contact | When new conversation arrives, check if contact exists with matching identifier |
| REQ-P1-04.2 | Match by email | Match contact by email address (exact) |
| REQ-P1-04.3 | Match by phone | Match contact by phone number (normalized) |
| REQ-P1-04.4 | Auto-link conversation | If match found, automatically set contactId on conversation |
| REQ-P1-04.5 | Show linked channels | In contact view, show all linked conversations across channels |
| REQ-P1-04.6 | Cross-channel indicator | In conversation, show "Also on: WhatsApp, Email" if contact has multiple channels |
| REQ-P1-04.7 | Manual link override | User can manually link/unlink contact from conversation |
| REQ-P1-04.8 | Merge prompt | If multiple contacts match, prompt user to select or merge |

**Technical Notes:**
- Trigger detection in inbox.service.ts receiveMessage / createConversation
- Phone normalization critical (strip formatting, handle country codes)
- Consider confidence scoring for matches

---

### REQ-P1-05: Clarify Open/Close/Archive Behavior

**Current State:** Status enum exists (open/closed/archived) but UX unclear.

**Requirements:**

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-P1-05.1 | Status visible in UI | Conversation list shows clear status indicator (icon or label) |
| REQ-P1-05.2 | Close action | "Mark as closed" button in conversation - indicates issue resolved |
| REQ-P1-05.3 | Archive action | "Archive" action - removes from default view, keeps for records |
| REQ-P1-05.4 | Reopen on reply | If customer replies to closed/archived, status changes to open |
| REQ-P1-05.5 | Filter by status | Sidebar filters: Open (default), Closed, Archived, All |
| REQ-P1-05.6 | Bulk status change | Select multiple conversations and change status together |
| REQ-P1-05.7 | Status sync to Chatwoot | Status changes sync to Chatwoot when applicable |
| REQ-P1-05.8 | Keyboard shortcuts | `E` = Archive, `C` = Close, `O` = Open (or similar) |

**Technical Notes:**
- Already syncs to Chatwoot in updateConversation
- UI clarification is primary need

---

## P2: Email Enhancements

### REQ-P2-01: Email Sender Selection

**Current State:** Email connection auto-selected, no user choice.

**Requirements:**

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-P2-01.1 | Sender dropdown | Email composer shows "From:" dropdown with available connections |
| REQ-P2-01.2 | Show all tenant connections | Dropdown lists all tenant email connections user can access |
| REQ-P2-01.3 | Default to received | When replying, default to same connection that received the email |
| REQ-P2-01.4 | Remember selection | If user picks different sender, remember for that thread |
| REQ-P2-01.5 | Send via selected | Message sent through selected email connection |
| REQ-P2-01.6 | New conversation sender | For new email conversations, use user's primary or first available |

**Technical Notes:**
- API already has `/inbox/email-connections` endpoint
- Need to pass selected connectionId when sending
- Store last-used connection preference

---

### REQ-P2-02: Personal Email Connections

**Current State:** Email connections are tenant-level only.

**Requirements:**

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-P2-02.1 | User-level connections | EmailConnection can optionally link to specific userId |
| REQ-P2-02.2 | Personal connection setup | User can add personal email in settings (OAuth or IMAP) |
| REQ-P2-02.3 | Visibility control | Personal connections visible only to owner + admins |
| REQ-P2-02.4 | Both types available | User sees both personal and tenant-shared connections |
| REQ-P2-02.5 | Default to personal | When replying from personal email, use that connection |

**Technical Notes:**
- Add `userId` optional field to EmailConnection model
- Modify `/inbox/email-connections` to include user's personal + tenant-shared

---

### REQ-P2-03: Channel Permissions

**Current State:** No permission control on email/channel access.

**Requirements:**

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-P2-03.1 | Permission model | New model linking EmailConnection to allowed users |
| REQ-P2-03.2 | Default access | By default, all team members can use tenant connections |
| REQ-P2-03.3 | Restrict access | Admin can restrict specific connections to specific users |
| REQ-P2-03.4 | Filter sender list | User only sees connections they have permission to use |
| REQ-P2-03.5 | Prevent unauthorized send | Backend validates user permission before sending |
| REQ-P2-03.6 | Same for Chatwoot | Apply same permission model to Chatwoot connections |

**Technical Notes:**
- New junction table: EmailConnectionPermission (connectionId, userId, canSend, canView)
- Default: all users have access (opt-out model)

---

## P3: Team Communication

### REQ-P3-01: Internal Team Channels

**Current State:** `internal` channel type exists for 1:1 user conversations, no group support.

**Requirements:**

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-P3-01.1 | Channel model | New `InternalChannel` model: id, tenantId, name, description, memberIds[], isPrivate |
| REQ-P3-01.2 | Create channel | User can create new team channel with name and members |
| REQ-P3-01.3 | Add/remove members | Channel owner/admin can manage membership |
| REQ-P3-01.4 | Channel list | Internal channels shown in separate section of inbox |
| REQ-P3-01.5 | Real-time messaging | Messages in channels delivered instantly via WebSocket |
| REQ-P3-01.6 | @mentions in channels | Support @user and @channel mentions |
| REQ-P3-01.7 | Channel notifications | Notify members on new messages (configurable per channel) |
| REQ-P3-01.8 | Separate from external | Clear visual separation between customer conversations and team channels |
| REQ-P3-01.9 | Search channel messages | Search functionality includes channel messages |

**Technical Notes:**
- Could reuse Conversation model with channel='internal' + new InternalChannel for metadata
- Or separate models entirely for cleaner separation
- Consider notification preferences per channel

---

### REQ-P3-02: Message Deletion

**Current State:** No message delete capability.

**Requirements:**

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-P3-02.1 | Soft delete field | Message model extended with `deletedAt` timestamp |
| REQ-P3-02.2 | Delete action | User can delete their own messages |
| REQ-P3-02.3 | Admin delete | Admin can delete any message |
| REQ-P3-02.4 | UI update | Deleted message shows "Message deleted" placeholder |
| REQ-P3-02.5 | No external sync | Deletion NOT synced to email/Chatwoot providers |
| REQ-P3-02.6 | Exclude from search | Deleted messages excluded from search results |
| REQ-P3-02.7 | Real-time update | Other users see deletion via WebSocket |

**Technical Notes:**
- Soft delete only (add `deletedAt` field)
- Critical: Never try to delete from external providers

---

### REQ-P3-03: Task Creation from Conversation

**Current State:** Task/Activity system exists, verify linking behavior.

**Requirements:**

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-P3-03.1 | Create task action | Button/action in conversation to create task |
| REQ-P3-03.2 | Pre-fill context | Task title pre-filled with conversation subject/context |
| REQ-P3-03.3 | Link to contact | Task automatically linked to conversation's contact |
| REQ-P3-03.4 | Link to conversation | Task metadata includes conversationId for back-reference |
| REQ-P3-03.5 | Assign to conversation owner | Default task assignee = conversation assignee |
| REQ-P3-03.6 | Show linked tasks | Conversation detail shows related tasks |

**Technical Notes:**
- Activity model already supports contactId linking
- May need metadata field for conversationId

---

## P4: Polish

### REQ-P4-01: Skeleton Loading UI

**Current State:** Loading states exist but may not be skeleton-style.

**Requirements:**

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-P4-01.1 | Conversation list skeleton | While loading, show skeleton placeholders for conversation items |
| REQ-P4-01.2 | Message list skeleton | While loading messages, show skeleton message bubbles |
| REQ-P4-01.3 | Smooth transition | Skeleton fades into real content when loaded |
| REQ-P4-01.4 | Consistent styling | Skeleton uses app's design system (shadcn/ui patterns) |

**Technical Notes:**
- Use shadcn/ui Skeleton component
- Apply to: ConversationList, MessageList, ConversationHeader

---

### REQ-P4-02: Fix Quick Action Text Not Rendering in Email Composer

**Current State:** When using Quick Actions (Send Quote, Send Booking Link) on email conversations, the inserted text does not appear in the composer input, but the send button activates and sending works correctly. This is a UI-only bug.

**Root Cause (Investigated 2026-01-18):**
- `handleInsertText` in MessageComposer uses `textareaRef` which is `null` for RichTextEditor (Tiptap)
- Fallback calls `setMessage()` but Tiptap editor doesn't re-read from `message` state after mount
- Result: State updates, send works, but UI doesn't reflect the change

**Requirements:**

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-P4-02.1 | Fix text insertion for email | Quick action text appears in Tiptap editor visually |
| REQ-P4-02.2 | Maintain plain text behavior | SMS/WhatsApp/etc continue working (textarea-based) |
| REQ-P4-02.3 | Cursor position | After insertion, cursor positioned at end of inserted text |

**Technical Notes:**
- Expose Tiptap editor ref from RichTextEditor
- Use `editor.commands.insertContent(text)` for rich text mode
- Keep existing `textareaRef` logic for plain text channels

---

### REQ-P4-03: Contact Panel Default Closed with Background Preload

**Current State:** Contact panel (`isContactPanelOpen`) defaults to `true` in Inbox.tsx:88, opening automatically when any conversation is selected. Panel takes several seconds to load data.

**Requirements:**

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-P4-03.1 | Default to closed | Contact panel does not open automatically when selecting conversation |
| REQ-P4-03.2 | Background data preload | Contact/activity data starts loading when conversation selected (even if panel closed) |
| REQ-P4-03.3 | Instant open | When user clicks to open panel, data is already loaded (no loading spinner) |
| REQ-P4-03.4 | Toggle works | User can open/close panel via existing toggle button |

**Technical Notes:**
- Change `isContactPanelOpen` default from `true` to `false`
- Ensure data queries run regardless of panel visibility state
- Consider localStorage persistence for user preference (optional enhancement)

---

### REQ-P4-04: Copilot Panel Redesign

**Current State:** Copilot has "liquid glass" UI with animated orbs, but uses generic icons (Sparkles, Bot), has "AI Copilot" title and "Powered by Claude" subtitle. Quick action buttons have attempted glass effect that doesn't work properly on dark mode (flashing white on hover).

**Requirements:**

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| **Header/Branding** | | |
| REQ-P4-04.1 | Remove title | No "AI Copilot" header text |
| REQ-P4-04.2 | Remove subtitle | No "Powered by Claude" text |
| REQ-P4-04.3 | Remove generic icons | No Sparkles/Bot icons in header |
| **Background** | | |
| REQ-P4-04.4 | Full-height animated gradient | Single continuous gradient background covering entire panel |
| REQ-P4-04.5 | Gradient animation | Colors slowly shift/move throughout background |
| REQ-P4-04.6 | Fade to monotone | Gradient becomes more monotone/muted toward bottom of panel |
| **Quick Action Buttons** | | |
| REQ-P4-04.7 | Centered floating layout | Buttons positioned more toward center, not edge-aligned |
| REQ-P4-04.8 | Subtle bobbing animation | Buttons have gentle floating movement |
| REQ-P4-04.9 | Keep text labels | Buttons show text (Summarize, Sentiment, etc.) |
| REQ-P4-04.10 | Hide after first message | Floating buttons disappear once user sends first message |
| REQ-P4-04.11 | Fix dark mode hover | No white flashing on hover in dark mode |
| **Chat Bubbles** | | |
| REQ-P4-04.12 | True glass effect | Bubbles are semi-transparent showing background through them |
| REQ-P4-04.13 | Updated colors/gradient | Refresh bubble colors while keeping shape |
| **Input Area** | | |
| REQ-P4-04.14 | Glass input box | Input field has blur effect showing animated background through it |
| REQ-P4-04.15 | Arrow send icon | Replace paper airplane with upward arrow (match inbox send button) |
| REQ-P4-04.16 | Remove disclaimer | No "AI responses may not be accurate" text |

**Technical Notes:**
- Keep existing 5 quick actions: Summarize, Sentiment, About contact, Suggest reply, Next steps
- Functionality unchanged (mock responses) - visual redesign only
- Use CSS backdrop-filter for glass effects
- Consider reduced-motion media query for animations

---

## Out of Scope (Explicit Boundaries)

| Item | Reason |
|------|--------|
| Multi-contact external threads (CC-style) | Complexity - defer to later |
| @mentions outside inbox | Design for expansion, implement inbox-only first |
| Hard delete syncing to providers | Too risky - provider sync is complex |
| Full Copilot rebuild | Minor tweaks only this milestone |
| Mobile app | Web-first, responsive design |
| Push notifications | In-app only for v2.0 |

---

## Technical Constraints

1. **Chatwoot Compatibility**: Must not break existing webhooks or sync
2. **Multi-tenant Isolation**: All features must respect tenant boundaries
3. **Scalability**: Must work for 1-50 users per tenant
4. **Real-time**: Collaboration features require WebSocket events
5. **Existing Patterns**: Follow established module patterns (routes/controller/service/schema)
6. **Database**: Prisma migrations must be reversible

---

## Dependencies

```
P0-04 (Private Notes) → P0-05 (@Mentions) - mentions only in notes
P1-01 (Folders) → P1-03 (Inheritance) - folders must exist first
P1-04 (Contact Detection) → Cross-channel UI - detection must work first
P2-01 (Sender Selection) → P2-02 (Personal) → P2-03 (Permissions) - build up layers
```

---

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| REQ-P0-01 | Phase 2 | Complete |
| REQ-P0-02 | Phase 2 | Complete |
| REQ-P0-03 | Phase 2 | Complete |
| REQ-P0-04 | Phase 3 | Complete |
| REQ-P0-05 | Phase 3 | Complete |
| REQ-P1-01 | Phase 4 | Complete |
| REQ-P1-02 | Phase 4 | Complete |
| REQ-P1-03 | Phase 5 | Pending |
| REQ-P1-04 | Phase 6 | Complete |
| REQ-P1-05 | Phase 5 | Pending |
| REQ-P2-01 | Phase 7 | Complete |
| REQ-P2-02 | Phase 7 | Complete |
| REQ-P2-03 | Phase 7 | N/A (Simplified) |
| REQ-P3-01 | Phase 8 | Pending |
| REQ-P3-02 | Phase 9 | Pending |
| REQ-P3-03 | Phase 9 | Pending |
| REQ-P4-01 | Phase 10 | Pending |
| REQ-P4-02 | Phase 10 | Pending |
| REQ-P4-03 | Phase 10 | Pending |
| REQ-P4-04 | Phase 10 | Pending |

**Coverage:**
- v1 requirements: 20 total
- Mapped to phases: 20
- Unmapped: 0 ✓

**Note:** Phase 1 (Foundation & Testing) has no functional requirements - it establishes the testing infrastructure that all subsequent phases build upon.

---

*Requirements version 1.0 - 2026-01-16*
