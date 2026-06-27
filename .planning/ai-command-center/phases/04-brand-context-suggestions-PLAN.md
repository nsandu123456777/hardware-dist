# Phase 4: Brand Context & Suggestions - Execution Plan

**Phase:** 4 of 5
**Status:** Ready
**Prerequisites:** Phase 3 (Streaming Integration) complete

---

## Objective

Add brand awareness to the command center with a brand selector, brand context display, and contextual prompt suggestions. This makes the AI assistant brand-aware and helps users get started with relevant prompts.

---

## Architecture Compliance Checklist

Before implementation, verify adherence to patterns:

- [ ] Reuse existing useBrands hook
- [ ] Follow existing dropdown/select patterns
- [ ] Suggestions component follows chip/tag patterns
- [ ] Sidebar follows existing drawer/sheet patterns
- [ ] No new global state - pass brand via props or context

---

## Tasks

### Task 4.1: Create Layout Directory Structure

**Action:** Create layout directory

```bash
mkdir -p frontend/src/components/ai-command-center/layout
touch frontend/src/components/ai-command-center/layout/index.ts
```

---

### Task 4.2: Create CommandCenterHeader Component

**File:** `src/components/ai-command-center/layout/CommandCenterHeader.tsx`

**Purpose:** Header with brand selector and actions

**Interface:**
```typescript
interface CommandCenterHeaderProps {
  selectedBrandId: string | null;
  onBrandChange: (brandId: string | null) => void;
  onClear: () => void;
  onToggleSidebar?: () => void;
  className?: string;
}
```

**Structure:**
```tsx
function CommandCenterHeader({
  selectedBrandId,
  onBrandChange,
  onClear,
  onToggleSidebar,
  className,
}: CommandCenterHeaderProps) {
  const { data: brands, isLoading } = useBrands();

  return (
    <header className={cn('border-b px-4 py-3 flex items-center justify-between', className)}>
      <div className="flex items-center gap-3">
        <Sparkles className="h-5 w-5 text-primary" />
        <h1 className="text-sm font-semibold">AI Marketing Assistant</h1>
      </div>

      <div className="flex items-center gap-2">
        {/* Brand Selector */}
        <Select value={selectedBrandId || ''} onValueChange={(v) => onBrandChange(v || null)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Select brand..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">No brand</SelectItem>
            {brands?.map((brand) => (
              <SelectItem key={brand.id} value={brand.id}>
                {brand.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Brand sidebar toggle */}
        {selectedBrandId && (
          <Button variant="ghost" size="icon" onClick={onToggleSidebar}>
            <Info className="h-4 w-4" />
          </Button>
        )}

        {/* Clear conversation */}
        <Button variant="ghost" size="sm" onClick={onClear}>
          <RotateCcw className="h-4 w-4 mr-1" />
          Clear
        </Button>
      </div>
    </header>
  );
}
```

---

### Task 4.3: Create BrandSidebar Component

**File:** `src/components/ai-command-center/layout/BrandSidebar.tsx`

**Purpose:** Collapsible sidebar showing brand guidelines

**Interface:**
```typescript
interface BrandSidebarProps {
  brandId: string;
  isOpen: boolean;
  onClose: () => void;
  className?: string;
}
```

**Structure:**
```tsx
function BrandSidebar({ brandId, isOpen, onClose, className }: BrandSidebarProps) {
  const { data: brand, isLoading } = useBrand(brandId);

  if (!isOpen) return null;

  return (
    <div className={cn('w-80 border-l bg-muted/30 flex flex-col', className)}>
      <div className="p-4 border-b flex items-center justify-between">
        <h2 className="text-sm font-semibold">Brand Guidelines</h2>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      {isLoading ? (
        <div className="p-4"><Skeleton /></div>
      ) : brand ? (
        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          {/* Brand Colors */}
          <div>
            <h3 className="text-xs font-medium text-muted-foreground mb-2">Colors</h3>
            <div className="flex gap-2">
              {brand.colors?.map((color, i) => (
                <div
                  key={i}
                  className="h-8 w-8 rounded border"
                  style={{ backgroundColor: color }}
                  title={color}
                />
              ))}
            </div>
          </div>

          {/* Voice & Tone */}
          <div>
            <h3 className="text-xs font-medium text-muted-foreground mb-2">Voice & Tone</h3>
            <div className="flex flex-wrap gap-1">
              {brand.tone?.map((tone, i) => (
                <Badge key={i} variant="secondary">{tone}</Badge>
              ))}
            </div>
          </div>

          {/* Guidelines */}
          {brand.guidelines && (
            <div>
              <h3 className="text-xs font-medium text-muted-foreground mb-2">Guidelines</h3>
              <p className="text-xs text-muted-foreground">{brand.guidelines}</p>
            </div>
          )}

          {/* Keywords */}
          {brand.keywords?.length > 0 && (
            <div>
              <h3 className="text-xs font-medium text-muted-foreground mb-2">Keywords</h3>
              <div className="flex flex-wrap gap-1">
                {brand.keywords.map((kw, i) => (
                  <Badge key={i} variant="outline" className="text-xs">{kw}</Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="p-4 text-sm text-muted-foreground">Brand not found</div>
      )}
    </div>
  );
}
```

---

### Task 4.4: Create PromptSuggestions Component

**File:** `src/components/ai-command-center/primitives/PromptSuggestions.tsx`

**Purpose:** Display suggested prompts when chat is empty

**Interface:**
```typescript
interface PromptSuggestionsProps {
  brandId?: string;
  onSelect: (prompt: string) => void;
  className?: string;
}
```

**Structure:**
```tsx
function PromptSuggestions({ brandId, onSelect, className }: PromptSuggestionsProps) {
  const suggestions = usePromptSuggestions(brandId);

  return (
    <div className={cn('flex flex-col items-center justify-center h-full p-8', className)}>
      <Sparkles className="h-12 w-12 text-muted-foreground/50 mb-4" />
      <h2 className="text-lg font-medium mb-2">AI Marketing Assistant</h2>
      <p className="text-sm text-muted-foreground mb-6 text-center max-w-md">
        Generate images, write copy, create subject lines, and check brand compliance.
      </p>

      <div className="grid grid-cols-2 gap-3 max-w-lg">
        {suggestions.map((suggestion, i) => (
          <button
            key={i}
            onClick={() => onSelect(suggestion.prompt)}
            className="p-3 text-left rounded-lg border hover:bg-muted transition-colors"
          >
            <div className="flex items-center gap-2 mb-1">
              {suggestion.icon}
              <span className="text-xs font-medium">{suggestion.category}</span>
            </div>
            <p className="text-sm text-muted-foreground line-clamp-2">
              {suggestion.prompt}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
```

---

### Task 4.5: Create usePromptSuggestions Hook

**File:** `src/components/ai-command-center/hooks/usePromptSuggestions.ts`

**Purpose:** Generate contextual prompt suggestions

**Interface:**
```typescript
interface PromptSuggestion {
  category: string;
  prompt: string;
  icon: React.ReactNode;
}

function usePromptSuggestions(brandId?: string): PromptSuggestion[];
```

**Implementation:**
```typescript
function usePromptSuggestions(brandId?: string): PromptSuggestion[] {
  const { data: brand } = useBrand(brandId);

  return useMemo(() => {
    const baseSuggestions: PromptSuggestion[] = [
      {
        category: 'Image',
        prompt: 'Create a promotional image for our summer sale event',
        icon: <ImageIcon className="h-4 w-4" />,
      },
      {
        category: 'Copy',
        prompt: 'Write engaging email copy for our new vehicle arrivals',
        icon: <FileText className="h-4 w-4" />,
      },
      {
        category: 'Subject Lines',
        prompt: 'Generate 5 subject lines for our service appointment reminder',
        icon: <Mail className="h-4 w-4" />,
      },
      {
        category: 'Compliance',
        prompt: 'Check if this copy matches our brand guidelines',
        icon: <CheckCircle className="h-4 w-4" />,
      },
    ];

    // Automotive-specific suggestions
    const automotiveSuggestions: PromptSuggestion[] = [
      {
        category: 'Vehicle Spotlight',
        prompt: 'Create a spotlight for our featured vehicle of the week',
        icon: <Car className="h-4 w-4" />,
      },
      {
        category: 'Inventory Promo',
        prompt: 'Write promotional copy for our certified pre-owned inventory',
        icon: <Tag className="h-4 w-4" />,
      },
    ];

    // Brand-specific customization
    if (brand) {
      return [
        {
          category: 'Brand Copy',
          prompt: `Write ${brand.name} branded copy for a promotional campaign`,
          icon: <Palette className="h-4 w-4" />,
        },
        ...automotiveSuggestions,
        ...baseSuggestions.slice(0, 2),
      ];
    }

    return [...baseSuggestions, ...automotiveSuggestions].slice(0, 4);
  }, [brand]);
}
```

---

### Task 4.6: Create useBrand Hook (if not exists)

**File:** `src/hooks/api/useBrands.ts` (check existing)

**Verify existing hooks:**
- `useBrands()` - list all brands
- `useBrand(id)` - get single brand

**If missing, add:**
```typescript
export function useBrand(brandId: string | undefined) {
  return useQuery({
    queryKey: ['brand', brandId],
    queryFn: async () => {
      if (!brandId) return null;
      const response = await api.get(`/brands/${brandId}`);
      return response.data;
    },
    enabled: !!brandId,
  });
}
```

---

### Task 4.7: Update MarketingCommandCenter

**File:** `src/components/ai-command-center/MarketingCommandCenter.tsx`

**Add brand state and integration:**
```tsx
function MarketingCommandCenter({ initialBrandId, className }: Props) {
  const [selectedBrandId, setSelectedBrandId] = useState<string | null>(initialBrandId || null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const {
    messages,
    isStreaming,
    error,
    sendMessage,
    cancelStream,
    clearMessages,
  } = useMessageOrchestrator({ brandId: selectedBrandId || undefined });

  const handlePromptSelect = (prompt: string) => {
    sendMessage(prompt);
  };

  return (
    <div className={cn('flex h-full', className)}>
      <div className="flex flex-col flex-1">
        <CommandCenterHeader
          selectedBrandId={selectedBrandId}
          onBrandChange={setSelectedBrandId}
          onClear={clearMessages}
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        />

        <ThreadContainer className="flex-1">
          {messages.length === 0 ? (
            <PromptSuggestions
              brandId={selectedBrandId || undefined}
              onSelect={handlePromptSelect}
            />
          ) : (
            messages.map((msg) => (
              <MessageBubble key={msg.id} {...msg} />
            ))
          )}
          {/* ... thinking indicator, error display */}
        </ThreadContainer>

        <div className="border-t p-4">
          <ComposerInput
            onSubmit={sendMessage}
            disabled={isStreaming}
            placeholder={
              selectedBrandId
                ? 'Ask me to create brand-aligned marketing content...'
                : 'Ask me to create images, write copy, or check brand compliance...'
            }
          />
        </div>
      </div>

      {selectedBrandId && (
        <BrandSidebar
          brandId={selectedBrandId}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />
      )}
    </div>
  );
}
```

---

### Task 4.8: Update Barrel Exports

**File:** `src/components/ai-command-center/layout/index.ts`

```typescript
export { CommandCenterHeader } from './CommandCenterHeader';
export { BrandSidebar } from './BrandSidebar';
```

**File:** `src/components/ai-command-center/primitives/index.ts`

Add:
```typescript
export { PromptSuggestions } from './PromptSuggestions';
```

**File:** `src/components/ai-command-center/hooks/index.ts`

Add:
```typescript
export { usePromptSuggestions } from './usePromptSuggestions';
```

**File:** `src/components/ai-command-center/index.ts`

Add:
```typescript
export * from './layout';
```

---

## Verification Checklist

After implementation, verify:

- [ ] Brand selector shows all available brands
- [ ] Selecting brand passes brandId to streaming requests
- [ ] Brand sidebar opens and shows guidelines
- [ ] Prompt suggestions appear when chat is empty
- [ ] Clicking suggestion sends message
- [ ] Suggestions change based on selected brand
- [ ] Automotive suggestions appear
- [ ] TypeScript compiles without errors
- [ ] Sidebar closes properly

---

## Files Modified/Created

**Created:**
- `src/components/ai-command-center/layout/index.ts`
- `src/components/ai-command-center/layout/CommandCenterHeader.tsx`
- `src/components/ai-command-center/layout/BrandSidebar.tsx`
- `src/components/ai-command-center/primitives/PromptSuggestions.tsx`
- `src/components/ai-command-center/hooks/usePromptSuggestions.ts`

**Modified:**
- `src/components/ai-command-center/MarketingCommandCenter.tsx`
- `src/components/ai-command-center/index.ts`
- `src/components/ai-command-center/primitives/index.ts`
- `src/components/ai-command-center/hooks/index.ts`
- `src/hooks/api/useBrands.ts` (if useBrand missing)

---

## Rollback Plan

If issues arise:
1. Revert MarketingCommandCenter to Phase 3 state
2. Delete layout directory
3. Remove PromptSuggestions and usePromptSuggestions
4. Update barrel exports

---

## Next Phase

Phase 5: Polish & Migration - Add conversation persistence, keyboard shortcuts, accessibility, and deprecate old UI.
