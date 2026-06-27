# Backend AI Services Architecture Patterns

**Analysis Date:** 2026-01-25

## Overview

The Zorah CRM backend implements a comprehensive AI services architecture with two primary integrations:
- **Google Gemini** (Imagen 4) for image generation
- **Anthropic Claude** (Sonnet 4) for text generation and conversational AI

The architecture supports both standard request/response and Server-Sent Events (SSE) streaming patterns.

---

## 1. AI Service Architecture

### Module Structure

**Location:** `/Users/joecronje/zorah_crm/backend/src/modules/ai-services/`

```
ai-services/
├── ai.routes.ts           # Standard AI generation endpoints
├── agent.routes.ts        # Conversational agent endpoints (SSE)
├── ai.service.ts          # Orchestration layer
├── agent.service.ts       # Conversational agent with tool use
├── claude.service.ts      # Claude API integration
├── gemini.service.ts      # Gemini API integration
├── ai.schema.ts           # Zod validation schemas
├── ai.types.ts            # TypeScript type definitions
└── index.ts               # Module exports
```

### Service Layer Pattern

**Three-tier architecture:**

1. **Routes Layer** (`*.routes.ts`)
   - Handle HTTP requests
   - Validate input with Zod schemas
   - Apply authentication/authorization middleware
   - Delegate to service functions

2. **Orchestration Layer** (`ai.service.ts`)
   - Coordinate between provider services (Claude/Gemini)
   - Manage brand context
   - Track generations in database
   - Handle cost calculation and usage tracking

3. **Provider Layer** (`claude.service.ts`, `gemini.service.ts`)
   - Direct API integration with AI providers
   - Model configuration and pricing
   - Error handling for provider-specific issues

### Example Service Function Pattern

```typescript
// Orchestration layer function signature
export async function generateBrandedCopy({
  tenantId,
  userId,
  request,
}: GenerateCopyParams): Promise<CopyGenerationResult & { generationId: string }> {
  // 1. Get brand context if provided
  let brandContext: BrandContext | undefined;
  if (request.brandId) {
    brandContext = (await getBrandContext(request.brandId)) || undefined;
  }

  // 2. Create generation record (status: 'processing')
  const generation = await prisma.aIGeneration.create({ ... });

  try {
    // 3. Call provider service
    const result = await generateCopy(request, brandContext);

    // 4. Check brand compliance if applicable
    let brandScore: number | undefined;
    if (brandContext) {
      const compliance = await checkBrandCompliance(result.variations[0].content, brandContext);
      brandScore = compliance.score;
    }

    // 5. Update generation record (status: 'completed')
    await prisma.aIGeneration.update({ ... });

    // 6. Create generated assets
    for (let i = 0; i < result.variations.length; i++) {
      await prisma.generatedAsset.create({ ... });
    }

    // 7. Track usage for billing
    await trackUsage(tenantId, 'copy', 'claude', result.cost);

    return { ...result, brandScore, generationId: generation.id };
  } catch (error) {
    // Update generation record with error
    await prisma.aIGeneration.update({
      where: { id: generation.id },
      data: { status: 'failed', error: ... },
    });
    throw error;
  }
}
```

### Error Handling Strategy

**Provider Layer:**
- Catch API errors and log with structured logging
- Re-throw with meaningful error messages
- Use typed error responses (no custom error classes)

**Orchestration Layer:**
- Wrap provider calls in try/catch
- Update generation status to 'failed' on error
- Log errors with context (generationId, userId, etc.)
- Preserve error stack for debugging

**Route Layer:**
- Return appropriate HTTP status codes
- Use Zod validation errors for 400 responses
- Let Fastify error handler catch unhandled errors

---

## 2. Streaming Patterns

### SSE Implementation

**Streaming Endpoint:** `POST /agent/chat/stream`

**File:** `/Users/joecronje/zorah_crm/backend/src/modules/ai-services/agent.routes.ts` (lines 92-147)

```typescript
fastify.post('/chat/stream', {
  preHandler: [requirePermission('brands', 'create')],
}, async (request, reply) => {
  // Validate request
  const parsed = sendMessageSchema.safeParse(request.body);
  if (!parsed.success) {
    return reply.status(400).send({ error: 'Validation error', ... });
  }

  // Build SSE headers with CORS support
  const sseHeaders: Record<string, string> = {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no', // Disable nginx buffering
  };

  // Add CORS headers dynamically
  const corsOrigin = getCorsOrigin(request.headers.origin);
  if (corsOrigin) {
    sseHeaders['Access-Control-Allow-Origin'] = corsOrigin;
    sseHeaders['Access-Control-Allow-Credentials'] = 'true';
  }

  // Set headers and start streaming
  reply.raw.writeHead(200, sseHeaders);

  try {
    // Stream events from async generator
    for await (const event of streamAgentMessage(parsed.data.message, { ... })) {
      reply.raw.write(`event: ${event.type}\n`);
      reply.raw.write(`data: ${JSON.stringify(event.data)}\n\n`);
    }
    reply.raw.end();
  } catch (error) {
    reply.raw.write(`event: error\n`);
    reply.raw.write(`data: ${JSON.stringify({ message: ... })}\n\n`);
    reply.raw.end();
  }
});
```

### Event Types

**Five event types emitted during streaming:**

1. **`text`** - Text delta from AI response
   ```typescript
   { type: 'text', data: { content: string } }
   ```

2. **`tool_start`** - Tool execution begins
   ```typescript
   { type: 'tool_start', data: { name: string, id: string } }
   ```

3. **`tool_result`** - Tool execution complete
   ```typescript
   { type: 'tool_result', data: { name: string, result: unknown } }
   ```

4. **`done`** - Stream complete
   ```typescript
   { type: 'done', data: { conversationId: string, cost: number, toolResults?: [...] } }
   ```

5. **`error`** - Error occurred
   ```typescript
   { type: 'error', data: { message: string } }
   ```

### Tool Call Streaming Pattern

**File:** `/Users/joecronje/zorah_crm/backend/src/modules/ai-services/agent.service.ts` (lines 592-834)

**Process:**
1. Create initial stream from Anthropic SDK
2. Stream text deltas to client as they arrive
3. When `stop_reason === 'tool_use'`, extract tool calls
4. Notify client about tool execution (`tool_start` event)
5. Execute tool synchronously and send result (`tool_result` event)
6. Continue conversation with tool results
7. Stream final response after tool execution

**Key insight:** Tool execution is **blocking** - the stream pauses during tool execution, then resumes with the AI's response to the tool result.

### Anthropic Streaming Integration

**Using official SDK streaming:**
```typescript
const stream = client.messages.stream({
  model: AGENT_MODEL,
  max_tokens: 4096,
  system: systemPrompt,
  tools: AGENT_TOOLS,
  messages,
});

for await (const event of stream) {
  if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
    fullResponse += event.delta.text;
    yield { type: 'text', data: { content: event.delta.text } };
  }

  if (event.type === 'message_start') {
    totalInputTokens += event.message.usage.input_tokens;
  }

  if (event.type === 'message_delta' && event.usage) {
    totalOutputTokens += event.usage.output_tokens;
  }
}

const finalMessage = await stream.finalMessage();
```

### CORS Handling for SSE

**Dynamic CORS origin resolution:**
```typescript
function getCorsOrigin(requestOrigin: string | undefined): string | false {
  if (env.NODE_ENV === 'development') {
    return requestOrigin || '*';
  }

  const allowedOrigins = [
    'https://app.zorahcrm.com',
    'https://www.zorahcrm.com',
  ];
  const allowedPattern = /^https:\/\/.*\.zorahcrm\.com$/;

  if (!requestOrigin) return false;

  if (allowedOrigins.includes(requestOrigin) || allowedPattern.test(requestOrigin)) {
    return requestOrigin;
  }

  return false;
}
```

**Critical for SSE:** CORS headers must be set in `reply.raw.writeHead()` before streaming begins. Cannot be added via Fastify's CORS plugin for SSE responses.

---

## 3. API Route Patterns

### Fastify Route Structure

**Standard pattern used across all AI routes:**

```typescript
const aiRoutes: FastifyPluginAsync = async (fastify) => {
  // Global authentication hook
  fastify.addHook('preHandler', authenticate);

  // Route with permission check
  fastify.post('/generate/copy', {
    preHandler: [requirePermission('brands', 'create')],
  }, async (request, reply) => {
    // 1. Validate with Zod
    const parsed = generateCopySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Validation error',
        details: parsed.error.flatten(),
      });
    }

    // 2. Call service function
    const result = await generateBrandedCopy({
      tenantId: request.tenantId!,
      userId: request.userId!,
      request: parsed.data,
    });

    // 3. Return success response
    return reply.status(201).send(result);
  });
};
```

### Middleware Chain

**Three middleware layers:**

1. **`authenticate`** - Global preHandler hook
   - Extracts JWT from `Authorization: Bearer <token>`
   - Attaches `userId` and `email` to request
   - File: `/Users/joecronje/zorah_crm/backend/src/middleware/authenticate.ts`

2. **`requireTenant`** - Applied in main app (not AI routes directly)
   - Extracts `X-Tenant-ID` header
   - Verifies user has access to tenant
   - Attaches `tenantId` and `tenantUser` to request

3. **`requirePermission(resource, action)`** - Per-route factory
   - Checks role permissions for specific resource/action
   - File: `/Users/joecronje/zorah_crm/backend/src/middleware/requirePermission.ts`

**Permission check pattern:**
```typescript
export function requirePermission(resource: string, action: string) {
  return async function (request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    if (!request.tenantUser) {
      throw new ForbiddenError('Authentication required');
    }

    const permissions = request.tenantUser.role.permissions as Record<string, string[]>;

    if (!hasPermission(permissions, resource, action)) {
      throw new ForbiddenError(`You don't have permission to ${action} ${resource}`);
    }
  };
}
```

### Request Context Pattern

**Services receive context from routes:**
```typescript
interface GenerateImagesParams {
  tenantId: string;
  userId: string;
  request: ImageGenerationRequest;
}
```

**Tenant isolation:** All database operations filter by `tenantId` automatically. Never query across tenants.

### Error Response Format

**Validation errors (400):**
```json
{
  "error": "Validation error",
  "details": {
    "fieldErrors": { "prompt": ["Required"] },
    "formErrors": []
  }
}
```

**Not found (404):**
```json
{
  "error": "Brand not found"
}
```

**Server errors (500):**
Handled by Fastify's error handler, logs to structured logger.

---

## 4. Type Safety

### Zod Schema Pattern

**Co-located with routes:** `/Users/joecronje/zorah_crm/backend/src/modules/ai-services/ai.schema.ts`

**Pattern:**
1. Define Zod schema with validation rules
2. Infer TypeScript type from schema
3. Use `safeParse()` in routes for validation
4. Return flattened errors to client

**Example:**
```typescript
export const generateCopySchema = z.object({
  prompt: z.string().min(1).max(5000),
  context: z.string().max(2000).optional(),
  format: z.enum(['plain', 'html', 'markdown']).optional(),
  length: z.enum(['short', 'medium', 'long']).optional(),
  tone: z.array(z.string()).optional(),
  variations: z.number().int().min(1).max(5).optional(),
  maxTokens: z.number().int().min(100).max(4000).optional(),
  temperature: z.number().min(0).max(1).optional(),
  brandId: z.string().uuid().optional(),
});

export type GenerateCopyInput = z.infer<typeof generateCopySchema>;
```

### Type Definition Pattern

**Shared types:** `/Users/joecronje/zorah_crm/backend/src/modules/ai-services/ai.types.ts`

**Pattern:**
- Define request/response interfaces
- Use union types for enums (`AIProvider = 'gemini' | 'claude' | 'openai'`)
- Export from `ai.types.ts` for use across services
- Keep types close to implementation

**Example:**
```typescript
export interface CopyGenerationRequest {
  prompt: string;
  context?: string;
  format?: 'plain' | 'html' | 'markdown';
  length?: 'short' | 'medium' | 'long';
  tone?: string[];
  variations?: number;
  maxTokens?: number;
  temperature?: number;
  brandId?: string;
}

export interface CopyGenerationResult {
  variations: Array<{ content: string; format: string }>;
  promptUsed: string;
  model: string;
  provider: AIProvider;
  tokensUsed: number;
  cost: number;
  brandScore?: number;
}
```

### Frontend/Backend Type Alignment

**Frontend types mirror backend:** `/Users/joecronje/zorah_crm/frontend/src/hooks/api/useAIGeneration.ts`

**Pattern:**
- Frontend defines matching interfaces in React Query hooks
- Types match API response structure
- Use same naming conventions (e.g., `GenerateCopyRequest`)

**Example alignment:**
```typescript
// Backend (ai.types.ts)
export interface CopyGenerationRequest {
  prompt: string;
  brandId?: string;
  // ...
}

// Frontend (useAIGeneration.ts)
export interface GenerateCopyRequest {
  prompt: string;
  brandId?: string;
  // ...
}

// Used in hook
export function useGenerateCopy() {
  return useMutation({
    mutationFn: async (request: GenerateCopyRequest): Promise<CopyGenerationResult> => {
      const response = await api.post('/ai/generate/copy', request);
      return response.data;
    },
  });
}
```

**React Query pattern for streaming:**
```typescript
export function useStreamAgentMessage() {
  const [state, setState] = React.useState<StreamState>({ ... });

  const streamMessage = React.useCallback(async (
    request: SendMessageRequest,
    callbacks?: {
      onText?: (content: string) => void;
      onToolStart?: (name: string, id: string) => void;
      onToolResult?: (name: string, result: unknown) => void;
      onComplete?: (conversationId: string, cost: number) => void;
      onError?: (error: string) => void;
    }
  ) => {
    // Create fetch request
    const response = await fetch(`${api.defaults.baseURL}/agent/chat/stream`, { ... });

    // Parse SSE stream
    const reader = response.body?.getReader();
    while (true) {
      const { done, value } = await reader.read();
      // Parse event: and data: lines
      // Call appropriate callback based on event type
    }
  }, []);

  return { ...state, streamMessage };
}
```

### Type Safety Best Practices

1. **Validate at boundaries:** Use Zod schemas in routes, TypeScript interfaces in services
2. **Share types:** Export from `ai.types.ts`, import in services and routes
3. **Type provider responses:** Define interfaces for API response shapes (Gemini, Claude)
4. **Avoid `any`:** Use `unknown` for tool results, narrow with type guards
5. **Frontend matches backend:** Keep request/response types synchronized

---

## Key Patterns Summary

### Service Function Pattern
1. Get brand context (if applicable)
2. Create database record (status: 'processing')
3. Call provider service
4. Calculate brand score (if applicable)
5. Update database record (status: 'completed' or 'failed')
6. Track usage
7. Return result with generation ID

### SSE Streaming Pattern
1. Validate request with Zod
2. Set SSE headers (including CORS)
3. Use `reply.raw.writeHead()` and `reply.raw.write()`
4. Stream from async generator
5. Handle tool calls inline during streaming
6. Send 'done' event with metadata
7. Close stream with `reply.raw.end()`

### Route Pattern
1. Apply authentication hook globally
2. Add permission check per route
3. Validate with Zod schema
4. Extract tenant/user context from request
5. Call service function
6. Return appropriate status code

### Error Handling Pattern
1. Provider layer: catch and log, re-throw
2. Service layer: catch, update DB status, re-throw
3. Route layer: Zod validation errors return 400, let Fastify handle 500s

---

## Tools and Technologies

**Runtime:**
- Node.js with TypeScript
- Fastify web framework
- Prisma ORM

**AI Providers:**
- Anthropic Claude SDK (`@anthropic-ai/sdk`)
- Google Gemini API (direct fetch)

**Validation:**
- Zod for schema validation
- TypeScript for static typing

**Logging:**
- Structured logging with pino (via `logger.js`)

**Authentication:**
- JWT via `fastify-jwt`
- Custom middleware for tenant context

---

**Analysis complete.** This document provides a comprehensive guide to the AI services architecture, streaming patterns, and type safety in the Zorah CRM backend.
