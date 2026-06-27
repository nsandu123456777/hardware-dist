# Phase D: Streaming AI Agent

## Objective
Add Server-Sent Events (SSE) streaming to the AI agent chat for real-time response updates.

## Current State
- Agent returns complete responses after all processing
- User waits with loading indicator until full response
- No partial content shown during generation

## Target State
- Stream text tokens as they're generated
- Show partial responses in real-time
- Tool use results streamed when available
- Better user experience with immediate feedback

## Implementation Plan

### Backend Changes

1. **New streaming endpoint**: `POST /agent/chat/stream`
   - Returns SSE stream
   - Emits events: `text`, `tool_start`, `tool_result`, `done`, `error`

2. **agent.service.ts updates**:
   - New `streamAgentMessage` function
   - Uses `client.messages.stream()` from Anthropic SDK

### Event Format
```typescript
// Text token
event: text
data: {"content": "Hello"}

// Tool execution started
event: tool_start
data: {"name": "generate_images", "id": "tool_123"}

// Tool result
event: tool_result
data: {"name": "generate_images", "id": "tool_123", "result": {...}}

// Stream complete
event: done
data: {"conversationId": "uuid", "cost": 0.0012}

// Error
event: error
data: {"message": "Error description"}
```

### Frontend Changes

1. **New streaming hook**: `useStreamAgentMessage`
   - Uses EventSource API
   - Updates messages state on each event

2. **AIAgentChat.tsx updates**:
   - Show partial text as it streams
   - Animate tool execution indicators
   - Smooth transition from streaming to complete

## Technical Details

### Anthropic Streaming API
```typescript
const stream = await client.messages.stream({
  model: 'claude-sonnet-4-20250514',
  max_tokens: 4096,
  messages,
  tools,
});

for await (const event of stream) {
  if (event.type === 'content_block_delta') {
    // Emit text delta
  }
  if (event.type === 'message_stop') {
    // Stream complete
  }
}
```

### Fastify SSE Response
```typescript
reply.raw.setHeader('Content-Type', 'text/event-stream');
reply.raw.setHeader('Cache-Control', 'no-cache');
reply.raw.setHeader('Connection', 'keep-alive');

// Send event
reply.raw.write(`event: text\ndata: ${JSON.stringify({content: text})}\n\n`);
```

## Success Criteria
- Text appears character-by-character as generated
- Tool execution shows progress indicator
- No functional regression vs non-streaming
- Graceful fallback if streaming fails
