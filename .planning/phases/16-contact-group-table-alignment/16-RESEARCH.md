# Phase 16: Contact Group Table Alignment & Individual Contact Fix - Research

**Researched:** 2026-01-19
**Domain:** React table implementation and routing
**Confidence:** HIGH

## Summary

Investigation reveals clear implementation differences between the main Contacts page and ContactGroupDetail page. The main Contacts page (Phase 15) added financial columns and email consent with full column visibility controls, while ContactGroupDetail has remained static with a simpler table structure. The individual contact page navigation works correctly at the routing level, but ContactDetail.tsx imports formatCurrency from two different locations, which could cause runtime errors depending on module resolution.

The useColumnVisibility hook is already built to support per-table persistence via the tableKey parameter. The ContactGroupDetail page simply needs to adopt the same table structure and column visibility pattern as the main Contacts page.

**Primary recommendation:** Copy the column configuration and table structure from Contacts.tsx to ContactGroupDetail.tsx, using a unique tableKey for independent persistence.

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| React Router | 6.x | Page routing and navigation | React's official router, used throughout app |
| useColumnVisibility hook | Custom | Column visibility persistence | Already implemented, proven pattern in Contacts.tsx |
| localStorage | Browser API | Per-table visibility state | Built-in, zero-cost persistence |
| Intl.NumberFormat | Browser API | Currency formatting | Native ZAR formatting in lib/currency.ts |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Lucide React | Latest | Table column icons | Consistent with rest of app |
| Shadcn Table | Latest | Table UI components | Already used on both pages |
| ColumnVisibilityMenu | Custom | Column toggle dropdown | Built component at components/ui/column-visibility-menu.tsx |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| localStorage per-table | Single shared visibility state | Would lose per-group independence (bad UX) |
| New column hook | Modify existing hook | Hook already supports multiple tables |
| TanStack Table | Keep manual table | TanStack adds complexity, current pattern works |

**Installation:**
```bash
# No new dependencies required - all components and hooks exist
```

## Architecture Patterns

### Recommended Approach: Copy Pattern with Unique TableKey

**The main Contacts page already has the correct implementation.** ContactGroupDetail needs to mirror it.

#### Key Differences Identified

**Contacts.tsx (has new columns):**
- Column config: 14 columns including financial and consent columns
- Column visibility: Full ColumnVisibilityMenu integration
- Table structure: Conditional rendering based on `isColumnVisible()`
- TableKey: `'contacts'`

**ContactGroupDetail.tsx (missing new columns):**
- Column config: None - hardcoded headers
- Column visibility: Not implemented
- Table structure: Static columns (Name, Email, Job Title, Company, Added)
- TableKey: N/A (should be `'contact_group_{groupId}'`)

#### Pattern: Per-Group Column Persistence

Each contact group should have independent column visibility:

```typescript
// ContactGroupDetail.tsx

// COLUMN CONFIGURATION - matches Contacts.tsx
const CONTACT_GROUP_COLUMNS: ColumnConfig[] = [
  { id: 'name', label: 'Name', defaultVisible: true, alwaysVisible: true },
  { id: 'company', label: 'Company', defaultVisible: true, alwaysVisible: true },
  { id: 'contact', label: 'Contact', defaultVisible: true },
  { id: 'totalRevenue', label: 'Revenue', defaultVisible: true },
  { id: 'outstandingBalance', label: 'Outstanding', defaultVisible: true },
  { id: 'emailConsent', label: 'Consent', defaultVisible: true },
  { id: 'stage', label: 'Stage', defaultVisible: false },
  { id: 'score', label: 'Score', defaultVisible: false },
  { id: 'tags', label: 'Tags', defaultVisible: false },
  { id: 'owner', label: 'Owner', defaultVisible: false },
  { id: 'quoteValue', label: 'Quote Value', defaultVisible: false },
  { id: 'dealValue', label: 'Deal Value', defaultVisible: false },
  { id: 'activeSequences', label: 'Sequences', defaultVisible: false },
]

// UNIQUE TABLE KEY PER GROUP
const { isColumnVisible, toggleColumn, resetToDefaults } = useColumnVisibility(
  `contact_group_${id}`,  // Unique key per group
  CONTACT_GROUP_COLUMNS
)
```

**Why per-group keys:** Users may want different columns visible for "VIP Customers" vs "Cold Leads" groups. Independent state provides better UX.

**localStorage keys:**
- Main contacts: `zorah_column_visibility_contacts`
- Group 123: `zorah_column_visibility_contact_group_123`
- Group 456: `zorah_column_visibility_contact_group_456`

#### Pattern: Financial Column Display

**From Contacts.tsx (lines 559-574):**
```typescript
{isColumnVisible('totalRevenue') && (
  <TableCell className="text-right font-medium hidden md:table-cell">
    {formatCurrency(contact.totalRevenue)}
  </TableCell>
)}
{isColumnVisible('outstandingBalance') && (
  <TableCell
    className={cn(
      'text-right font-medium hidden md:table-cell',
      contact.outstandingBalance && contact.outstandingBalance > 0
        ? 'text-orange-600'
        : 'text-muted-foreground'
    )}
  >
    {formatCurrency(contact.outstandingBalance)}
  </TableCell>
)}
```

**Key details:**
- Use `formatCurrency()` from `@/lib/currency`
- Right-align financial columns with `text-right`
- Highlight outstanding balances with `text-orange-600` when > 0
- Hide on mobile with `hidden md:table-cell`

#### Pattern: Email Consent Badge

**From Contacts.tsx (lines 576-594):**
```typescript
{isColumnVisible('emailConsent') && (
  <TableCell className="hidden md:table-cell">
    {contact.emailConsent ? (
      <Badge variant="secondary" className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
        <Check className="h-3 w-3 mr-1" />
        Yes
      </Badge>
    ) : contact.doNotEmail ? (
      <Badge variant="destructive">
        <X className="h-3 w-3 mr-1" />
        DNE
      </Badge>
    ) : (
      <Badge variant="secondary">
        <Minus className="h-3 w-3 mr-1" />
        No
      </Badge>
    )}
  </TableCell>
)}
```

**Three states:**
1. **emailConsent === true**: Green badge "Yes"
2. **doNotEmail === true**: Red badge "DNE" (Do Not Email)
3. **Neither**: Gray badge "No"

### Individual Contact Page Routing

**Routing is correctly configured** in App.tsx (line 117):
```typescript
<Route path="contacts/:id" element={<ContactDetail />} />
```

**Both pages link correctly:**
- Contacts.tsx line 506-509: `<Link to={`/contacts/${contact.id}`}>`
- ContactGroupDetail.tsx line 429-432: `<Link to={`/contacts/${member.contactId}`}>`

**Potential issue identified:** ContactDetail.tsx imports formatCurrency from TWO locations:
- Line 35: `import { formatCurrency } from '@/utils/format'` (old location)
- Uses it line 689: `formatCurrency(deal.value)`

The main Contacts page uses `@/lib/currency`, but ContactDetail uses `@/utils/format`. Both files exist and both export formatCurrency, but they have slightly different signatures:
- `lib/currency.ts`: `formatCurrency(value: number | null | undefined): string`
- `utils/format.ts`: `formatCurrency(amount: number, currency = 'ZAR', options?: {...}): string`

**This inconsistency should be resolved** by standardizing on `@/lib/currency` everywhere.

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Column visibility state | Custom state management | useColumnVisibility hook | Already handles localStorage, defaults, merge logic |
| Per-table persistence | Custom localStorage keys | tableKey parameter | Hook already supports it via prefix + tableKey |
| Currency formatting | Custom number formatting | formatCurrency from lib/currency | Handles null/undefined, consistent ZAR format |
| Table structure | Build from scratch | Copy Contacts.tsx pattern | Proven working implementation, consistent UX |

**Key insight:** The useColumnVisibility hook was designed for exactly this use case. The `tableKey` parameter creates isolated namespaces in localStorage. Don't create a new mechanism - just use a different key.

## Common Pitfalls

### Pitfall 1: Forgetting Financial Fields in Data Fetch

**What goes wrong:** ContactGroupDetail doesn't request financial fields from API, so they're undefined

**Why it happens:** The `useContactGroup` hook may not include financial fields in the member contact objects

**How to avoid:**
1. Check the API response structure for `/contact-groups/:id`
2. Verify that member.contact includes: `totalRevenue`, `outstandingBalance`, `quoteValuePending`, `paidBookingsTotal`, `dealPipelineValue`, `activeSequencesCount`
3. If missing, add query param like `includeFinancials=true` or update backend

**Warning signs:** All financial columns show "—" or 0 values

### Pitfall 2: Shared Column Visibility State

**What goes wrong:** Using `'contacts'` as tableKey for groups means toggling columns on main Contacts page affects group pages

**Why it happens:** Same localStorage key = same state

**How to avoid:** Use unique tableKey per context:
- Main contacts: `'contacts'`
- Contact groups: `'contact_group_{groupId}'`

**Warning signs:** Changing columns on Contacts page affects ContactGroupDetail visibility

### Pitfall 3: Missing Import for formatCurrency

**What goes wrong:** Import from wrong location causes type errors or runtime failures

**Why it happens:** Two files export formatCurrency with different signatures

**How to avoid:**
- Always import from `@/lib/currency`
- Remove or deprecate `@/utils/format` formatCurrency
- Standardize on the null-safe version

**Warning signs:** TypeScript errors about argument count, or "cannot format null" errors

### Pitfall 4: Not Using Conditional Rendering for Headers

**What goes wrong:** Column headers always show even when column is hidden, causing misaligned table

**Why it happens:** Only hiding cells, not headers

**How to avoid:** Wrap BOTH header AND cells in `isColumnVisible()` check:
```typescript
// Header
{isColumnVisible('totalRevenue') && (
  <TableHead className="text-right">Revenue</TableHead>
)}

// Cell
{isColumnVisible('totalRevenue') && (
  <TableCell className="text-right">
    {formatCurrency(contact.totalRevenue)}
  </TableCell>
)}
```

**Warning signs:** Headers don't match visible columns, table looks broken

### Pitfall 5: Checkbox Column Not Excluded from Visibility

**What goes wrong:** Users can hide the checkbox column, breaking selection

**Why it happens:** Checkbox column not marked as `alwaysVisible: true`

**How to avoid:** Only include content columns in column config, NOT checkbox or action columns. Those are structural and always shown.

**Warning signs:** Checkbox column appears in visibility menu

## Code Examples

Verified patterns from existing implementation:

### Adding Column Visibility to ContactGroupDetail

**Location:** ContactGroupDetail.tsx, after line 74 (imports) and line 89 (state)

```typescript
// After ITEMS_PER_PAGE_OPTIONS constant
const CONTACT_GROUP_COLUMNS: ColumnConfig[] = [
  { id: 'name', label: 'Name', defaultVisible: true, alwaysVisible: true },
  { id: 'company', label: 'Company', defaultVisible: true, alwaysVisible: true },
  { id: 'contact', label: 'Contact', defaultVisible: true },
  { id: 'totalRevenue', label: 'Revenue', defaultVisible: true },
  { id: 'outstandingBalance', label: 'Outstanding', defaultVisible: true },
  { id: 'emailConsent', label: 'Consent', defaultVisible: true },
  { id: 'stage', label: 'Stage', defaultVisible: false },
  { id: 'score', label: 'Score', defaultVisible: false },
  { id: 'tags', label: 'Tags', defaultVisible: false },
  { id: 'jobTitle', label: 'Job Title', defaultVisible: false },
  { id: 'owner', label: 'Owner', defaultVisible: false },
  { id: 'quoteValue', label: 'Quote Value', defaultVisible: false },
  { id: 'dealValue', label: 'Deal Value', defaultVisible: false },
  { id: 'activeSequences', label: 'Sequences', defaultVisible: false },
  { id: 'added', label: 'Added', defaultVisible: false },
]

// In component, after state declarations
const { isColumnVisible, toggleColumn, resetToDefaults } = useColumnVisibility(
  `contact_group_${id}`,
  CONTACT_GROUP_COLUMNS
)
```

### Adding Column Visibility Menu to Header

**Location:** ContactGroupDetail.tsx, in header section around line 292-326

```typescript
<div className="flex gap-2">
  <Button variant="outline" size="sm" onClick={handleEmailAll} disabled={totalMembers === 0}>
    <Mail className="mr-2 h-4 w-4" />
    Email All
  </Button>
  <Button variant="outline" size="sm" onClick={handleExport} disabled={totalMembers === 0 || exportMembersMutation.isPending}>
    {exportMembersMutation.isPending ? (
      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
    ) : (
      <Download className="mr-2 h-4 w-4" />
    )}
    Export
  </Button>
  {/* ADD THIS */}
  <ColumnVisibilityMenu
    columns={CONTACT_GROUP_COLUMNS}
    isColumnVisible={isColumnVisible}
    toggleColumn={toggleColumn}
    resetToDefaults={resetToDefaults}
  />
  <DropdownMenu>
    {/* ... existing menu ... */}
  </DropdownMenu>
</div>
```

### Replacing Static Table Headers

**Location:** ContactGroupDetail.tsx, lines 374-389 (TableHeader)

**Before (static):**
```typescript
<TableHeader>
  <TableRow>
    {group.type !== 'smart' && (
      <TableHead className="w-12">
        <Checkbox ... />
      </TableHead>
    )}
    <TableHead>Name</TableHead>
    <TableHead>Email</TableHead>
    <TableHead>Job Title</TableHead>
    <TableHead>Company</TableHead>
    <TableHead>{group.type === 'smart' ? 'Created' : 'Added'}</TableHead>
  </TableRow>
</TableHeader>
```

**After (dynamic):**
```typescript
<TableHeader>
  <TableRow>
    {group.type !== 'smart' && (
      <TableHead className="w-12">
        <Checkbox ... />
      </TableHead>
    )}
    <TableHead>Name</TableHead>
    {isColumnVisible('company') && <TableHead>Company</TableHead>}
    {isColumnVisible('contact') && <TableHead className="hidden md:table-cell">Contact</TableHead>}
    {isColumnVisible('totalRevenue') && <TableHead className="text-right hidden md:table-cell">Revenue</TableHead>}
    {isColumnVisible('outstandingBalance') && <TableHead className="text-right hidden md:table-cell">Outstanding</TableHead>}
    {isColumnVisible('emailConsent') && <TableHead className="hidden md:table-cell">Consent</TableHead>}
    {isColumnVisible('stage') && <TableHead className="hidden lg:table-cell">Stage</TableHead>}
    {isColumnVisible('score') && <TableHead className="hidden lg:table-cell">Score</TableHead>}
    {isColumnVisible('tags') && <TableHead className="hidden xl:table-cell">Tags</TableHead>}
    {isColumnVisible('jobTitle') && <TableHead className="hidden md:table-cell">Job Title</TableHead>}
    {isColumnVisible('owner') && <TableHead className="hidden xl:table-cell">Owner</TableHead>}
    {isColumnVisible('quoteValue') && <TableHead className="text-right hidden xl:table-cell">Quote Value</TableHead>}
    {isColumnVisible('dealValue') && <TableHead className="text-right hidden xl:table-cell">Deal Value</TableHead>}
    {isColumnVisible('activeSequences') && <TableHead className="text-right hidden xl:table-cell">Sequences</TableHead>}
    {isColumnVisible('added') && <TableHead>{group.type === 'smart' ? 'Created' : 'Added'}</TableHead>}
  </TableRow>
</TableHeader>
```

### Replacing Static Table Cells

**Location:** ContactGroupDetail.tsx, lines 415-479 (TableRow mapping)

**Pattern for each cell - copy from Contacts.tsx lines 496-659:**

```typescript
<TableRow key={member.id}>
  {/* Checkbox - always visible */}
  {group.type !== 'smart' && (
    <TableCell>
      <Checkbox ... />
    </TableCell>
  )}

  {/* Name with Avatar - always visible */}
  <TableCell>
    <Link to={`/contacts/${member.contactId}`} className="flex items-center gap-3 hover:text-primary">
      <Avatar className="h-9 w-9">
        <AvatarFallback className="bg-primary/10 text-primary text-sm">
          {member.contact.firstName[0]}
          {member.contact.lastName[0]}
        </AvatarFallback>
      </Avatar>
      <div>
        <p className="font-medium">
          {member.contact.firstName} {member.contact.lastName}
        </p>
        <p className="text-sm text-muted-foreground">
          {member.contact.jobTitle || 'No title'}
        </p>
      </div>
    </Link>
  </TableCell>

  {/* Company - always visible */}
  {isColumnVisible('company') && (
    <TableCell>
      {member.contact.company ? (
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-muted-foreground" />
          <span>{member.contact.company.name}</span>
        </div>
      ) : (
        <span className="text-muted-foreground">—</span>
      )}
    </TableCell>
  )}

  {/* Contact info - conditional */}
  {isColumnVisible('contact') && (
    <TableCell className="hidden md:table-cell">
      <div className="space-y-1">
        {member.contact.email && (
          <div className="flex items-center gap-2 text-sm">
            <Mail className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-muted-foreground">{member.contact.email}</span>
          </div>
        )}
        {member.contact.phone && (
          <div className="flex items-center gap-2 text-sm">
            <Phone className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-muted-foreground">{member.contact.phone}</span>
          </div>
        )}
      </div>
    </TableCell>
  )}

  {/* Financial columns */}
  {isColumnVisible('totalRevenue') && (
    <TableCell className="text-right font-medium hidden md:table-cell">
      {formatCurrency(member.contact.totalRevenue)}
    </TableCell>
  )}
  {isColumnVisible('outstandingBalance') && (
    <TableCell
      className={cn(
        'text-right font-medium hidden md:table-cell',
        member.contact.outstandingBalance && member.contact.outstandingBalance > 0
          ? 'text-orange-600'
          : 'text-muted-foreground'
      )}
    >
      {formatCurrency(member.contact.outstandingBalance)}
    </TableCell>
  )}

  {/* Email consent */}
  {isColumnVisible('emailConsent') && (
    <TableCell className="hidden md:table-cell">
      {member.contact.emailConsent ? (
        <Badge variant="secondary" className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
          <Check className="h-3 w-3 mr-1" />
          Yes
        </Badge>
      ) : member.contact.doNotEmail ? (
        <Badge variant="destructive">
          <X className="h-3 w-3 mr-1" />
          DNE
        </Badge>
      ) : (
        <Badge variant="secondary">
          <Minus className="h-3 w-3 mr-1" />
          No
        </Badge>
      )}
    </TableCell>
  )}

  {/* Stage */}
  {isColumnVisible('stage') && (
    <TableCell className="hidden lg:table-cell">
      <LifecycleStageBadge stage={member.contact.lifecycleStage} />
    </TableCell>
  )}

  {/* Score */}
  {isColumnVisible('score') && (
    <TableCell className="hidden lg:table-cell">
      <LeadScoreBadge score={member.contact.leadScore ?? 0} showLabel={false} />
    </TableCell>
  )}

  {/* Tags */}
  {isColumnVisible('tags') && (
    <TableCell className="hidden xl:table-cell">
      {member.contact.tags && member.contact.tags.length > 0 ? (
        <div className="flex flex-wrap gap-1 max-w-[200px]">
          {member.contact.tags.slice(0, 3).map((tag) => (
            <Badge key={tag} variant="secondary" className="text-xs">
              {tag}
            </Badge>
          ))}
          {member.contact.tags.length > 3 && (
            <Badge variant="outline" className="text-xs">
              +{member.contact.tags.length - 3}
            </Badge>
          )}
        </div>
      ) : (
        <span className="text-muted-foreground text-sm">—</span>
      )}
    </TableCell>
  )}

  {/* Job Title - move here if not in name cell */}
  {isColumnVisible('jobTitle') && (
    <TableCell className="hidden md:table-cell">
      <span className="text-muted-foreground">
        {member.contact.jobTitle || '—'}
      </span>
    </TableCell>
  )}

  {/* Owner */}
  {isColumnVisible('owner') && (
    <TableCell className="hidden xl:table-cell">
      <span className="text-sm text-muted-foreground">
        {member.contact.owner?.firstName} {member.contact.owner?.lastName}
      </span>
    </TableCell>
  )}

  {/* Quote Value */}
  {isColumnVisible('quoteValue') && (
    <TableCell className="text-right font-medium hidden xl:table-cell">
      {formatCurrency(member.contact.quoteValuePending)}
    </TableCell>
  )}

  {/* Deal Value */}
  {isColumnVisible('dealValue') && (
    <TableCell className="text-right font-medium hidden xl:table-cell">
      {formatCurrency(member.contact.dealPipelineValue)}
    </TableCell>
  )}

  {/* Active Sequences */}
  {isColumnVisible('activeSequences') && (
    <TableCell className="text-right hidden xl:table-cell">
      <span className={cn(
        'tabular-nums',
        member.contact.activeSequencesCount && member.contact.activeSequencesCount > 0
          ? 'text-foreground'
          : 'text-muted-foreground'
      )}>
        {member.contact.activeSequencesCount ?? 0}
      </span>
    </TableCell>
  )}

  {/* Added date */}
  {isColumnVisible('added') && (
    <TableCell>
      <span className="text-muted-foreground text-sm">
        {format(parseISO(member.addedAt), 'MMM d, yyyy')}
      </span>
    </TableCell>
  )}
</TableRow>
```

### Fixing ContactDetail.tsx Import

**Location:** ContactDetail.tsx, line 35

**Before:**
```typescript
import { formatCurrency } from '@/utils/format'
```

**After:**
```typescript
import { formatCurrency } from '@/lib/currency'
```

**Note:** This brings ContactDetail in line with Contacts.tsx and ensures consistent null handling.

## State of the Art (2026)

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Hardcoded table columns | Dynamic column visibility | Phase 15 (Jan 2026) | Users can customize their view per table |
| Global column state | Per-table localStorage keys | Phase 15 | Multiple tables don't interfere with each other |
| utils/format.ts | lib/currency.ts for financial data | Phase 15 | Consistent null-safe ZAR formatting |
| Manual badge rendering | Reusable badge components | Earlier phases | Consistent UI, less code duplication |

**New patterns to adopt:**
- **Per-context table keys:** Each distinct table context (main contacts, group contacts, company contacts) should have its own visibility state
- **Financial columns as priority:** Revenue and outstanding balance default to visible for business visibility
- **Email consent tracking:** GDPR/POPIA compliance requires visible consent status

**Deprecated/outdated:**
- ~~Hardcoded table headers~~ → Use dynamic headers with `isColumnVisible()`
- ~~Using utils/format.ts for currency~~ → Use lib/currency.ts (null-safe, consistent)

## Open Questions

### 1. Do ContactGroupMember objects include financial fields?

**What we know:**
- ContactGroupMember interface includes `contact: Contact`
- Contact type definition (api.ts lines 97-149) includes financial fields
- Main Contacts page successfully displays these fields

**What's unclear:**
- Does the `/contact-groups/:id` endpoint populate these fields?
- Or are they returned as null/undefined?

**Recommendation:**
- Task should first verify API response includes financial data
- If missing, coordinate with backend to add `includeFinancials` flag or update default response
- Add fallback handling: display "—" for undefined financial fields

### 2. Should column visibility persist across group types?

**What we know:**
- Smart groups vs static groups have different use cases
- Smart groups are read-only (no removal allowed)

**What's unclear:**
- Should smart groups have a different default column set?
- Should visibility state be shared across all smart groups?

**Recommendation:**
- Start with per-group keys as specified (`contact_group_{groupId}`)
- If users request "apply to all groups" feature, add it later
- Keep smart and static groups using same column configs for consistency

### 3. Should "Added" column remain for smart groups?

**What we know:**
- Static groups show "Added" (when contact was added to group)
- Smart groups show "Created" (when contact was created in system)
- Currently this is the same column with different header text

**What's unclear:**
- Is this confusing for users?
- Should this be two separate columns in the config?

**Recommendation:**
- Keep as single column with conditional header label
- Make it defaultVisible: false (users can enable if they want dates)
- The "Created" date is less useful than business metrics

## Sources

### Primary (HIGH confidence)
- frontend/src/pages/Contacts.tsx - Complete implementation with all new columns
- frontend/src/pages/ContactGroupDetail.tsx - Current implementation needing updates
- frontend/src/hooks/useColumnVisibility.ts - Hook implementation with tableKey support
- frontend/src/components/ui/column-visibility-menu.tsx - UI component
- frontend/src/lib/currency.ts - Current currency formatting standard
- frontend/src/types/api.ts - Contact interface with financial fields
- frontend/src/App.tsx - Routing configuration

### Secondary (MEDIUM confidence)
- frontend/src/utils/format.ts - Old currency formatting (should be deprecated for financial data)
- frontend/src/pages/ContactDetail.tsx - Individual contact page (working but inconsistent import)

## Metadata

**Confidence breakdown:**
- Table structure differences: HIGH - Direct code comparison shows exact differences
- Column visibility pattern: HIGH - Hook exists, proven working in Contacts.tsx
- Financial fields availability: MEDIUM - Type definitions include them, but API response not verified
- Routing configuration: HIGH - Direct inspection of App.tsx shows correct setup
- Import inconsistency: HIGH - Found exact line numbers of different imports

**Research date:** 2026-01-19
**Valid until:** 30 days (stable React patterns, unlikely to change rapidly)

**Files requiring changes:**
1. `/Users/joecronje/zorah_crm/frontend/src/pages/ContactGroupDetail.tsx` - Major update
2. `/Users/joecronje/zorah_crm/frontend/src/pages/ContactDetail.tsx` - Import fix (1 line)
3. Backend API verification - Ensure financial fields returned in group member contacts (out of scope for frontend phase)
