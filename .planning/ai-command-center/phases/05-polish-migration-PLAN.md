# Phase 5: Polish & Migration - Execution Plan

**Phase:** 5 of 5
**Status:** Ready
**Prerequisites:** Phase 4 (Brand Context & Suggestions) complete

---

## Objective

Complete the AI Marketing Command Center with conversation persistence, keyboard shortcuts, accessibility improvements, performance optimization, and migration from the old AI agent UI.

---

## Architecture Compliance Checklist

Before implementation, verify adherence to patterns:

- [ ] LocalStorage follows existing persistence patterns
- [ ] Keyboard shortcuts don't conflict with existing shortcuts
- [ ] Accessibility follows WCAG AA guidelines
- [ ] Performance profiled before optimization
- [ ] Migration is incremental, not breaking

---

## Tasks

### Task 5.1: Create useConversationHistory Hook

**File:** `src/components/ai-command-center/hooks/useConversationHistory.ts`

**Purpose:** Persist and restore conversation history

**Interface:**
```typescript
interface ConversationHistoryOptions {
  maxConversations?: number;  // default: 10
  storageKey?: string;        // default: 'ai_command_center_history'
}

interface SavedConversation {
  id: string;
  messages: Message[];
  brandId: string | null;
  createdAt: string;
  updatedAt: string;
  title: string;  // First user message or "New conversation"
}

interface UseConversationHistoryReturn {
  conversations: SavedConversation[];
  currentConversationId: string | null;
  saveConversation: (messages: Message[], brandId: string | null) => void;
  loadConversation: (id: string) => Message[];
  deleteConversation: (id: string) => void;
  createNewConversation: () => void;
  generateTitle: (messages: Message[]) => string;
}

function useConversationHistory(options?: ConversationHistoryOptions): UseConversationHistoryReturn;
```

**Implementation:**
```typescript
function useConversationHistory(options: ConversationHistoryOptions = {}) {
  const { maxConversations = 10, storageKey = 'ai_command_center_history' } = options;
  const [conversations, setConversations] = useState<SavedConversation[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);

  // Load from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      try {
        setConversations(JSON.parse(stored));
      } catch (e) {
        console.error('Failed to parse conversation history');
      }
    }
  }, [storageKey]);

  // Save to localStorage on change
  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(conversations));
  }, [conversations, storageKey]);

  const saveConversation = useCallback((messages: Message[], brandId: string | null) => {
    if (messages.length === 0) return;

    setConversations(prev => {
      const existing = prev.find(c => c.id === currentId);
      const title = generateTitle(messages);
      const now = new Date().toISOString();

      if (existing) {
        return prev.map(c =>
          c.id === currentId
            ? { ...c, messages, brandId, updatedAt: now, title }
            : c
        );
      }

      const newConversation: SavedConversation = {
        id: generateId(),
        messages,
        brandId,
        createdAt: now,
        updatedAt: now,
        title,
      };

      setCurrentId(newConversation.id);
      return [newConversation, ...prev].slice(0, maxConversations);
    });
  }, [currentId, maxConversations]);

  // ... other methods

  return {
    conversations,
    currentConversationId: currentId,
    saveConversation,
    loadConversation,
    deleteConversation,
    createNewConversation,
    generateTitle,
  };
}
```

---

### Task 5.2: Create ConversationList Component

**File:** `src/components/ai-command-center/layout/ConversationList.tsx`

**Purpose:** Display and manage saved conversations

**Interface:**
```typescript
interface ConversationListProps {
  conversations: SavedConversation[];
  currentId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onNew: () => void;
  className?: string;
}
```

**Structure:**
```tsx
function ConversationList({ conversations, currentId, onSelect, onDelete, onNew, className }: Props) {
  return (
    <div className={cn('flex flex-col', className)}>
      <Button onClick={onNew} variant="outline" className="mb-2">
        <Plus className="h-4 w-4 mr-2" />
        New conversation
      </Button>

      <div className="space-y-1">
        {conversations.map((conv) => (
          <div
            key={conv.id}
            className={cn(
              'flex items-center justify-between p-2 rounded cursor-pointer hover:bg-muted',
              currentId === conv.id && 'bg-muted'
            )}
            onClick={() => onSelect(conv.id)}
          >
            <div className="flex-1 min-w-0">
              <p className="text-sm truncate">{conv.title}</p>
              <p className="text-xs text-muted-foreground">
                {formatRelativeTime(conv.updatedAt)}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={(e) => { e.stopPropagation(); onDelete(conv.id); }}
            >
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
```

---

### Task 5.3: Add Keyboard Shortcuts

**File:** `src/components/ai-command-center/hooks/useKeyboardShortcuts.ts`

**Purpose:** Handle keyboard shortcuts for command center

**Shortcuts:**
- `Cmd/Ctrl + Enter` - Submit message
- `Cmd/Ctrl + K` - Focus composer
- `Cmd/Ctrl + N` - New conversation
- `Escape` - Cancel streaming / blur input

**Interface:**
```typescript
interface UseKeyboardShortcutsOptions {
  onSubmit?: () => void;
  onFocusComposer?: () => void;
  onNewConversation?: () => void;
  onCancel?: () => void;
  enabled?: boolean;
}

function useKeyboardShortcuts(options: UseKeyboardShortcutsOptions): void;
```

**Implementation:**
```typescript
function useKeyboardShortcuts({
  onSubmit,
  onFocusComposer,
  onNewConversation,
  onCancel,
  enabled = true,
}: UseKeyboardShortcutsOptions) {
  useEffect(() => {
    if (!enabled) return;

    function handleKeyDown(e: KeyboardEvent) {
      const isModKey = e.metaKey || e.ctrlKey;

      if (isModKey && e.key === 'Enter') {
        e.preventDefault();
        onSubmit?.();
      } else if (isModKey && e.key === 'k') {
        e.preventDefault();
        onFocusComposer?.();
      } else if (isModKey && e.key === 'n') {
        e.preventDefault();
        onNewConversation?.();
      } else if (e.key === 'Escape') {
        onCancel?.();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [enabled, onSubmit, onFocusComposer, onNewConversation, onCancel]);
}
```

---

### Task 5.4: Accessibility Improvements

**File:** Multiple files

**Changes:**

1. **ThreadContainer.tsx - Live region:**
```tsx
<div
  role="log"
  aria-live="polite"
  aria-label="Conversation messages"
  className={cn('...', className)}
>
  {children}
</div>
```

2. **MessageBubble.tsx - Message semantics:**
```tsx
<article
  role="article"
  aria-label={`${role} message`}
  className={cn('...', className)}
>
  {/* ... */}
</article>
```

3. **ComposerInput.tsx - Input labels:**
```tsx
<label htmlFor="composer-input" className="sr-only">
  Type your message
</label>
<textarea
  id="composer-input"
  aria-label="Message input"
  aria-describedby="composer-hint"
  // ...
/>
<span id="composer-hint" className="sr-only">
  Press Enter to send, Shift+Enter for new line
</span>
```

4. **ThinkingIndicator.tsx - Status announcement:**
```tsx
<div role="status" aria-label="AI is thinking">
  <span className="sr-only">AI is generating a response</span>
  {/* animated dots */}
</div>
```

5. **StreamingText.tsx - Announce completion:**
```tsx
{!isStreaming && (
  <span className="sr-only" role="status">
    Response complete
  </span>
)}
```

6. **Focus management:**
```typescript
// After message sent, keep focus on input
useEffect(() => {
  if (!isStreaming) {
    inputRef.current?.focus();
  }
}, [isStreaming]);
```

---

### Task 5.5: Performance Optimization

**Changes:**

1. **Memoize message components:**
```tsx
const MemoizedMessageBubble = React.memo(MessageBubble, (prev, next) => {
  return (
    prev.content === next.content &&
    prev.isStreaming === next.isStreaming &&
    prev.toolResults?.length === next.toolResults?.length
  );
});
```

2. **Virtualize long conversations:**
```tsx
// Only if conversations exceed 50 messages
import { Virtuoso } from 'react-virtuoso';

{messages.length > 50 ? (
  <Virtuoso
    data={messages}
    itemContent={(index, msg) => <MessageBubble key={msg.id} {...msg} />}
    followOutput="smooth"
  />
) : (
  messages.map((msg) => <MessageBubble key={msg.id} {...msg} />)
)}
```

3. **Lazy load tool components:**
```tsx
const ImageGenerationUI = React.lazy(() => import('./ImageGenerationUI'));
const CopyGenerationUI = React.lazy(() => import('./CopyGenerationUI'));
// etc.

// In ToolResultRenderer
<Suspense fallback={<Skeleton />}>
  <Component {...props} />
</Suspense>
```

4. **Debounce auto-save:**
```typescript
const debouncedSave = useMemo(
  () => debounce(saveConversation, 1000),
  [saveConversation]
);

useEffect(() => {
  debouncedSave(messages, brandId);
}, [messages, brandId, debouncedSave]);
```

---

### Task 5.6: Progress Indicators for Long Operations

**File:** `src/components/ai-command-center/tools/ImageGenerationUI.tsx`

**Add progress simulation:**
```tsx
function ImageGenerationUI({ status, ... }: Props) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (status === 'pending') {
      setProgress(0);
      const interval = setInterval(() => {
        setProgress(p => Math.min(p + Math.random() * 15, 90));
      }, 500);
      return () => clearInterval(interval);
    } else if (status === 'complete') {
      setProgress(100);
    }
  }, [status]);

  if (status === 'pending') {
    return (
      <ToolCard title="Generating Image" icon={<ImageIcon />} status="pending">
        <div className="space-y-2">
          <Progress value={progress} className="h-2" />
          <p className="text-xs text-muted-foreground">
            {progress < 30 ? 'Analyzing prompt...' :
             progress < 60 ? 'Generating image...' :
             progress < 90 ? 'Finalizing...' : 'Almost done...'}
          </p>
        </div>
      </ToolCard>
    );
  }

  // ... complete/error states
}
```

---

### Task 5.7: Update Navigation

**File:** `src/components/layout/Sidebar.tsx` (or navigation config)

**Changes:**
- Update AI Marketing link to point to new Command Center
- Keep old route working (redirect or parallel)

```tsx
// Navigation items
{
  label: 'AI Assistant',
  href: '/marketing/command-center',  // Updated route
  icon: Sparkles,
}
```

---

### Task 5.8: Deprecate Old AI Agent Components

**File:** `src/components/ai-agent/index.ts`

**Add deprecation notices:**
```typescript
/**
 * @deprecated Use components from 'ai-command-center' instead.
 * This module will be removed in a future version.
 */
export { MessageBubble } from './MessageBubble';
// etc.
```

**File:** Old AI pages/routes

**Add redirect or deprecation banner:**
```tsx
function OldAIAgentPage() {
  const navigate = useNavigate();

  useEffect(() => {
    // Redirect after showing notice
    const timer = setTimeout(() => {
      navigate('/marketing/command-center');
    }, 3000);
    return () => clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="p-8 text-center">
      <p>This page has moved to the new AI Marketing Command Center.</p>
      <p>Redirecting...</p>
    </div>
  );
}
```

---

### Task 5.9: Final Integration Test

**Manual test checklist:**

1. **New conversation flow:**
   - [ ] Open Command Center
   - [ ] See prompt suggestions
   - [ ] Click suggestion → sends message
   - [ ] See streaming response
   - [ ] See tool results render

2. **Brand context:**
   - [ ] Select brand
   - [ ] Open brand sidebar
   - [ ] Send message → brand context included
   - [ ] Brand compliance shown in copy results

3. **Conversation history:**
   - [ ] Send messages
   - [ ] Refresh page → conversation restored
   - [ ] Create new conversation
   - [ ] Switch between conversations
   - [ ] Delete conversation

4. **Keyboard shortcuts:**
   - [ ] Cmd+K focuses input
   - [ ] Cmd+Enter sends message
   - [ ] Cmd+N new conversation
   - [ ] Escape cancels streaming

5. **Accessibility:**
   - [ ] Tab through all interactive elements
   - [ ] Screen reader announces messages
   - [ ] Focus returns to input after send

6. **Performance:**
   - [ ] No jank during streaming
   - [ ] Long conversations scroll smoothly
   - [ ] Tool results load without blocking

---

## Verification Checklist

After implementation, verify:

- [ ] Conversation history persists across refresh
- [ ] Keyboard shortcuts work correctly
- [ ] Accessibility audit passes (axe-core)
- [ ] No TypeScript errors
- [ ] No console errors
- [ ] Old routes redirect properly
- [ ] Deprecation notices in old components
- [ ] Performance profiled and acceptable

---

## Files Modified/Created

**Created:**
- `src/components/ai-command-center/hooks/useConversationHistory.ts`
- `src/components/ai-command-center/hooks/useKeyboardShortcuts.ts`
- `src/components/ai-command-center/layout/ConversationList.tsx`

**Modified:**
- `src/components/ai-command-center/MarketingCommandCenter.tsx`
- `src/components/ai-command-center/primitives/ThreadContainer.tsx`
- `src/components/ai-command-center/primitives/MessageBubble.tsx`
- `src/components/ai-command-center/primitives/ComposerInput.tsx`
- `src/components/ai-command-center/primitives/ThinkingIndicator.tsx`
- `src/components/ai-command-center/primitives/StreamingText.tsx`
- `src/components/ai-command-center/tools/ImageGenerationUI.tsx`
- `src/components/ai-command-center/hooks/index.ts`
- `src/components/ai-command-center/layout/index.ts`
- Navigation configuration
- Old AI agent components (deprecation notices)

---

## Rollback Plan

If issues arise:
1. Revert navigation changes
2. Remove redirect from old routes
3. Revert accessibility changes if breaking
4. Conversation history is additive, safe to keep

---

## Post-Implementation

After Phase 5 is complete:

1. **Documentation:**
   - Update README with new AI Command Center
   - Document keyboard shortcuts
   - Document conversation history feature

2. **Monitoring:**
   - Track usage of new vs old UI
   - Monitor for errors in production

3. **Future considerations:**
   - Remove old AI agent components after transition period
   - Add more tool types as needed
   - Consider server-side conversation storage

---

## Success Criteria

The AI Marketing Command Center upgrade is complete when:

- [ ] All 5 phases implemented
- [ ] All functional requirements from REQUIREMENTS.md checked
- [ ] All non-functional requirements from REQUIREMENTS.md checked
- [ ] Zero TypeScript errors
- [ ] Accessibility audit passes
- [ ] Performance acceptable
- [ ] Old UI deprecated with clear migration path
- [ ] Users can use new interface for all AI marketing tasks
