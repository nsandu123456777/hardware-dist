# Phase 5: Smart Organization & Status - Context

**Gathered:** 2026-01-17
**Status:** Ready for research

<vision>
## How This Should Work

Smart folders and smart contact groups that auto-populate based on dynamic business rules - not just "contacts in group X" but rich filtering across the entire data model.

**The experience:**
- User creates a new smart folder and chooses from a **library of templates** OR builds custom rules
- NO pre-built folders auto-added - user explicitly selects what they want
- Templates are starting points: "Leads from Instagram", "Past Bookings", "Active Deals", "Repeat Customers", "Product: CRM Enterprise" (contacts who purchased/subscribed to specific product+tier)
- Power users can create fully custom smart folders with a filter builder - combining conditions like "contact has booking" AND "deal stage = negotiation" AND "channel = email"
- Same filter system powers Contact Groups - so you can have "Smart Groups" that auto-update based on activity, purchases, bookings, etc.
- Smart folders/groups update in real-time - when a contact books a meeting, they instantly appear in relevant smart folders

**Two modes:**
1. **Template library** - User browses and selects from useful templates, adds to their sidebar
2. **Custom rules** - Filter builder for power users who want complex conditions from scratch

**Unified system:**
One filter engine that can query either conversations (for smart folders) or contacts (for smart groups). Same rules, same UI, different target.

</vision>

<essential>
## What Must Be Nailed

- **Zero-config value** - The pre-built smart folders/groups are so useful that most users never need custom rules. They just work.
- **Powerful custom rules** - The filter builder is intuitive enough that anyone can create complex multi-condition rules without help
- **Speed and accuracy** - Smart folders update instantly when data changes. They always show the right conversations/contacts.

</essential>

<specifics>
## Specific Ideas

**Filter sources (what can be filtered on):**
- Contact data: groups, tags, lifecycle stage, lead score, company
- Activity data: has booking, attended meeting, received quote, has deal, purchased product
- Conversation data: channel type, status, assigned to, has tags, last message date
- Product/subscription data: purchased specific product, subscribed to tier (e.g., "CRM Enterprise clients")

**Important data model considerations:**
- **Multiple pipelines**: Workspaces can have multiple pipelines configured
- **Custom pipeline fields**: Each pipeline has customizable fields, won/lost optional fields, etc.
- Lifecycle stage filtering must be pipeline-aware - "what stage?" depends on "which pipeline?"

**Pre-built smart folders to suggest (based on data model):**
- "Has Active Deal" - conversations where contact has open deal
- "Booked This Week" - conversations where contact has upcoming booking
- "VIP Customers" - conversations where contact has high lead score or is in VIP group
- "Needs Follow-up" - conversations with no reply in X days
- "New Leads" - conversations from contacts created recently
- "By Channel" - email, WhatsApp, SMS (these already exist as filters)

**Pre-built smart contact groups:**
- "Active Customers" - contacts with recent purchases or deals
- "Engaged Leads" - contacts who opened emails, clicked links, booked meetings

**Feasibility concerns (complex templates to reconsider):**
- "At Risk" - What does this mean? Which pipelines is it relevant to? Requires:
  - Defining "risk" per pipeline type (sales vs support vs onboarding)
  - Configurable thresholds (what's "stale"? 7 days? 30 days?)
  - May need to be a custom rule users build, not a pre-built template
- Any template that depends on pipeline-specific semantics needs careful design

</specifics>

<notes>
## Additional Context

This expands the original Phase 5 scope significantly. Original scope was:
- Contact group folder inheritance (simpler: folder mirrors a contact group)
- Status clarity (keyboard shortcuts, bulk status change)

New scope adds:
- Unified filter engine for both folders and contact groups
- Rich filter conditions across entire data model
- Template library (user-selected, NOT auto-added)
- Custom filter builder UI

**Key design decisions:**
- Templates are a library users browse and add - nothing is auto-created
- Product-based templates must connect to pricing/subscription system (e.g., showing contacts who purchased "CRM Enterprise" tier)
- Pipeline-related filters must handle multiple pipelines with custom fields
- Status clarity work (keyboard shortcuts, bulk selection) is still part of this phase but secondary

**Scope consideration:** This might be large enough to split into multiple phases or sub-phases.

</notes>

---

*Phase: 05-smart-organization-status*
*Context gathered: 2026-01-17*
