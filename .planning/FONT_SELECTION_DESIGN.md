# Font Selection Feature - Design Document

**Created:** 2026-02-08
**Status:** Implementation Ready

---

## Overview

Add font selection to Quote Template Builder, allowing users to choose from a curated library of professional fonts for PDF generation.

---

## Architecture Decisions

### 1. Font Library Approach: Curated Static Library

**Decision:** 8 professionally-vetted fonts stored in the codebase.

**Rationale:**
- Industry standard (Canva, Notion, Figma use this approach)
- Prevents choice paralysis
- Ensures legal compliance (all SIL OFL licensed)
- Maintainable and version-controlled
- No custom uploads (security/licensing risks)

### 2. Storage Strategy: Hybrid

| Component | Storage | Why |
|-----------|---------|-----|
| Font files (.ttf) | `backend/fonts/` | Version controlled, deployed with app |
| Font metadata | `backend/src/config/pdf-fonts.ts` | Type-safe, no runtime DB queries |
| User preferences | `QuoteTemplate.branding.typography` | Per-template customization |

### 3. Font Selection Model: Simplified

**Decision:** Single `fontFamily` field (not separate header/body fonts).

**Rationale:**
- 99% of professional documents use single font family
- Reduces UI complexity
- Users can still vary weight (Regular for body, Bold for headers)
- Can expand to dual-font later if needed

---

## Selected Fonts

| Font | Category | Personality | Weights |
|------|----------|-------------|---------|
| **Inter** | Sans-serif | Modern, tech-forward | Regular, Medium, SemiBold, Bold |
| **Open Sans** | Sans-serif | Professional, humanist | Regular, SemiBold, Bold |
| **Roboto** | Sans-serif | Clean, geometric | Regular, Medium, Bold |
| **Lato** | Sans-serif | Friendly, corporate | Regular, Bold |
| **Libre Baskerville** | Serif | Traditional, authoritative | Regular, Bold, Italic |
| **Merriweather** | Serif | Readable, balanced | Regular, Bold |
| **Source Serif Pro** | Serif | Editorial, elegant | Regular, SemiBold, Bold |
| **Oswald** | Sans-serif | Bold, condensed | Regular, Medium, Bold |

**Default:** Inter (modern, highly legible, excellent for invoices/quotes)

---

## Schema Changes

### Backend: `quote-template.schema.ts`

```typescript
// Add to templateBrandingSchema
fontFamily: z.enum([
  'Inter',
  'Open Sans',
  'Roboto',
  'Lato',
  'Libre Baskerville',
  'Merriweather',
  'Source Serif Pro',
  'Oswald'
]).optional().default('Inter'),
```

### Frontend: `types/branding.ts`

```typescript
export type PDFFont =
  | 'Inter'
  | 'Open Sans'
  | 'Roboto'
  | 'Lato'
  | 'Libre Baskerville'
  | 'Merriweather'
  | 'Source Serif Pro'
  | 'Oswald'

export interface DocumentBranding extends BaseBranding {
  // ... existing fields ...
  fontFamily?: PDFFont
}
```

---

## File Structure

```
backend/
├── fonts/
│   ├── Inter/
│   │   ├── Inter-Regular.ttf
│   │   ├── Inter-Medium.ttf
│   │   ├── Inter-SemiBold.ttf
│   │   └── Inter-Bold.ttf
│   ├── OpenSans/
│   │   ├── OpenSans-Regular.ttf
│   │   ├── OpenSans-SemiBold.ttf
│   │   └── OpenSans-Bold.ttf
│   ├── Roboto/
│   │   └── ... (Regular, Medium, Bold)
│   ├── Lato/
│   │   └── ... (Regular, Bold)
│   ├── LibreBaskerville/
│   │   └── ... (Regular, Bold, Italic)
│   ├── Merriweather/
│   │   └── ... (Regular, Bold)
│   ├── SourceSerifPro/
│   │   └── ... (Regular, SemiBold, Bold)
│   ├── Oswald/
│   │   └── ... (Regular, Medium, Bold)
│   └── LICENSE.txt  # SIL OFL 1.1
├── src/
│   └── config/
│       └── pdf-fonts.ts  # Font registry

frontend/
└── src/
    └── components/
        └── quotes/
            └── FontSelector.tsx  # New component
```

---

## Implementation Plan

### Phase 1: Font Infrastructure

1. Download fonts from Google Fonts
2. Create `backend/fonts/` directory structure
3. Create `backend/src/config/pdf-fonts.ts` registry
4. Update `.gitignore` to include fonts

### Phase 2: Backend Schema

1. Add `fontFamily` to `templateBrandingSchema`
2. Export type from schema
3. Update `PreviewPDFInput` schema

### Phase 3: PDF Service Update

1. Import font registry
2. Create `registerTemplateFonts()` helper
3. Create `getFont()` helper (with fallback)
4. Replace hardcoded `FONTS` constant
5. Update font references throughout (99 locations)

### Phase 4: Frontend Components

1. Add `PDFFont` type to `branding.ts`
2. Create `FontSelector` component
3. Add to `QuoteTemplateBuilder` branding tab
4. Update `useQuoteTemplates` types

### Phase 5: Testing & Verification

1. Generate PDFs with each font
2. Test special characters (€, £, ©)
3. Verify preview matches final PDF
4. Test fallback behavior

---

## UI Design

### FontSelector Component

```
┌─────────────────────────────────────┐
│ Font                                │
├─────────────────────────────────────┤
│ ▼ Inter                             │
├─────────────────────────────────────┤
│   Inter          (sans-serif)       │
│   Open Sans      (sans-serif)       │
│   Roboto         (sans-serif)       │
│   Lato           (sans-serif)       │
│ ─────────────────────────────────── │
│   Libre Baskerville (serif)         │
│   Merriweather   (serif)            │
│   Source Serif Pro (serif)          │
│ ─────────────────────────────────── │
│   Oswald         (display)          │
└─────────────────────────────────────┘
```

**Features:**
- Font name rendered in its own typeface (via Google Fonts CSS)
- Category labels (sans-serif, serif, display)
- Keyboard navigable (Radix UI Select)
- Accessible (proper ARIA labels)

### Placement in Template Builder

Add to Branding tab after color pickers, before display options:

```
┌─ Branding ─────────────────────────┐
│ [Brand Hub Import]                 │
│ Logo: [Select Logo]                │
│ Primary Color: [#1f8a4c]           │
│ Accent Color: [#10b981]            │
│                                    │
│ ──── Typography ────               │  ← NEW SECTION
│ Font: [Inter ▼]                    │  ← NEW
│                                    │
│ ──── Display Options ────          │
│ ☑ Show page numbers                │
│ ☑ Show company address             │
│ ☑ Show website                     │
└────────────────────────────────────┘
```

---

## Fallback Strategy

```typescript
function getFont(template?: PDFTemplateData): { regular: string; bold: string } {
  const fontFamily = template?.branding?.fontFamily || 'Inter';
  const fontConfig = PDF_FONTS[fontFamily];

  if (!fontConfig) {
    logger.warn({ fontFamily }, 'Font not found, falling back to Helvetica');
    return { regular: 'Helvetica', bold: 'Helvetica-Bold' };
  }

  return {
    regular: `${fontFamily}-Regular`,
    bold: `${fontFamily}-Bold`,
  };
}
```

---

## Migration

Existing templates will default to `Inter` (no migration needed - schema uses `.default('Inter')`).

---

## Performance Considerations

1. **Font files:** ~2-3 MB total (all fonts)
2. **PDF size:** Automatic subsetting by PDFKit (only embeds used glyphs)
3. **Registration:** Fonts registered per-document (no global state issues)
4. **Preview:** Uses Google Fonts CDN for fast loading

---

## Testing Checklist

- [ ] Each font renders correctly in PDF
- [ ] Special characters: € £ ¥ © ® ™ — – • …
- [ ] Bold/Regular weights work correctly
- [ ] Fallback to Helvetica if font missing
- [ ] Preview matches downloaded PDF
- [ ] Keyboard navigation in FontSelector
- [ ] Template save/load preserves font choice
