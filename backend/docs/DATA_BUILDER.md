# Custom Data Builder

## Overview

The Custom Data Builder is a no-code database system that allows users to create custom tables with various field types and multiple view options. It's fully multi-tenant with complete data isolation.

Think of it as Airtable/Notion databases built into Zorah CRM - users can create tables for anything: project tracking, inventory, support tickets, event management, and more.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     CUSTOM DATA BUILDER                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐       │
│  │ CustomTable  │───▶│ CustomField  │    │  CustomView  │       │
│  │              │    │              │    │              │       │
│  │ - name       │    │ - name       │    │ - name       │       │
│  │ - slug       │    │ - type       │    │ - type       │       │
│  │ - icon       │    │ - config     │    │ - config     │       │
│  │ - color      │    │ - isRequired │    │ - isDefault  │       │
│  └──────────────┘    └──────────────┘    └──────────────┘       │
│         │                   │                                    │
│         │                   ▼                                    │
│         │            ┌──────────────┐                           │
│         └───────────▶│ CustomRecord │                           │
│                      │              │                           │
│                      │ - data (JSON)│                           │
│                      │ - createdBy  │                           │
│                      └──────────────┘                           │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

## Database Schema

### CustomTable

```prisma
model CustomTable {
  id          String    @id @default(uuid())
  tenantId    String    @map("tenant_id")
  name        String
  slug        String    // URL-friendly name
  description String?
  icon        String    @default("table")
  color       String    @default("#6b7280")
  defaultView String    @default("table") @map("default_view")
  createdBy   String    @map("created_by")
  createdAt   DateTime  @default(now()) @map("created_at")
  updatedAt   DateTime  @updatedAt @map("updated_at")
  deletedAt   DateTime? @map("deleted_at")

  tenant      Tenant    @relation(...)
  fields      CustomField[]
  records     CustomRecord[]
  views       CustomView[]

  @@unique([tenantId, slug])
  @@index([tenantId])
}
```

### CustomField

```prisma
model CustomField {
  id           String          @id @default(uuid())
  tableId      String          @map("table_id")
  name         String
  slug         String          // Used as key in record data
  type         CustomFieldType
  config       Json            @default("{}")
  defaultValue Json?           @map("default_value") // Default value for new records
  isRequired   Boolean         @default(false) @map("is_required")
  isUnique     Boolean         @default(false) @map("is_unique")
  order        Int             @default(0)
  width        Int             @default(200) // Column width in pixels
  createdAt    DateTime        @default(now()) @map("created_at")
  updatedAt    DateTime        @updatedAt @map("updated_at")

  table        CustomTable     @relation(...)

  @@unique([tableId, slug])
  @@index([tableId])
}
```

### CustomRecord

```prisma
model CustomRecord {
  id          String      @id @default(uuid())
  tableId     String      @map("table_id")
  tenantId    String      @map("tenant_id")
  data        Json        @default("{}") // All field values
  createdBy   String      @map("created_by")
  createdAt   DateTime    @default(now()) @map("created_at")
  updatedAt   DateTime    @updatedAt @map("updated_at")
  deletedAt   DateTime?   @map("deleted_at")

  table       CustomTable @relation(...)
  tenant      Tenant      @relation(...)

  @@index([tableId])
  @@index([tenantId])
  @@index([tableId, createdAt])
}
```

### CustomView

```prisma
model CustomView {
  id          String      @id @default(uuid())
  tableId     String      @map("table_id")
  name        String
  type        String      // table, kanban, calendar, gallery
  config      Json        @default("{}")
  isDefault   Boolean     @default(false) @map("is_default")
  createdAt   DateTime    @default(now()) @map("created_at")
  updatedAt   DateTime    @updatedAt @map("updated_at")

  table       CustomTable @relation(...)

  @@index([tableId])
}
```

## Field Types

| Type | Description | Config Options |
|------|-------------|----------------|
| `text` | Single line text | - |
| `long_text` | Multi-line text | - |
| `number` | Numeric value | `min`, `max`, `decimals` |
| `currency` | Money value | `currency` (e.g., "USD", "ZAR"), `decimals` |
| `percent` | Percentage | `decimals` |
| `date` | Date only | - |
| `datetime` | Date and time | - |
| `checkbox` | Boolean true/false | - |
| `select` | Single select dropdown | `options[]` with `id`, `label`, `color` |
| `multi_select` | Multiple select tags | `options[]` with `id`, `label`, `color` |
| `url` | URL/Link | - |
| `email` | Email address | - |
| `phone` | Phone number | - |
| `user` | Reference to User | `multiple` (boolean) |
| `contact` | Reference to Contact | `multiple` (boolean) |
| `company` | Reference to Company | `multiple` (boolean) |
| `deal` | Reference to Deal | `multiple` (boolean) |
| `file` | File attachment | - |
| `formula` | Calculated field | `formula` (expression string) |

### Field Config Examples

```json
// Select field
{
  "options": [
    { "id": "opt1", "label": "Option 1", "color": "#ef4444" },
    { "id": "opt2", "label": "Option 2", "color": "#22c55e" },
    { "id": "opt3", "label": "Option 3", "color": "#3b82f6" }
  ]
}

// Number field
{
  "min": 0,
  "max": 100,
  "decimals": 2
}

// Currency field
{
  "currency": "USD",
  "decimals": 2
}

// User reference field
{
  "multiple": false
}
```

## View Types

| Type | Description | Config Options |
|------|-------------|----------------|
| `table` | Spreadsheet-like grid | `columns`, `sortBy`, `sortOrder`, `filters` |
| `kanban` | Drag-and-drop cards | `groupByField`, `cardFields` |
| `calendar` | Month calendar | `dateField`, `titleField` |
| `gallery` | Visual card grid | `imageField`, `titleField`, `subtitleField`, `fields`, `cardSize` |

### View Config Examples

```json
// Table view
{
  "columns": ["name", "status", "due_date"],
  "sortBy": "createdAt",
  "sortOrder": "desc",
  "filters": []
}

// Kanban view
{
  "groupByField": "status",
  "cardFields": ["name", "assignee", "due_date"]
}

// Calendar view
{
  "dateField": "due_date",
  "titleField": "name"
}

// Gallery view
{
  "imageField": "cover_image",
  "titleField": "name",
  "subtitleField": "category",
  "fields": ["price", "stock"],
  "cardSize": "medium"
}
```

## API Endpoints

Base path: `/data`

### Tables

| Method | Path | Description | Permission |
|--------|------|-------------|------------|
| GET | `/tables` | List all tables | `data:read` |
| GET | `/tables/deleted` | List deleted tables (trash) | `data:read` |
| POST | `/tables` | Create table | `data:create` |
| GET | `/tables/:idOrSlug` | Get table with fields and views | `data:read` |
| PATCH | `/tables/:id` | Update table | `data:update` |
| DELETE | `/tables/:id` | Soft delete table | `data:delete` |
| POST | `/tables/:id/restore` | Restore deleted table | `data:update` |

### Fields

| Method | Path | Description | Permission |
|--------|------|-------------|------------|
| GET | `/tables/:id/fields` | List fields | `data:read` |
| POST | `/tables/:id/fields` | Create field | `data:update` |
| PATCH | `/tables/:id/fields/:fieldId` | Update field | `data:update` |
| DELETE | `/tables/:id/fields/:fieldId` | Delete field | `data:update` |
| PUT | `/tables/:id/fields/reorder` | Reorder fields | `data:update` |

### Records

| Method | Path | Description | Permission |
|--------|------|-------------|------------|
| GET | `/tables/:id/records` | List records (paginated) | `data:read` |
| GET | `/tables/:id/records/deleted` | List deleted records (trash) | `data:read` |
| POST | `/tables/:id/records` | Create record | `data:create` |
| GET | `/tables/:id/records/:recordId` | Get record | `data:read` |
| PATCH | `/tables/:id/records/:recordId` | Update record | `data:update` |
| DELETE | `/tables/:id/records/:recordId` | Soft delete record | `data:delete` |
| POST | `/tables/:id/records/:recordId/restore` | Restore deleted record | `data:update` |
| POST | `/tables/:id/records/bulk` | Bulk create records | `data:create` |
| PATCH | `/tables/:id/records/bulk` | Bulk update records | `data:update` |
| DELETE | `/tables/:id/records/bulk` | Bulk delete records | `data:delete` |

### Views

| Method | Path | Description | Permission |
|--------|------|-------------|------------|
| GET | `/tables/:id/views` | List views | `data:read` |
| POST | `/tables/:id/views` | Create view | `data:update` |
| PATCH | `/tables/:id/views/:viewId` | Update view | `data:update` |
| DELETE | `/tables/:id/views/:viewId` | Delete view | `data:update` |

### Export

| Method | Path | Description | Permission |
|--------|------|-------------|------------|
| GET | `/tables/:id/export` | Export records (CSV or JSON) | `data:read` |

### Import

| Method | Path | Description | Permission |
|--------|------|-------------|------------|
| POST | `/tables/:id/import` | Import records from CSV | `data:create` |

### File Upload

| Method | Path | Description | Permission |
|--------|------|-------------|------------|
| POST | `/tables/:id/upload-url` | Get presigned URL for file upload | `data:create` |

### Search

| Method | Path | Description | Permission |
|--------|------|-------------|------------|
| GET | `/tables/:id/search` | Full-text search across text fields | `data:read` |

### Computed Records

| Method | Path | Description | Permission |
|--------|------|-------------|------------|
| GET | `/tables/:id/records/:recordId/computed` | Get record with evaluated formulas | `data:read` |

### Activity

| Method | Path | Description | Permission |
|--------|------|-------------|------------|
| GET | `/tables/:id/activity` | Get activity history for table | `data:read` |

## Request/Response Examples

### Create Table

```bash
POST /data/tables
Content-Type: application/json
Authorization: Bearer <token>
X-Tenant-ID: <tenant-id>

{
  "name": "Projects",
  "description": "Track all projects",
  "icon": "folder",
  "color": "#3B82F6"
}
```

Response (201 Created):
```json
{
  "success": true,
  "data": {
    "table": {
      "id": "uuid",
      "tenantId": "tenant-uuid",
      "name": "Projects",
      "slug": "projects",
      "description": "Track all projects",
      "icon": "folder",
      "color": "#3B82F6",
      "defaultView": "table",
      "createdBy": "user-uuid",
      "createdAt": "2024-01-01T00:00:00Z",
      "updatedAt": "2024-01-01T00:00:00Z",
      "fields": [
        {
          "id": "field-uuid",
          "name": "Name",
          "slug": "name",
          "type": "text",
          "isRequired": true,
          "order": 0
        }
      ],
      "views": [
        {
          "id": "view-uuid",
          "name": "Table",
          "type": "table",
          "isDefault": true
        }
      ]
    }
  }
}
```

### Create Field

```bash
POST /data/tables/:tableId/fields
Content-Type: application/json

{
  "name": "Status",
  "type": "select",
  "isRequired": true,
  "defaultValue": "todo",
  "config": {
    "options": [
      { "id": "todo", "label": "To Do", "color": "#6b7280" },
      { "id": "in_progress", "label": "In Progress", "color": "#3b82f6" },
      { "id": "done", "label": "Done", "color": "#22c55e" }
    ]
  }
}
```

### Create Field with Default Value

```bash
POST /data/tables/:tableId/fields
Content-Type: application/json

# Number field with default
{
  "name": "Quantity",
  "type": "number",
  "defaultValue": 1
}

# Checkbox with default
{
  "name": "Is Active",
  "type": "checkbox",
  "defaultValue": true
}

# Text field with default
{
  "name": "Priority",
  "type": "text",
  "defaultValue": "Medium"
}
```

### Create Record

```bash
POST /data/tables/:tableId/records
Content-Type: application/json

{
  "data": {
    "name": "Website Redesign",
    "status": "in_progress",
    "due_date": "2024-03-01",
    "assignee": "user-uuid"
  }
}
```

### List Records with Pagination

```bash
GET /data/tables/:tableId/records?page=1&limit=50&sortBy=createdAt&sortOrder=desc
```

Response:
```json
{
  "success": true,
  "data": {
    "records": [
      {
        "id": "record-uuid",
        "tableId": "table-uuid",
        "tenantId": "tenant-uuid",
        "data": {
          "name": "Website Redesign",
          "status": "in_progress"
        },
        "createdBy": "user-uuid",
        "createdAt": "2024-01-01T00:00:00Z",
        "updatedAt": "2024-01-01T00:00:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 50,
      "total": 150,
      "totalPages": 3
    }
  }
}
```

### Export Records

```bash
# Export as CSV
GET /data/tables/:tableId/export?format=csv

# Export as JSON
GET /data/tables/:tableId/export?format=json
```

Response: File download with appropriate Content-Type header.

## Frontend Routes

| Route | Page | Description |
|-------|------|-------------|
| `/data` | Data/index.tsx | List all custom tables |
| `/data/:slug` | DataTable.tsx | View table with records |
| `/data/:slug/settings` | DataTableSettings.tsx | Table configuration |

## Frontend Components

| Component | Purpose |
|-----------|---------|
| `Data/index.tsx` | Table listing with create/edit/delete |
| `Data/TableView.tsx` | Main view container with view switching |
| `Data/components/KanbanView.tsx` | Drag-and-drop Kanban board |
| `Data/components/CalendarView.tsx` | Calendar month view |
| `Data/components/GalleryView.tsx` | Visual card grid |
| `Data/components/RecordModal.tsx` | Create/edit record dialog |
| `Data/components/AddFieldModal.tsx` | Add new field with defaults, unique, formula |
| `Data/components/FieldEditorModal.tsx` | Edit field with defaults, unique, formula |
| `Data/components/ImportModal.tsx` | CSV import wizard with column mapping |
| `Data/components/FileUploadField.tsx` | File upload field with GCS integration |
| `Data/components/SearchBar.tsx` | Enhanced search with dropdown results |
| `Data/components/TrashView.tsx` | View and restore deleted tables/records |
| `Data/components/FilterBuilder.tsx` | Advanced multi-condition filtering UI |
| `Data/components/FormulaEditor.tsx` | Formula field editor with help |
| `Data/components/ActivityLog.tsx` | Activity history sidebar |

## Frontend Hooks

All data builder operations are exposed through React Query hooks in `hooks/api/useDataBuilder.ts`:

### Table Hooks
- `useCustomTables()` - List all tables
- `useCustomTable(idOrSlug)` - Get single table
- `useCreateTable()` - Create table mutation
- `useUpdateTable()` - Update table mutation
- `useDeleteTable()` - Delete table mutation
- `useDeletedTables()` - List deleted tables (trash)
- `useRestoreTable()` - Restore deleted table

### Field Hooks
- `useCustomFields(tableId)` - List fields for table
- `useCreateField()` - Create field mutation
- `useUpdateField()` - Update field mutation
- `useDeleteField()` - Delete field mutation
- `useReorderFields()` - Reorder fields mutation

### Record Hooks
- `useCustomRecords(tableId, params)` - List records with pagination
- `useCustomRecord(tableId, recordId)` - Get single record
- `useCreateRecord()` - Create record mutation
- `useUpdateRecord()` - Update record mutation
- `useDeleteRecord()` - Delete record mutation
- `useBulkCreateRecords()` - Bulk create mutation
- `useBulkUpdateRecords()` - Bulk update mutation
- `useBulkDeleteRecords()` - Bulk delete mutation
- `useDeletedRecords(tableId)` - List deleted records
- `useRestoreRecord()` - Restore deleted record
- `useDuplicateRecord()` - Duplicate record mutation

### View Hooks
- `useCustomViews(tableId)` - List views
- `useCreateView()` - Create view mutation
- `useUpdateView()` - Update view mutation
- `useDeleteView()` - Delete view mutation

### Import/Export Hooks
- `useExportRecords()` - Export records (CSV/JSON download)
- `useImportRecords()` - Import records from CSV

### File Upload Hooks
- `useGetUploadUrl()` - Get GCS signed URL for upload

### Search Hooks
- `useSearchRecords(tableId, query, options)` - Full-text search with debounce

### Activity Hooks
- `useTableActivity(tableId, options)` - Get activity history

### Computed Record Hooks
- `useComputedRecord(tableId, recordId)` - Get record with formula evaluation

## Frontend Component Usage

### ImportModal

The ImportModal provides a multi-step wizard for importing CSV data:

```tsx
import { ImportModal } from './components/ImportModal'

function TableView() {
  const [showImportModal, setShowImportModal] = useState(false)
  const { data: table } = useCustomTable(slug)

  return (
    <>
      <Button onClick={() => setShowImportModal(true)}>
        <Upload className="mr-2 h-4 w-4" />
        Import CSV
      </Button>

      {showImportModal && (
        <ImportModal
          tableId={table.id}
          fields={table.fields}
          open={showImportModal}
          onClose={() => setShowImportModal(false)}
        />
      )}
    </>
  )
}
```

**Features:**
- Step 1: Drag & drop or browse for CSV file
- Step 2: Auto-maps columns to fields, allows manual adjustment
- Step 3: Preview first 5 rows before import
- Step 4: Shows import results (imported, updated, skipped, errors)

### FileUploadField

For file-type fields, use the FileUploadField component:

```tsx
import { FileUploadField, type FileValue } from './components/FileUploadField'

function RecordForm() {
  const [attachment, setAttachment] = useState<FileValue | null>(null)

  return (
    <FileUploadField
      tableId={tableId}
      value={attachment}
      onChange={setAttachment}
      multiple={false}        // Single file
      maxSizeMB={50}          // 50MB limit
      accept="application/pdf,image/*"  // Optional: restrict types
    />
  )
}
```

**Features:**
- Drag & drop upload zone
- Direct upload to Google Cloud Storage via signed URLs
- Progress indicator during upload
- File type and size validation
- Support for single or multiple files
- File preview with download/remove buttons

### SearchBar

Enhanced search with dropdown results:

```tsx
import { SearchBar } from './components/SearchBar'

function TableView() {
  const [searchQuery, setSearchQuery] = useState('')

  return (
    <SearchBar
      tableId={table.id}
      fields={fields}
      onSearchChange={setSearchQuery}  // Updates local filter
      onSelect={(recordId) => {
        // Navigate to or open the selected record
        const record = records.find(r => r.id === recordId)
        if (record) setEditingRecord(record)
      }}
      placeholder="Search records..."
      className="w-80"
    />
  )
}
```

**Features:**
- Full-text search across all text fields
- Dropdown shows matching records with highlighted fields
- Keyboard navigation (↑/↓/Enter/Escape)
- Debounced API calls (300ms)
- Shows matched field badges
- Click or Enter to select record

### TrashView

View and restore deleted tables and records:

```tsx
import { TrashView } from './components/TrashView'

function TableView() {
  const [showTrashView, setShowTrashView] = useState(false)

  return (
    <>
      <Button onClick={() => setShowTrashView(true)}>
        <Trash2 className="mr-2 h-4 w-4" />
        Trash
      </Button>

      <TrashView
        open={showTrashView}
        onOpenChange={setShowTrashView}
        tableId={table.id}       // Optional: show records for specific table
        tableName={table.name}   // Optional: display name
      />
    </>
  )
}
```

**Features:**
- View deleted tables with restore option
- View deleted records per table
- Confirmation dialog before restore
- Shows deletion timestamp
- Handles restore conflicts gracefully

### FilterBuilder

Advanced multi-condition filtering UI:

```tsx
import { FilterBuilder, type FilterCondition } from './components/FilterBuilder'

function TableView() {
  const [filters, setFilters] = useState<FilterCondition[]>([])

  // Apply filters to records (client-side)
  const filteredRecords = useMemo(() => {
    return records.filter((record) => {
      // Filter logic applied here
    })
  }, [records, filters])

  return (
    <FilterBuilder
      fields={table.fields}
      filters={filters}
      onChange={setFilters}
    />
  )
}
```

**Features:**
- Add multiple filter conditions (AND logic)
- Field-type-aware operators:
  - Text: equals, contains, starts/ends with, is empty
  - Number: equals, greater/less than, comparisons
  - Date: is, before, after, is empty
  - Select: is, is not, is empty
  - Checkbox: is checked, is not checked
- Badge showing active filter count
- Clear all filters option
- Value input adapts to field type (text, number, date picker, select dropdown)

### FormulaEditor

Interactive formula field editor with help:

```tsx
import { FormulaEditor } from './components/FormulaEditor'

function AddFieldModal() {
  const [formula, setFormula] = useState('')

  return (
    <FormulaEditor
      value={formula}
      onChange={setFormula}
      availableFields={existingFields}
      error={formulaError}
    />
  )
}
```

**Features:**
- Syntax-highlighted formula input
- Click-to-insert available fields
- Function reference with examples
- Operator documentation
- Live field reference validation
- Shows which fields are used in formula

### ActivityLog

Activity history sidebar for audit trail:

```tsx
import { ActivityLog } from './components/ActivityLog'

function TableView() {
  return (
    <ActivityLog
      tableId={table.id}
      tableName={table.name}
    />
  )
}
```

**Features:**
- Slide-out sidebar (Sheet component)
- Groups activities by date
- Color-coded action badges (create, update, delete, etc.)
- User attribution
- Details preview for each action
- Relative timestamps

## Usage Examples

### Creating a Project Tracker

1. Create table "Projects"
2. Add fields:
   - Name (text, required)
   - Status (select: To Do, In Progress, Done)
   - Due Date (date)
   - Assignee (user)
   - Priority (select: Low, Medium, High)
   - Description (long_text)
3. Create Kanban view grouped by Status
4. Create Calendar view using Due Date

### Creating an Inventory System

1. Create table "Products"
2. Add fields:
   - SKU (text, required)
   - Name (text, required)
   - Price (currency)
   - Quantity (number)
   - Category (select)
   - Image URL (url)
3. Create Table view for data entry
4. Create Gallery view with product images

### Creating a Support Ticket System

1. Create table "Support Tickets"
2. Add fields:
   - Title (text, required)
   - Description (long_text)
   - Status (select: Open, In Progress, Resolved, Closed)
   - Priority (select: Low, Medium, High, Critical)
   - Assigned To (user)
   - Contact (contact)
   - Created Date (datetime)
3. Create Kanban view grouped by Status
4. Create Table view sorted by Priority

## Security

- All endpoints require authentication via JWT
- All queries are scoped by tenant ID (multi-tenant isolation)
- Soft delete preserves data integrity (`deletedAt` field)
- Field-level validation on record create/update
- Required field enforcement
- Type-specific validation (email format, URL format, etc.)

## Validation Rules

- **Required fields**: Cannot be null/empty if `isRequired: true`
- **Select fields**: Value must match one of the defined options
- **Multi-select fields**: All values must match defined options
- **Number fields**: Must be within `min`/`max` if defined
- **Email fields**: Must be valid email format
- **URL fields**: Must be valid URL format
- **Reference fields**: Must be valid UUID format

## Error Responses

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Name is required",
    "details": { ... }
  }
}
```

Common error codes:
- `VALIDATION_ERROR` - Invalid input data
- `NOT_FOUND` - Table/field/record not found
- `DUPLICATE_SLUG` - Table or field with this name already exists
- `CANNOT_DELETE_LAST_VIEW` - Must have at least one view

## Advanced Filtering

The `listRecords` endpoint supports advanced filtering via the `filters` query parameter. Pass a JSON-encoded array of filter conditions.

### Filter Operators

| Operator | Description | Applicable Types |
|----------|-------------|------------------|
| `equals` | Exact match | All |
| `not_equals` | Not equal | All |
| `contains` | Contains substring (case-insensitive) | text, long_text |
| `not_contains` | Does not contain | text, long_text |
| `starts_with` | Starts with | text |
| `ends_with` | Ends with | text |
| `is_empty` | Field is null or empty | All |
| `is_not_empty` | Field has value | All |
| `greater_than` | Greater than | number, currency, percent |
| `less_than` | Less than | number, currency, percent |
| `greater_or_equal` | Greater or equal | number, currency, percent |
| `less_or_equal` | Less or equal | number, currency, percent |
| `is_true` | Is true | checkbox |
| `is_false` | Is false | checkbox |
| `date_is` | Exact date match | date, datetime |
| `date_before` | Before date | date, datetime |
| `date_after` | After date | date, datetime |
| `in` | Value in array | select |
| `not_in` | Value not in array | select |
| `array_contains` | Array contains value | multi_select |

### Filter Examples

```bash
# Filter by status equals "in_progress"
GET /data/tables/:id/records?filters=[{"field":"status","operator":"equals","value":"in_progress"}]

# Multiple filters (AND)
GET /data/tables/:id/records?filters=[
  {"field":"status","operator":"equals","value":"in_progress"},
  {"field":"priority","operator":"in","value":["high","urgent"]}
]

# Numeric comparison
GET /data/tables/:id/records?filters=[{"field":"price","operator":"greater_than","value":100}]

# Date filtering
GET /data/tables/:id/records?filters=[{"field":"due_date","operator":"date_before","value":"2024-03-01"}]

# Text search
GET /data/tables/:id/records?filters=[{"field":"name","operator":"contains","value":"project"}]
```

## Unique Field Validation

Fields can be marked as `isUnique: true` to enforce uniqueness across all records in a table. When creating or updating a record:
- The system checks if any other record has the same value for the unique field
- Duplicate values result in a `409 Conflict` error

```bash
# Create field with unique constraint
POST /data/tables/:tableId/fields
{
  "name": "SKU",
  "type": "text",
  "isRequired": true,
  "isUnique": true
}
```

## Performance Optimizations

### Database Indexes

The following indexes are added for optimal query performance:

```sql
-- CustomRecord indexes
CREATE INDEX ON custom_records(table_id);
CREATE INDEX ON custom_records(tenant_id);
CREATE INDEX ON custom_records(table_id, created_at);
CREATE INDEX ON custom_records(table_id, deleted_at);   -- Soft-delete filtering
CREATE INDEX ON custom_records(tenant_id, deleted_at);  -- Tenant queries

-- CustomTable indexes
CREATE INDEX ON custom_tables(tenant_id);
CREATE INDEX ON custom_tables(tenant_id, deleted_at);
```

### Batch Operations

Bulk operations use efficient SQL queries instead of N+1 patterns:
- Field updates with slug changes update all record data in a single SQL statement
- Field deletion removes field data from all records in one query
- Bulk record updates use JSONB merge operations

## Soft Delete & Restore

Tables and records support soft delete with the ability to restore.

### List Deleted Items

```bash
# List deleted tables
GET /data/tables/deleted

# List deleted records for a table
GET /data/tables/:tableId/records/deleted
```

### Restore Items

```bash
# Restore a deleted table (also restores all its records)
POST /data/tables/:tableId/restore

# Restore a deleted record
POST /data/tables/:tableId/records/:recordId/restore
```

### Restore Validation

When restoring:
- **Tables**: Checks if the slug conflicts with an existing active table
- **Records**: Validates unique field constraints against existing records

If conflicts exist, the restore will fail with a `409 Conflict` error.

## Default Field Values

Fields can have a `defaultValue` that is automatically applied when creating new records.

### Setting Default Values

```bash
# Create field with default value
POST /data/tables/:tableId/fields
{
  "name": "Status",
  "type": "select",
  "defaultValue": "open",
  "config": { "options": [...] }
}

# Update existing field to add default
PATCH /data/tables/:tableId/fields/:fieldId
{
  "defaultValue": "new_default"
}

# Clear default value
PATCH /data/tables/:tableId/fields/:fieldId
{
  "defaultValue": null
}
```

### Default Value Behavior

- Applied when creating records if the field is not provided in the request
- Applied before validation (can satisfy `isRequired` constraint)
- Works with bulk create operations
- Type-specific: strings for text, numbers for number/currency, booleans for checkbox, etc.

## RBAC (Role-Based Access Control)

All Data Builder routes require authentication and use the `data` resource for permissions:

| Permission | Actions |
|------------|---------|
| `data:read` | List tables, view records, export |
| `data:create` | Create tables, create records |
| `data:update` | Update tables, manage fields, update records, restore |
| `data:delete` | Delete tables, delete records |

By default, all standard roles (Owner, Admin, Manager, User) have full access to data operations.

## CSV Import

Import records from CSV files with automatic column mapping and type conversion.

### Endpoint

```bash
POST /data/tables/:tableId/import
Content-Type: application/json

{
  "csvContent": "name,email,status\nJohn Doe,john@example.com,active\nJane Smith,jane@example.com,pending",
  "skipFirstRow": true,
  "updateExisting": false,
  "uniqueFieldSlug": "email"
}
```

### Request Body

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `csvContent` | string | Yes | Raw CSV content |
| `columnMapping` | object | No | Map CSV columns to field slugs (auto-maps if not provided) |
| `skipFirstRow` | boolean | No | Skip header row (default: true) |
| `updateExisting` | boolean | No | Update records if unique field matches (default: false) |
| `uniqueFieldSlug` | string | No | Field to match for upsert operations |

### Response

```json
{
  "success": 95,
  "updated": 5,
  "failed": 2,
  "errors": [
    { "row": 12, "error": "Invalid email format" },
    { "row": 45, "error": "Required field 'name' is missing" }
  ]
}
```

### Features

- **Auto-mapping**: Automatically maps CSV columns to fields by name or slug
- **Type conversion**: Converts CSV strings to appropriate types:
  - Numbers: Strips formatting ($, %, commas)
  - Dates: Parses various date formats to ISO
  - Checkboxes: Recognizes "true", "yes", "1", "x", "y"
  - Multi-select: Splits on comma or semicolon
- **Upsert support**: Update existing records by unique field
- **Default values**: Applies field defaults for missing columns
- **Error handling**: Continues on error, reports failed rows

## Formula Fields

Create calculated fields that automatically compute values from other fields.

### Creating a Formula Field

```bash
POST /data/tables/:tableId/fields
Content-Type: application/json

{
  "name": "Total Price",
  "type": "formula",
  "config": {
    "formula": "{quantity} * {unit_price}"
  }
}
```

### Syntax

Reference other fields using `{field_slug}` or `{{field_slug}}`.

### Supported Functions

| Category | Function | Description | Example |
|----------|----------|-------------|---------|
| Math | `sum` | Sum values | `sum({a}, {b}, {c})` |
| Math | `abs` | Absolute value | `abs({balance})` |
| Math | `round` | Round to decimal places | `round({price}, 2)` |
| Math | `floor` | Round down | `floor({price})` |
| Math | `ceil` | Round up | `ceil({price})` |
| Math | `min` | Minimum value | `min({a}, {b})` |
| Math | `max` | Maximum value | `max({a}, {b})` |
| Math | `sqrt` | Square root | `sqrt({area})` |
| Math | `pow` | Power/exponent | `pow({base}, 2)` |
| Math | `log` | Natural logarithm | `log({value})` |
| Math | `mod` | Modulo | `mod({value}, 10)` |
| Stats | `mean` | Average | `mean({a}, {b}, {c})` |
| Stats | `median` | Median | `median({a}, {b}, {c})` |

### Operators

| Operator | Description | Example |
|----------|-------------|---------|
| `+` | Addition | `{price} + {tax}` |
| `-` | Subtraction | `{total} - {discount}` |
| `*` | Multiplication | `{qty} * {unit_price}` |
| `/` | Division | `{total} / {count}` |
| `%` | Modulo | `{value} % 10` |
| `^` | Power | `{base} ^ 2` |
| `==` | Equal | `{a} == {b}` |
| `!=` | Not equal | `{a} != {b}` |
| `<`, `>`, `<=`, `>=` | Comparisons | `{a} < {b}` |
| `and`, `or`, `not` | Logical | `{a} > 0 and {b} > 0` |
| `? :` | Conditional | `{qty} > 10 ? {price} * 0.9 : {price}` |

### Examples

```javascript
// Total with tax
{price} * (1 + {tax_rate} / 100)

// Profit margin percentage
({revenue} - {cost}) / {revenue} * 100

// Tiered commission
{sales} > 10000 ? {sales} * 0.1 : {sales} * 0.05

// Days until due (returns number)
({due_date} - now()) / 86400000
```

### Getting Computed Values

```bash
# Get record with computed formula values
GET /data/tables/:tableId/records/:recordId/computed

# Response includes data with formulas evaluated
{
  "record": {
    "id": "...",
    "data": {
      "quantity": 5,
      "unit_price": 100,
      "total_price": 500  // Computed from formula
    }
  }
}
```

## File Uploads

Upload files to records using Google Cloud Storage with signed URLs.

### Getting an Upload URL

```bash
POST /data/tables/:tableId/upload-url
Content-Type: application/json

{
  "filename": "document.pdf",
  "contentType": "application/pdf"
}
```

### Response

```json
{
  "uploadUrl": "https://storage.googleapis.com/bucket/data-builder/.../uuid.pdf?...",
  "key": "data-builder/tenant-id/table-id/2024-01-01/uuid.pdf",
  "expiresIn": 900,
  "expiresAt": "2024-01-15T12:15:00Z"
}
```

### Upload Flow

1. Request signed URL from API
2. Upload file directly to GCS using PUT request:
   ```javascript
   await fetch(uploadUrl, {
     method: 'PUT',
     body: file,
     headers: { 'Content-Type': contentType }
   });
   ```
3. Save the `key` in the record's file field
4. Use `getFileUrl` to retrieve signed download URL when needed

### Allowed File Types

| Category | Types |
|----------|-------|
| Images | JPEG, PNG, GIF, WebP, SVG |
| Documents | PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX |
| Text | TXT, CSV, Markdown, JSON |
| Archives | ZIP, RAR, 7z |

### Configuration

Environment variables:
```bash
# Required
GCP_PROJECT_ID=your-project-id
GCS_BUCKET=zorah-uploads

# Authentication (one of):
GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json
# Or use default credentials (recommended for Cloud Run)

# Optional
MAX_FILE_SIZE=52428800  # 50MB default
STORAGE_URL_EXPIRY=3600  # 1 hour default for download URLs
```

### Cloud Run Integration

When running on Cloud Run, the service account automatically has access to GCS.
Ensure the service account has the `Storage Object Admin` role on the bucket:

```bash
gcloud storage buckets add-iam-policy-binding gs://zorah-uploads \
  --member="serviceAccount:YOUR-SA@PROJECT.iam.gserviceaccount.com" \
  --role="roles/storage.objectAdmin"
```

## Full-Text Search

Search across all text fields in a table.

### Endpoint

```bash
GET /data/tables/:tableId/search?query=project&limit=20
```

### Query Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `query` | string | required | Search term |
| `limit` | number | 20 | Maximum results (1-100) |

### Response

```json
{
  "records": [
    {
      "id": "...",
      "data": {
        "name": "Project Alpha",
        "description": "This is a project..."
      }
    }
  ],
  "total": 5
}
```

### Search Behavior

- Searches all text-compatible fields: `text`, `long_text`, `email`, `url`, `phone`
- Case-insensitive matching
- Searches for substring anywhere in field value
- Results ordered by most recently updated

## Activity Logging

All Data Builder operations are automatically logged for audit purposes.

### Logged Operations

| Operation | Entity | Details Logged |
|-----------|--------|----------------|
| `create` | table, field, record, view | Entity name/ID |
| `update` | table, field, record, view | Changed fields |
| `delete` | table, field, record, view | Entity ID |
| `restore` | table, record | Entity ID |
| `import` | record | Success/failure counts |
| `bulk_create` | record | Record count |
| `bulk_update` | record | Record IDs, changed data |
| `bulk_delete` | record | Record IDs |

### Getting Activity History

```bash
GET /data/tables/:tableId/activity
```

### Response

```json
{
  "activities": [
    {
      "id": "activity-uuid",
      "action": "import",
      "details": {
        "module": "data-builder",
        "entityType": "record",
        "tableName": "Products",
        "success": 95,
        "updated": 5,
        "failed": 2,
        "timestamp": "2024-01-01T12:00:00Z"
      },
      "createdBy": {
        "id": "user-uuid",
        "firstName": "John",
        "lastName": "Doe",
        "email": "john@example.com"
      },
      "createdAt": "2024-01-01T12:00:00Z"
    }
  ]
}
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `GCP_PROJECT_ID` | - | Google Cloud project ID |
| `GCS_BUCKET` | zorah-uploads | Google Cloud Storage bucket name |
| `GOOGLE_APPLICATION_CREDENTIALS` | - | Path to service account JSON (optional on Cloud Run) |
| `MAX_FILE_SIZE` | 52428800 | Max file size in bytes (50MB) |
| `STORAGE_URL_EXPIRY` | 3600 | Signed URL expiry in seconds |

## Feature Parity Status

### Backend Endpoints: 32 (100% complete)

| Category | Endpoints | Status |
|----------|-----------|--------|
| Tables | 7 (CRUD, deleted, restore) | ✅ Complete |
| Fields | 5 (CRUD, reorder) | ✅ Complete |
| Records | 11 (CRUD, bulk ops, deleted, restore) | ✅ Complete |
| Views | 4 (CRUD) | ✅ Complete |
| Export | 1 (CSV/JSON) | ✅ Complete |
| Import | 1 (CSV) | ✅ Complete |
| Upload | 1 (signed URL) | ✅ Complete |
| Search | 1 (full-text) | ✅ Complete |
| Computed | 1 (formula eval) | ✅ Complete |
| Activity | 1 (audit log) | ✅ Complete |

### Frontend Hooks: 32 (100% complete)

| Category | Hooks | Status |
|----------|-------|--------|
| Tables | 7 hooks | ✅ Complete |
| Fields | 5 hooks | ✅ Complete |
| Records | 11 hooks | ✅ Complete |
| Views | 4 hooks | ✅ Complete |
| Export | 1 hook | ✅ Complete |
| Import | 1 hook | ✅ Complete |
| Upload | 1 hook | ✅ Complete |
| Search | 1 hook | ✅ Complete |
| Activity | 1 hook | ✅ Complete |

### Frontend UI Components: 100% Complete

| Component | Status | Notes |
|-----------|--------|-------|
| Table listing | ✅ Complete | Create, edit, delete tables |
| Table view | ✅ Complete | View switching, inline edit |
| Kanban view | ✅ Complete | Drag-and-drop cards |
| Calendar view | ✅ Complete | Month view with events |
| Gallery view | ✅ Complete | Card grid with images |
| Record modal | ✅ Complete | Create/edit records |
| Field modal | ✅ Complete | Add/edit fields with defaults, unique |
| Export | ✅ Complete | CSV/JSON download |
| Import modal | ✅ Complete | CSV import wizard |
| Search bar | ✅ Complete | Full-text with dropdown |
| File upload | ✅ Complete | GCS integration |
| Trash/restore | ✅ Complete | TrashView component |
| Filter builder | ✅ Complete | Multi-condition filtering |
| Activity log | ✅ Complete | ActivityLog sidebar component |
| Formula editor | ✅ Complete | FormulaEditor with help |
| Default values | ✅ Complete | In AddFieldModal/FieldEditorModal |
| Unique fields | ✅ Complete | In AddFieldModal/FieldEditorModal |

## Changelog

| Date | Change |
|------|--------|
| 2024-12-30 | Initial documentation |
| 2024-12-30 | Added export functionality (CSV/JSON) |
| 2024-12-30 | Added Gallery view component |
| 2024-12-30 | Added advanced JSONB filtering with 20+ operators |
| 2024-12-30 | Added unique field validation (isUnique constraint) |
| 2024-12-30 | Fixed N+1 queries in updateField, deleteField, bulkUpdateRecords |
| 2024-12-30 | Added missing database indexes for soft-delete queries |
| 2024-12-30 | Migrated to custom error types (NotFoundError, ConflictError, ValidationError) |
| 2024-12-30 | Added RBAC with `requirePermission` middleware |
| 2024-12-30 | Added soft delete restore for tables and records |
| 2024-12-30 | Added default field values with automatic application on record creation |
| 2024-12-31 | Added CSV import with auto-mapping and type conversion |
| 2024-12-31 | Added formula fields with mathjs-based evaluation |
| 2024-12-31 | Added file uploads with Google Cloud Storage signed URLs |
| 2024-12-31 | Added full-text search across text fields |
| 2024-12-31 | Added activity logging for audit trail |
| 2024-12-31 | Fixed delete field handler in frontend |
| 2024-12-31 | Fixed duplicate record handler in frontend |
| 2024-12-31 | Added 12 new React Query hooks for full backend parity |
| 2024-12-31 | Added ImportModal component with column mapping wizard |
| 2024-12-31 | Added FileUploadField component for file type fields |
| 2024-12-31 | Added SearchBar component with dropdown results |
| 2024-12-31 | Created Alert and Progress UI components |
| 2024-12-31 | Added TrashView component for deleted tables/records |
| 2024-12-31 | Added FilterBuilder component for advanced filtering |
| 2024-12-31 | Created Tabs and Popover UI components |
| 2024-12-31 | Integrated client-side filtering with 15+ operators |
| 2024-12-31 | Added FormulaEditor component with function/operator help |
| 2024-12-31 | Added ActivityLog sidebar component for audit trail |
| 2024-12-31 | Updated AddFieldModal with default value and unique field options |
| 2024-12-31 | Updated FieldEditorModal with default value and unique field options |
| 2024-12-31 | Created Sheet, Collapsible, and Switch UI components |
| 2024-12-31 | **Feature complete: 100% frontend/backend parity achieved**
