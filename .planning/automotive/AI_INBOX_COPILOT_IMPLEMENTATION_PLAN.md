# AI-Powered Inbox Co-pilot Implementation Plan

## Executive Summary

This plan details the implementation of an AI-powered inbox assistant for DeepOne Auto. The system will classify incoming messages, show intent badges, integrate with Smart Groups, and provide an intelligent Co-pilot that can query the database and draft responses.

---

## Current State Analysis

### What Already Exists

1. **CopilotPanel.tsx** (`frontend/src/components/inbox/ContactPanel/CopilotPanel.tsx`)
   - Beautiful UI with animated gradient background and glass effects
   - Chat interface with user/assistant message bubbles
   - Quick action buttons (Summarize, Sentiment, About contact, Suggest reply, Next steps)
   - **NOT connected to any AI** - uses mock/hardcoded responses

2. **InquiryClassifierService** (`backend/src/modules/automotive/communication/inquiry-classifier.service.ts`)
   - Pattern-based intent classification (14 intent types)
   - Entity extraction (vehicle make/model, budget, mileage, contact info)
   - Sentiment analysis (positive/negative/neutral/frustrated/excited)
   - Urgency detection (low/medium/high/urgent)
   - Vehicle matching against inventory
   - Suggested actions based on intent
   - **NOT wired to anything** - standalone scaffolding

3. **ConversationAutomotiveContext** (Prisma model)
   - Schema ready to store classification results per conversation
   - Links to: interested vehicle, routed branch, routed user, converted deal/test-drive/trade-in

4. **Smart Folders** (`frontend/src/components/inbox/Organization/SmartFolderDialog.tsx`)
   - Filter-based dynamic conversation grouping
   - Template library system
   - Custom filter builder with AND/OR logic

5. **Contact Smart Groups** (`frontend/src/components/contacts/ContactGroupDialog.tsx`)
   - Static and Smart group types
   - Filter criteria builder for auto-population

6. **ConversationListItem.tsx** (`frontend/src/components/inbox/ConversationList/ConversationListItem.tsx`)
   - Badge system already in place (status, unread count)
   - Tags displayed via ConversationTags component
   - Easy to add intent badges

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              INBOX UI                                        │
├──────────────────────┬──────────────────────┬──────────────────────────────┤
│   Conversation List  │  Conversation Detail │     Contact Panel            │
│   ┌────────────────┐ │                      │  ┌─────────┬────────────┐   │
│   │ 🚗 Vehicle Inq │ │     Messages         │  │ Contact │  Copilot   │   │
│   │ 🔥 Ready Buy   │ │                      │  │  Info   │  (AI Tab)  │   │
│   │ ⚠️ Complaint   │ │                      │  │         │            │   │
│   │ 💰 Finance     │ │                      │  │ Activity│ [AI Chat]  │   │
│   └────────────────┘ │                      │  │         │            │   │
│   Smart Folders:     │                      │  │ History │ [Suggest]  │   │
│   - Hot Leads        │                      │  │         │ [Draft]    │   │
│   - Complaints       │                      │  └─────────┴────────────┘   │
│   - Test Drive Reqs  │                      │                              │
└──────────────────────┴──────────────────────┴──────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              BACKEND                                         │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌──────────────────┐    ┌──────────────────┐    ┌──────────────────┐      │
│  │ Message Ingestion │───▶│ Inquiry Classifier │───▶│ Context Storage  │      │
│  │ (Chatwoot/Email)  │    │ Service            │    │ (Postgres)       │      │
│  └──────────────────┘    └──────────────────┘    └──────────────────┘      │
│                                    │                                         │
│                                    ▼                                         │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                     AI Co-pilot Service                               │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐ │  │
│  │  │ Claude API  │  │ DB Query    │  │ Conversation│  │ Response    │ │  │
│  │  │ (Haiku)     │  │ Tools       │  │ Context     │  │ Generation  │ │  │
│  │  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘ │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Implementation Phases

### Phase 1: Wire Classification to Message Ingestion

**Goal:** Automatically classify every incoming conversation message

**Backend Tasks:**

1. **Create classification trigger in inbox service**
   - Location: `backend/src/modules/inbox/inbox.service.ts`
   - Hook into `createMessage()` or `processIncomingMessage()`
   - Call InquiryClassifierService for inbound messages only

2. **Store classification results**
   - Upsert to ConversationAutomotiveContext on each classification
   - Track how classification evolves over conversation

3. **Add classification endpoint for manual re-classification**
   ```typescript
   POST /api/inbox/conversations/:id/classify
   GET /api/inbox/conversations/:id/classification
   ```

**Files to modify:**
- `backend/src/modules/inbox/inbox.service.ts`
- `backend/src/modules/inbox/inbox.routes.ts`
- `backend/src/modules/inbox/inbox.controller.ts`

---

### Phase 2: Intent Badges on Conversation List

**Goal:** Show visual intent indicators on each conversation

**Frontend Tasks:**

1. **Extend Conversation type with automotiveContext**
   - Add `automotiveContext?: ConversationAutomotiveContext` to Conversation type
   - Backend includes this when fetching conversations

2. **Create IntentBadge component**
   ```tsx
   // frontend/src/components/inbox/shared/IntentBadge.tsx
   const INTENT_CONFIG = {
     READY_TO_BUY: { icon: Flame, color: 'red', label: 'Hot' },
     VEHICLE_INQUIRY: { icon: Car, color: 'blue', label: 'Inquiry' },
     COMPLAINT: { icon: AlertTriangle, color: 'amber', label: 'Complaint' },
     TEST_DRIVE_REQUEST: { icon: Calendar, color: 'green', label: 'Test Drive' },
     FINANCE_INQUIRY: { icon: Banknote, color: 'purple', label: 'Finance' },
     TRADE_IN_INQUIRY: { icon: Repeat, color: 'teal', label: 'Trade-in' },
     NEGOTIATION: { icon: MessageSquare, color: 'orange', label: 'Negotiating' },
   };
   ```

3. **Add IntentBadge to ConversationListItem**
   - Display after tags, before status badge
   - Only show for automotive-relevant intents (not GENERAL_INQUIRY, FOLLOW_UP)

**Files to modify:**
- `frontend/src/types/api.ts` - Add automotiveContext type
- `frontend/src/components/inbox/shared/IntentBadge.tsx` - New file
- `frontend/src/components/inbox/ConversationList/ConversationListItem.tsx`
- `backend/src/modules/inbox/inbox.service.ts` - Include automotiveContext in response

---

### Phase 3: Automotive Smart Folder Templates

**Goal:** Pre-built smart folders for automotive intents

**Frontend Tasks:**

1. **Add automotive templates to TemplateLibrary**
   ```typescript
   // Automotive intent templates
   {
     id: 'automotive-hot-leads',
     name: 'Hot Leads',
     description: 'Ready to buy - high intent inquiries',
     icon: Flame,
     category: 'automotive',
     filterCriteria: {
       combinator: 'and',
       rules: [
         { field: 'automotiveContext.inquiryType', operator: 'in', value: ['READY_TO_BUY', 'NEGOTIATION'] }
       ]
     }
   },
   {
     id: 'automotive-complaints',
     name: 'Complaints',
     description: 'Customer complaints requiring attention',
     icon: AlertTriangle,
     filterCriteria: {
       combinator: 'and',
       rules: [
         { field: 'automotiveContext.inquiryType', operator: '=', value: 'COMPLAINT' }
       ]
     }
   },
   // ... Test Drive Requests, Finance Inquiries, Trade-in Inquiries
   ```

2. **Add automotiveContext fields to filter registry**
   - Location: `frontend/src/components/filters/field-configs/conversation-fields.ts`

**Backend Tasks:**

1. **Support automotiveContext in smart folder queries**
   - Modify the inbox query builder to JOIN ConversationAutomotiveContext
   - Support filtering by inquiryType, urgency, sentiment, hasTradeIn, etc.

**Files to modify:**
- `frontend/src/components/inbox/Organization/TemplateLibrary.tsx`
- `frontend/src/components/filters/field-configs/conversation-fields.ts`
- `backend/src/modules/inbox/inbox.service.ts` - Smart folder query builder

---

### Phase 4: Connect CopilotPanel to Claude API

**Goal:** Replace mock responses with real AI

**Backend Tasks:**

1. **Create AI Co-pilot service**
   ```typescript
   // backend/src/modules/automotive/copilot/copilot.service.ts
   export class CopilotService {
     async chat(request: {
       conversationId: string;
       message: string;
       tenantId: string;
       userId: string;
     }): Promise<{ response: string; suggestedActions?: SuggestedAction[] }>;
   }
   ```

2. **Integrate Anthropic SDK**
   - Use Claude Haiku for cost efficiency (~R0.005/message)
   - Implement with streaming for better UX
   - Add rate limiting per tenant

3. **Build system prompt with context**
   ```typescript
   const systemPrompt = `You are an AI assistant for ${dealershipName}, a vehicle dealership.

   Current conversation context:
   - Contact: ${contact.name} (${contact.email})
   - Channel: ${conversation.channel}
   - Intent: ${automotiveContext.inquiryType}
   - Sentiment: ${automotiveContext.sentiment}

   Previous interactions:
   ${previousConversations.map(c => `- ${c.channel}: ${c.summary}`).join('\n')}

   You have access to the following tools to help answer questions:
   - search_inventory: Search available vehicles
   - check_availability: Check if a specific vehicle is available
   - get_contact_history: Get customer's history (previous purchases, test drives, quotes)
   - get_pricing: Get pricing and finance options for a vehicle
   - check_trade_in: Estimate trade-in value

   Respond helpfully and professionally. When suggesting vehicles, include stock numbers.`;
   ```

4. **Create API endpoint**
   ```typescript
   POST /api/inbox/conversations/:id/copilot/chat
   Body: { message: string }
   Response: { response: string, suggestedActions?: [...] }

   // Streaming version
   POST /api/inbox/conversations/:id/copilot/chat/stream
   Response: Server-Sent Events
   ```

**Frontend Tasks:**

1. **Update CopilotPanel to call API**
   - Replace mock delay with actual API call
   - Add streaming support for real-time responses
   - Show suggested actions as clickable buttons

2. **Add suggested action handlers**
   - "Draft reply" - Populate message composer
   - "Create task" - Open task dialog
   - "Schedule test drive" - Open test drive form
   - "Create quote" - Navigate to quote builder
   - "Link vehicle" - Open vehicle picker

**Files to create:**
- `backend/src/modules/automotive/copilot/copilot.service.ts`
- `backend/src/modules/automotive/copilot/copilot.controller.ts`
- `backend/src/modules/automotive/copilot/copilot.routes.ts`
- `backend/src/modules/automotive/copilot/copilot.schema.ts`
- `backend/src/modules/automotive/copilot/copilot.tools.ts` - AI tool definitions
- `backend/src/modules/automotive/copilot/index.ts`

**Files to modify:**
- `frontend/src/components/inbox/ContactPanel/CopilotPanel.tsx`
- `frontend/src/hooks/api/useInbox.ts` - Add useCopilotChat hook

---

### Phase 5: Database Query Tools for AI

**Goal:** AI can query inventory, deals, contact history

**Backend Tasks:**

1. **Define AI tools (Claude function calling)**
   ```typescript
   // copilot.tools.ts
   export const COPILOT_TOOLS = [
     {
       name: 'search_inventory',
       description: 'Search available vehicles in inventory',
       input_schema: {
         type: 'object',
         properties: {
           make: { type: 'string', description: 'Vehicle make (e.g., Toyota, BMW)' },
           model: { type: 'string', description: 'Vehicle model' },
           minPrice: { type: 'number' },
           maxPrice: { type: 'number' },
           minYear: { type: 'integer' },
           maxMileage: { type: 'integer' },
           bodyType: { type: 'string' },
           fuelType: { type: 'string' },
         }
       }
     },
     {
       name: 'get_vehicle_details',
       description: 'Get detailed info about a specific vehicle by stock number',
       input_schema: {
         type: 'object',
         properties: {
           stockNumber: { type: 'string', required: true }
         }
       }
     },
     {
       name: 'get_contact_history',
       description: 'Get customer history: deals, test drives, trade-ins, quotes',
       input_schema: {
         type: 'object',
         properties: {
           contactId: { type: 'string', required: true }
         }
       }
     },
     {
       name: 'calculate_finance',
       description: 'Calculate monthly payments for a vehicle',
       input_schema: {
         type: 'object',
         properties: {
           vehiclePrice: { type: 'number', required: true },
           deposit: { type: 'number' },
           term: { type: 'integer', description: 'Months (36, 48, 60, 72)' },
           balloon: { type: 'number', description: 'Balloon percentage (0-50)' }
         }
       }
     },
     {
       name: 'check_branch_stock',
       description: 'Check vehicle availability at specific branches',
       input_schema: {
         type: 'object',
         properties: {
           vehicleId: { type: 'string' },
           branchId: { type: 'string' }
         }
       }
     }
   ];
   ```

2. **Implement tool handlers**
   ```typescript
   // copilot.service.ts
   async handleToolCall(tool: string, input: any, tenantId: string) {
     switch (tool) {
       case 'search_inventory':
         return this.searchInventory(tenantId, input);
       case 'get_vehicle_details':
         return this.getVehicleDetails(tenantId, input.stockNumber);
       case 'get_contact_history':
         return this.getContactHistory(tenantId, input.contactId);
       case 'calculate_finance':
         return this.financeCalculationService.calculatePayment(input);
       // ...
     }
   }
   ```

3. **Format tool results for AI**
   - Return concise, structured data
   - Include deep links to entities
   - Limit result sets to avoid context overflow

---

### Phase 6: Cross-Channel Conversation Awareness

**Goal:** AI knows about customer interactions across all channels

**Backend Tasks:**

1. **Build conversation aggregation service**
   ```typescript
   // copilot.service.ts
   async getContactContext(contactId: string, tenantId: string) {
     const [
       conversations,
       deals,
       testDrives,
       tradeIns,
       quotes,
       activities,
     ] = await Promise.all([
       this.getConversations(contactId, tenantId, { limit: 10 }),
       this.getDeals(contactId, tenantId),
       this.getTestDrives(contactId, tenantId),
       this.getTradeIns(contactId, tenantId),
       this.getQuotes(contactId, tenantId),
       this.getActivities(contactId, tenantId, { limit: 20 }),
     ]);

     return {
       totalConversations: conversations.length,
       channels: [...new Set(conversations.map(c => c.channel))],
       lastContact: conversations[0]?.lastMessageAt,
       activeDeals: deals.filter(d => d.status !== 'WON' && d.status !== 'LOST'),
       pendingTestDrives: testDrives.filter(td => td.status === 'SCHEDULED'),
       recentQuotes: quotes.slice(0, 3),
       // ...
     };
   }
   ```

2. **Include in AI context**
   - Summarize previous conversations
   - Highlight key events (purchases, complaints, preferences)
   - Note communication preferences (channel, time)

**Frontend Tasks:**

1. **Show cross-channel summary in ContactPanel**
   - Add "All Channels" view combining email/WhatsApp/chat
   - Highlight conversations with same contact across different channels

---

## API Endpoints Summary

```
# Classification
POST   /api/inbox/conversations/:id/classify          # Manual re-classification
GET    /api/inbox/conversations/:id/classification    # Get current classification

# Co-pilot
POST   /api/inbox/conversations/:id/copilot/chat      # Send message to AI
POST   /api/inbox/conversations/:id/copilot/stream    # Streaming chat
GET    /api/inbox/conversations/:id/copilot/history   # Get AI chat history
DELETE /api/inbox/conversations/:id/copilot/history   # Clear AI chat history

# Smart Actions (AI-suggested)
POST   /api/inbox/conversations/:id/copilot/actions/draft-reply
POST   /api/inbox/conversations/:id/copilot/actions/create-task
POST   /api/inbox/conversations/:id/copilot/actions/suggest-vehicles
```

---

## Database Schema Additions

```prisma
// Already exists - ConversationAutomotiveContext

// New: AI chat history (optional, for continuity)
model CopilotChatMessage {
  id             String   @id @default(cuid())
  conversationId String
  conversation   Conversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)
  tenantId       String
  tenant         Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  role           CopilotRole  // USER, ASSISTANT, TOOL_CALL, TOOL_RESULT
  content        String
  toolName       String?      // For tool calls
  toolInput      Json?        // Tool input parameters
  toolResult     Json?        // Tool execution result
  createdAt      DateTime @default(now())

  @@index([conversationId])
  @@index([tenantId])
}

enum CopilotRole {
  USER
  ASSISTANT
  TOOL_CALL
  TOOL_RESULT
}
```

---

## Environment Variables

```env
# Anthropic API
ANTHROPIC_API_KEY=sk-ant-...

# AI Configuration
AI_MODEL=claude-3-haiku-20240307
AI_MAX_TOKENS=1024
AI_TEMPERATURE=0.7

# Rate Limiting
AI_RATE_LIMIT_PER_MINUTE=60
AI_RATE_LIMIT_PER_HOUR=1000
```

---

## Cost Estimation

**Claude Haiku Pricing (as of 2024):**
- Input: $0.25 / 1M tokens
- Output: $1.25 / 1M tokens

**Per Interaction Estimate:**
- System prompt + context: ~800 tokens input
- User message: ~50 tokens input
- AI response: ~200 tokens output
- Tool calls: ~100 tokens each

**Cost per Co-pilot message: ~$0.0003 (R0.005)**

**Monthly estimate (1000 conversations, 5 AI messages each):**
- 5000 messages × $0.0003 = $1.50/month (R27)

---

## Security Considerations

1. **Data isolation** - AI only sees tenant's data
2. **PII handling** - Don't log full AI responses with customer data
3. **Rate limiting** - Prevent abuse, control costs
4. **Tool permissions** - Validate user can access requested data
5. **Prompt injection** - Sanitize user input in prompts

---

## Implementation Priority

| Phase | Effort | Impact | Priority |
|-------|--------|--------|----------|
| 1. Wire Classification | Medium | High | P0 |
| 2. Intent Badges | Low | High | P0 |
| 3. Smart Folder Templates | Low | Medium | P1 |
| 4. Connect to Claude API | High | High | P0 |
| 5. Database Query Tools | High | High | P1 |
| 6. Cross-Channel Awareness | Medium | Medium | P2 |

**Recommended order:** Phase 1 → Phase 4 (parallel) → Phase 2 → Phase 5 → Phase 3 → Phase 6

---

## Success Metrics

1. **Classification accuracy** - >85% correct intent detection
2. **Response time** - <2s for AI responses
3. **User adoption** - >50% of inbox users use Co-pilot
4. **Cost efficiency** - <$50/month AI costs for typical dealership
5. **Deal conversion** - Measurable increase in deals from classified hot leads

---

## Next Steps

1. Review and approve this plan
2. Set up Anthropic API key in environment
3. Start with Phase 1 (classification wiring) and Phase 4 (Claude API integration) in parallel
4. Test with sample conversations before production rollout
