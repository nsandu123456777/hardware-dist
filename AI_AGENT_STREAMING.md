# AI Agent Streaming Support

## Overview

The AI Agent now supports Server-Sent Events (SSE) streaming for real-time responses, providing a better user experience by displaying text as it's generated rather than waiting for the complete response.

## Architecture

### Backend Implementation

**File**: `/backend/src/modules/ai-services/agent.service.ts`

#### `streamAgentMessage` Generator Function

```typescript
export async function* streamAgentMessage(
  message: string,
  context: ConversationContext
): AsyncGenerator<{
  type: 'text' | 'tool_start' | 'tool_result' | 'done' | 'error';
  data: unknown;
}>
```

**Features**:
- Uses Anthropic's `client.messages.stream()` API
- Yields events as they occur
- Handles tool execution during streaming
- Tracks token usage and costs
- Persists conversation history

**Event Types**:

1. **text**: Incremental text deltas
   ```json
   { "type": "text", "data": { "content": "Hello" } }
   ```

2. **tool_start**: Tool execution beginning
   ```json
   { "type": "tool_start", "data": { "name": "generate_images", "id": "tool_123" } }
   ```

3. **tool_result**: Tool execution complete
   ```json
   { "type": "tool_result", "data": { "name": "generate_images", "result": {...} } }
   ```

4. **done**: Streaming complete
   ```json
   {
     "type": "done",
     "data": {
       "conversationId": "uuid",
       "cost": 0.0012,
       "toolResults": [...]
     }
   }
   ```

5. **error**: Error during streaming
   ```json
   { "type": "error", "data": { "message": "Error description" } }
   ```

### Backend Route

**File**: `/backend/src/modules/ai-services/agent.routes.ts`

**Endpoint**: `POST /agent/chat/stream`

**Headers**:
```
Content-Type: text/event-stream
Cache-Control: no-cache
Connection: keep-alive
X-Accel-Buffering: no
```

**Request Body**:
```json
{
  "message": "Generate a hero image for our new product",
  "brandId": "uuid",
  "conversationId": "uuid"
}
```

**Response**: SSE stream

```
event: text
data: {"content": "I'll "}

event: text
data: {"content": "help you "}

event: tool_start
data: {"name": "generate_images", "id": "tool_abc123"}

event: tool_result
data: {"name": "generate_images", "result": {...}}

event: text
data: {"content": "Here's your image..."}

event: done
data: {"conversationId": "uuid", "cost": 0.0012}
```

### Frontend Implementation

**File**: `/frontend/src/hooks/api/useAIAgent.ts`

#### `useStreamAgentMessage` Hook

```typescript
const {
  isStreaming,
  partialContent,
  toolResults,
  error,
  conversationId,
  cost,
  streamMessage
} = useStreamAgentMessage();
```

**State**:
- `isStreaming`: boolean - Whether streaming is active
- `partialContent`: string - Accumulated text content
- `toolResults`: Array - Tool execution results
- `error`: string | null - Error message if any
- `conversationId`: string | null - Current conversation ID
- `cost`: number | null - Total cost of the request

**Usage**:

```typescript
await streamMessage(
  {
    message: 'Generate an image',
    brandId: 'uuid',
    conversationId: 'uuid'
  },
  {
    onText: (content) => {
      // Handle incremental text
    },
    onToolStart: (name, id) => {
      // Tool execution started
    },
    onToolResult: (name, result) => {
      // Tool execution completed
    },
    onComplete: (conversationId, cost) => {
      // Streaming complete
    },
    onError: (error) => {
      // Handle error
    }
  }
);
```

**SSE Parsing**:
- Uses `fetch` with `ReadableStream`
- Parses SSE format (`event:` and `data:` lines)
- Handles partial chunks and buffering
- Invalidates React Query cache on completion

### Frontend Component

**File**: `/frontend/src/components/ai-agent/AIAgentChat.tsx`

**Props**:
```typescript
interface AIAgentChatProps {
  initialBrandId?: string;
  initialConversationId?: string;
  className?: string;
  enableStreaming?: boolean; // Default: true
}
```

**Features**:
- Streaming mode with real-time text display
- Cursor animation during streaming (pulsing vertical line)
- Tool result display as they complete
- Disabled input during streaming
- Fallback to non-streaming mode if `enableStreaming={false}`
- Error handling with toast notifications

**Visual Indicators**:
- Pulsing cursor animation on streaming text
- Loading spinner on send button
- "Thinking..." indicator before first text arrives
- Disabled input field during streaming

## Tool Execution During Streaming

The implementation uses a **pause/resume pattern** for tool execution:

1. **Initial stream**: Agent responds with text until tool is needed
2. **Pause**: When `stop_reason === 'tool_use'`, streaming pauses
3. **Execute**: Tool is executed (emits `tool_start` and `tool_result` events)
4. **Resume**: A new stream is created with tool results for final response
5. **Complete**: Stream continues until done

This ensures tools work correctly while still providing streaming UX.

## Token Tracking and Costs

Both streaming and non-streaming modes track:
- Input tokens
- Output tokens
- Total cost (using Anthropic pricing)
- Per-conversation totals

The cost calculation uses:
- Input: $3.00 per million tokens
- Output: $15.00 per million tokens

## Backward Compatibility

The original non-streaming endpoint (`POST /agent/chat`) remains unchanged:
- Returns complete response immediately
- Same request/response format
- Used as fallback if streaming fails

Frontend component supports both modes:
```tsx
<AIAgentChat enableStreaming={true} />  // Streaming mode
<AIAgentChat enableStreaming={false} /> // Non-streaming mode
```

## Error Handling

**Backend**:
- Catches errors in generator
- Yields `error` event with message
- Closes stream cleanly

**Frontend**:
- Displays error toast
- Removes loading message
- Maintains conversation state

## Performance Considerations

**Streaming Benefits**:
- Perceived performance improvement (TTFB)
- Better UX for long responses
- Real-time feedback for tool execution

**Memory**:
- Backend: Generator pattern is memory-efficient
- Frontend: Accumulates full response in state

**Network**:
- SSE uses single long-lived connection
- No polling required
- Automatic reconnection in browsers

## Example Usage

### Simple Streaming Request

```typescript
import { useStreamAgentMessage } from '@/hooks/api/useAIAgent';

function MyComponent() {
  const { isStreaming, partialContent, streamMessage } = useStreamAgentMessage();

  const handleSend = async () => {
    await streamMessage(
      { message: 'Write a product description' },
      {
        onText: (content) => console.log('New text:', content),
        onComplete: (id, cost) => console.log('Done!', id, cost),
      }
    );
  };

  return (
    <div>
      <button onClick={handleSend} disabled={isStreaming}>
        Send
      </button>
      <div>{partialContent}</div>
    </div>
  );
}
```

### With Tool Results

```typescript
await streamMessage(
  { message: 'Generate 3 marketing images' },
  {
    onToolStart: (name) => {
      console.log(`Starting ${name}...`);
    },
    onToolResult: (name, result) => {
      if (name === 'generate_images') {
        const images = result.images;
        // Display images as they're generated
      }
    },
    onComplete: () => {
      console.log('All images generated!');
    }
  }
);
```

## Testing

### Manual Testing

1. **Start backend**: `npm run dev` in `/backend`
2. **Start frontend**: `npm run dev` in `/frontend`
3. **Navigate to AI Agent**: `/agent` or wherever AIAgentChat is used
4. **Send message**: Type a message and send
5. **Observe**: Text should appear character-by-character
6. **Test tools**: Ask agent to "generate an image" or "write copy"
7. **Verify**: Tool execution shows intermediate states

### Test Cases

- [ ] Basic text streaming works
- [ ] Cursor animation appears during streaming
- [ ] Tool execution pauses and resumes stream
- [ ] Tool results display correctly
- [ ] Error handling shows toast
- [ ] Conversation persists after streaming
- [ ] Cost tracking is accurate
- [ ] Fallback to non-streaming works
- [ ] Multiple messages in sequence work
- [ ] Browser refresh preserves conversation

## Security Considerations

- **Authentication**: All routes require `authenticate` middleware
- **Authorization**: Requires `brands:write` permission
- **Input validation**: Zod schemas validate request body
- **Token limits**: Agent model has max_tokens: 4096
- **Rate limiting**: Should be added for production (not implemented)

## Future Enhancements

1. **Abort streaming**: Add ability to cancel mid-stream
2. **Retry logic**: Handle network disconnections
3. **Stream resumption**: Resume interrupted streams
4. **Rate limiting**: Protect against abuse
5. **Metrics**: Track streaming vs non-streaming usage
6. **WebSocket option**: Consider WS for bi-directional streaming
7. **Partial tool results**: Stream tool outputs as they generate

## Troubleshooting

### Streaming not working

1. Check browser DevTools Network tab
2. Verify SSE connection established
3. Check server logs for errors
4. Ensure ANTHROPIC_API_KEY is set
5. Verify user has `brands:write` permission

### Text appears all at once

- Frontend may be buffering
- Check `X-Accel-Buffering: no` header
- Nginx/proxy may be buffering (configure to disable)

### Tool execution fails during stream

- Check tool execution logs
- Verify tool input schema
- Check brand context is available
- Ensure sufficient API credits

## Related Files

**Backend**:
- `/backend/src/modules/ai-services/agent.service.ts`
- `/backend/src/modules/ai-services/agent.routes.ts`
- `/backend/src/modules/ai-services/ai.service.ts` (tool implementations)
- `/backend/src/modules/ai-services/claude.service.ts` (tool implementations)

**Frontend**:
- `/frontend/src/hooks/api/useAIAgent.ts`
- `/frontend/src/components/ai-agent/AIAgentChat.tsx`

**Database**:
- `AgentConversation` model (conversation persistence)
- `AIUsage` model (cost tracking)
