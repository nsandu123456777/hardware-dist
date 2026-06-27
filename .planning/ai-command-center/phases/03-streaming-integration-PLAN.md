# Phase 3: Streaming Integration - Execution Plan

**Phase:** 3 of 5
**Status:** Ready
**Prerequisites:** Phase 1 (Core Primitives), Phase 2 (Tool Result UI) complete

---

## Objective

Connect the UI components to the backend streaming API. Handle all SSE event types, manage streaming state, and create a seamless end-to-end experience where users can chat with the AI agent and see real-time responses with tool results.

---

## Architecture Compliance Checklist

Before implementation, verify adherence to patterns:

- [ ] Reuse existing useStreamAgentMessage hook structure
- [ ] Follow React Query patterns for non-streaming state
- [ ] SSE parsing matches BACKEND_PATTERNS.md event types
- [ ] Error handling follows existing patterns
- [ ] No external state management libraries

---

## Tasks

### Task 3.1: Analyze Existing Streaming Hook

**Action:** Review existing implementation

**File to analyze:** `src/hooks/api/useAIAgent.ts`

**Key patterns to preserve:**
- Token/tenant header handling
- SSE event parsing
- Error state management
- Callback structure

**Changes needed:**
- Add tool_start callback
- Improve state typing
- Add abort/cancel support

---

### Task 3.2: Create Enhanced Streaming Hook

**File:** `src/components/ai-command-center/hooks/useAgentStream.ts`

**Purpose:** Enhanced streaming hook with full event support

**Interface:**
```typescript
interface StreamState {
  isStreaming: boolean;
  isConnecting: boolean;
  error: string | null;
  abortController: AbortController | null;
}

interface StreamCallbacks {
  onText?: (content: string) => void;
  onToolStart?: (name: string, id: string) => void;
  onToolResult?: (name: string, id: string, result: unknown) => void;
  onComplete?: (conversationId: string, cost: number, toolResults?: ToolResult[]) => void;
  onError?: (error: string) => void;
}

interface UseAgentStreamReturn {
  state: StreamState;
  streamMessage: (
    message: string,
    options?: { brandId?: string; conversationId?: string },
    callbacks?: StreamCallbacks
  ) => Promise<void>;
  abort: () => void;
}

function useAgentStream(): UseAgentStreamReturn;
```

**Implementation Details:**

1. **Connection:**
```typescript
const response = await fetch(`${API_BASE}/agent/chat/stream`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
    'X-Tenant-ID': tenantId,
  },
  body: JSON.stringify({ message, brandId, conversationId }),
  signal: abortController.signal,
});
```

2. **SSE Parsing:**
```typescript
const reader = response.body?.getReader();
const decoder = new TextDecoder();
let buffer = '';

while (true) {
  const { done, value } = await reader.read();
  if (done) break;

  buffer += decoder.decode(value, { stream: true });
  const lines = buffer.split('\n');
  buffer = lines.pop() || '';

  for (const line of lines) {
    if (line.startsWith('event: ')) {
      currentEvent = line.slice(7);
    } else if (line.startsWith('data: ')) {
      const data = JSON.parse(line.slice(6));
      handleEvent(currentEvent, data);
    }
  }
}
```

3. **Event Handling:**
```typescript
function handleEvent(type: string, data: unknown) {
  switch (type) {
    case 'text':
      callbacks.onText?.(data.content);
      break;
    case 'tool_start':
      callbacks.onToolStart?.(data.name, data.id);
      break;
    case 'tool_result':
      callbacks.onToolResult?.(data.name, data.id, data.result);
      break;
    case 'done':
      callbacks.onComplete?.(data.conversationId, data.cost, data.toolResults);
      break;
    case 'error':
      callbacks.onError?.(data.message);
      break;
  }
}
```

4. **Abort Support:**
```typescript
const abort = useCallback(() => {
  abortController?.abort();
  setState(prev => ({ ...prev, isStreaming: false }));
}, [abortController]);
```

---

### Task 3.3: Create Message Orchestrator Hook

**File:** `src/components/ai-command-center/hooks/useMessageOrchestrator.ts`

**Purpose:** Coordinate message state and streaming

**Interface:**
```typescript
interface UseMessageOrchestratorReturn {
  messages: Message[];
  isStreaming: boolean;
  error: string | null;
  sendMessage: (content: string) => Promise<void>;
  cancelStream: () => void;
  clearMessages: () => void;
}

function useMessageOrchestrator(options?: {
  brandId?: string;
  conversationId?: string;
}): UseMessageOrchestratorReturn;
```

**Implementation:**

1. **Combine hooks:**
```typescript
const { messages, dispatch } = useMessageReducer();
const { state, streamMessage, abort } = useAgentStream();
```

2. **Send message flow:**
```typescript
async function sendMessage(content: string) {
  // 1. Add user message
  dispatch({ type: 'ADD_USER_MESSAGE', payload: { content } });

  // 2. Add empty assistant message
  const assistantId = generateId();
  dispatch({ type: 'ADD_ASSISTANT_MESSAGE', payload: { id: assistantId } });
  dispatch({ type: 'SET_STREAMING', payload: { id: assistantId, isStreaming: true } });

  // 3. Stream with callbacks
  await streamMessage(content, options, {
    onText: (text) => {
      dispatch({ type: 'APPEND_CONTENT', payload: { id: assistantId, content: text } });
    },
    onToolStart: (name, toolId) => {
      dispatch({
        type: 'ADD_TOOL_RESULT',
        payload: {
          messageId: assistantId,
          toolResult: { id: toolId, name, result: null, status: 'pending' },
        },
      });
    },
    onToolResult: (name, toolId, result) => {
      dispatch({
        type: 'UPDATE_TOOL_RESULT',
        payload: {
          messageId: assistantId,
          toolId,
          result,
          status: 'complete',
        },
      });
    },
    onComplete: () => {
      dispatch({ type: 'SET_STREAMING', payload: { id: assistantId, isStreaming: false } });
    },
    onError: (error) => {
      dispatch({ type: 'SET_STREAMING', payload: { id: assistantId, isStreaming: false } });
      // Handle error state
    },
  });
}
```

---

### Task 3.4: Update Message Reducer

**File:** `src/components/ai-command-center/hooks/useMessageReducer.ts`

**Add new action:**
```typescript
| { type: 'UPDATE_TOOL_RESULT'; payload: { messageId: string; toolId: string; result: unknown; status: 'complete' | 'error' } }
```

**Reducer update:**
```typescript
case 'UPDATE_TOOL_RESULT': {
  return state.map(msg => {
    if (msg.id !== action.payload.messageId) return msg;
    return {
      ...msg,
      toolResults: msg.toolResults?.map(tool =>
        tool.id === action.payload.toolId
          ? { ...tool, result: action.payload.result, status: action.payload.status }
          : tool
      ),
    };
  });
}
```

---

### Task 3.5: Create MarketingCommandCenter Page

**File:** `src/components/ai-command-center/MarketingCommandCenter.tsx`

**Purpose:** Main page component that assembles all primitives

**Interface:**
```typescript
interface MarketingCommandCenterProps {
  brandId?: string;
  className?: string;
}
```

**Structure:**
```tsx
function MarketingCommandCenter({ brandId, className }: MarketingCommandCenterProps) {
  const {
    messages,
    isStreaming,
    error,
    sendMessage,
    cancelStream,
    clearMessages,
  } = useMessageOrchestrator({ brandId });

  return (
    <div className={cn('flex flex-col h-full', className)}>
      {/* Header with brand selector, clear button */}
      <header className="border-b p-4 flex items-center justify-between">
        <h1 className="text-lg font-semibold">AI Marketing Assistant</h1>
        <div className="flex items-center gap-2">
          {/* Brand selector - Phase 4 */}
          <Button variant="ghost" size="sm" onClick={clearMessages}>
            Clear
          </Button>
        </div>
      </header>

      {/* Message thread */}
      <ThreadContainer className="flex-1">
        {messages.length === 0 ? (
          <EmptyState /> // Prompt suggestions - Phase 4
        ) : (
          messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              role={msg.role}
              content={msg.content}
              isStreaming={msg.isStreaming}
              toolResults={msg.toolResults}
              timestamp={msg.timestamp}
            />
          ))
        )}
        {isStreaming && messages[messages.length - 1]?.content === '' && (
          <ThinkingIndicator />
        )}
      </ThreadContainer>

      {/* Error display */}
      {error && (
        <div className="px-4 py-2 bg-destructive/10 text-destructive text-sm">
          {error}
          <Button variant="link" size="sm" onClick={() => /* retry */}>
            Retry
          </Button>
        </div>
      )}

      {/* Composer */}
      <div className="border-t p-4">
        <ComposerInput
          onSubmit={sendMessage}
          disabled={isStreaming}
          placeholder="Ask me to create images, write copy, or check brand compliance..."
        />
        {isStreaming && (
          <Button variant="ghost" size="sm" onClick={cancelStream} className="mt-2">
            Cancel
          </Button>
        )}
      </div>
    </div>
  );
}
```

---

### Task 3.6: Add Route for Command Center

**File:** `src/App.tsx` or routing configuration

**Changes:**
- Add route for `/marketing/command-center`
- Use MarketingCommandCenter component
- Keep existing AI routes working

```tsx
<Route path="/marketing/command-center" element={<MarketingCommandCenter />} />
```

---

### Task 3.7: Error Handling and Retry

**File:** `src/components/ai-command-center/MarketingCommandCenter.tsx`

**Add retry mechanism:**
```typescript
const [lastMessage, setLastMessage] = useState<string | null>(null);

async function sendMessage(content: string) {
  setLastMessage(content);
  // ... existing logic
}

function retry() {
  if (lastMessage) {
    sendMessage(lastMessage);
  }
}
```

**Handle network errors:**
```typescript
onError: (error) => {
  if (error.includes('network') || error.includes('fetch')) {
    toast.error('Connection lost. Please check your internet.');
  } else {
    toast.error(error);
  }
}
```

---

### Task 3.8: Update Barrel Exports

**File:** `src/components/ai-command-center/hooks/index.ts`

```typescript
export { useMessageReducer } from './useMessageReducer';
export { useAgentStream } from './useAgentStream';
export { useMessageOrchestrator } from './useMessageOrchestrator';
```

**File:** `src/components/ai-command-center/index.ts`

```typescript
export * from './primitives';
export * from './tools';
export * from './hooks';
export { MarketingCommandCenter } from './MarketingCommandCenter';
```

---

## Verification Checklist

After implementation, verify:

- [ ] Can send message and receive streaming response
- [ ] Text streams character-by-character
- [ ] Tool start shows pending state
- [ ] Tool result renders interactive component
- [ ] Error states display with retry
- [ ] Cancel/abort works during streaming
- [ ] Clear messages works
- [ ] TypeScript compiles without errors
- [ ] No console errors during streaming
- [ ] Memory stable during long conversations

---

## Test Scenarios

1. **Basic chat:**
   - Send "Hello"
   - Verify streaming text response
   - Verify final message complete

2. **Image generation:**
   - Send "Create an image of a red sports car"
   - Verify tool_start shows ImageGenerationUI in pending
   - Verify tool_result renders image

3. **Copy generation:**
   - Send "Write promotional copy for our summer sale"
   - Verify CopyGenerationUI renders

4. **Multi-tool:**
   - Send "Create an image and write copy for a vehicle spotlight"
   - Verify both tools render

5. **Error handling:**
   - Disconnect network mid-stream
   - Verify error state and retry option

6. **Cancel:**
   - Send long request
   - Click cancel
   - Verify stream stops

---

## Files Modified/Created

**Created:**
- `src/components/ai-command-center/hooks/useAgentStream.ts`
- `src/components/ai-command-center/hooks/useMessageOrchestrator.ts`
- `src/components/ai-command-center/MarketingCommandCenter.tsx`

**Modified:**
- `src/components/ai-command-center/hooks/useMessageReducer.ts`
- `src/components/ai-command-center/hooks/index.ts`
- `src/components/ai-command-center/index.ts`
- Routing configuration file

---

## Rollback Plan

If issues arise:
1. Remove route from App.tsx
2. Revert useMessageReducer changes
3. Delete new hook files
4. Delete MarketingCommandCenter.tsx
5. Existing AI features remain unaffected

---

## Next Phase

Phase 4: Brand Context & Suggestions - Add brand selector, brand context integration, and prompt suggestions.
