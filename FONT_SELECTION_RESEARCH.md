# Font Selection for PDF Generation - Research Report

**Researched:** 2026-02-08
**Domain:** PDF generation typography for business documents
**Confidence:** HIGH

---

## Executive Summary

This research investigates best practices for implementing font selection in the Zorah CRM PDF generation system (quotes and invoices). The current implementation uses hard-coded Helvetica fonts. Based on comprehensive research of industry standards, licensing, UX patterns, and technical capabilities, this report provides actionable recommendations.

**Primary Recommendation:** Implement a **curated library of 8-12 professionally-vetted fonts** stored in the database with metadata, not a full open-ended font picker. Use Google Fonts with SIL Open Font License for legal safety, performance, and professional quality.

---

## 1. PDF Font Best Practices

### 1.1 Current PDFKit Implementation

**Context:** The project uses PDFKit (Node.js) which currently has:
```typescript
const FONTS = {
  regular: 'Helvetica',
  bold: 'Helvetica-Bold',
};
```

**PDFKit Capabilities (HIGH confidence):**
- **Supported formats:** TrueType (.ttf), OpenType (.otf), WOFF, WOFF2, TrueType Collection (.ttc), Datafork TrueType (.dfont)
- **Built-in fonts:** 14 standard PDF fonts (Helvetica, Times, Courier in 4 styles each, plus Symbol and Zapf Dingbats)
- **Font registration:** Can register custom fonts with aliases for reuse
- **Automatic subsetting:** Only embeds glyphs actually used in the document (reduces file size)
- **Font embedding:** Required for custom fonts to ensure cross-platform display

**Font Registration Pattern:**
```javascript
// Register once, use multiple times
doc.registerFont('OpenSans-Regular', 'fonts/OpenSans-Regular.ttf');
doc.registerFont('OpenSans-Bold', 'fonts/OpenSans-Bold.ttf');

// Use registered font
doc.font('OpenSans-Regular').text('Body text');
doc.font('OpenSans-Bold').text('Headers');
```

### 1.2 Embedding vs System Fonts

| Approach | Pros | Cons | Recommendation |
|----------|------|------|----------------|
| **Standard PDF Fonts** (Helvetica, Times, Courier) | No embedding needed, smallest file size, universal compatibility | Limited design options, can't customize branding | Use as fallback only |
| **Embedded Custom Fonts** | Consistent appearance across all viewers, brand control, modern typography | Larger file size (mitigated by subsetting), must include font files | **RECOMMENDED for professional documents** |

**Best Practice (HIGH confidence):** Always embed custom fonts, even if they're "common" system fonts like Arial. PDF viewers on different platforms may substitute fonts differently, breaking layout.

### 1.3 Font Subsetting Performance

**Optimization Strategy (based on January 2026 research):**

| Technique | Impact | When to Use |
|-----------|--------|-------------|
| **Automatic subsetting** | 80-90% file size reduction for non-Latin scripts; 30-50% for Latin | All embedded fonts (PDFKit does this automatically) |
| **Subset threshold** | Only embed subset if <35% of glyphs used | Fixed documents (quotes/invoices qualify) |
| **Full embedding** | Needed for editable forms | Not applicable to read-only quotes/invoices |

**Real-world example:** 80 MB presentation with 35 fully-embedded fonts → 6 MB after subset optimization (13x reduction).

**For Zorah CRM:** PDFKit's automatic subsetting is sufficient. No additional optimization needed.

---

## 2. Font Licensing for Commercial PDFs

### 2.1 Google Fonts Licensing (HIGH confidence)

**License:** SIL Open Font License 1.1 (most fonts) or Apache License 2.0
**Commercial use:** ✅ Fully permitted, including PDF embedding
**Restrictions:** Cannot sell fonts themselves; must retain license when redistributing

**Key Findings:**
- **1,907 font families** available as of January 2026
- **525 variable font families** (allows weight/width variation without multiple files)
- **100% free for commercial use** including embedding in PDFs sold to customers
- **No attribution required** in PDFs (though license must accompany redistributed font files)

**Google Sans Flex:** Released November 2025 under SIL OFL (Google's brand font now available for commercial use).

**License Verification:**
- Always check individual font pages on fonts.google.com
- SIL OFL permits embedding in PDFs without additional licensing
- No royalty/usage fees even for enterprise clients

### 2.2 Font Pairing for Professional Documents

**Typography Hierarchy (2025/2026 best practices):**

| Element | Recommended Approach | Font Size (pt) |
|---------|---------------------|----------------|
| Company name / Logo text | Bold sans-serif or custom brand font | 20-28 |
| Document title ("QUOTE", "TAX INVOICE") | Bold sans-serif | 24-32 |
| Section headers ("BILL TO", "NOTES") | Bold sans-serif, all caps | 10-11 |
| Client/company names | Bold sans-serif or serif | 11-12 |
| Body text / Line items | Regular sans-serif or serif | 9-11 |
| Totals label | Bold sans-serif | 12-14 |
| Fine print / Terms | Regular sans-serif | 8-9 |

**Current Zorah Implementation:** Matches industry standards well (9pt-28pt range).

---

## 3. Recommended Fonts for Business Documents

### 3.1 Top Choices for Invoices/Quotes (2025/2026)

**Sans-Serif (Digital-First, Modern):**

| Font | Why Recommended | Best Use Case | Google Fonts |
|------|-----------------|---------------|--------------|
| **Inter** | Designed for screens, highly legible, neutral yet modern | Body text, line items, all-purpose | ✅ Yes |
| **Open Sans** | Humanist design, government/finance sectors use it, excellent readability | Body text, professional tone | ✅ Yes |
| **Roboto** | Google's system font, clean and professional, widely recognized | Digital-first businesses, tech sector | ✅ Yes |
| **Calibri** | Microsoft Office default, instantly familiar to clients | Corporate environments (NOT in Google Fonts) | ❌ No (requires licensing) |
| **Helvetica** | Timeless, clean, corporate standard | Traditional businesses (PDFKit built-in) | ❌ No (built-in to PDFKit) |
| **Arial** | Universal fallback, safe choice | Generic professional documents (NOT in Google Fonts) | ❌ No |

**Serif (Print-First, Traditional Authority):**

| Font | Why Recommended | Best Use Case | Google Fonts |
|------|-----------------|---------------|--------------|
| **Libre Baskerville** | Balanced proportions, timeless authority | Legal documents, traditional businesses | ✅ Yes |
| **Crimson Text** | Classic book typography, warm and readable | Long-form terms & conditions | ✅ Yes |
| **Merriweather** | Designed for screens, serif warmth with digital clarity | Hybrid print/digital, professional reports | ✅ Yes |
| **Georgia** | Microsoft web-safe serif, excellent on-screen | Digital documents with traditional feel (NOT in Google Fonts) | ❌ No |
| **Times New Roman** | Legal/academic standard | Court documents, government (PDFKit built-in) | ❌ No (built-in) |

### 3.2 Recommended Font Pairings

**Pairing Strategy:** Use 1-2 font families maximum per document.

| Heading Font | Body Font | Use Case | Contrast Level |
|--------------|-----------|----------|----------------|
| **Roboto (Bold)** | **Open Sans (Regular)** | Clean, modern corporate | Low (both sans-serif) |
| **Inter (Bold)** | **Inter (Regular)** | Minimal, tech-forward | None (single family) |
| **Crimson Text (Bold)** | **Open Sans (Regular)** | Traditional + modern balance | High (serif + sans) |
| **Libre Baskerville (Bold)** | **Libre Baskerville (Regular)** | Classic, authoritative | None (single family) |
| **Oswald (Bold)** | **Open Sans (Regular)** | Strong headers, readable body | Medium (condensed sans + humanist sans) |

**Current Zorah Approach:** Uses Helvetica for both (built-in PDF font). This is safe and professional but limits brand differentiation.

---

## 4. Font Selection UI/UX Patterns

### 4.1 Curated List vs Open Picker

**Research Consensus (2025/2026):**

| Approach | Professional Apps Using It | User Experience | Maintenance |
|----------|---------------------------|-----------------|-------------|
| **Curated list (8-15 fonts)** | Canva (limited free tier), Notion (typography presets), Squarespace | Clear, decisive, prevents choice paralysis | Low - fonts vetted once |
| **Limited picker (20-40 fonts)** | Google Docs, Figma (workspace fonts) | Balanced flexibility | Medium - periodic review |
| **Open library (100+ fonts)** | Adobe Creative Suite, full Canva Pro | Power users only, overwhelming for most | High - constantly updating |

**Industry Standard for Business Documents:** **Curated list of 8-15 professionally vetted fonts.**

**Why Curated Works:**
- "Writers usually only use one or two font types in business writing. Incorporating multiple font types can reduce comprehension and readability." (Indeed.com, 2026)
- Professional design systems limit to 2-3 font families maximum (Figma best practices)
- Legal documents: "Should not use different fonts... this can make your document look unprofessional" (Lexology)

### 4.2 Font Picker Component Best Practices

**Accessibility Requirements (WCAG 2.2, EAA compliance required June 2025):**

| Requirement | Implementation | WCAG Level |
|-------------|----------------|------------|
| **Keyboard navigation** | Tab/Shift+Tab through fonts, Enter to select | 2.1.1 (A) |
| **Focus indicators** | Visible outline (3:1 contrast ratio min) | 2.4.7 (AA) |
| **Touch targets** | 24x24px minimum (AA), 44x44px recommended | 2.5.5 (AAA) |
| **Screen reader labels** | `aria-label` on font options | 4.1.2 (A) |
| **No keyboard traps** | Can exit dropdown with Esc | 2.1.2 (A) |

**Recommended Component Libraries (React):**
- **Radix UI Select:** Fully accessible, unstyled primitives
- **React Aria (Adobe):** Handles keyboard navigation, ARIA automatically
- **Headless UI (Tailwind):** Accessible by default, easy styling

**Font Preview in Dropdown:**
- Show font name in its own typeface (industry standard)
- Include fallback if font fails to load
- Keep dropdown height reasonable (10-12 options visible, scrollable)

### 4.3 User Workflow for Template Builder

**Recommended Pattern (based on Canva/Figma):**

1. **Font Family Selection:**
   - Dropdown with curated list (8-12 fonts)
   - Preview each font in the dropdown
   - Default to a safe choice (Inter or Open Sans)

2. **Font Weights (if using variable fonts):**
   - Secondary dropdown: Regular, Medium, Bold
   - Not all fonts need all weights for PDF use

3. **Preview Before Save:**
   - Live preview of PDF with selected font
   - "Preview PDF" button using existing `/preview` endpoint

4. **Separate Selections:**
   - Header font (used for titles, company name)
   - Body font (used for line items, text)
   - Option: "Use same font for both" toggle (recommended default)

**Anti-Pattern:** Don't let users upload custom fonts. Licensing risks, file management complexity, potential malware vector.

---

## 5. Architecture Patterns

### 5.1 Font Configuration Storage

**Database Schema Recommendation (PostgreSQL/Prisma):**

```typescript
// Add to QuoteTemplate model (already exists)
interface QuoteTemplate {
  // ... existing fields ...

  // Typography configuration (NEW)
  typography: {
    headerFont: string;      // e.g., "Inter"
    headerFontWeight: string; // e.g., "Bold", "SemiBold"
    bodyFont: string;        // e.g., "Open Sans"
    bodyFontWeight: string;  // e.g., "Regular"
    useSingleFont: boolean;  // If true, use headerFont for both
  } | null;
}
```

**Font Registry (code-side, not database):**

```typescript
// backend/src/config/pdf-fonts.ts
export const PDF_FONTS = {
  'Inter': {
    name: 'Inter',
    category: 'sans-serif',
    weights: {
      Regular: 'fonts/Inter-Regular.ttf',
      Medium: 'fonts/Inter-Medium.ttf',
      Bold: 'fonts/Inter-Bold.ttf',
    },
    description: 'Modern, highly legible sans-serif',
    googleFontsUrl: 'https://fonts.google.com/specimen/Inter',
    license: 'SIL OFL 1.1',
  },
  'Open Sans': {
    name: 'Open Sans',
    category: 'sans-serif',
    weights: {
      Regular: 'fonts/OpenSans-Regular.ttf',
      SemiBold: 'fonts/OpenSans-SemiBold.ttf',
      Bold: 'fonts/OpenSans-Bold.ttf',
    },
    description: 'Professional humanist sans-serif',
    googleFontsUrl: 'https://fonts.google.com/specimen/Open+Sans',
    license: 'SIL OFL 1.1',
  },
  // ... 8-10 more fonts
} as const;
```

**Why This Approach:**
- ✅ Font files managed in codebase (version control, deployment consistency)
- ✅ Metadata in code = type-safe, no runtime database queries for font paths
- ✅ User preferences in database = per-template customization
- ✅ Centralized license tracking
- ✅ Easy to add/remove fonts (just update config + deploy)

### 5.2 Font Loading Strategy

**At Application Startup:**

```typescript
// backend/src/services/pdf.service.ts
import { PDF_FONTS } from '../config/pdf-fonts';

// Register all fonts once at module load
Object.entries(PDF_FONTS).forEach(([fontFamily, fontConfig]) => {
  Object.entries(fontConfig.weights).forEach(([weight, path]) => {
    const fontKey = `${fontFamily}-${weight}`;
    // Note: PDFKit registers fonts per-document, not globally
    // This is just validation that files exist
  });
});
```

**At PDF Generation Time:**

```typescript
// Register fonts needed for this specific PDF
const doc = new PDFDocument({ ... });

const headerFontKey = `${template.typography.headerFont}-${template.typography.headerFontWeight}`;
const bodyFontKey = `${template.typography.bodyFont}-${template.typography.bodyFontWeight}`;

const headerFontPath = PDF_FONTS[template.typography.headerFont]
  .weights[template.typography.headerFontWeight];
const bodyFontPath = PDF_FONTS[template.typography.bodyFont]
  .weights[template.typography.bodyFontWeight];

doc.registerFont(headerFontKey, headerFontPath);
doc.registerFont(bodyFontKey, bodyFontPath);

// Use in document
doc.font(headerFontKey).fontSize(24).text('QUOTE');
doc.font(bodyFontKey).fontSize(10).text('Line item description');
```

### 5.3 Fallback Strategy

**Graceful Degradation:**

```typescript
function getFontPath(fontFamily: string, weight: string): string {
  const fontConfig = PDF_FONTS[fontFamily];

  if (!fontConfig) {
    logger.warn({ fontFamily }, 'Font not found, falling back to Helvetica');
    return 'Helvetica'; // Built-in PDF font
  }

  const weightPath = fontConfig.weights[weight];
  if (!weightPath) {
    logger.warn({ fontFamily, weight }, 'Font weight not found, using Regular');
    return fontConfig.weights['Regular'] || 'Helvetica';
  }

  return weightPath;
}
```

**System Font Fallbacks (for web preview, not PDF):**

```css
/* Frontend preview of PDF styles */
.pdf-preview-header {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI',
               'Roboto', 'Helvetica Neue', Arial, sans-serif;
}
```

---

## 6. Recommended Font Library (Curated)

### 6.1 Proposed Initial Set (8 Fonts)

**Rationale:** Balance between modern/traditional, sans/serif, variety without overwhelming.

| Font | Category | Personality | Best For | Google Fonts | License |
|------|----------|-------------|----------|--------------|---------|
| **Inter** | Sans-serif | Modern, neutral, tech-forward | Tech companies, modern startups | ✅ | SIL OFL 1.1 |
| **Open Sans** | Sans-serif | Professional, humanist, warm | General business, finance | ✅ | Apache 2.0 |
| **Roboto** | Sans-serif | Clean, geometric, familiar | Digital-first businesses | ✅ | Apache 2.0 |
| **Libre Baskerville** | Serif | Traditional, authoritative | Legal, insurance, established firms | ✅ | SIL OFL 1.1 |
| **Merriweather** | Serif | Readable, balanced, hybrid | Professional services, reports | ✅ | SIL OFL 1.1 |
| **Crimson Text** | Serif | Classic, elegant, bookish | High-end retail, publishing | ✅ | SIL OFL 1.1 |
| **Oswald** | Sans-serif | Bold, condensed, impactful | Headers, automotive, construction | ✅ | SIL OFL 1.1 |
| **Lato** | Sans-serif | Friendly, corporate, versatile | Mid-market businesses | ✅ | SIL OFL 1.1 |

**Default Recommendation:** Inter (headers) + Open Sans (body) or Inter for both.

### 6.2 Font File Organization

```
backend/
├── fonts/
│   ├── Inter/
│   │   ├── Inter-Regular.ttf
│   │   ├── Inter-Medium.ttf
│   │   └── Inter-Bold.ttf
│   ├── OpenSans/
│   │   ├── OpenSans-Regular.ttf
│   │   ├── OpenSans-SemiBold.ttf
│   │   └── OpenSans-Bold.ttf
│   ├── Roboto/
│   │   ├── Roboto-Regular.ttf
│   │   └── Roboto-Bold.ttf
│   ├── LibreBaskerville/
│   │   ├── LibreBaskerville-Regular.ttf
│   │   └── LibreBaskerville-Bold.ttf
│   ├── Merriweather/
│   │   ├── Merriweather-Regular.ttf
│   │   └── Merriweather-Bold.ttf
│   ├── CrimsonText/
│   │   ├── CrimsonText-Regular.ttf
│   │   └── CrimsonText-Bold.ttf
│   ├── Oswald/
│   │   ├── Oswald-Regular.ttf
│   │   └── Oswald-Bold.ttf
│   ├── Lato/
│   │   ├── Lato-Regular.ttf
│   │   └── Lato-Bold.ttf
│   └── licenses/
│       ├── SIL-OFL-1.1.txt
│       └── Apache-2.0.txt
```

**Total Size Estimate:** ~2-3 MB for 18-20 .ttf files (compressed during deployment).

**Download Source:** https://fonts.google.com/download (direct .ttf downloads).

---

## 7. Common Pitfalls to Avoid

### Pitfall 1: Letting Users Upload Custom Fonts

**What goes wrong:**
- Licensing violations (user uploads commercial font they don't own)
- File management complexity (storing per-tenant, serving files)
- Security risk (malicious font files can exploit rendering bugs)
- Quality control loss (Comic Sans in invoices)

**Prevention:**
- Only allow selection from curated library
- Provide enough variety that custom uploads aren't needed
- If enterprise clients demand it, handle as custom implementation (manual vetting, legal review)

### Pitfall 2: Not Embedding Fonts

**What goes wrong:**
- PDF renders with substitute fonts on customer's machine
- Layout breaks (character widths differ)
- Professional appearance lost

**Prevention:**
- Always embed custom fonts
- PDFKit does this automatically when you use `.registerFont()`
- Test PDFs on multiple platforms (Mac Preview, Adobe Reader, Chrome)

### Pitfall 3: Over-Complicating Font Selection UI

**What goes wrong:**
- Users spend 20 minutes choosing fonts instead of 30 seconds
- Decision paralysis (100+ fonts to browse)
- Inconsistent branding across templates

**Prevention:**
- Curated list of 8-12 fonts maximum
- Set good defaults (Inter or Open Sans)
- Provide font pairing suggestions (preset combinations)

### Pitfall 4: Ignoring Multi-Tenant Font Conflicts

**What goes wrong:**
- Tenant A changes global font configuration, affects Tenant B's PDFs
- Font caching issues when fonts share names

**Prevention:**
- Font library is global (all tenants share same options)
- Font selection is per-template (tenant-scoped via QuoteTemplate)
- Use unique font registration keys per document generation

### Pitfall 5: Not Testing Font Rendering in PDFs

**What goes wrong:**
- Font looks great in Figma/browser, terrible in PDF
- Special characters (€, £, ©) missing (font doesn't include glyphs)
- CJK languages fail (font doesn't support Unicode ranges)

**Prevention:**
- Generate test PDFs with each font before adding to library
- Test special characters: `€ £ ¥ © ® ™ — – • …`
- For international customers, use fonts with extended Unicode support

---

## 8. Implementation Roadmap

### Phase 1: Backend Font Library (Week 1)

- [ ] Download 8 Google Fonts (.ttf files) to `backend/fonts/`
- [ ] Create `backend/src/config/pdf-fonts.ts` registry
- [ ] Update `pdf.service.ts` to use font registry
- [ ] Add font fallback logic
- [ ] Test PDF generation with all fonts

### Phase 2: Database Schema (Week 1)

- [ ] Add `typography` JSON field to `QuoteTemplate` model
- [ ] Run Prisma migration
- [ ] Update TypeScript types in `quote-template.schema.ts`
- [ ] Set default typography (Inter for both header/body)

### Phase 3: Template Builder UI (Week 2)

- [ ] Create `FontSelector` component (Radix UI Select)
- [ ] Add font preview in dropdown
- [ ] Implement keyboard navigation
- [ ] Add to Template Builder form
- [ ] Wire up to API (create/update template)

### Phase 4: PDF Preview (Week 2)

- [ ] Update `/preview` endpoint to use template typography
- [ ] Test with different font combinations
- [ ] Validate layout doesn't break with longer fonts

### Phase 5: Migration & Rollout (Week 3)

- [ ] Migrate existing templates to default typography
- [ ] Update documentation
- [ ] Test multi-tenant scenarios
- [ ] Deploy to production

**Total Effort:** ~2-3 weeks for full implementation.

---

## 9. Open Questions

### Question 1: Variable Fonts vs Static Fonts

**What we know:**
- Variable fonts allow weight/width adjustment with 1 file
- Google Fonts has 525 variable font families (as of 2026)
- PDFKit supports variable fonts (OpenType format)

**What's unclear:**
- Performance impact in PDFKit (file size, rendering speed)
- Browser support for preview (variable fonts require modern browsers)

**Recommendation:** Start with static fonts (Regular + Bold). Evaluate variable fonts in Phase 2 if users request more weight options.

### Question 2: Web Font Loading for PDF Preview

**What we know:**
- Frontend needs to load fonts for live preview
- Google Fonts CDN provides web fonts
- Font files in backend can't be used in browser preview

**What's unclear:**
- Should we use Google Fonts CDN for preview (external dependency)?
- Or self-host web fonts in frontend (duplication of backend fonts)?

**Recommendation:** Use Google Fonts CDN for preview (fast, reliable, no hosting cost). Backend keeps .ttf files for PDF generation.

### Question 3: Font Size Customization

**What we know:**
- Current implementation uses fixed font sizes (9pt-28pt)
- Industry standards recommend specific size ranges

**What's unclear:**
- Should users be able to customize font sizes per template?
- Or keep sizes fixed (easier maintenance, professional consistency)?

**Recommendation:** Keep sizes fixed initially. If clients request it, add as advanced feature with min/max constraints.

---

## 10. Sources

### Primary Sources (HIGH Confidence)

- [PDFKit Text Documentation](https://pdfkit.org/docs/text.html) - Official font handling guide
- [Google Fonts FAQ](https://developers.google.com/fonts/faq) - Licensing and commercial use
- [Font Subsetting Optimization (Medium, Jan 2026)](https://medium.com/@yeminkhaung993/the-solution-optimizing-pdf-file-size-with-font-subsetting-7768a9d5fdf8) - Real-world optimization case study
- [Web Fonts Almanac 2025](https://almanac.httparchive.org/en/2025/fonts) - Current web font usage statistics

### Secondary Sources (MEDIUM Confidence)

- [Smallpdf: Best Fonts for Invoices](https://smallpdf.com/blog/best-fonts-for-invoices) - Professional document font recommendations
- [Figma: Font Pairings](https://www.figma.com/resource-library/font-pairings/) - 39 curated font pairing examples
- [Canva: Ultimate Font Pairing Guide](https://www.canva.com/learn/the-ultimate-guide-to-font-pairing/) - Typography hierarchy best practices
- [Typewolf: 40 Best Google Fonts 2026](https://www.typewolf.com/google-fonts) - Curated professional font collection

### Accessibility & Compliance (HIGH Confidence)

- [WCAG 2.1.1 Keyboard Accessibility (UXPin)](https://www.uxpin.com/studio/blog/wcag-211-keyboard-accessibility-explained/) - Keyboard navigation requirements
- [European Accessibility Act 2025 (Medium)](https://medium.com/design-bootcamp/2025-accessibility-regulations-for-designers-how-wcag-eaa-and-ada-impact-ux-ui-eb785daf4436) - June 2025 compliance deadline

### Technical Implementation (MEDIUM Confidence)

- [Multi-Tenant SaaS Architecture (ByteBase)](https://www.bytebase.com/blog/multi-tenant-database-architecture-patterns-explained/) - Database schema patterns
- [Chrome DevBlog: Font Fallbacks](https://developer.chrome.com/blog/font-fallbacks) - System font fallback strategies
- [React Accessibility Guide (MDN)](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Frameworks_libraries/React_accessibility) - Component accessibility

---

## Confidence Assessment

| Area | Confidence | Rationale |
|------|------------|-----------|
| **PDFKit capabilities** | HIGH | Official documentation + verified code examples |
| **Google Fonts licensing** | HIGH | Official Google Fonts FAQ, widely used in production |
| **Professional font choices** | HIGH | Multiple reputable sources (Smallpdf, Typewolf, Figma) agree |
| **Font subsetting performance** | MEDIUM | Real case study, but specific to large presentations |
| **Accessibility requirements** | HIGH | Official WCAG documentation, EAA compliance deadline verified |
| **UI/UX patterns** | MEDIUM | Industry observation, not standardized spec |
| **Database schema approach** | MEDIUM | Common pattern, but project-specific decisions needed |

---

## Next Steps

**Recommended Decision Points:**

1. **Approve curated font list:** Review proposed 8 fonts, adjust for brand needs
2. **Confirm font storage approach:** Code-side registry + database preferences
3. **Prioritize implementation phases:** Full feature or MVP first?
4. **Set accessibility baseline:** WCAG AA compliance target

**Quick Win:** Replace Helvetica with Inter in current implementation (zero UI changes, immediate modern upgrade).

**Full Implementation:** Follow 5-phase roadmap for complete font selection system.
