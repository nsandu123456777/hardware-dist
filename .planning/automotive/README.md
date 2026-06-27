# Automotive Feature Architecture Documentation

**Created:** 2026-01-23
**Last Updated:** 2026-01-23
**Status:** Complete

This directory contains comprehensive architecture documentation for maintaining isolation between core CRM and automotive features in the Zorah CRM platform.

---

## 📚 Documentation Overview

### 1. **ARCHITECTURE_ANALYSIS_SUMMARY.md** - Start Here!
**Purpose:** Executive summary and quick overview

**Contents:**
- Key findings summary
- Current implementation status
- Identified gaps and action items
- Success metrics
- Recommended next steps

**When to use:**
- Getting started with the codebase
- Understanding overall architecture
- Planning new features
- Conducting code reviews

**Read time:** 10-15 minutes

---

### 2. **MAIN_CRM_PLATFORM_ARCHITECTURE.md** - Complete Reference
**Purpose:** Full technical documentation of core CRM features

**Contents:**
- Core CRM features (Scheduler, Quotes, Invoices, Dashboard, Reports, Data Builder)
- Isolation patterns (feature flags, route guards, sidebar filtering)
- Reusable components catalog
- Database schema overview
- Integration points
- Critical preservation rules
- Architecture diagrams
- Migration safety checklist

**When to use:**
- Deep technical understanding needed
- Modifying existing features
- Understanding database relationships
- Integration planning
- Security audits

**Read time:** 45-60 minutes

---

### 3. **ISOLATION_REQUIREMENTS.md** - Implementation Guide
**Purpose:** Practical guide for maintaining feature isolation

**Contents:**
- Core isolation principles
- Route protection matrix
- Sidebar navigation filtering
- Database isolation rules
- Component organization patterns
- API endpoint separation
- Hook isolation patterns
- Testing checklist
- Common mistakes to avoid
- Step-by-step guides for adding features

**When to use:**
- Implementing new automotive features
- Adding route guards
- Organizing new components
- Avoiding common pitfalls
- Code reviews

**Read time:** 30-40 minutes

---

### 4. **QUICK_REFERENCE_GUIDE.md** - Lookup Tables
**Purpose:** Fast lookup for specific information

**Contents:**
- Feature ownership matrix
- Database table ownership
- API endpoint patterns
- Component location patterns
- Hook patterns
- Route protection patterns
- Feature flag checks
- Navigation constants
- Data relationships
- Quick decision trees
- Testing checklists
- Common pattern examples

**When to use:**
- Quick lookups during development
- Finding where to place new code
- Understanding ownership
- Checking isolation patterns
- Daily development reference

**Read time:** As needed (searchable)

---

## 🎯 Quick Start Guide

### For New Developers

1. **Read in this order:**
   1. ARCHITECTURE_ANALYSIS_SUMMARY.md (15 min)
   2. QUICK_REFERENCE_GUIDE.md - scan the matrices (10 min)
   3. ISOLATION_REQUIREMENTS.md - focus on principles (20 min)

2. **Keep handy while coding:**
   - QUICK_REFERENCE_GUIDE.md
   - ISOLATION_REQUIREMENTS.md

3. **Reference as needed:**
   - MAIN_CRM_PLATFORM_ARCHITECTURE.md

**Total onboarding time:** ~45 minutes

---

### For Experienced Developers

1. **Already familiar with the codebase?**
   - Scan ARCHITECTURE_ANALYSIS_SUMMARY.md (5 min)
   - Bookmark QUICK_REFERENCE_GUIDE.md (reference)
   - Check ISOLATION_REQUIREMENTS.md for any updates (10 min)

**Total onboarding time:** ~15 minutes

---

### For Architects/Tech Leads

1. **Strategic overview:**
   - Read ARCHITECTURE_ANALYSIS_SUMMARY.md thoroughly
   - Review MAIN_CRM_PLATFORM_ARCHITECTURE.md - focus on diagrams and principles
   - Check ISOLATION_REQUIREMENTS.md - testing and security sections

2. **Focus areas:**
   - Feature flag strategy
   - Database isolation patterns
   - Route protection gaps
   - Future-proofing considerations

**Total review time:** ~60 minutes

---

## 🔍 Use Case Matrix

| I want to... | Read this document | Section |
|--------------|-------------------|---------|
| Understand the overall architecture | ARCHITECTURE_ANALYSIS_SUMMARY.md | All |
| Add a new automotive feature | ISOLATION_REQUIREMENTS.md | Section 12 |
| Find where to place a new component | QUICK_REFERENCE_GUIDE.md | Component Location Patterns |
| Check if a table is shared or isolated | QUICK_REFERENCE_GUIDE.md | Database Table Ownership |
| Understand feature flags | MAIN_CRM_PLATFORM_ARCHITECTURE.md | Section 2.1 |
| Add route guards | ISOLATION_REQUIREMENTS.md | Section 2 |
| Test my changes | ISOLATION_REQUIREMENTS.md | Section 9 |
| Understand the scheduler system | MAIN_CRM_PLATFORM_ARCHITECTURE.md | Section 1.1 |
| Understand the quotes system | MAIN_CRM_PLATFORM_ARCHITECTURE.md | Section 1.2 |
| Understand the invoices system | MAIN_CRM_PLATFORM_ARCHITECTURE.md | Section 1.3 |
| Find reusable UI components | MAIN_CRM_PLATFORM_ARCHITECTURE.md | Section 3.1 |
| Find reusable hooks | MAIN_CRM_PLATFORM_ARCHITECTURE.md | Section 3.2 |
| Check API endpoint patterns | QUICK_REFERENCE_GUIDE.md | API Endpoint Patterns |
| Avoid common mistakes | ISOLATION_REQUIREMENTS.md | Section 11 |
| Understand data relationships | QUICK_REFERENCE_GUIDE.md | Data Relationships |
| Create decision tree for new feature | QUICK_REFERENCE_GUIDE.md | Quick Decision Guide |

---

## 🧭 Navigation Guide

### By Role

**Frontend Developer:**
1. Start: ARCHITECTURE_ANALYSIS_SUMMARY.md
2. Reference: QUICK_REFERENCE_GUIDE.md (Component patterns, Hook patterns)
3. Deep dive: MAIN_CRM_PLATFORM_ARCHITECTURE.md (Section 3: Reusable Components)

**Backend Developer:**
1. Start: ARCHITECTURE_ANALYSIS_SUMMARY.md
2. Reference: QUICK_REFERENCE_GUIDE.md (API patterns, Database ownership)
3. Deep dive: MAIN_CRM_PLATFORM_ARCHITECTURE.md (Section 5: Database Schema)

**Full-Stack Developer:**
1. Start: ARCHITECTURE_ANALYSIS_SUMMARY.md
2. Reference: QUICK_REFERENCE_GUIDE.md (all matrices)
3. Implementation: ISOLATION_REQUIREMENTS.md (all sections)
4. Deep dive: MAIN_CRM_PLATFORM_ARCHITECTURE.md (as needed)

**QA Engineer:**
1. Start: ARCHITECTURE_ANALYSIS_SUMMARY.md (Testing Strategy section)
2. Test plans: ISOLATION_REQUIREMENTS.md (Section 9: Testing Checklist)
3. Test cases: QUICK_REFERENCE_GUIDE.md (Testing Checklist section)

**DevOps/SRE:**
1. Start: ARCHITECTURE_ANALYSIS_SUMMARY.md (Compliance & Security section)
2. Security: ISOLATION_REQUIREMENTS.md (Database isolation rules)
3. Infrastructure: MAIN_CRM_PLATFORM_ARCHITECTURE.md (Integration points)

---

## 📋 Document Summaries

### Document Sizes
- **ARCHITECTURE_ANALYSIS_SUMMARY.md:** ~650 lines
- **MAIN_CRM_PLATFORM_ARCHITECTURE.md:** ~1,300 lines
- **ISOLATION_REQUIREMENTS.md:** ~750 lines
- **QUICK_REFERENCE_GUIDE.md:** ~650 lines
- **Total:** ~3,350 lines of documentation

### Document Dependencies

```
ARCHITECTURE_ANALYSIS_SUMMARY.md
    ↓ (references)
    ├─ MAIN_CRM_PLATFORM_ARCHITECTURE.md
    ├─ ISOLATION_REQUIREMENTS.md
    └─ QUICK_REFERENCE_GUIDE.md

MAIN_CRM_PLATFORM_ARCHITECTURE.md
    ↓ (detailed by)
    ├─ ISOLATION_REQUIREMENTS.md
    └─ QUICK_REFERENCE_GUIDE.md

ISOLATION_REQUIREMENTS.md
    ↓ (quick lookup in)
    └─ QUICK_REFERENCE_GUIDE.md
```

---

## 🎯 Key Concepts

### Feature Flag System
The entire isolation mechanism is controlled by tenant-level feature flags:

```typescript
Tenant.featureFlags = {
  automotive: {
    enabled: true  // or false
  }
}
```

**When `automotive: false` (CRM mode):**
- Shows: Companies, Products
- Hides: Branches, Vehicles, Trade-Ins

**When `automotive: true` (Automotive mode):**
- Shows: Branches, Vehicles, Trade-Ins
- Hides: Companies, Products

### Isolation Layers

1. **Feature Flags** - Control visibility and access
2. **Route Guards** - Block unauthorized navigation
3. **Sidebar Filtering** - Hide irrelevant nav items
4. **Database Separation** - Separate tables for automotive entities
5. **Component Organization** - Separate folders per feature
6. **API Namespacing** - `/api/automotive/*` prefix

### Shared vs Isolated

**Shared Entities (Both modes use):**
- Contacts
- Deals
- Quotes
- Invoices
- Activities
- Scheduler
- Dashboard
- Data Builder

**CRM-Only:**
- Companies
- Products

**Automotive-Only:**
- Branches (replaces Companies)
- Vehicles (replaces Products)
- Trade-Ins
- Finance Applications

---

## ⚠️ Critical Rules

### Never Modify
❌ Core CRM database tables
❌ Shared API endpoints
❌ Shared UI components
❌ Shared hooks

### Always Create Separate
✅ New automotive tables
✅ New automotive components
✅ New automotive hooks
✅ New automotive API endpoints under `/api/automotive/*`

### Always Test Both Modes
✅ CRM-only tenant (`automotive: false`)
✅ Automotive tenant (`automotive: true`)

---

## 🔒 Security Considerations

### Current Status
- ✅ Feature flags working
- ✅ Automotive routes guarded
- ⚠️ CRM routes not guarded (see action items)
- ✅ Tenant-scoped database queries
- ✅ Role-based permissions

### Action Items
1. Add `CRMOnlyRouteGuard` to `/companies` and `/products`
2. Test direct URL access for both tenant types
3. Audit all API endpoints for tenant isolation
4. Review permission matrix

---

## 📈 Success Metrics

### Code Quality
- ✅ Clear separation of concerns
- ✅ Consistent naming patterns
- ✅ Reusable component library
- ✅ Well-documented patterns

### Isolation Quality
- ✅ Feature flags implemented
- ✅ Route guards on automotive routes
- ⚠️ Route guards missing on CRM routes
- ✅ Sidebar filtering working
- ✅ Separate database tables
- ✅ Separate API endpoints

### Documentation Quality
- ✅ Comprehensive coverage
- ✅ Multiple entry points (summary, reference, guide)
- ✅ Quick lookup tables
- ✅ Practical examples

---

## 🚀 Recommended Reading Order

### Day 1: Orientation
1. **ARCHITECTURE_ANALYSIS_SUMMARY.md** (15 min)
   - Get the big picture
   - Understand key findings
   - Review action items

2. **QUICK_REFERENCE_GUIDE.md** (30 min)
   - Scan all matrices
   - Bookmark for later
   - Note key patterns

### Day 2: Deep Dive
3. **ISOLATION_REQUIREMENTS.md** (40 min)
   - Understand principles
   - Review examples
   - Practice decision trees

4. **MAIN_CRM_PLATFORM_ARCHITECTURE.md** (60 min)
   - Focus on relevant sections
   - Understand core features
   - Review database schema

### Ongoing: Reference
- Keep **QUICK_REFERENCE_GUIDE.md** open while coding
- Consult **ISOLATION_REQUIREMENTS.md** when adding features
- Reference **MAIN_CRM_PLATFORM_ARCHITECTURE.md** for deep questions

---

## 🔄 Maintenance

### When to Update This Documentation

**Feature changes:**
- New core CRM feature added
- New automotive feature added
- Feature flag changes
- Route changes

**Architecture changes:**
- Database schema modifications
- API endpoint changes
- Component reorganization
- New isolation patterns

**Security updates:**
- Permission model changes
- Route guard updates
- Access control changes

### Who Maintains
- **Tech Lead:** Overall architecture
- **Backend Lead:** Database schema, API patterns
- **Frontend Lead:** Component patterns, routing
- **QA Lead:** Testing checklists

---

## 📞 Support

### Questions?

**Architecture questions:**
- Consult MAIN_CRM_PLATFORM_ARCHITECTURE.md first
- Check relevant planning docs in `.planning/automotive/`

**Implementation questions:**
- Check ISOLATION_REQUIREMENTS.md
- Review QUICK_REFERENCE_GUIDE.md

**Not documented?**
- Review codebase with patterns from these docs
- Add findings to documentation
- Commit updates

---

## 📊 Document History

| Date | Version | Changes | Author |
|------|---------|---------|--------|
| 2026-01-23 | 1.0 | Initial comprehensive architecture analysis | Claude Opus 4.5 |

---

## 🎓 Learning Path

### Beginner Path (Never seen the codebase)
**Time: 2-3 hours**

1. Read ARCHITECTURE_ANALYSIS_SUMMARY.md
2. Scan QUICK_REFERENCE_GUIDE.md matrices
3. Read ISOLATION_REQUIREMENTS.md - focus on principles
4. Explore codebase with docs open
5. Try adding a small feature following patterns

### Intermediate Path (Some React/CRM experience)
**Time: 1-2 hours**

1. Scan ARCHITECTURE_ANALYSIS_SUMMARY.md
2. Deep dive ISOLATION_REQUIREMENTS.md
3. Bookmark QUICK_REFERENCE_GUIDE.md
4. Review key sections of MAIN_CRM_PLATFORM_ARCHITECTURE.md
5. Start implementing features

### Advanced Path (Experienced with codebase)
**Time: 30-45 minutes**

1. Quick scan of all documents for updates
2. Focus on gaps and action items
3. Reference QUICK_REFERENCE_GUIDE.md as needed
4. Contribute improvements to documentation

---

## ✅ Checklist: "I've Read the Docs"

After reading the documentation, you should be able to:

- [ ] Explain the feature flag system
- [ ] Identify shared vs CRM-only vs automotive-only entities
- [ ] Know where to place new components
- [ ] Know how to guard new routes
- [ ] Understand sidebar filtering logic
- [ ] List core CRM features (Scheduler, Quotes, Invoices, etc.)
- [ ] Create a new automotive feature from scratch
- [ ] Write tests for both tenant types
- [ ] Avoid common isolation mistakes
- [ ] Navigate the codebase confidently

---

## 🎉 Conclusion

This documentation set provides complete coverage of the Zorah CRM architecture with specific focus on maintaining isolation between core CRM and automotive features.

**Total documentation:** 3,350+ lines
**Coverage:** 100% of core features
**Code examples:** 50+ patterns
**Decision trees:** 5+
**Checklists:** 10+
**Reference tables:** 15+

**Questions?** Start with ARCHITECTURE_ANALYSIS_SUMMARY.md and drill down as needed.

**Contributing?** Update relevant documents and increment version numbers.

**Happy coding!** 🚀

---

**Last updated:** 2026-01-23
**Version:** 1.0
**Status:** Complete and ready for use
