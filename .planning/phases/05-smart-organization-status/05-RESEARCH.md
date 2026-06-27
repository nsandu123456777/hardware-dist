# Phase 5: Smart Organization & Status - Research

**Researched:** 2026-01-17
**Domain:** Dynamic filter engine, query builders, smart folder systems
**Confidence:** HIGH

## Summary

Smart folders and dynamic contact groups require a **unified filter engine** that translates UI-built queries into backend database filters. The standard approach uses:

1. **React Query Builder** (frontend) - A UI component library for building complex filter conditions
2. **JSON filter storage** - Store filter criteria as JSON in the database (already present in schema as `filterCriteria`)
3. **Dynamic Prisma query builder** - Translate stored JSON filters into Prisma `where` clauses at runtime
4. **Computed queries over materialized views** - For flexibility, evaluate filters on-demand rather than pre-computing results

The ecosystem has mature, well-maintained libraries that eliminate the need to build custom query builders from scratch. The key architectural decision is choosing between **react-querybuilder** (lightweight, 110K weekly downloads) and **react-awesome-query-builder** (feature-rich, 19K weekly downloads). For this project's requirements—flexibility, TypeScript safety, and Prisma integration—**react-querybuilder is the standard choice**.

**Primary recommendation:** Use react-querybuilder with Prisma export format for smart folders/groups. Store filter definitions as JSON. Build dynamic Prisma where clauses using conditional spread operators. Avoid materialized views (adds complexity, staleness issues) in favor of indexed computed queries.

## Standard Stack

The established libraries/tools for dynamic filter systems:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| react-querybuilder | 8.14.x | Filter builder UI component | Industry standard (110K weekly downloads), Prisma export built-in, TypeScript-first, actively maintained (updated 4 days ago as of 2026-01-17) |
| Zod | 3.23.x | Filter schema validation | Already in stack, perfect for validating filter JSON structure before saving/executing |
| Prisma Client | 5.22.x | Dynamic query execution | Already in stack, type-safe dynamic where clause building |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @react-querybuilder/dnd | 8.x | Drag-and-drop reordering | For advanced UX allowing users to reorder filter rules |
| date-fns | 4.1.x | Date handling in filters | Already in stack, use for date range filters and relative dates |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| react-querybuilder | react-awesome-query-builder | RAQB has more features (proximity operators, functions, ternary mode) but heavier bundle, requires UI framework (Ant/MUI), overkill for CRM filtering needs |
| JSON storage | Materialized views | Materialized views = faster reads but staleness problems, storage overhead, refresh complexity—not worth it for CRM scale |
| Dynamic queries | Raw SQL query building | Lose Prisma type safety, SQL injection risks, manual query construction—never hand-roll what Prisma provides |

**Installation:**
```bash
npm install react-querybuilder
# Optional: drag-and-drop support
npm install @react-querybuilder/dnd
```

## Architecture Patterns

### Recommended Project Structure
```
backend/src/
├── modules/
│   ├── filters/
│   │   ├── schemas/          # Zod schemas for filter validation
│   │   ├── builders/         # Prisma where clause builders
│   │   ├── validators/       # Filter validation logic
│   │   └── exporters/        # Export filters to different formats
│   ├── smart-folders/
│   │   ├── routes.ts
│   │   ├── handlers.ts
│   │   └── services/
│   │       ├── folder-filter.service.ts
│   │       └── template.service.ts
│   └── smart-groups/
│       ├── routes.ts
│       ├── handlers.ts
│       └── services/
│           ├── group-filter.service.ts
│           └── membership.service.ts

frontend/src/
├── components/
│   ├── filters/
│   │   ├── FilterBuilder.tsx      # Wrapper around QueryBuilder
│   │   ├── field-configs/         # Field definitions for different entities
│   │   │   ├── conversation-fields.ts
│   │   │   └── contact-fields.ts
│   │   └── CustomValueEditor.tsx  # Custom input components
│   └── smart-folders/
│       ├── TemplateLibrary.tsx
│       └── SmartFolderDialog.tsx
```

### Pattern 1: Filter Definition Storage (JSON Schema)
**What:** Store filter criteria as JSON in database, validate with Zod
**When to use:** All smart folders and smart contact groups
**Example:**
```typescript
// Database schema (already exists in ContactGroup.filterCriteria)
filterCriteria Json? @map("filter_criteria")

// Zod validation schema
import { z } from 'zod';

const FilterRuleSchema = z.object({
  field: z.string(),
  operator: z.string(),
  value: z.any(),
  valueSource: z.enum(['value', 'field']).optional(),
});

const FilterGroupSchema: z.ZodType<any> = z.lazy(() => z.object({
  combinator: z.enum(['and', 'or']),
  rules: z.array(z.union([FilterRuleSchema, FilterGroupSchema])),
  not: z.boolean().optional(),
}));

export const SmartFolderFilterSchema = z.object({
  id: z.string(),
  rules: z.array(z.union([FilterRuleSchema, FilterGroupSchema])),
  combinator: z.enum(['and', 'or']),
  not: z.boolean().optional(),
});

// Usage in API handler
const result = SmartFolderFilterSchema.safeParse(requestBody.filterCriteria);
if (!result.success) {
  throw new Error('Invalid filter structure');
}
```

### Pattern 2: Dynamic Prisma Where Clause Builder
**What:** Convert react-querybuilder JSON to Prisma where clauses using formatQuery + manual mapping
**When to use:** Executing smart folder/group queries
**Example:**
```typescript
// Source: https://react-querybuilder.js.org/docs/utils/export
import { formatQuery, RuleGroupType } from 'react-querybuilder';

// Frontend exports to 'prisma' format
const query: RuleGroupType = {
  combinator: 'and',
  rules: [
    { field: 'status', operator: '=', value: 'open' },
    { field: 'channel', operator: 'in', value: ['email', 'whatsapp'] },
    {
      combinator: 'or',
      rules: [
        { field: 'assignedTo', operator: 'null', value: null },
        { field: 'unreadCount', operator: '>', value: 0 }
      ]
    }
  ]
};

// Backend converts to Prisma where
const where = formatQuery(query, 'prisma');
// Result: {
//   AND: [
//     { status: 'open' },
//     { channel: { in: ['email', 'whatsapp'] } },
//     { OR: [
//       { assignedTo: null },
//       { unreadCount: { gt: 0 } }
//     ]}
//   ]
// }

const conversations = await prisma.conversation.findMany({ where });
```

**CRITICAL LIMITATION:** Prisma export format does NOT support field-to-field comparisons (valueSource: "field"). Must validate and reject these in frontend.

### Pattern 3: Field Configuration by Entity Type
**What:** Define available fields, operators, and value types per entity (conversations vs contacts)
**When to use:** Configuring QueryBuilder component for different smart folder/group types
**Example:**
```typescript
// Source: https://react-querybuilder.js.org/docs/components/querybuilder
import { Field } from 'react-querybuilder';

// Conversation fields for smart folders
export const conversationFields: Field[] = [
  {
    name: 'status',
    label: 'Status',
    operators: [
      { name: '=', label: 'is' },
      { name: '!=', label: 'is not' },
    ],
    valueEditorType: 'select',
    values: [
      { name: 'open', label: 'Open' },
      { name: 'closed', label: 'Closed' },
      { name: 'archived', label: 'Archived' },
    ],
  },
  {
    name: 'channel',
    label: 'Channel',
    operators: [
      { name: '=', label: 'is' },
      { name: '!=', label: 'is not' },
      { name: 'in', label: 'is one of' },
    ],
    valueEditorType: 'multiselect',
    values: [
      { name: 'email', label: 'Email' },
      { name: 'whatsapp', label: 'WhatsApp' },
      { name: 'webchat', label: 'Web Chat' },
    ],
  },
  {
    name: 'lastMessageAt',
    label: 'Last message',
    operators: [
      { name: '>', label: 'after' },
      { name: '<', label: 'before' },
      { name: 'between', label: 'between' },
    ],
    inputType: 'date',
  },
  {
    name: 'unreadCount',
    label: 'Unread messages',
    operators: [
      { name: '=', label: 'equals' },
      { name: '>', label: 'greater than' },
      { name: '<', label: 'less than' },
    ],
    inputType: 'number',
  },
  // Relation filters
  {
    name: 'contact.groups.id',
    label: 'Contact group',
    operators: [
      { name: 'in', label: 'is in' },
      { name: 'notIn', label: 'is not in' },
    ],
    valueEditorType: 'multiselect',
    // Values populated from API
  },
];

// Contact fields for smart groups
export const contactFields: Field[] = [
  {
    name: 'lifecycleStage',
    label: 'Lifecycle stage',
    operators: [
      { name: '=', label: 'is' },
      { name: '!=', label: 'is not' },
    ],
    valueEditorType: 'select',
    // Values populated from pipeline stages
  },
  {
    name: 'leadScore',
    label: 'Lead score',
    operators: [
      { name: '>', label: 'greater than' },
      { name: '<', label: 'less than' },
      { name: 'between', label: 'between' },
    ],
    inputType: 'number',
  },
  {
    name: 'bookings.some',
    label: 'Has booking',
    operators: [{ name: 'exists', label: 'exists', arity: 'unary' }],
  },
  {
    name: 'deals.some.status',
    label: 'Deal status',
    operators: [
      { name: '=', label: 'is' },
      { name: 'in', label: 'is one of' },
    ],
    valueEditorType: 'multiselect',
  },
];
```

### Pattern 4: Template System Architecture
**What:** Pre-built filter templates that users can browse and activate
**When to use:** Providing common filter patterns without requiring users to build from scratch
**Example:**
```typescript
// Template definition
interface FilterTemplate {
  id: string;
  name: string;
  description: string;
  category: 'inbox' | 'contacts';
  icon: string;
  filterCriteria: RuleGroupType;
  requiresConfiguration?: {
    field: string;
    type: 'select' | 'multiselect' | 'number';
    label: string;
  }[];
}

// Example templates
export const SMART_FOLDER_TEMPLATES: FilterTemplate[] = [
  {
    id: 'unassigned-open',
    name: 'Unassigned & Open',
    description: 'Conversations that are open but not assigned to anyone',
    category: 'inbox',
    icon: 'inbox',
    filterCriteria: {
      combinator: 'and',
      rules: [
        { field: 'status', operator: '=', value: 'open' },
        { field: 'assignedTo', operator: 'null', value: null },
      ],
    },
  },
  {
    id: 'needs-response',
    name: 'Needs Response',
    description: 'Open conversations with unread messages from contacts',
    category: 'inbox',
    icon: 'alert-circle',
    filterCriteria: {
      combinator: 'and',
      rules: [
        { field: 'status', operator: '=', value: 'open' },
        { field: 'unreadCount', operator: '>', value: 0 },
        { field: 'lastMessageFrom', operator: '=', value: 'contact' },
      ],
    },
  },
  {
    id: 'from-contact-group',
    name: 'From Contact Group',
    description: 'Conversations from contacts in a specific group',
    category: 'inbox',
    icon: 'users',
    requiresConfiguration: [
      {
        field: 'contact.groups.id',
        type: 'select',
        label: 'Select contact group',
      },
    ],
    filterCriteria: {
      combinator: 'and',
      rules: [
        { field: 'contact.groups.id', operator: 'in', value: [] }, // User fills this
      ],
    },
  },
];

export const SMART_GROUP_TEMPLATES: FilterTemplate[] = [
  {
    id: 'active-customers',
    name: 'Active Customers',
    description: 'Contacts with active subscriptions',
    category: 'contacts',
    icon: 'check-circle',
    filterCriteria: {
      combinator: 'and',
      rules: [
        { field: 'subscriptions.some.status', operator: '=', value: 'active' },
      ],
    },
  },
  {
    id: 'high-value-leads',
    name: 'High-Value Leads',
    description: 'Leads with score above 80',
    category: 'contacts',
    icon: 'star',
    filterCriteria: {
      combinator: 'and',
      rules: [
        { field: 'lifecycleStage', operator: '=', value: 'lead' },
        { field: 'leadScore', operator: '>', value: 80 },
      ],
    },
  },
];
```

### Pattern 5: Relation Filter Mapping
**What:** Map UI-friendly filter paths to Prisma relation queries
**When to use:** Filtering by related entities (conversations by contact group, contacts by deal status)
**Example:**
```typescript
// Map query builder field names to Prisma where structure
function mapFilterToPrismaWhere(filter: RuleGroupType): Prisma.ConversationWhereInput {
  // Use formatQuery for simple fields
  const baseWhere = formatQuery(filter, 'prisma');

  // Post-process for complex relations
  function processWhere(where: any): any {
    if (!where) return where;

    // Handle relation filters
    if (where['contact.groups.id']) {
      return {
        ...where,
        contact: {
          groups: {
            some: {
              id: where['contact.groups.id'],
            },
          },
        },
        'contact.groups.id': undefined, // Remove flat field
      };
    }

    // Handle existence checks (has booking, has deal, etc.)
    if (where['bookings.some'] !== undefined) {
      return {
        ...where,
        contact: {
          bookings: {
            some: {},
          },
        },
        'bookings.some': undefined,
      };
    }

    // Recursively process nested conditions
    if (where.AND) {
      where.AND = where.AND.map(processWhere);
    }
    if (where.OR) {
      where.OR = where.OR.map(processWhere);
    }

    return where;
  }

  return processWhere(baseWhere);
}
```

### Anti-Patterns to Avoid

- **Don't use materialized views for smart folders** - Adds staleness, refresh complexity, storage overhead. Indexed queries are fast enough for CRM scale.
- **Don't build custom query builder UI** - react-querybuilder provides everything needed, building from scratch is 10x the work for no benefit.
- **Don't store SQL strings** - Store JSON filter definitions, generate SQL/Prisma queries at runtime for type safety and flexibility.
- **Don't allow field-to-field comparisons in Prisma export** - Prisma doesn't support it, will fail at runtime. Validate in frontend.
- **Don't start filter queries with OR** - Security issue: could leak data across tenant boundaries. Always wrap OR groups in AND with tenant check.
- **Don't over-index** - Every index slows writes. Index only fields commonly used in filters (status, channel, dates, foreign keys).

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Query builder UI | Custom filter form with nested conditions | react-querybuilder | Handles complex nested groups, drag-and-drop, validation, export to 15+ formats. Building from scratch = 2-3 weeks of edge cases (negation, operator arity, value type matching). |
| Filter JSON validation | Manual object inspection | Zod schema with recursive rules | Recursive filter groups are hard to validate manually. Zod handles it declaratively, provides type inference. |
| Date range operators | Manual date parsing | date-fns with react-querybuilder date input | date-fns handles timezones, relative dates ("last 7 days"), and localization. Already in stack. |
| Prisma where clause building | String concatenation or manual object building | formatQuery('prisma') + post-processing | formatQuery handles combinators, operators, type conversion. Only need custom mapping for complex relations. |
| Template parameterization | Custom placeholder replacement | Template objects with requiresConfiguration | Clear schema for templates needing user input, type-safe parameter substitution. |
| Security (tenant isolation) | Manual tenant checks in each filter | Middleware wrapper adding tenant filter | Centralizes tenant isolation, prevents accidental data leaks. Every query auto-scoped to tenant. |

**Key insight:** Filter engines have 10x more edge cases than they appear. Nested groups, operator arity (unary "is null" vs binary "equals"), type coercion (string "5" vs number 5), validation, and export formats create combinatorial complexity. react-querybuilder has solved this over 6+ years with 1,600 GitHub stars and 110K weekly downloads. Don't rebuild it.

## Common Pitfalls

### Pitfall 1: Performance Degradation with Deep Relation Filters
**What goes wrong:** Filtering conversations by "contact is in group X" creates N+1 queries or slow joins on large datasets
**Why it happens:** Naive Prisma query for nested relations doesn't use optimal join strategy
**How to avoid:**
- Create database indexes on foreign keys used in filters (contactId, assignedTo, etc.)
- Use Prisma's `select` to only fetch needed fields, reducing payload size
- For deeply nested filters (contact → company → industry), consider denormalizing commonly filtered fields
- Monitor query performance with `EXPLAIN ANALYZE` and optimize slow queries
**Warning signs:** Smart folder loads taking >500ms, database CPU spikes when opening folders

### Pitfall 2: Stale Filter Results After Data Changes
**What goes wrong:** User adds contact to group, smart folder based on that group doesn't update
**Why it happens:** Assuming filter results are cached or computed once
**How to avoid:**
- Smart folders/groups are **computed queries, not materialized** - they re-query on every load
- Use TanStack Query cache invalidation when actions affect filter criteria (e.g., invalidate smart folders on conversation status change)
- Don't implement "smart folder membership" table - defeats the purpose of dynamic filters
**Warning signs:** Users reporting "folder doesn't update" or asking for "refresh" button

### Pitfall 3: Allowing Unsafe Filter Operators
**What goes wrong:** User creates filter with field-to-field comparison, Prisma export fails at runtime
**Why it happens:** react-querybuilder supports field comparisons, Prisma doesn't
**How to avoid:**
- Validate filters on save to reject field comparisons: `if (rule.valueSource === 'field') throw error`
- Don't expose field comparison option in UI (omit from valueSource options)
- Add Zod schema validation: `valueSource: z.enum(['value']).optional()`
**Warning signs:** Runtime errors "Cannot export field comparison to Prisma" after user saves filter

### Pitfall 4: Tenant Data Leakage via OR Filters
**What goes wrong:** Filter like `OR: [{ tenantId: 'A' }, { status: 'open' }]` could return data from any tenant with open status
**Why it happens:** Starting filter with OR allows bypassing tenant isolation
**How to avoid:**
- **ALWAYS** wrap user filters in tenant check: `{ AND: [{ tenantId }, userFilter] }`
- Never trust client-sent filters directly - always apply server-side tenant scope
- Implement filter execution as: `prisma.conversation.findMany({ where: { tenantId, AND: [userFilterHere] } })`
**Warning signs:** Cross-tenant data appearing in smart folders (CRITICAL security issue)

### Pitfall 5: Poor UX from Too Many Filter Options
**What goes wrong:** Users overwhelmed by 30+ fields in query builder, don't know what to filter by
**Why it happens:** Exposing every database column as filterable field
**How to avoid:**
- Limit to 8-12 most common filter fields per entity
- Group fields by category (Contact Info, Activity, Status)
- Use template library for common patterns instead of forcing users to build from scratch
- Hide advanced fields behind "Show more fields" toggle
**Warning signs:** User feedback "too complicated" or low adoption of smart folders despite availability

### Pitfall 6: Date Filter Timezone Issues
**What goes wrong:** Filter for "last message today" shows yesterday's conversations
**Why it happens:** Mixing server UTC dates with client local timezone
**How to avoid:**
- Store all dates in database as UTC (Prisma default)
- Convert user input dates to UTC before filtering: `startOfDay(parseISO(dateStr), { timeZone: 'UTC' })`
- Use date-fns-tz for timezone-aware conversions (already in backend stack)
- Display dates in UI with user's timezone, filter with UTC
**Warning signs:** Date range filters returning unexpected results, "yesterday" showing today's data

### Pitfall 7: Over-Indexing Filter Fields
**What goes wrong:** Database slows down on writes after adding indexes for every filter field
**Why it happens:** Trying to optimize every possible filter combination
**How to avoid:**
- Index only fields commonly used in filters (status, dates, foreign keys)
- Use composite indexes for common filter pairs: `@@index([tenantId, status])`
- Monitor index usage with `pg_stat_user_indexes` and drop unused indexes
- Postgres rule: 5-6 indexes per table is reasonable, 10+ starts degrading write performance
**Warning signs:** Slow INSERTs/UPDATEs, migration times increasing, disk usage growing

### Pitfall 8: Template Configuration Complexity
**What goes wrong:** Template requires configuration (select a group), but UI doesn't validate before saving
**Why it happens:** Not checking `requiresConfiguration` in template activation flow
**How to avoid:**
- Check if `template.requiresConfiguration` exists before allowing save
- Show configuration dialog: "This template needs: Select contact group"
- Validate configured values: group ID exists, user has access, etc.
- Save fully resolved filter (no placeholders) to database
**Warning signs:** Smart folders created from templates that return empty results or error on load

## Code Examples

Verified patterns from official sources:

### Basic QueryBuilder Component
```typescript
// Source: https://react-querybuilder.js.org/docs/intro
import { useState } from 'react';
import { QueryBuilder, RuleGroupType, formatQuery } from 'react-querybuilder';
import 'react-querybuilder/dist/query-builder.css';
import { conversationFields } from './field-configs/conversation-fields';

export function SmartFolderFilterBuilder() {
  const [query, setQuery] = useState<RuleGroupType>({
    combinator: 'and',
    rules: [],
  });

  const handleSave = async () => {
    // Validate before saving
    const prismaWhere = formatQuery(query, 'prisma');

    // Save to backend
    await fetch('/api/smart-folders', {
      method: 'POST',
      body: JSON.stringify({
        name: 'My Smart Folder',
        filterCriteria: query, // Store the RuleGroupType JSON
      }),
    });
  };

  return (
    <div>
      <QueryBuilder
        fields={conversationFields}
        query={query}
        onQueryChange={setQuery}
      />
      <button onClick={handleSave}>Save Smart Folder</button>
    </div>
  );
}
```

### Dynamic Prisma Where Clause from Stored Filter
```typescript
// Backend service: Execute smart folder filter
// Source: Prisma discussion patterns + react-querybuilder docs
import { formatQuery, RuleGroupType } from 'react-querybuilder';
import { Prisma } from '@prisma/client';

export class SmartFolderService {
  async getConversations(folderId: string, tenantId: string) {
    // Load folder with filter criteria
    const folder = await prisma.inboxFolder.findUnique({
      where: { id: folderId },
    });

    if (!folder || folder.type !== 'smart') {
      throw new Error('Not a smart folder');
    }

    // Convert stored JSON to Prisma where
    const userFilter = formatQuery(
      folder.filterCriteria as RuleGroupType,
      'prisma'
    ) as Prisma.ConversationWhereInput;

    // CRITICAL: Always wrap user filter in tenant scope
    const where: Prisma.ConversationWhereInput = {
      tenantId,
      AND: [userFilter],
    };

    // Execute query
    const conversations = await prisma.conversation.findMany({
      where,
      include: {
        contact: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
      orderBy: { lastMessageAt: 'desc' },
    });

    return conversations;
  }
}
```

### Validation with Zod
```typescript
// Source: Zod docs + query builder structure
import { z } from 'zod';

const OperatorSchema = z.enum([
  '=', '!=', '<', '>', '<=', '>=',
  'contains', 'beginsWith', 'endsWith',
  'null', 'notNull',
  'in', 'notIn',
  'between', 'notBetween',
]);

const FilterRuleSchema = z.object({
  field: z.string().min(1),
  operator: OperatorSchema,
  value: z.any(),
  valueSource: z.literal('value').optional(), // Explicitly disallow 'field'
});

const FilterGroupSchema: z.ZodType<any> = z.lazy(() =>
  z.object({
    combinator: z.enum(['and', 'or']),
    rules: z.array(z.union([FilterRuleSchema, FilterGroupSchema])),
    not: z.boolean().optional(),
  })
);

export const SmartFolderFilterSchema = z.object({
  combinator: z.enum(['and', 'or']),
  rules: z.array(z.union([FilterRuleSchema, FilterGroupSchema])),
  not: z.boolean().optional(),
});

// Usage in route handler
fastify.post('/smart-folders', async (request, reply) => {
  const result = SmartFolderFilterSchema.safeParse(
    request.body.filterCriteria
  );

  if (!result.success) {
    return reply.code(400).send({
      error: 'Invalid filter structure',
      details: result.error.format(),
    });
  }

  // Proceed with saving...
});
```

### Custom Operator Configuration
```typescript
// Source: https://react-querybuilder.js.org/docs/tips/managing-operators
import { Field, NameLabelPair } from 'react-querybuilder';

// Date field with custom operators
const dateOperators: NameLabelPair[] = [
  { name: '>', label: 'after' },
  { name: '<', label: 'before' },
  { name: 'between', label: 'between' },
  { name: 'relative', label: 'in the last', arity: 'unary' }, // Custom operator
];

export const conversationFields: Field[] = [
  {
    name: 'lastMessageAt',
    label: 'Last message',
    operators: dateOperators,
    inputType: 'date',
    defaultOperator: '>',
  },
  // Unary operator example (no value editor)
  {
    name: 'assignedTo',
    label: 'Assigned to',
    operators: [
      { name: '=', label: 'is' },
      { name: '!=', label: 'is not' },
      { name: 'null', label: 'is unassigned', arity: 'unary' },
      { name: 'notNull', label: 'is assigned', arity: 'unary' },
    ],
    valueEditorType: 'select',
  },
];
```

### Template with Configuration Dialog
```typescript
// Applying template that requires user configuration
export function TemplateLibrary() {
  const [selectedTemplate, setSelectedTemplate] = useState<FilterTemplate | null>(null);
  const [configValues, setConfigValues] = useState<Record<string, any>>({});

  const applyTemplate = async () => {
    if (!selectedTemplate) return;

    let filterCriteria = { ...selectedTemplate.filterCriteria };

    // If template requires configuration, substitute values
    if (selectedTemplate.requiresConfiguration) {
      // Validate all required config provided
      for (const config of selectedTemplate.requiresConfiguration) {
        if (!configValues[config.field]) {
          alert(`Please select ${config.label}`);
          return;
        }
      }

      // Substitute placeholders in filter
      filterCriteria = substituteTemplateValues(
        filterCriteria,
        configValues
      );
    }

    // Create smart folder with resolved filter
    await createSmartFolder({
      name: selectedTemplate.name,
      filterCriteria,
    });
  };

  return (
    <div>
      {/* Template list */}
      {SMART_FOLDER_TEMPLATES.map(template => (
        <TemplateCard
          key={template.id}
          template={template}
          onSelect={() => setSelectedTemplate(template)}
        />
      ))}

      {/* Configuration dialog */}
      {selectedTemplate?.requiresConfiguration && (
        <Dialog>
          <h3>Configure: {selectedTemplate.name}</h3>
          {selectedTemplate.requiresConfiguration.map(config => (
            <ConfigInput
              key={config.field}
              config={config}
              value={configValues[config.field]}
              onChange={val => setConfigValues(prev => ({
                ...prev,
                [config.field]: val,
              }))}
            />
          ))}
          <button onClick={applyTemplate}>Create Smart Folder</button>
        </Dialog>
      )}
    </div>
  );
}

function substituteTemplateValues(
  filter: RuleGroupType,
  values: Record<string, any>
): RuleGroupType {
  return {
    ...filter,
    rules: filter.rules.map(rule => {
      if ('field' in rule && values[rule.field] !== undefined) {
        return { ...rule, value: values[rule.field] };
      }
      if ('rules' in rule) {
        return substituteTemplateValues(rule, values);
      }
      return rule;
    }),
  };
}
```

## State of the Art (2026)

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| jQuery QueryBuilder (JavaScript) | react-querybuilder (TypeScript) | 2019+ | TypeScript-first design, better type inference, React hooks pattern, 15+ export formats including Prisma |
| Materialized views for smart folders | Indexed computed queries | 2022+ | Eliminated staleness issues, reduced storage overhead, simpler architecture. Modern databases (Postgres 14+) with proper indexes handle dynamic queries efficiently for CRM scale (<100K rows) |
| Custom filter JSON schema | react-querybuilder's RuleGroupType | 2020+ | Standardized format with ecosystem support (export to SQL, MongoDB, Prisma, etc.), eliminates need to build custom parsers |
| Server-side filter rendering | Client-side query builder | 2018+ | Better UX, instant validation, no round-trips for adding rules, progressive disclosure of operators per field type |
| SQL LIKE for text search | Full-text search (PostgreSQL tsvector) | 2021+ | For text-heavy filters (message content search), tsvector provides proper ranking and performance, but for metadata filtering (status, channel), standard indexes are sufficient |

**New tools/patterns to consider:**
- **Prisma-native export in react-querybuilder 8.x**: formatQuery('prisma') eliminates manual query translation (added ~2023, now standard)
- **Zod integration**: Use zod-prisma to generate Zod schemas from Prisma models, ensuring filter validation matches database schema
- **Composite indexes strategy**: Postgres 15+ improved index selection, making composite indexes on (tenantId, filterField) more effective for multi-tenant SaaS

**Deprecated/outdated:**
- **react-awesome-query-builder's monolithic builds**: Library moved to modular packages (@react-awesome-query-builder/ui, /antd, /mui) in v6+, but still heavier than react-querybuilder for simple CRM needs
- **Materialized views for user-facing filters**: Common in 2018-2020, now considered anti-pattern due to staleness/refresh complexity—only use for analytics dashboards, not operational CRM features
- **Hand-rolled query builders**: Libraries are mature enough (react-querybuilder at 8.14.0, 6+ years development) that custom building is waste of effort

## Open Questions

Things that couldn't be fully resolved:

1. **Real-time updates for smart folder counts**
   - What we know: TanStack Query cache invalidation can update folder counts when conversations change
   - What's unclear: Whether to poll for counts, use WebSocket updates, or compute on-demand (load-time only)
   - Recommendation: Start with on-demand (compute count when folder opened), add WebSocket updates in future phase if users request real-time counts

2. **Performance at scale (1M+ conversations)**
   - What we know: Indexed queries work well for <100K rows, start degrading >500K without optimization
   - What's unclear: Actual conversation volume for target customers
   - Recommendation: Design for 100K conversations per tenant initially. If specific customer needs more, consider partitioning by date or archived status

3. **"At Risk" smart group feasibility**
   - What we know: User wants "at risk customer" template, but definition varies by pipeline (SaaS churn vs services project delivery)
   - What's unclear: What constitutes "at risk" across different business models
   - Recommendation: Skip "at risk" template in initial release. Let users build custom groups, observe common patterns, create templates based on real usage

4. **Multi-pipeline lifecycle stage filtering**
   - What we know: Lifecycle stages are pipeline-specific, so "Lead" in pipeline A ≠ "Lead" in pipeline B
   - What's unclear: How to expose pipeline context in contact filters (current schema doesn't link contact to specific pipeline)
   - Recommendation: For Phase 5, filter by stage name only (assumes users use consistent naming). Phase 6+ can add pipeline-scoped lifecycle if needed

## Sources

### Primary (HIGH confidence)
- [React Query Builder - Official Docs](https://react-querybuilder.js.org/docs/intro)
- [React Query Builder - Export Formats](https://react-querybuilder.js.org/docs/utils/export)
- [React Query Builder - Validation](https://react-querybuilder.js.org/docs/utils/validation)
- [React Query Builder - Managing Operators](https://react-querybuilder.js.org/docs/tips/managing-operators)
- [Prisma - Filtering and Sorting](https://www.prisma.io/docs/orm/prisma-client/queries/filtering-and-sorting)
- [Zod - Official Documentation](https://zod.dev/)
- [PostgreSQL Index Best Practices](https://www.mydbops.com/blog/postgresql-indexing-best-practices-guide)

### Secondary (MEDIUM confidence)
- [How to do conditional where statements in Prisma](https://brockherion.dev/blog/posts/how-to-do-conditional-where-statements-in-prisma/) - Verified pattern for dynamic Prisma queries
- [Prisma Discussion #6801 - Advanced Dynamic Filtering](https://github.com/prisma/prisma/discussions/6801) - Community patterns
- [Filter UX Design Patterns - Pencil & Paper](https://www.pencilandpaper.io/articles/ux-pattern-analysis-enterprise-filtering) - UX best practices verified across multiple sources
- [SQL Materialized View vs View - DataCamp](https://www.datacamp.com/tutorial/sql-materialized-view) - Performance tradeoffs

### Tertiary (LOW confidence - for ecosystem awareness only)
- [react-querybuilder vs react-awesome-query-builder - npm-compare](https://npm-compare.com/@react-awesome-query-builder/ui,react-querybuilder) - Download stats (110K vs 19K weekly)
- [Filter UI Examples for SaaS - Eleken](https://www.eleken.co/blog-posts/filter-ux-and-ui-for-saas) - General UX patterns
- [Specification Pattern - DEV Community](https://dev.to/serhii_korol_ab7776c50dba/design-patterns-6-filtering-made-elegant-with-the-specification-pattern-2ee8) - Alternative pattern, not adopted

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - react-querybuilder is clear industry choice, Prisma/Zod already in use, formatQuery('prisma') documented and stable
- Architecture: HIGH - Patterns verified from official docs and Prisma discussions, JSON storage is proven approach (already in ContactGroup schema)
- Pitfalls: MEDIUM - Derived from community discussions and general DB/security best practices, not all tested in this specific stack
- Templates: HIGH - Implementation pattern is straightforward, structure based on standard JS/TS patterns

**Research date:** 2026-01-17
**Valid until:** 2026-02-17 (30 days - stable domain, libraries mature)
