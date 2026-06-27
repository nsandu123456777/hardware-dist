# Comprehensive Automotive Platform Implementation Plan

**Created:** 2026-01-23
**Status:** Awaiting User Clarification
**Estimated Scope:** 8-12 hours of autonomous work

---

## Executive Summary

This plan covers the complete implementation of the automotive dealership platform, including fixes for critical issues, completion of partial features, and development of new features. The plan is structured in waves to minimize risk and ensure the main CRM platform remains untouched.

---

## Pre-Implementation: Critical Questions

Before proceeding, I need clarification on the following items:

### Business Logic Questions

**1. Trade-In Workflow**
- Q1.1: When a trade-in is approved, should it automatically create a vehicle in inventory with status "TRADE_IN"?
- Q1.2: What's the approval hierarchy? Can branch managers approve any amount, or are there thresholds requiring corporate approval?
- Q1.3: Should trade-in valuations be linked to TransUnion/Lightstone APIs, or is manual entry sufficient for MVP?

**2. Finance Applications**
- Q2.1: Should finance applications be standalone or always linked to a deal?
- Q2.2: What finance types should be supported? (Balloon, GFV, Rent-to-Own, Standard HP, Cash)
- Q2.3: Should we track finance institution responses (approved/declined/pending)?

**3. Test Drive Booking**
- Q3.1: Should test drives be bookable for specific vehicles, or general appointments?
- Q3.2: Should customers be able to self-book via public URL (like current scheduler)?
- Q3.3: What's the default test drive duration? (30 min, 1 hour?)
- Q3.4: Should there be vehicle-specific availability (vehicle in stock, not sold)?

**4. Quotes & Invoices for Automotive**
- Q4.1: Should vehicle quotes include trade-in value as a line item deduction?
- Q4.2: Should quotes show balloon payment calculations?
- Q4.3: For invoices, should we track deposit payments separately from final settlement?
- Q4.4: Should there be a "deal jacket" document combining all paperwork?

**5. Dashboard & Reports**
- Q5.1: What KPIs are most important for corporate view?
  - Suggested: Sales velocity, Stock turn, Gross profit, Lead conversion, Aging inventory
- Q5.2: What KPIs for branch managers?
  - Suggested: Today's appointments, Pending trade-ins, Hot deals, Team performance
- Q5.3: What KPIs for sales reps?
  - Suggested: My deals, My commission, Today's tasks, Follow-up reminders
- Q5.4: Should reports be exportable to Excel/PDF?

**6. User Roles & Permissions**
- Q6.1: Current roles seem to be: Corporate Admin, Branch Manager, Sales Rep, F&I Manager. Are these correct?
- Q6.2: Should corporate users see all branches by default, or require explicit assignment?
- Q6.3: Can sales reps see each other's deals, or only their own?

### UI/UX Questions

**7. Navigation & Layout**
- Q7.1: Should automotive have a different sidebar structure than main CRM?
- Q7.2: What pages should be hidden for automotive? Current candidates:
  - Data Builder (/data)
  - Companies (/companies)
  - Products (/products)
  - Knowledge (/knowledge)
  - Sequences (/sequences)
  - Automations (/automations)
- Q7.3: Should we add new automotive sections like "Service" or "Parts" placeholders?

**8. Vehicle Cards & Lists**
- Q8.1: What info should appear on vehicle cards in list view?
  - Suggested: Image, Year/Make/Model, Price, Status, Branch, Days in stock
- Q8.2: Should there be a "showroom" view for customer-facing displays?

**9. Deal Pipeline**
- Q9.1: What stages should the automotive pipeline have?
  - Suggested: Lead → Test Drive → Negotiation → F&I → Pending Delivery → Delivered → Lost
- Q9.2: Should won deals auto-update vehicle status to SOLD?

### Technical Questions

**10. Data & Testing**
- Q10.1: How many test branches should I create? (Suggested: 5-8 to mirror Group1's structure)
- Q10.2: How many test vehicles per branch? (Suggested: 20-50)
- Q10.3: How many test deals with various statuses? (Suggested: 100+ with backdated history)
- Q10.4: Should test data include realistic SA vehicle makes/models? (Toyota, VW, Ford, BMW, etc.)

**11. Integrations**
- Q11.1: Should Payfast be available for deposit payments on vehicle deals?
- Q11.2: Any SMS/WhatsApp templates needed for automotive communications?

---

## Implementation Waves

### Wave 1: Critical Fixes & Isolation (Est. 1-2 hours)

**1.1 Fix Trade-In Status Enum Mismatch**
- Backend expects: PENDING_VALUATION, VALUED, etc.
- Frontend uses: pending_valuation, valued, etc.
- Fix: Align frontend to backend's SCREAMING_CASE

**1.2 Add CRMOnlyRouteGuard**
- Create `/src/components/guards/CRMOnlyRouteGuard.tsx`
- Apply to /companies and /products routes
- Redirect automotive users to 404 or dashboard

**1.3 Fix Branch Staff Single-Branch Enforcement**
- Add unique constraint or validation in service
- Ensure staff can only belong to one branch

**1.4 Hide Pages for Automotive**
- Update Sidebar.tsx to hide: Data Builder, Companies, Products, Knowledge, Sequences, Automations
- Add feature flag check for each hidden section

**1.5 F&I Feature Flag Consistency**
- Standardize featureFlag check across all F&I routes and UI

### Wave 2: Complete Partial Features (Est. 2-3 hours)

**2.1 Finance Application Frontend**
- Complete FinanceApplicationForm.tsx
- Add finance section to DealDetail
- Add finance status tracking UI
- Create finance application list view

**2.2 Trade-In Settlement Flow**
- Expose settlement endpoints in routes
- Create settlement UI in TradeInDetail
- Link settled trade-ins to vehicles (if approved)

**2.3 Branch Staff Management**
- Complete staff assignment UI
- Add role selection (Manager, Sales Rep, F&I)
- Show staff performance metrics

**2.4 Vehicle-Deal Linking**
- Ensure vehicles link properly to deals
- Update vehicle status when deal closes
- Show vehicle history (previous deals)

### Wave 3: Test Drive Booking (Est. 2 hours)

**3.1 Backend: Test Drive Module**
- Create TestDrive model (or extend Booking)
- Add vehicleId, branchId, salesRepId fields
- Create endpoints: create, list, update, cancel

**3.2 Frontend: Test Drive Scheduler**
- Create branch-specific booking calendar
- Show available time slots per sales rep
- Link to specific vehicles
- Send confirmation emails/SMS

**3.3 Public Booking Page**
- Create /test-drive/:branchSlug/:vehicleId route
- Allow customers to self-book
- Capture customer contact info

### Wave 4: Automotive Quotes & Invoices (Est. 2 hours)

**4.1 Automotive Quote Enhancements**
- Add vehicle selector to quote builder
- Add trade-in value deduction line
- Add finance calculation preview
- Create automotive quote template

**4.2 Automotive Invoice Enhancements**
- Add deposit tracking
- Add balance due calculation
- Add vehicle registration fee line items
- Create automotive invoice template

**4.3 Quote-to-Deal Flow**
- Accept quote → create/update deal
- Link quote to deal for history
- Show quote history on deal detail

### Wave 5: Automotive Dashboard (Est. 2 hours)

**5.1 Corporate Dashboard**
- Total sales (monthly, quarterly, YTD)
- Sales by branch comparison
- Inventory health (aging, turn rate)
- Top performers
- Pipeline value

**5.2 Branch Manager Dashboard**
- Today's appointments
- Pending trade-in approvals
- Hot deals (close this week)
- Team activity
- Branch targets vs actual

**5.3 Sales Rep Dashboard**
- My deals pipeline
- Today's follow-ups
- Commission tracker
- Recent activities
- Personal targets

### Wave 6: Reports Module (Est. 2-3 hours)

**6.1 Sales Reports**
- Units sold by period
- Revenue by period
- Gross profit analysis
- Sales by make/model
- Lead source analysis

**6.2 Inventory Reports**
- Stock aging report
- Stock value by branch
- Days to sale analysis
- Trade-in conversion rate

**6.3 Employee Performance**
- Sales per rep
- Closing rate
- Average deal value
- Commission earned
- Activity volume

**6.4 Branch Comparison**
- Side-by-side branch metrics
- Target vs actual
- Trend analysis

### Wave 7: Test Data Seeding (Est. 1 hour)

**7.1 Branch Data**
- Create 6 branches (mirrors Group1 locations)
- Each with manager and 3-5 sales reps

**7.2 Vehicle Inventory**
- 30-50 vehicles per branch
- Mix of makes/models (SA popular brands)
- Various statuses and price ranges
- Backdated stock dates

**7.3 Historical Deals**
- 100+ deals across all branches
- Mix of won, lost, in progress
- Backdated over 6 months
- Linked to contacts, vehicles, trade-ins

**7.4 Trade-Ins**
- 50+ trade-ins
- Various statuses
- Linked to deals where applicable

**7.5 Finance Applications**
- 30+ applications
- Various statuses and types

---

## Risk Mitigation

### Main Platform Protection
1. All automotive code in `/src/modules/automotive/` (backend)
2. All automotive components in `/src/components/{feature}/` with clear naming
3. Feature flags gate all automotive routes
4. No modifications to core CRM tables (Contact, Deal schema stays same)
5. Automotive endpoints under `/api/automotive/*` prefix

### Rollback Strategy
1. Each wave committed separately with descriptive message
2. Feature flags allow instant disable without code change
3. No destructive migrations

### Testing Approach
1. Create `test-automotive` tenant with automotive enabled
2. Create `test-crm` tenant with automotive disabled
3. Verify isolation after each wave

---

## File Structure (New/Modified)

```
frontend/src/
├── components/
│   ├── guards/
│   │   └── CRMOnlyRouteGuard.tsx (NEW)
│   ├── automotive/
│   │   ├── dashboard/ (NEW)
│   │   │   ├── CorporateDashboard.tsx
│   │   │   ├── BranchManagerDashboard.tsx
│   │   │   └── SalesRepDashboard.tsx
│   │   ├── reports/ (NEW)
│   │   │   ├── SalesReport.tsx
│   │   │   ├── InventoryReport.tsx
│   │   │   └── PerformanceReport.tsx
│   │   └── test-drives/ (NEW)
│   │       ├── TestDriveScheduler.tsx
│   │       └── TestDriveBookingForm.tsx
│   └── layout/
│       └── Sidebar.tsx (MODIFY - hide pages)
├── pages/
│   ├── AutomotiveDashboard.tsx (NEW)
│   ├── AutomotiveReports.tsx (NEW)
│   └── TestDrives.tsx (NEW)
└── hooks/
    └── api/
        ├── useTestDrives.ts (NEW)
        └── useAutomotiveReports.ts (NEW)

backend/src/modules/automotive/
├── test-drive/ (NEW)
│   ├── test-drive.controller.ts
│   ├── test-drive.routes.ts
│   ├── test-drive.schema.ts
│   └── test-drive.service.ts
└── reports/ (NEW)
    ├── reports.controller.ts
    ├── reports.routes.ts
    └── reports.service.ts
```

---

## Success Criteria

1. ✅ All automotive routes protected, CRM routes protected
2. ✅ Corporate user can see all branches and aggregate data
3. ✅ Branch manager can manage their branch and staff
4. ✅ Sales rep can manage their deals and see their metrics
5. ✅ Test drives can be booked via public link
6. ✅ Quotes work with vehicles and trade-ins
7. ✅ Dashboard shows role-appropriate KPIs
8. ✅ Reports exportable with date filtering
9. ✅ 100+ realistic test deals with history
10. ✅ Main CRM platform unchanged and functional

---

## Questions Summary (Quick Reference)

**Priority 1 (Blocking)**
- Q4.1: Trade-in value in quotes?
- Q5.1-5.3: Dashboard KPIs per role?
- Q7.2: Pages to hide?
- Q9.1: Deal pipeline stages?

**Priority 2 (Important)**
- Q1.1: Auto-create vehicle from trade-in?
- Q3.1-3.4: Test drive mechanics?
- Q6.1-6.3: Role permissions?

**Priority 3 (Nice to Have)**
- Q1.3: TransUnion/Lightstone integration?
- Q4.4: Deal jacket document?
- Q11.1-11.2: Payment/SMS integrations?

---

## Ready to Proceed

Once questions are clarified, I will execute waves 1-7 autonomously, committing after each wave with detailed messages. Estimated total time: 8-12 hours.

**Default Assumptions (if no response):**
- Standard South African automotive workflow
- Group1-style multi-branch structure
- Basic feature set without external integrations
- Role-based dashboards with common KPIs
- Test data based on SA market vehicles
