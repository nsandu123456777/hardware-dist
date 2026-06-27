# Phase 2: Tool Result UI - Execution Plan

**Phase:** 2 of 5
**Status:** Ready
**Prerequisites:** Phase 1 (Core Primitives) complete

---

## Objective

Create interactive, visually rich components for displaying AI tool results. Each tool type (image generation, copy generation, subject lines, brand compliance) gets a dedicated UI component that handles loading, success, and error states.

---

## Architecture Compliance Checklist

Before implementation, verify adherence to ARCHITECTURE_PATTERNS.md:

- [ ] Components in `ai-command-center/tools/` directory
- [ ] Each component handles loading/success/error states
- [ ] Actions (copy, download, regenerate) use existing patterns
- [ ] Icons from lucide-react
- [ ] Toast notifications via sonner
- [ ] cn() for all className merging

---

## Tasks

### Task 2.1: Create Tools Directory Structure

**Action:** Create the tools directory

```bash
mkdir -p frontend/src/components/ai-command-center/tools
touch frontend/src/components/ai-command-center/tools/index.ts
```

**Files Created:**
- `src/components/ai-command-center/tools/index.ts`

---

### Task 2.2: Create ToolResultRenderer Component

**File:** `src/components/ai-command-center/tools/ToolResultRenderer.tsx`

**Purpose:** Dynamic router that renders the appropriate tool UI based on tool name

**Interface:**
```typescript
interface ToolResultRendererProps {
  toolName: string;
  result: unknown;
  status: 'pending' | 'complete' | 'error';
  onRegenerate?: () => void;
  className?: string;
}
```

**Behavior:**
- Switch on `toolName` to render appropriate component
- Map tool names: `generate_image` → ImageGenerationUI, etc.
- Handle unknown tools gracefully (show JSON)
- Pass status and callbacks to child components

**Tool Name Mapping:**
```typescript
const TOOL_COMPONENTS: Record<string, React.ComponentType<ToolUIProps>> = {
  'generate_image': ImageGenerationUI,
  'generate_copy': CopyGenerationUI,
  'generate_subject_lines': SubjectLineUI,
  'check_brand_compliance': BrandComplianceUI,
};
```

**Pattern Reference:** Dynamic component rendering pattern

---

### Task 2.3: Create ImageGenerationUI Component

**File:** `src/components/ai-command-center/tools/ImageGenerationUI.tsx`

**Purpose:** Display generated images with actions

**Interface:**
```typescript
interface ImageGenerationUIProps {
  result: ImageGenerationResult | null;
  status: 'pending' | 'complete' | 'error';
  error?: string;
  onRegenerate?: () => void;
  className?: string;
}

interface ImageGenerationResult {
  images: Array<{
    url: string;
    width: number;
    height: number;
  }>;
  model: string;
  promptUsed: string;
  cost: number;
}
```

**States:**

**Pending:**
- Skeleton loader with aspect ratio placeholder
- "Generating image..." text
- Subtle pulse animation

**Complete:**
- Image display with aspect ratio preservation
- Hover overlay with actions
- Actions: Download, Copy URL, Regenerate, Expand (lightbox)
- Metadata: model, dimensions, cost (collapsible)

**Error:**
- Error icon with message
- Retry button

**Styling:**
- Card container with rounded corners
- Image max-height constraint
- Action buttons in overlay or below image
- Use existing Button component with variants

**Pattern Reference:** Similar to existing image display patterns

---

### Task 2.4: Create CopyGenerationUI Component

**File:** `src/components/ai-command-center/tools/CopyGenerationUI.tsx`

**Purpose:** Display generated copy with editing and compliance

**Interface:**
```typescript
interface CopyGenerationUIProps {
  result: CopyGenerationResult | null;
  status: 'pending' | 'complete' | 'error';
  error?: string;
  onRegenerate?: () => void;
  className?: string;
}

interface CopyGenerationResult {
  variations: Array<{
    content: string;
    format: 'plain' | 'html' | 'markdown';
  }>;
  brandScore?: number;
  model: string;
  tokensUsed: number;
  cost: number;
}
```

**States:**

**Pending:**
- Skeleton text lines (3-5 lines)
- "Writing copy..." text

**Complete:**
- Formatted text display (respect format type)
- If multiple variations: tabbed or carousel view
- Brand compliance score badge (if available)
- Actions: Copy to Clipboard, Regenerate
- Expandable metadata section

**Error:**
- Error message with retry

**Styling:**
- Card with subtle border
- Typography matching prose styles
- Copy button with success feedback (checkmark)
- Brand score as colored badge (green/yellow/red)

**Pattern Reference:** Copy display in existing AI components

---

### Task 2.5: Create SubjectLineUI Component

**File:** `src/components/ai-command-center/tools/SubjectLineUI.tsx`

**Purpose:** Display subject line variations with selection

**Interface:**
```typescript
interface SubjectLineUIProps {
  result: SubjectLineResult | null;
  status: 'pending' | 'complete' | 'error';
  error?: string;
  onRegenerate?: () => void;
  onSelect?: (subjectLine: string) => void;
  className?: string;
}

interface SubjectLineResult {
  subjectLines: Array<{
    text: string;
    score?: number;
  }>;
  model: string;
  cost: number;
}
```

**States:**

**Pending:**
- Skeleton list items (3-5 items)
- "Generating subject lines..." text

**Complete:**
- List of subject lines as selectable items
- Optional score badge per line
- Click to select (highlight)
- Actions per line: Copy, Use in A/B Test
- Regenerate button for all

**Error:**
- Error with retry

**Styling:**
- Vertical list with hover states
- Selected state: primary border/background
- Score as small badge
- Icons: Copy, TestTube (A/B)

**Pattern Reference:** List selection patterns in codebase

---

### Task 2.6: Create BrandComplianceUI Component

**File:** `src/components/ai-command-center/tools/BrandComplianceUI.tsx`

**Purpose:** Display brand compliance analysis results

**Interface:**
```typescript
interface BrandComplianceUIProps {
  result: BrandComplianceResult | null;
  status: 'pending' | 'complete' | 'error';
  error?: string;
  className?: string;
}

interface BrandComplianceResult {
  score: number;
  analysis: {
    toneAlignment: number;
    vocabularyMatch: number;
    styleConsistency: number;
  };
  suggestions?: string[];
  checkedContent: string;
}
```

**States:**

**Pending:**
- Circular progress placeholder
- "Checking brand compliance..." text

**Complete:**
- Large score display (circular or numeric)
- Breakdown bars for sub-scores
- Suggestions list (if any)
- Collapsible: original content checked

**Error:**
- Error with message

**Styling:**
- Score color: green (>80), yellow (50-80), red (<50)
- Progress bars for breakdown
- Suggestions as bullet list
- Compact card design

**Pattern Reference:** Score/metric display patterns

---

### Task 2.7: Create Shared ToolCard Component

**File:** `src/components/ai-command-center/tools/ToolCard.tsx`

**Purpose:** Shared wrapper for consistent tool result styling

**Interface:**
```typescript
interface ToolCardProps {
  title: string;
  icon: React.ReactNode;
  status: 'pending' | 'complete' | 'error';
  onRegenerate?: () => void;
  children: React.ReactNode;
  className?: string;
}
```

**Behavior:**
- Consistent header with icon and title
- Status indicator (spinner, check, x)
- Collapsible/expandable
- Regenerate button in header (if provided)

**Styling:**
- Card component base
- Header with flex layout
- Subtle animations for state changes

---

### Task 2.8: Create Barrel Exports

**File:** `src/components/ai-command-center/tools/index.ts`

```typescript
export { ToolResultRenderer } from './ToolResultRenderer';
export { ImageGenerationUI } from './ImageGenerationUI';
export { CopyGenerationUI } from './CopyGenerationUI';
export { SubjectLineUI } from './SubjectLineUI';
export { BrandComplianceUI } from './BrandComplianceUI';
export { ToolCard } from './ToolCard';
```

**Update:** `src/components/ai-command-center/index.ts`

```typescript
export * from './primitives';
export * from './tools';
export * from './hooks';
```

---

### Task 2.9: Update MessageBubble for Tool Results

**File:** `src/components/ai-command-center/primitives/MessageBubble.tsx`

**Changes:**
- Import ToolResultRenderer
- Render tool results after message content
- Map toolResults array to ToolResultRenderer components

```typescript
{toolResults?.map((tool) => (
  <ToolResultRenderer
    key={tool.id}
    toolName={tool.name}
    result={tool.result}
    status={tool.status}
    onRegenerate={() => onToolRegenerate?.(tool.id)}
  />
))}
```

---

## Verification Checklist

After implementation, verify:

- [ ] All tool components render without errors
- [ ] TypeScript compiles with zero errors
- [ ] ImageGenerationUI shows image with actions
- [ ] CopyGenerationUI displays formatted text
- [ ] SubjectLineUI allows selection
- [ ] BrandComplianceUI shows score breakdown
- [ ] ToolResultRenderer routes correctly
- [ ] Pending states show appropriate loaders
- [ ] Error states show retry option
- [ ] MessageBubble integrates tool results

---

## Files Modified/Created

**Created:**
- `src/components/ai-command-center/tools/index.ts`
- `src/components/ai-command-center/tools/ToolResultRenderer.tsx`
- `src/components/ai-command-center/tools/ImageGenerationUI.tsx`
- `src/components/ai-command-center/tools/CopyGenerationUI.tsx`
- `src/components/ai-command-center/tools/SubjectLineUI.tsx`
- `src/components/ai-command-center/tools/BrandComplianceUI.tsx`
- `src/components/ai-command-center/tools/ToolCard.tsx`

**Modified:**
- `src/components/ai-command-center/primitives/MessageBubble.tsx`
- `src/components/ai-command-center/index.ts`

---

## Rollback Plan

If issues arise:
1. Revert MessageBubble changes
2. Delete `src/components/ai-command-center/tools/` directory
3. Update index.ts to remove tools export

---

## Next Phase

Phase 3: Streaming Integration - Connect UI to backend streaming API with full event handling.
