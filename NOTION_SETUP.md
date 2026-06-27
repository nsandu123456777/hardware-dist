# Zorah CRM - Notion Workspace Setup Guide

This document contains everything you need to set up a comprehensive developer workspace in Notion for Zorah CRM.

---

## Quick Setup Instructions

### Step 1: Create These Pages (Top-Level)
Create these pages in your Notion sidebar:
1. 🏠 **Zorah CRM Hub** (main dashboard)
2. 📋 **Tasks** (database)
3. 🐛 **Bugs** (database)
4. 📚 **Documentation** (page with sub-pages)
5. 🗺️ **Roadmap** (database)
6. 🏃 **Sprints** (database)
7. 💡 **Ideas & Backlog** (database)
8. 📝 **Meeting Notes** (database)
9. 🔧 **Technical Specs** (page with sub-pages)
10. 📊 **Metrics & KPIs** (page)

### Step 2: Create Databases with These Properties

---

## 📋 TASKS DATABASE

### Properties to Create:

| Property Name | Type | Options/Config |
|---------------|------|----------------|
| Name | Title | - |
| Status | Select | `Backlog`, `To Do`, `In Progress`, `In Review`, `Done`, `Blocked` |
| Priority | Select | `🔴 Critical`, `🟠 High`, `🟡 Medium`, `🟢 Low` |
| Type | Select | `Feature`, `Bug Fix`, `Refactor`, `Docs`, `Test`, `Chore`, `Research` |
| Module | Multi-select | See Module List below |
| Assignee | Person | - |
| Sprint | Relation | → Sprints database |
| Due Date | Date | - |
| Estimate | Select | `XS (1h)`, `S (2-4h)`, `M (1d)`, `L (2-3d)`, `XL (1w)` |
| Branch | Text | Git branch name |
| PR Link | URL | Pull request link |
| Related Bug | Relation | → Bugs database |
| Dependencies | Relation | → Tasks (self) |
| Created | Created time | Auto |
| Last Edited | Last edited time | Auto |

### Module Options (Multi-select):
```
Frontend, Backend, Mobile, Database, API,
Contacts, Deals, Inbox, Vehicles, Trade-In,
Test Drives, Branches, Quotes, Invoices,
Activities, Sequences, Settings, Auth,
WebSocket, Notifications, Reports,
Marketing Hub, AI Services, Compliance
```

### Views to Create:
1. **📋 All Tasks** - Table view, group by Status
2. **🎯 My Tasks** - Table filtered by Assignee = Me
3. **🏃 Current Sprint** - Table filtered by Sprint = Current
4. **📊 Kanban** - Board view by Status
5. **📅 Calendar** - Calendar view by Due Date
6. **🔥 Priority View** - Table sorted by Priority

---

## 🐛 BUGS DATABASE

### Properties to Create:

| Property Name | Type | Options/Config |
|---------------|------|----------------|
| Name | Title | Bug title |
| Status | Select | `New`, `Triaged`, `In Progress`, `Fixed`, `Verified`, `Won't Fix`, `Duplicate` |
| Severity | Select | `🔴 Critical`, `🟠 High`, `🟡 Medium`, `🟢 Low` |
| Module | Multi-select | Same as Tasks |
| Environment | Multi-select | `Production`, `Staging`, `Development`, `Mobile` |
| Reported By | Person | - |
| Assigned To | Person | - |
| Steps to Reproduce | Text | - |
| Expected Behavior | Text | - |
| Actual Behavior | Text | - |
| Screenshots | Files | - |
| Browser/Device | Text | - |
| Related Task | Relation | → Tasks database |
| Fix Branch | Text | - |
| Fix PR | URL | - |
| Root Cause | Text | - |
| Created | Created time | Auto |

### Views to Create:
1. **🐛 All Bugs** - Table view
2. **🔥 Critical & High** - Filtered by Severity
3. **📊 By Module** - Board grouped by Module
4. **✅ Fixed This Week** - Filtered by Status & date

---

## 🗺️ ROADMAP DATABASE

### Properties to Create:

| Property Name | Type | Options/Config |
|---------------|------|----------------|
| Name | Title | Phase/Feature name |
| Status | Select | `Planned`, `In Progress`, `Completed`, `On Hold`, `Cancelled` |
| Quarter | Select | `Q1 2026`, `Q2 2026`, `Q3 2026`, `Q4 2026` |
| Category | Select | `Core CRM`, `Automotive`, `Infrastructure`, `Mobile`, `AI/ML`, `Integrations` |
| Priority | Select | `Must Have`, `Should Have`, `Nice to Have` |
| Owner | Person | - |
| Start Date | Date | - |
| Target Date | Date | - |
| Progress | Number | Percent (0-100) |
| Related Tasks | Relation | → Tasks database |
| Dependencies | Relation | → Roadmap (self) |
| Description | Text | - |
| Success Metrics | Text | - |

### Current Roadmap Items to Add:

#### Automotive - Trade-In Workflow (Active)
| Phase | Description | Status | Progress |
|-------|-------------|--------|----------|
| Phase 1: Tenant Settings | Settings page at `/settings/automotive` | ✅ Complete | 100% |
| Phase 2: Overview Tab Redesign | Stage-aware workflow form | ✅ Complete | 100% |
| Phase 2.5: Inline Photo Management | Photo slot system (20 types, 6 required) | ✅ Complete | 100% |
| Phase 2.6: Tab Restructure | Document uploads, view-only gallery | ✅ Complete | 100% |
| Phase 3: Contact Source Handling | 3 sources: Deal, Contact DB, Cold | ✅ Complete | 100% |
| Phase 3.1: Deal-Trade-In Linking | Link any status, Create New option | ✅ Complete | 100% |
| Phase 4: Auto-Progression Logic | Automatic status transitions | 🔄 Next | 0% |
| Phase 5: SA Compliance Tracking | Roadworthy, NaTIS, Finance clearance | 📋 Planned | 0% |

#### Automotive - Other
| Phase | Description | Status |
|-------|-------------|--------|
| Contact Branch Assignment | Assign contacts to dealership branches | Planned |
| Pipeline Enhancements | Deal pipeline improvements | Planned |

#### v2.0 Inbox (Mostly Complete)
| Phase | Description | Status |
|-------|-------------|--------|
| Phase 16: Contact Group Table | Table alignment fixes | Planned |
| Phase 12: Chatwoot Integration | Multi-channel messaging | On Hold |
| Phase 13: OAuth Enhancement | OAuth flow improvements | On Hold |
| Phase 14: Lead Capture | Form-based lead intake | On Hold |

---

## 🏃 SPRINTS DATABASE

### Properties to Create:

| Property Name | Type | Options/Config |
|---------------|------|----------------|
| Name | Title | e.g., "Sprint 24" |
| Status | Select | `Planning`, `Active`, `Completed` |
| Start Date | Date | - |
| End Date | Date | - |
| Goal | Text | Sprint goal |
| Tasks | Relation | → Tasks database |
| Velocity | Number | Story points completed |
| Capacity | Number | Planned story points |
| Retrospective | Text | Sprint retro notes |
| Demo Recording | URL | - |

---

## 💡 IDEAS & BACKLOG DATABASE

### Properties to Create:

| Property Name | Type | Options/Config |
|---------------|------|----------------|
| Name | Title | Idea title |
| Status | Select | `New`, `Under Review`, `Approved`, `Rejected`, `Implemented` |
| Category | Select | `Feature`, `Improvement`, `Integration`, `UX`, `Performance`, `Tech Debt` |
| Impact | Select | `High`, `Medium`, `Low` |
| Effort | Select | `High`, `Medium`, `Low` |
| Submitted By | Person | - |
| Module | Multi-select | Same as Tasks |
| Description | Text | - |
| User Story | Text | As a [user], I want [goal] so that [benefit] |
| Promoted to Task | Relation | → Tasks database |

---

## 📝 MEETING NOTES DATABASE

### Properties to Create:

| Property Name | Type | Options/Config |
|---------------|------|----------------|
| Name | Title | Meeting title |
| Date | Date | - |
| Type | Select | `Daily Standup`, `Sprint Planning`, `Retrospective`, `Design Review`, `Tech Sync`, `Client Call` |
| Attendees | Person | - |
| Agenda | Text | - |
| Notes | Text | - |
| Action Items | Relation | → Tasks database |
| Recording | URL | - |

---

## 📚 DOCUMENTATION (Page Structure)

Create this hierarchy under the Documentation page:

```
📚 Documentation
├── 🏗️ Architecture
│   ├── System Overview
│   ├── Database Schema
│   ├── API Design
│   ├── WebSocket System
│   └── Feature Isolation (Automotive vs CRM)
├── 🔧 Development
│   ├── Getting Started
│   ├── Code Style Guide
│   ├── Git Workflow
│   ├── Testing Standards
│   └── PR Checklist
├── 📦 Modules
│   ├── Contacts
│   ├── Deals & Pipeline
│   ├── Inbox & Messaging
│   ├── Quotes & Invoices
│   ├── Automotive
│   │   ├── Branches
│   │   ├── Vehicles
│   │   ├── Trade-Ins
│   │   ├── Test Drives
│   │   └── F&I Products
│   └── Marketing Hub
├── 🔌 APIs
│   ├── Authentication
│   ├── REST Endpoints
│   ├── WebSocket Events
│   └── Error Codes
├── 🚀 Deployment
│   ├── Environment Setup
│   ├── CI/CD Pipeline
│   ├── Monitoring & Alerts
│   └── Troubleshooting
└── 📋 Runbooks
    ├── Database Migrations
    ├── Feature Flag Management
    ├── Incident Response
    └── Release Checklist
```

---

## 🔧 TECHNICAL SPECS (Page Structure)

Create this hierarchy:

```
🔧 Technical Specs
├── 📐 Active Specs
│   ├── Trade-In Workflow Redesign
│   ├── Contact Financial Metrics
│   └── [New specs go here]
├── ✅ Implemented Specs
│   ├── WebSocket System
│   ├── Inbox 2.0 Architecture
│   ├── Feature Isolation
│   └── Multi-tenant Auth
└── 📁 Templates
    └── Technical Spec Template
```

### Technical Spec Template:

```markdown
# [Feature Name] Technical Spec

## Overview
Brief description of the feature/change.

## Goals
- Goal 1
- Goal 2

## Non-Goals
- What this spec does NOT cover

## Background
Context and motivation for this work.

## Detailed Design

### Database Changes
- New tables/columns
- Migrations needed

### API Changes
- New endpoints
- Modified endpoints

### Frontend Changes
- New components
- Modified pages

### Security Considerations
- Auth requirements
- Data access patterns

## Implementation Plan
1. Step 1
2. Step 2
3. Step 3

## Testing Plan
- Unit tests
- Integration tests
- Manual testing

## Rollout Plan
- Feature flag strategy
- Migration steps

## Open Questions
- Question 1?

## References
- Links to related docs
```

---

## 🏠 HUB PAGE CONTENT

Create this as the main dashboard:

```markdown
# 🏠 Zorah CRM Development Hub

## Quick Links
- [📋 Tasks Board](/link-to-tasks)
- [🐛 Bug Tracker](/link-to-bugs)
- [🗺️ Roadmap](/link-to-roadmap)
- [📚 Documentation](/link-to-docs)

---

## 🎯 Current Focus

### Active Sprint: [Sprint Name]
[Embed: Tasks filtered by current sprint as Kanban]

### Critical Bugs
[Embed: Bugs filtered by Severity = Critical]

---

## 📊 Project Stats

### Tech Stack
| Layer | Technology |
|-------|------------|
| Frontend | React 18 + TypeScript + Vite |
| Backend | Node.js + Fastify + Prisma |
| Database | PostgreSQL (Supabase) |
| State | Zustand + React Query |
| Mobile | Expo SDK 55 |
| Real-time | Socket.IO + Redis |

### Codebase Size
- **Backend Modules:** 46
- **Frontend Pages:** 38
- **Database Models:** 160
- **API Endpoints:** 200+

---

## 🔥 Recent Activity
[Embed: Tasks sorted by Last Edited, limit 10]

---

## 📅 Upcoming Deadlines
[Embed: Tasks calendar view, next 2 weeks]

---

## 📞 Quick Commands

### Development
\`\`\`bash
# Start frontend
cd frontend && npm run dev

# Start backend
cd backend && npm run dev

# Run all checks
cd frontend && npm run format && npm run lint:fix && npm run build
\`\`\`

### Git
\`\`\`bash
# Current branch
git branch --show-current

# Check status
git status

# Create feature branch
git checkout -b feature/my-feature
\`\`\`
```

---

## 📊 METRICS & KPIs PAGE

```markdown
# 📊 Development Metrics & KPIs

## Sprint Metrics
- **Velocity:** [Average story points per sprint]
- **Completion Rate:** [% of planned work completed]
- **Bug Escape Rate:** [Bugs found in production]

## Code Quality
- **Test Coverage:** Target 70%+
- **Build Success Rate:** Target 95%+
- **PR Review Time:** Target < 24h

## Technical Debt
[Track technical debt items here]

## Performance Targets
| Metric | Target | Current |
|--------|--------|---------|
| API Response Time (p95) | < 200ms | TBD |
| Frontend Bundle Size | < 500KB | TBD |
| Lighthouse Score | > 90 | TBD |
| Database Query Time (p95) | < 50ms | TBD |
```

---

## INITIAL TASKS TO ADD

Once your databases are set up, add these current tasks:

---

### 🏃 CURRENT SPRINT: Trade-In Workflow Redesign

**Sprint Goal:** Complete trade-in workflow phases enabling dealership staff to process trade-ins efficiently with proper contact handling and deal linking.

**Sprint Status:** In Progress
**Branch:** `automotive-separation` (12 commits ahead of origin)

---

### ✅ COMPLETED (This Sprint)

| Task | Module | Status | Commit |
|------|--------|--------|--------|
| Phase 1: Tenant Settings | Trade-In, Settings | ✅ Done | - |
| Phase 2: Overview Tab Redesign (147 tests) | Trade-In | ✅ Done | - |
| Phase 2.5: Inline Photo Management | Trade-In | ✅ Done | - |
| Phase 2.6: Tab Restructure & Document Uploads | Trade-In | ✅ Done | `a5884cef` |
| Phase 3: Contact Source Handling (27 tests) | Trade-In | ✅ Done | `ab721b0b` |
| Phase 3.1: Deal-Trade-In Linking (20 tests) | Trade-In, Deals | ✅ Done | `ab721b0b` |

**Total Tests:** 256 passing across 20 test files

---

### 📋 READY FOR NEXT SESSION

| Task | Module | Priority | Estimate | Description |
|------|--------|----------|----------|-------------|
| Phase 4: Auto-Progression Logic | Trade-In | 🟠 High | L (2-3d) | Auto status transitions when requirements met |
| Phase 5: SA Compliance Tracking | Trade-In, Compliance | 🟡 Medium | M (1d) | Roadworthy/NaTIS/Finance clearance tracking |

---

### 📝 PHASE 4 TASK BREAKDOWN

**Phase 4: Auto-Progression Logic**

| Sub-task | Priority | Estimate | Notes |
|----------|----------|----------|-------|
| Define progression triggers | 🟠 High | S (2-4h) | Document what triggers each status change |
| Backend: Add progression check to update service | 🟠 High | M (1d) | Check requirements on trade-in update |
| Backend: Implement auto-approve below threshold | 🟡 Medium | S (2-4h) | Use tenant settings for threshold |
| Frontend: Show progression feedback | 🟡 Medium | S (2-4h) | Toast/indicator when auto-progressed |
| Write unit tests for progression logic | 🟠 High | S (2-4h) | Test each transition scenario |

**Progression Rules to Implement:**
1. `PENDING` → `APPRAISED`: When all intake fields + 6 required photos complete
2. `APPRAISED` → `PENDING_APPROVAL`: When condition ratings + valuation set
3. `PENDING_APPROVAL` → `APPROVED`: Auto-approve if `offeredValue < autoApproveThreshold`

---

### 📝 PHASE 5 TASK BREAKDOWN

**Phase 5: SA Compliance Tracking**

| Sub-task | Priority | Estimate | Notes |
|----------|----------|----------|-------|
| Add roadworthy certificate expiry field | 🟡 Medium | XS (1h) | 60-day validity check |
| Add NaTIS deadline tracking | 🟡 Medium | XS (1h) | 21-day transfer warning |
| UI: Show compliance warnings in workflow | 🟡 Medium | S (2-4h) | Alert badges/banners |
| Backend: Add compliance check endpoint | 🟡 Medium | S (2-4h) | Return compliance status |

---

### 🗄️ BACKLOG (Future Sprints)

| Task | Module | Priority | Notes |
|------|--------|----------|-------|
| Phase 4: Contact branch assignment | Contacts | 🟠 High | Assign contacts to branches |
| Phase 4: Pipeline enhancements | Deals | 🟠 High | Deal pipeline improvements |
| Phase 16: Contact Group Table Alignment | Contacts | 🟢 Low | Table UI fixes |
| Chatwoot Integration | Inbox | 🟡 Medium | On hold |
| OAuth Enhancement | Auth | 🟡 Medium | On hold |
| Lead Capture Forms | Marketing | 🟡 Medium | On hold |

---

### 📊 SPRINT METRICS

| Metric | Value |
|--------|-------|
| Tasks Completed | 6 |
| Tests Added | 47 |
| Total Tests | 256 |
| Files Changed | 25 |
| Lines Added | ~1,700 |

---

## NOTION TIPS FOR THIS SETUP

### 1. Link Databases
After creating all databases, go back and connect the relations:
- Tasks ↔ Sprints
- Tasks ↔ Bugs
- Tasks ↔ Roadmap
- Ideas ↔ Tasks (when promoted)

### 2. Create Templates
In each database, create templates:
- **Tasks:** "New Feature", "Bug Fix", "Chore"
- **Bugs:** "Bug Report Template"
- **Specs:** "Technical Spec Template"

### 3. Set Up Filters
Save commonly used filters as views:
- My open tasks
- This week's bugs
- Current sprint items

### 4. Enable Automations (if Notion Pro)
- Auto-assign created_by
- Auto-set status on certain triggers
- Slack notifications for critical bugs

### 5. Keyboard Shortcuts
- `Cmd+N` - New page
- `Cmd+P` - Quick search
- `/` - Command menu
- `@` - Mention person/page

---

## IMPORT EXISTING PLANNING DOCS

Your project has extensive planning documents in `/.planning/`. Consider importing:

1. **PROJECT.md** → Hub page overview
2. **ROADMAP.md** → Roadmap database items
3. **REQUIREMENTS.md** → Documentation
4. **Phase docs** → Technical specs

---

## NEXT STEPS

1. ✅ Create all top-level pages
2. ✅ Set up Tasks database with all properties
3. ✅ Set up Bugs database
4. ✅ Set up Roadmap database
5. ✅ Set up Sprints database
6. ✅ Create Documentation structure
7. ✅ Create Technical Specs structure
8. ✅ Link all database relations
9. ✅ Add initial tasks from current work
10. ✅ Create templates for each database
11. ✅ Set up your views (Kanban, Calendar, etc.)
12. ✅ Customize hub page with embeds

---

**Total Setup Time:** ~30-45 minutes

This gives you a professional-grade development workspace that mirrors how engineering teams at top companies organize their work.
