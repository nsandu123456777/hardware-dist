# Phase 1: Core Primitives - Execution Plan

**Phase:** 1 of 5
**Status:** Ready
**Prerequisites:** None

---

## Objective

Build the foundational chat UI components that form the basis of the AI Marketing Command Center. This phase creates reusable primitives following assistant-ui patterns without external dependencies.

---

## Architecture Compliance Checklist

Before implementation, verify adherence to ARCHITECTURE_PATTERNS.md:

- [ ] Directory follows feature-based organization
- [ ] All components use PascalCase naming
- [ ] All files use cn() for className merging
- [ ] TypeScript interfaces for props (not types)
- [ ] No default exports (named exports only)
- [ ] Barrel exports in index.ts files

---

## Tasks

### Task 1.1: Create Directory Structure

**Action:** Create the ai-command-center directory structure

```bash
mkdir -p frontend/src/components/ai-command-center/primitives
mkdir -p frontend/src/components/ai-command-center/hooks
touch frontend/src/components/ai-command-center/index.ts
touch frontend/src/components/ai-command-center/primitives/index.ts
touch frontend/src/components/ai-command-center/hooks/index.ts
```

**Files Created:**
- `src/components/ai-command-center/index.ts`
- `src/components/ai-command-center/primitives/index.ts`
- `src/components/ai-command-center/hooks/index.ts`

---

### Task 1.2: Create StreamingText Component

**File:** `src/components/ai-command-center/primitives/StreamingText.tsx`

**Purpose:** Renders text with character-by-character animation for streaming responses

**Interface:**
```typescript
interface StreamingTextProps {
  content: string;
  isStreaming: boolean;
  className?: string;
}
```

**Behavior:**
- When `isStreaming=true`, display blinking cursor at end
- When `isStreaming=false`, hide cursor
- Use CSS animation (not JS intervals) for cursor
- Support markdown rendering via existing markdown component or simple prose styling

**Styling:**
- Use Tailwind prose classes for text styling
- Cursor should be `animate-pulse` or similar
- Match existing text-sm/text-base patterns

**Pattern Reference:** Similar to `src/components/ai-agent/MessageBubble.tsx` text rendering

---

### Task 1.3: Create ThinkingIndicator Component

**File:** `src/components/ai-command-center/primitives/ThinkingIndicator.tsx`

**Purpose:** Shows loading state while AI is processing

**Interface:**
```typescript
interface ThinkingIndicatorProps {
  className?: string;
}
```

**Behavior:**
- Display animated dots or pulse animation
- Accessible: aria-live="polite" for screen readers
- Compact size (inline with message flow)

**Styling:**
- Three animated dots pattern (like typing indicator)
- Use `animate-bounce` with staggered delays
- Muted foreground color

**Pattern Reference:** Common chat typing indicator pattern

---

### Task 1.4: Create MessageBubble Component

**File:** `src/components/ai-command-center/primitives/MessageBubble.tsx`

**Purpose:** Renders a single message (user or assistant)

**Interface:**
```typescript
interface MessageBubbleProps {
  role: 'user' | 'assistant';
  content: string;
  isStreaming?: boolean;
  toolResults?: ToolResult[];
  timestamp?: Date;
  className?: string;
}

interface ToolResult {
  id: string;
  name: string;
  result: unknown;
  status: 'pending' | 'complete' | 'error';
}
```

**Behavior:**
- User messages: right-aligned, primary background
- Assistant messages: left-aligned, muted background
- When `isStreaming=true`, use StreamingText for content
- Tool results rendered after text content (placeholder for Phase 2)
- Optional timestamp display

**Styling:**
- Follow existing Card/bubble patterns in codebase
- Max-width 80% of container
- Rounded corners, subtle shadow
- User: `bg-primary text-primary-foreground`
- Assistant: `bg-muted text-foreground`

**Pattern Reference:** `src/components/ai-agent/MessageBubble.tsx`

---

### Task 1.5: Create ComposerInput Component

**File:** `src/components/ai-command-center/primitives/ComposerInput.tsx`

**Purpose:** Text input for composing messages with submit functionality

**Interface:**
```typescript
interface ComposerInputProps {
  onSubmit: (message: string) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}
```

**Behavior:**
- Textarea that auto-resizes (min 1 row, max 5 rows)
- Submit on Enter (Shift+Enter for newline)
- Submit button with send icon
- Clear input on submit
- Disabled state during streaming

**Styling:**
- Use existing Input/Textarea patterns
- Send button: icon-only, right side
- Border, focus ring matching design system
- Disabled: reduced opacity, no interaction

**Pattern Reference:** Similar to existing chat inputs in codebase

---

### Task 1.6: Create ThreadContainer Component

**File:** `src/components/ai-command-center/primitives/ThreadContainer.tsx`

**Purpose:** Main wrapper for the message thread

**Interface:**
```typescript
interface ThreadContainerProps {
  children: React.ReactNode;
  className?: string;
}
```

**Behavior:**
- Scrollable container for messages
- Auto-scroll to bottom on new messages
- Scroll anchor at bottom
- Ref forwarding for scroll control

**Styling:**
- Full height of parent minus composer
- Overflow-y-auto
- Padding for message spacing
- Subtle scroll shadow indicators (optional)

**Pattern Reference:** Standard scrollable container pattern

---

### Task 1.7: Create useMessageReducer Hook

**File:** `src/components/ai-command-center/hooks/useMessageReducer.ts`

**Purpose:** Manage message state with reducer pattern

**Interface:**
```typescript
interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolResults?: ToolResult[];
  timestamp: Date;
  isStreaming?: boolean;
}

type MessageAction =
  | { type: 'ADD_USER_MESSAGE'; payload: { content: string } }
  | { type: 'ADD_ASSISTANT_MESSAGE'; payload: { id: string } }
  | { type: 'APPEND_CONTENT'; payload: { id: string; content: string } }
  | { type: 'SET_STREAMING'; payload: { id: string; isStreaming: boolean } }
  | { type: 'ADD_TOOL_RESULT'; payload: { messageId: string; toolResult: ToolResult } }
  | { type: 'CLEAR_MESSAGES' };

function useMessageReducer(): {
  messages: Message[];
  dispatch: React.Dispatch<MessageAction>;
}
```

**Behavior:**
- ADD_USER_MESSAGE: Create user message with generated ID
- ADD_ASSISTANT_MESSAGE: Create empty assistant message
- APPEND_CONTENT: Append to existing message content
- SET_STREAMING: Toggle streaming state
- ADD_TOOL_RESULT: Add tool result to message
- CLEAR_MESSAGES: Reset to empty array

**Pattern Reference:** Standard useReducer pattern, follows existing hook patterns

---

### Task 1.8: Create Barrel Exports

**File:** `src/components/ai-command-center/primitives/index.ts`

```typescript
export { StreamingText } from './StreamingText';
export { ThinkingIndicator } from './ThinkingIndicator';
export { MessageBubble } from './MessageBubble';
export { ComposerInput } from './ComposerInput';
export { ThreadContainer } from './ThreadContainer';
```

**File:** `src/components/ai-command-center/hooks/index.ts`

```typescript
export { useMessageReducer } from './useMessageReducer';
```

**File:** `src/components/ai-command-center/index.ts`

```typescript
export * from './primitives';
export * from './hooks';
```

---

### Task 1.9: Create Basic Demo Page

**File:** `src/components/ai-command-center/CommandCenterDemo.tsx`

**Purpose:** Temporary demo component to verify primitives work together

**Behavior:**
- Render ThreadContainer with ComposerInput
- On submit, add user message
- Simulate streaming response (setTimeout with content chunks)
- Show ThinkingIndicator during simulated delay

**Note:** This is for development testing only. Will be replaced by MarketingCommandCenter in Phase 3.

---

## Verification Checklist

After implementation, verify:

- [ ] All components render without errors
- [ ] TypeScript compiles with zero errors
- [ ] StreamingText shows cursor during streaming
- [ ] ThinkingIndicator animates smoothly
- [ ] MessageBubble displays user/assistant correctly
- [ ] ComposerInput submits and clears
- [ ] ThreadContainer scrolls properly
- [ ] useMessageReducer manages state correctly
- [ ] All exports work from barrel files
- [ ] Demo page shows end-to-end flow

---

## Files Modified/Created

**Created:**
- `src/components/ai-command-center/index.ts`
- `src/components/ai-command-center/primitives/index.ts`
- `src/components/ai-command-center/primitives/StreamingText.tsx`
- `src/components/ai-command-center/primitives/ThinkingIndicator.tsx`
- `src/components/ai-command-center/primitives/MessageBubble.tsx`
- `src/components/ai-command-center/primitives/ComposerInput.tsx`
- `src/components/ai-command-center/primitives/ThreadContainer.tsx`
- `src/components/ai-command-center/hooks/index.ts`
- `src/components/ai-command-center/hooks/useMessageReducer.ts`
- `src/components/ai-command-center/CommandCenterDemo.tsx`

**Modified:**
- None

---

## Rollback Plan

If issues arise:
1. Delete `src/components/ai-command-center/` directory
2. No other changes required (isolated feature)

---

## Next Phase

Phase 2: Tool Result UI - Create interactive components for ImageGenerationUI, CopyGenerationUI, SubjectLineUI, and BrandComplianceUI.
