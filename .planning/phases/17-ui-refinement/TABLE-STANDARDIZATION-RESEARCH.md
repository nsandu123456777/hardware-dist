# Table Standardization Research

## Executive Summary

The codebase has two table implementation patterns:
1. **Professional Style** (shadcn Table) - Used by Contacts, ContactGroupDetail, Quotes, Invoices
2. **Legacy Style** (raw HTML table) - Used by Companies, Deals, Scheduler/Bookings

The professional tables use shadcn Table components with tighter padding (`px-3 py-2`), proper semantic structure, and consistent text sizing (`text-xs` headers). The legacy tables use raw HTML with larger padding (`px-4 py-3`) and inconsistent styling.

---

## Reference Tables (Professional Style)

### Contacts.tsx - Gold Standard

**Component Structure:**
```tsx
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

<div className="rounded-lg border">
  <Table>
    <TableHeader>
      <TableRow>
        <TableHead>...</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      <TableRow className="cursor-pointer hover:bg-muted/50">
        <TableCell>...</TableCell>
      </TableRow>
    </TableBody>
  </Table>
</div>
```

**Key Characteristics:**
- Container: `rounded-lg border`
- Header: Uses TableHeader/TableHead (applies `text-xs font-medium text-muted-foreground`)
- Cells: TableCell applies `px-3 py-2` padding
- Rows: `hover:bg-muted/50` for subtle hover effect
- Features: Column visibility, bulk actions, advanced pagination

### Quotes.tsx & Invoices.tsx

**Identical pattern to Contacts with:**
- Container includes `bg-card` for subtle background
- Clickable rows with `cursor-pointer`
- No checkbox/bulk actions (simpler use case)

---

## Tables Needing Updates

### 1. Companies.tsx - Raw HTML Table

**Current Implementation:**
```tsx
<div className="rounded-lg border">
  <div className="overflow-x-auto">
    <table className="w-full">
      <thead>
        <tr className="border-b bg-muted/50">
          <th className="px-4 py-3 text-left font-medium">Name</th>
        </tr>
      </thead>
      <tbody>
        <tr className="border-b transition-colors hover:bg-muted/50 cursor-pointer">
          <td className="px-4 py-3">...</td>
        </tr>
      </tbody>
    </table>
  </div>
</div>
```

**Issues:**
- Uses raw `<table>` instead of shadcn Table
- Padding `px-4 py-3` instead of `px-3 py-2`
- Missing `text-xs` on headers
- No semantic wrapper structure
- Different pagination style (Previous/Next buttons vs Select + Chevrons)

### 2. Deals.tsx - DealsTable Component

**Location:** Embedded in Deals.tsx or separate DealsTable.tsx

**Issues:**
- Raw HTML table structure
- `px-4 py-3` padding (too large)
- No `text-xs` header class
- Missing column visibility system

### 3. Scheduler.tsx - BookingsTable

**Location:** Bookings tab within Scheduler page

**Issues:**
- Raw HTML table
- `px-4 py-3` padding
- Inconsistent with other tables
- No bulk operations

---

## Visual Comparison

| Aspect | Professional (shadcn) | Legacy (HTML) |
|--------|----------------------|---------------|
| **Component** | `<Table>`, `<TableRow>`, etc. | `<table>`, `<tr>`, etc. |
| **Container** | `rounded-lg border` | `rounded-lg border` ✓ |
| **Header BG** | None (clean) | `bg-muted/50` (visible) |
| **Header Text** | `text-xs font-medium` | `font-medium` only |
| **Cell Padding** | `px-3 py-2` (tight) | `px-4 py-3` (loose) |
| **Hover** | `hover:bg-muted/50` | `hover:bg-muted/50` ✓ |
| **Row Height** | ~40px | ~48px |
| **Info Density** | Higher | Lower |

---

## Files to Modify

### High Priority
1. **frontend/src/pages/Companies.tsx** - Full table rewrite
2. **frontend/src/pages/Scheduler.tsx** - BookingsTable section

### Medium Priority
3. **frontend/src/pages/Deals.tsx** - DealsTable component (if list view exists)

---

## Standardization Checklist

For each table:
- [ ] Replace raw `<table>` with shadcn `Table` components
- [ ] Wrap in `<div className="rounded-lg border">`
- [ ] Use `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`
- [ ] Remove explicit header background (let shadcn defaults apply)
- [ ] Ensure padding is `px-3 py-2` (via TableCell)
- [ ] Headers get `text-xs font-medium text-muted-foreground` automatically
- [ ] Add `cursor-pointer hover:bg-muted/50` to clickable rows
- [ ] Standardize pagination to match Contacts pattern

---

## Expected Outcome

After standardization:
- All tables will have consistent ~40px row height (vs current ~48px)
- Cleaner header styling without explicit background color
- Tighter padding showing more data per screen
- Professional, unified look across all list pages
- Better semantic HTML structure for accessibility
