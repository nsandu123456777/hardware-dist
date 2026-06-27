# Contact Groups Feature - Deep Dive Analysis

## Executive Summary

The Contact Groups feature in Zorah CRM provides static grouping functionality for organizing contacts into named, colored groups. This analysis covers the current implementation, identified gaps, best-in-class observations from leading CRMs (HubSpot, Salesforce, Pipedrive), and tracks improvements made.

**Last Updated:** January 2026 (Phase 5: Group-Based Automations Complete)

---

## 1. Current Implementation Architecture

### 1.1 Data Model

```
┌─────────────────────────┐         ┌──────────────────────────┐
│   ContactGroup          │         │   ContactGroupMember     │
├─────────────────────────┤         ├──────────────────────────┤
│ id (PK)                 │◄───────┐│ id (PK)                  │
│ tenantId (FK)           │        ││ groupId (FK)             │───────►
│ name                    │        │└ contactId (FK)           │───────► Contact
│ description             │         │ addedAt                  │
│ color                   │         │ addedBy                  │
│ order                   │         └──────────────────────────┘
│ type (static|smart)     │ ✅ NEW          Many-to-Many
│ filterCriteria (JSONB)  │ ✅ NEW    (Only for static groups)
│ createdBy               │
│ createdAt               │
│ updatedAt               │
│ deletedAt (soft)        │
└─────────────────────────┘
```

**Key Design Decisions:**
- Soft delete support via `deletedAt` field
- Unique constraint: `[tenantId, name, deletedAt]` - allows recreating deleted group names
- Order field for manual sorting/reordering
- Color field with default gray (#6b7280)
- Audit fields: `createdBy`, `addedBy`, `addedAt`
- **NEW Phase 4:** `type` enum (`static` | `smart`) - defaults to `static` for backward compatibility
- **NEW Phase 4:** `filterCriteria` JSONB - stores filter rules for smart groups

### 1.2 API Endpoints

| Method | Endpoint | Purpose | Status |
|--------|----------|---------|--------|
| GET | `/contact-groups` | List all groups with member counts | ✅ Working |
| POST | `/contact-groups` | Create new group | ✅ Working |
| GET | `/contact-groups/:id` | Get group with paginated members | ✅ **Updated Phase 2** |
| GET | `/contact-groups/:id/export` | Export members to CSV | ✅ **New Phase 2** |
| PATCH | `/contact-groups/:id` | Update group name/color/description | ✅ Working |
| DELETE | `/contact-groups/:id` | Soft delete group | ✅ Working |
| PUT | `/contact-groups/reorder` | Reorder all groups atomically | ✅ Working |
| POST | `/contact-groups/:id/contacts` | Add contacts to group | ✅ Working |
| DELETE | `/contact-groups/:id/contacts` | Remove contacts from group | ✅ Working |
| GET | `/contacts/:id/groups` | Get groups for a contact | ✅ **Now wired in UI** |
| GET | `/contacts?groupId=xxx` | Filter contacts by group | ✅ Working |

### 1.3 Frontend Components

| Component | Location | Purpose |
|-----------|----------|---------|
| `ContactGroupsPopoverContent` | `components/contacts/ContactGroupsSidebar.tsx` | Sidebar flyout with DnD + delete confirmation |
| `ContactGroupDialog` | `components/contacts/ContactGroupDialog.tsx` | Create/edit modal |
| `NavItemWithContactGroups` | `components/layout/Sidebar.tsx` | Hover-triggered popover |
| Contacts page integration | `pages/Contacts.tsx` | Filtering + bulk actions + row menu |
| Contact Detail Groups section | `pages/ContactDetail.tsx` | View/add/remove groups per contact |
| **ContactGroupDetail** | `pages/ContactGroupDetail.tsx` | **Dedicated group detail page (Phase 2)** |

### 1.4 React Query Hooks

```typescript
// Available hooks in useContactGroups.ts
useContactGroups()                                  // List all groups
useContactGroup(id, { page, limit })                // Get single group with paginated members ✅ PHASE 2
useContactGroupsForContact(contactId)              // Get groups for a contact
useCreateContactGroup()                            // Create group
useUpdateContactGroup()                            // Update group
useDeleteContactGroup()                            // Delete group
useReorderContactGroups()                          // Reorder groups
useAddContactsToGroup()                            // Add contacts to group (invalidates per-contact cache)
useRemoveContactsFromGroup()                       // Remove contacts from group (invalidates per-contact cache)
useExportContactGroupMembers()                     // Export group members to CSV ✅ NEW PHASE 2
```

---

## 2. Gap Status & Improvements

### 2.1 Completed Improvements ✅

#### ✅ Gap #1: Group Management in Contact Detail View (FIXED)
**Previous State:** Contact detail page showed Lead Score, Tags, Custom Fields, and About - but NO groups section.

**Implementation:**
- Added "Groups" section to the sidebar in `ContactDetail.tsx`
- Shows color-coded group badges with left border in group color
- "Add to Group" popover with dropdown list of available groups
- Remove from group via X button on each badge
- "Create new group" option in the dropdown
- Uses `useContactGroupsForContact()` hook
- Proper cache invalidation when adding/removing

**Files Changed:**
- `frontend/src/pages/ContactDetail.tsx` - Added Groups sidebar section
- `frontend/src/hooks/api/useContactGroups.ts` - Added per-contact cache invalidation

#### ✅ Gap #2: Individual Contact → Group Assignment from Row Menu (FIXED)
**Previous State:** Only bulk actions from Contacts list, no single-contact quick add.

**Implementation:**
- Added "Add to Group" submenu in contact row dropdown menu
- Shows all available groups with color indicators
- "New Group" option to create inline
- Clean toast messaging for success/already-in-group

**Files Changed:**
- `frontend/src/pages/Contacts.tsx` - Added DropdownMenuSub with group list

#### ✅ Gap #3: Delete Confirmation Dialog (FIXED)
**Previous State:** Group deletion had NO confirmation - instant delete on click.

**Implementation:**
- Added `AlertDialog` confirmation before deletion
- Shows group name and member count in warning
- Explains that contacts won't be deleted, only removed from group
- Loading state during deletion

**Files Changed:**
- `frontend/src/components/contacts/ContactGroupsSidebar.tsx` - Added AlertDialog

#### ✅ Gap #4: Improved Toast Messaging (FIXED)
**Previous State:** Generic "Added X contacts" even when some were already in group.

**Implementation:**
- Three distinct cases handled:
  1. All added: "Added X contacts to GroupName"
  2. Mixed: "Added X contacts to GroupName (Y already in group)"
  3. All already in group: "All selected contacts are already in GroupName" (info toast)
- Includes group name in all messages for context

**Files Changed:**
- `frontend/src/pages/Contacts.tsx` - Improved `handleAddToGroup` logic

### 2.2 Phase 2 Completed Improvements ✅

#### ✅ Gap #7: Dedicated Group Detail Page (FIXED)
**Previous State:** Groups only existed as sidebar list items and filter context.

**Implementation:**
- Created dedicated `/contacts/groups/:id` route
- Full-featured group management page with:
  - Header showing group name, color, description (tooltip), member count, created date
  - Edit group via dialog
  - Delete group with confirmation
  - Email All button (opens mailto with BCC)
  - Export to CSV button (downloads member list)
  - Paginated members table with selectable rows
  - Bulk remove members from group
  - Link to each contact's detail page
  - Link to each member's company
- **Clicking group name in sidebar** now navigates directly to Group Detail page
- Removed legacy filter behavior (`/contacts?groupId=xxx`) - the Group Detail page is now the primary way to view a group

**Files Changed:**
- `frontend/src/pages/ContactGroupDetail.tsx` - New page component
- `frontend/src/App.tsx` - Added route
- `frontend/src/components/contacts/ContactGroupsSidebar.tsx` - Group click → detail page

#### ✅ Gap #8: Hardcoded Member Limit Removed (FIXED)
**Previous State:** Group detail endpoint limited members to 100.

**Implementation:**
- Backend `GET /contact-groups/:id` now accepts `?page=1&limit=20` params
- Returns paginated response with `pagination: { page, limit, total, totalPages }`
- Frontend hook `useContactGroup(id, { page, limit })` supports pagination
- URL-based pagination state in group detail page
- Configurable rows per page (10, 20, 50, 100)

**Files Changed:**
- `backend/src/modules/contact-groups/contact-group.schema.ts` - Added GetContactGroupQuery
- `backend/src/modules/contact-groups/contact-group.service.ts` - Paginated getById
- `backend/src/modules/contact-groups/contact-group.controller.ts` - Parse query params
- `frontend/src/types/api.ts` - Updated ContactGroupWithMembers type
- `frontend/src/hooks/api/useContactGroups.ts` - Updated useContactGroup hook

#### ✅ Gap #6: Group Description Now Displayed (FIXED)
**Previous State:** `description` field was collected but never shown in UI.

**Implementation:**
- Group detail page header shows description with tooltip for overflow
- Truncated with "..." if too long, full text on hover

**Files Changed:**
- `frontend/src/pages/ContactGroupDetail.tsx` - Tooltip component for description

#### ✅ New Feature: Export Group Members to CSV
**Implementation:**
- New endpoint `GET /contact-groups/:id/export` returns CSV file
- Exports: First Name, Last Name, Email, Phone, Mobile, Job Title, Company, Added At
- Frontend button triggers download via blob
- Proper filename from server: `GroupName_members.csv`

**Files Changed:**
- `backend/src/modules/contact-groups/contact-group.service.ts` - exportMembers method
- `backend/src/modules/contact-groups/contact-group.controller.ts` - exportMembers handler
- `backend/src/modules/contact-groups/contact-group.routes.ts` - Added route
- `frontend/src/hooks/api/useContactGroups.ts` - useExportContactGroupMembers hook

### 2.3 Phase 3 Completed Improvements ✅

#### ✅ Gap #5: Visual Indicators of Group Membership in Contacts List (FIXED)
**Previous State:** Table didn't show which groups a contact belongs to.

**Implementation:**
- Added optional "Groups" column to contacts table
- Shows up to 3 colored dots representing groups, with "+N more" indicator for additional groups
- Each dot links to the group detail page
- Tooltip on hover shows group name
- New `GroupDots` component in `components/contacts/GroupDots.tsx`
- Backend now supports `includeGroups=true` query param on `GET /contacts`

**Files Changed:**
- `backend/src/modules/contacts/contact.schema.ts` - Added `includeGroups` query param, `ContactGroupRef` type
- `backend/src/modules/contacts/contact.service.ts` - Optionally include groups in list response
- `frontend/src/types/api.ts` - Added `ContactGroupRef`, updated `Contact` and `ContactListParams`
- `frontend/src/components/contacts/GroupDots.tsx` - New component for displaying group dots
- `frontend/src/components/contacts/index.ts` - Export GroupDots
- `frontend/src/pages/Contacts.tsx` - Added Groups column to table

#### ✅ Column Visibility Toggle (NEW FEATURE)
**Implementation:**
- Added "Columns" button to contacts table filter bar
- Dropdown menu allows toggling visibility of columns: Contact, Stage, Score, Tags, Groups, Owner
- Name and Company columns are always visible
- Preferences stored in localStorage per table (`zorah_column_visibility_contacts`)
- "Reset to defaults" option to restore all columns
- Reusable hook `useColumnVisibility` and component `ColumnVisibilityMenu`

**Files Changed:**
- `frontend/src/hooks/useColumnVisibility.ts` - New hook for managing column visibility
- `frontend/src/components/ui/column-visibility-menu.tsx` - New dropdown menu component
- `frontend/src/pages/Contacts.tsx` - Integrated column visibility system

### 2.4 Phase 4 Completed Improvements ✅

#### ✅ Smart Groups - Dynamic Filter-Based Membership (COMPLETE)
**Previous State:** Only static groups existed - all membership was manual.

**Implementation:**

**Backend Changes:**
- Added `ContactGroupType` enum (`static` | `smart`) to Prisma schema
- Added `filterCriteria` JSONB column for storing smart group filter rules
- Created comprehensive Zod validation schemas for filter criteria
- Implemented `buildSmartGroupWhereClause()` - converts filter criteria to Prisma queries
- Smart group member counts calculated dynamically on list/detail endpoints
- Added guards to prevent manual add/remove on smart groups

**Filter Criteria Schema:**
```typescript
interface SmartGroupFilterCriteria {
  logic: 'AND' | 'OR'
  conditions: SmartGroupCondition[]
}

interface SmartGroupCondition {
  field: SmartGroupField    // 'lifecycleStage', 'leadScore', 'tags', etc.
  operator: SmartGroupOperator  // 'equals', 'greaterThan', 'hasSome', etc.
  value?: string | number | boolean | string[]
}
```

**Supported Filter Fields:**
| Field | Type | Available Operators |
|-------|------|---------------------|
| `lifecycleStage` | enum | equals, notEquals |
| `leadScore` | number | equals, notEquals, greaterThan, lessThan, gte, lte |
| `ownerId` | string | equals, notEquals |
| `tags` | array | hasSome, hasAll, hasNone, isEmpty, isNotEmpty |
| `emailConsent` | boolean | equals, notEquals |
| `doNotEmail` | boolean | equals, notEquals |
| `doNotCall` | boolean | equals, notEquals |
| `city` | string | equals, notEquals, contains, notContains, isEmpty, isNotEmpty |
| `state` | string | equals, notEquals, contains, notContains, isEmpty, isNotEmpty |
| `country` | string | equals, notEquals, contains, notContains, isEmpty, isNotEmpty |
| `source` | string | equals, notEquals, contains, notContains, isEmpty, isNotEmpty |
| `createdAt` | date | daysAgo, daysFromNow |
| `lastActivityAt` | date | daysAgo, daysFromNow |

**Frontend Changes:**
- New `FilterBuilder` component with dynamic field/operator/value selectors
- Updated `ContactGroupDialog` with group type selector (Static/Smart)
- Smart groups show sparkle icon (✨) in sidebar and detail page
- Smart group member counts prefixed with "~" to indicate dynamic
- Smart group detail page shows info banner explaining automatic membership
- Checkbox column hidden for smart groups (no manual selection)
- "Remove from group" actions hidden for smart groups
- Empty state message adjusted for smart groups ("No contacts match criteria")

**Files Changed:**
- `backend/prisma/schema.prisma` - Added `ContactGroupType` enum, `type` and `filterCriteria` fields
- `backend/prisma/migrations/20260114_add_smart_groups/migration.sql` - Migration file
- `backend/src/modules/contact-groups/contact-group.schema.ts` - Filter criteria Zod schemas
- `backend/src/modules/contact-groups/contact-group.service.ts` - Smart group query building
- `frontend/src/types/api.ts` - TypeScript interfaces for smart groups
- `frontend/src/components/contacts/FilterBuilder.tsx` - **NEW** - Filter criteria builder
- `frontend/src/components/contacts/ContactGroupDialog.tsx` - Group type selector + filter builder
- `frontend/src/components/contacts/ContactGroupsSidebar.tsx` - Smart group visual indicators
- `frontend/src/pages/ContactGroupDetail.tsx` - Smart group specific UI adaptations

### 2.5 Remaining Gaps (Future Improvements)

#### Gap #9: Partial Audit Data Display
**Fields exist with partial display:**
- `addedAt` - ✅ Now shown in group detail page member table
- `addedBy` - Not yet displayed (requires user lookup)
- `createdBy` - Not yet displayed

**Recommendation:**
- Expand audit info with user names in tooltips

---

## 3. Best-in-Class Observations

### 3.1 HubSpot Contact Lists

HubSpot distinguishes between two list types:

| Type | HubSpot Name | Behavior |
|------|--------------|----------|
| Static | "Static Segments" | Manual membership, snapshot in time |
| Dynamic | "Active Segments" | Auto-updates based on filter criteria |

**Key Features:**
- **Smart Lists:** Auto-populate based on property values, behaviors, form submissions
- **AI-powered filtering:** Enterprise plans include AI assistant for filters
- **Cross-tool integration:** Lists power workflows, email campaigns, ads, reports
- **Real-time updates:** Active lists update automatically

### 3.2 Pipedrive Organization

| Feature | Implementation |
|---------|----------------|
| Labels | Colored tags applied to contacts |
| Filters | Saved filter combinations |
| Smart Views | Named filter presets for quick access |

### 3.3 CRM Tagging Best Practices

1. **Naming Conventions** - Use prefixes: `industry:tech`, `event:conf2024`
2. **Tag Groups** - Hierarchical organization reduces clutter
3. **Automation** - Tag-triggered workflows add value
4. **Maintenance** - Regular cleanup of unused tags/groups

---

## 4. Feature Comparison Matrix

| Feature | Zorah (Current) | HubSpot | Pipedrive |
|---------|-----------------|---------|-----------|
| Static Groups | ✅ | ✅ | ✅ (Labels) |
| **Dynamic/Smart Groups** | ✅ **Phase 4** | ✅ | ✅ (Filters) |
| Drag-to-reorder | ✅ | ❌ | ❌ |
| Color coding | ✅ | ❌ | ✅ |
| **Group in contact detail** | ✅ Phase 1 | ✅ | ✅ |
| **Group column in list** | ✅ Phase 3 | ✅ | ✅ |
| **Column visibility toggle** | ✅ Phase 3 | ✅ | ✅ |
| Bulk add to group | ✅ | ✅ | ✅ |
| Bulk remove from group | ✅ | ✅ | ✅ |
| **Row menu add to group** | ✅ Phase 1 | ✅ | ✅ |
| **Group detail page** | ✅ Phase 2 | ✅ | N/A |
| **Member pagination** | ✅ Phase 2 | ✅ | ✅ |
| **Export group** | ✅ Phase 2 | ✅ | ✅ |
| **Email group** | ✅ Phase 2 | ✅ | ✅ |
| **Automation triggers** | ✅ **Phase 5** | ✅ | ✅ |
| **Delete confirmation** | ✅ Phase 1 | ✅ | ✅ |
| **Group descriptions shown** | ✅ Phase 2 | ✅ | N/A |
| **Filter-based smart groups** | ✅ **Phase 4** | ✅ | ✅ |
| **Real-time member calculation** | ✅ **Phase 4** | ✅ | ✅ |

---

## 5. Roadmap

### ✅ Phase 1: Core UX Improvements (COMPLETE)
1. ✅ Add groups section to contact detail page
2. ✅ Add row menu "Add to Group" option
3. ✅ Add delete confirmation dialog
4. ✅ Improve toast messaging

### ✅ Phase 2: Group Detail Page (COMPLETE)
1. ✅ Create dedicated `/contacts/groups/:id` route
2. ✅ Paginate group members (removed 100 limit)
3. ✅ Add group-level actions (email all, export CSV)
4. ✅ Display group description with tooltip
5. ✅ Clicking group name in sidebar navigates directly to Group Detail page (not filter)

### ✅ Phase 3: List Improvements (COMPLETE)
1. ✅ Added optional Groups column to contacts table
2. ✅ Group color dots with tooltip (max 3 + "+N more")
3. ✅ Column visibility toggle in table settings (localStorage persistence)
4. ✅ Reusable `useColumnVisibility` hook and `ColumnVisibilityMenu` component

### ✅ Phase 4: Smart Groups (COMPLETE)
1. ✅ Designed smart group data model with `type` enum and `filterCriteria` JSONB
2. ✅ Built `FilterBuilder` component with field/operator/value selectors
3. ✅ Implemented `buildSmartGroupWhereClause()` for auto-membership calculation
4. ✅ Added visual distinction (sparkle icon) for smart groups in UI
5. ✅ Prevented manual add/remove operations on smart groups
6. ✅ Real-time member count calculation on list and detail endpoints

### ✅ Phase 5: Group-Based Automations (COMPLETE)
1. ✅ Designed automation data model with triggers, actions, and execution logs
2. ✅ Implemented 4 action types: start_sequence, send_notification, update_field, webhook
3. ✅ Static group triggers: fire on addContacts() and removeContacts()
4. ✅ Smart group triggers: fire on contact update via membership cache comparison
5. ✅ Async execution via Google Cloud Tasks
6. ✅ Full frontend UI: automation list, create/edit dialog, execution history

---

## 6. Files Reference

### Backend
| File | Purpose | Recent Changes |
|------|---------|----------------|
| `backend/prisma/schema.prisma` | Data models | ✅ **Phase 5:** Added GroupAutomation, AutomationExecution, SmartGroupMembershipCache |
| `backend/prisma/migrations/20260114_add_smart_groups/` | Smart groups migration | ✅ Phase 4 |
| `docs/migrations/phase5-group-automations.sql` | Automations SQL migration | ✅ **NEW Phase 5** |
| `backend/src/modules/contact-groups/contact-group.schema.ts` | Zod validation | ✅ Phase 4: Added filter criteria schemas |
| `backend/src/modules/contact-groups/contact-group.service.ts` | Business logic | ✅ **Phase 5:** Added automation triggers on add/remove |
| `backend/src/modules/contact-groups/contact-group.controller.ts` | Request handlers | - |
| `backend/src/modules/contact-groups/contact-group.routes.ts` | Route definitions | - |
| `backend/src/modules/contacts/contact.service.ts` | Contact CRUD | ✅ **Phase 5:** Smart group cache updates on contact change |
| `backend/src/modules/group-automations/` | Automations module | ✅ **NEW Phase 5** |
| `backend/src/jobs/taskService.ts` | Cloud Tasks queue | ✅ **Phase 5:** Added queueGroupAutomation |
| `backend/src/modules/tasks/tasks.routes.ts` | Task handlers | ✅ **Phase 5:** Added group-automation handler |

### Frontend
| File | Purpose | Recent Changes |
|------|---------|----------------|
| `frontend/src/types/api.ts` | TypeScript interfaces | ✅ Phase 4: Added smart group types |
| `frontend/src/hooks/api/useContactGroups.ts` | React Query hooks | ✅ Phase 2: Added pagination params, export hook |
| `frontend/src/hooks/api/useGroupAutomations.ts` | Automation hooks | ✅ **NEW Phase 5** |
| `frontend/src/hooks/useColumnVisibility.ts` | Column visibility hook | ✅ Phase 3 |
| `frontend/src/components/contacts/ContactGroupsSidebar.tsx` | Sidebar popover | ✅ Phase 4: Smart group indicators |
| `frontend/src/components/contacts/ContactGroupDialog.tsx` | Create/edit dialog | ✅ Phase 4: Type selector + filter builder |
| `frontend/src/components/contacts/FilterBuilder.tsx` | Filter criteria builder | ✅ Phase 4 |
| `frontend/src/components/contacts/GroupAutomationsList.tsx` | Automations list | ✅ **NEW Phase 5** |
| `frontend/src/components/contacts/GroupAutomationDialog.tsx` | Automation create/edit | ✅ **NEW Phase 5** |
| `frontend/src/components/contacts/AutomationExecutionsDialog.tsx` | Execution history | ✅ **NEW Phase 5** |
| `frontend/src/components/contacts/GroupDots.tsx` | Group color dots | ✅ Phase 3 |
| `frontend/src/components/ui/column-visibility-menu.tsx` | Column toggle menu | ✅ Phase 3 |
| `frontend/src/components/layout/Sidebar.tsx` | Nav integration | - |
| `frontend/src/pages/Contacts.tsx` | List with filtering | ✅ Phase 3: Groups column, column visibility toggle |
| `frontend/src/pages/ContactDetail.tsx` | Contact detail view | ✅ Phase 1: Groups sidebar section |
| `frontend/src/pages/ContactGroupDetail.tsx` | Group detail page | ✅ **Phase 5:** Added automations section |
| `frontend/src/App.tsx` | Route definitions | ✅ Phase 2: Added `/contacts/groups/:id` route |

---

## 7. Sources & References

### CRM Comparison Research
- [Salesforce vs Zoho vs HubSpot vs Pipedrive – Salesflare](https://blog.salesflare.com/compare-salesforce-zoho-hubspot-pipedrive)
- [HubSpot vs Pipedrive Contact Management – Folk](https://www.folk.app/articles/hubspot-vs-pipedrive-contact-management)
- [Pipedrive vs HubSpot CRM Comparison – Zapier](https://zapier.com/blog/pipedrive-vs-hubspot/)

### HubSpot Lists Documentation
- [Create Segments – HubSpot Knowledge Base](https://knowledge.hubspot.com/segments/create-active-or-static-lists)
- [Understand Ways to Group Records – HubSpot](https://knowledge.hubspot.com/segments/what-is-the-difference-between-saved-filters-smart-lists-and-static-lists)
- [HubSpot Active vs Static Lists – HubLead](https://www.hublead.io/blog/hubspot-active-vs-static-list)

### CRM Tagging Best Practices
- [10 CRM Tagging Best Practices – CLIMB](https://climbtheladder.com/10-crm-tagging-best-practices/)
- [How to Use CRM Tags – OfficeClip](https://www.officeclip.com/blog/post/organize-information-in-your-crm-using-tags)
- [Customer Segmentation with Tags – OnePageCRM](https://www.onepagecrm.com/blog/segment-customers-with-tags/)

---

*Document created: January 2026*
*Last updated: January 2026 (Phase 5: Group-Based Automations implementation complete)*
