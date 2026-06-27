# Phase 8.1: Team Channels Enhancements

## Overview
Address gaps in the Team Channels feature: Add Members UI, enhanced message composer with @mentions, and unread message tracking.

## Goals
1. Allow channel owners/admins to add members via a proper UI
2. Enhance MessageComposer with emoji picker, file attachments, and @mention autocomplete
3. Track unread messages per user and show badge counts in channel list

## Research
See: [RESEARCH.md](./RESEARCH.md) - Detailed investigation of reusable components

---

## Execution Plans

| Plan | File | Description | Scope |
|------|------|-------------|-------|
| **08.1-01** | [08.1-01-PLAN.md](./08.1-01-PLAN.md) | Add Members Dialog | Frontend only |
| **08.1-02** | [08.1-02-PLAN.md](./08.1-02-PLAN.md) | Enhanced Message Composer | Frontend + CSS |
| **08.1-03** | [08.1-03-PLAN.md](./08.1-03-PLAN.md) | Unread Message Tracking | Backend + Frontend + Migration |

---

## Execution Order

```
┌─────────────┐
│  08.1-01    │  Add Members Dialog (independent)
│  Frontend   │
└─────────────┘

┌─────────────┐
│  08.1-02    │  Enhanced Composer (independent)
│  Frontend   │
└─────────────┘

┌─────────────┐     ┌─────────────┐
│  08.1-03    │────▶│  Migration  │  Run SQL in Supabase first
│  Backend    │     └─────────────┘
└─────────────┘
```

**Recommended order:**
1. **08.1-01** - Add Members (simplest, no schema changes)
2. **08.1-03** - Unread Tracking (migration + backend + frontend)
3. **08.1-02** - Enhanced Composer (most complex, independent)

Plans 01 and 02 can run in parallel if needed.

---

## Summary of Changes

### New Files
| File | Purpose |
|------|---------|
| `frontend/src/components/team-channels/AddMembersDialog.tsx` | Dialog for adding members to channels |
| `backend/prisma/migrations/20260118_team_channel_unread/migration.sql` | Add lastReadAt column |

### Modified Files
| File | Changes |
|------|---------|
| `frontend/src/components/team-channels/index.ts` | Export AddMembersDialog |
| `frontend/src/components/team-channels/ChannelInfoPanel.tsx` | Wire up AddMembersDialog |
| `frontend/src/components/team-channels/ChannelView.tsx` | Replace MessageComposer, add mark-as-read |
| `frontend/src/pages/Team.tsx` | Add unread badges to ChannelListItem |
| `frontend/src/hooks/api/useTeamChannels.ts` | Add useMarkChannelAsRead hook |
| `frontend/src/types/team-channels.ts` | Add unreadCount to TeamChannel |
| `frontend/src/index.css` | Add mention styles |
| `backend/prisma/schema.prisma` | Add lastReadAt to TeamChannelMember |
| `backend/src/modules/team-channels/team-channel.service.ts` | Add markAsRead, update listChannels |
| `backend/src/modules/team-channels/team-channel.controller.ts` | Add markAsRead handler |
| `backend/src/modules/team-channels/team-channel.routes.ts` | Add POST /:channelId/read |

---

## Reusable Components (from research)

| Component | Source | Usage |
|-----------|--------|-------|
| `EmojiPicker` | `@/components/inbox/Composer/EmojiPicker` | Emoji selection |
| `AttachmentZone` | `@/components/inbox/Composer/AttachmentZone` | File upload zone |
| `useAttachments` | `@/components/inbox/Composer` | Upload state management |
| `createMentionExtension` | `@/components/inbox/Composer/MentionExtension` | @ autocomplete |
| `useTeamMembers` | `@/hooks/api/useTeamMembers` | Fetch tenant users |
| `Badge` | `@/components/ui/badge` | Unread count display |
| `Command/Popover` | `@/components/ui` | Member selector UI |

---

## Open Questions (from research)

1. **Upload endpoint:** Does `/inbox/upload-url` work for team channels?
   - **Mitigation:** Test during 08.1-02, create dedicated endpoint if needed

2. **HTML in messages:** Backend `parseMentions` expects plain text
   - **Mitigation:** Backend already parses HTML, verify during testing

3. **Real-time updates:** Currently polling every 5s
   - **Mitigation:** Acceptable for now, WebSocket planned for future

---

## Estimated Effort
- **Total:** ~600-800 lines of code
- **08.1-01:** ~200 lines (new component)
- **08.1-02:** ~250 lines (replace + enhance)
- **08.1-03:** ~150 lines (backend + frontend changes)
