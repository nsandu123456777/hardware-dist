# Sprint 2 - Unified Document Templates - Handoff Note

## Overview

This document provides context for continuing work on Sprint 2: Unified Document Templates. The sprint focuses on unifying quote and invoice templates into a single system with improved public web pages.

## Notion Documentation

**Sprint Page (with full checklist):**
https://www.notion.so/3068c2188adb81d1a27bf7668ff3d2b2

**Technical Specification:**
https://www.notion.so/3068c2188adb8197b395fc3fb88b13ee

These are located in the "Zorah Automotive Platform - Development Hub" workspace:
- Sprint: Sprints database → "Sprint 2 - Unified Document Templates"
- Spec: Under "Active Specs" section

## Sprint Phases

### Phase 1: Unified Template Schema (Backend)
- Add `applicableTo` enum: `QUOTE`, `INVOICE`, `BOTH`
- Update `DocumentTemplate` Prisma model
- Migrate existing templates (default to `BOTH`)
- Update API endpoints to filter by applicableTo

### Phase 2: Default Template Settings
- Add tenant settings for default templates
- Create `TenantDocumentSettings` model
- Add API endpoints for getting/setting defaults
- Auto-apply defaults when creating new documents

### Phase 3: Public Web Page Improvements
- Update `/public/quotes/:token` page to match PDF layout
- Update `/public/invoices/:token` page to match PDF layout
- Implement responsive design for mobile
- Add action buttons (accept/reject for quotes, pay for invoices)

### Phase 4: Live Web Preview
- Connect `DocumentWebPreview` component to real preview endpoint
- Add backend endpoint to render web preview HTML
- Add toggle between PDF preview and Web preview in builder

## Key Files Already Created

### Document Builder Components (Frontend)
```
frontend/src/components/documents/
├── builder/
│   ├── DocumentBuilderLayout.tsx    # 55%/45% split layout
│   ├── LineItemsWithSummary.tsx     # Line items with live totals
│   ├── TemplateSelector.tsx         # Template dropdown
│   └── TemplateAppliedBanner.tsx    # Shows applied template
├── preview/
│   ├── DocumentPDFPreview.tsx       # PDF preview (matches backend exactly)
│   ├── DocumentWebPreview.tsx       # Web preview (placeholder)
│   ├── DocumentPreviewPanel.tsx     # Preview container with tabs
│   └── PreviewTabs.tsx              # PDF/Web tab switcher
└── types.ts                         # PreviewDocument, PreviewLineItem types
```

### Reference Files
- Backend PDF structure: `backend/src/services/pdf.service.ts`
- Quote Builder: `frontend/src/pages/quotes/QuoteBuilder.tsx`
- Invoice Builder: `frontend/src/pages/invoices/InvoiceBuilder.tsx`
- Document Templates API: `frontend/src/hooks/api/useDocumentTemplates.ts`

## Current State

- Live PDF preview is COMPLETE and matches backend exactly
- Document builder split-screen layout is COMPLETE
- Unit tests (55 tests) are in place

## Next Steps (Start Here)

1. **Phase 1**: Update backend Prisma schema for `DocumentTemplate`:
   - File: `backend/prisma/schema.prisma`
   - Add `applicableTo` enum and field
   - Run migration

2. **Phase 1**: Update template API endpoints:
   - File: `backend/src/modules/automotive/document-templates/`
   - Add filtering by `applicableTo`

3. Continue through phases as documented in Notion spec

## Commands

```bash
# Frontend dev server
cd frontend && npm run dev

# Backend dev server
cd backend && npm run dev

# Run tests
cd frontend && npm test

# Type check
npm run typecheck
```

## Git Branch

Current branch: `automotive-separation`
Last commit: `feat(documents): add live preview document builder with PDF preview`
