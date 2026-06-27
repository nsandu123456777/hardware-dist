# Marketing Module Testing Guide

> A comprehensive step-by-step guide for testing the AI-powered marketing system, including where to see AI insights, how to trigger behaviors, and expected results.

---

## Table of Contents

1. [Quick Start](#1-quick-start)
2. [Architecture Overview](#2-architecture-overview)
3. [AI Agent (Chat Assistant)](#3-ai-agent-chat-assistant)
4. [Research Agents & Insights](#4-research-agents--insights)
5. [Creative Studio](#5-creative-studio)
6. [Campaigns & Email](#6-campaigns--email)
7. [Analytics & Intelligence](#7-analytics--intelligence)
8. [Brand Hub](#8-brand-hub)
9. [A/B Testing](#9-ab-testing)
10. [API Endpoints Reference](#10-api-endpoints-reference)
11. [Troubleshooting](#11-troubleshooting)

---

## 1. Quick Start

### Prerequisites
- Backend running on port 4000 (or configured port)
- Frontend running on port 3000
- Anthropic API key set (`ANTHROPIC_API_KEY`)
- Optional: Gemini API key for image generation

### Main Entry Points

| Feature | URL | Where to Find |
|---------|-----|---------------|
| **Marketing Command Center** | `/marketing` | Main dashboard with all marketing features |
| **Campaigns** | `/settings/campaigns` | List, create, manage email campaigns |
| **Campaign Builder** | `/settings/campaigns/new` | Create new campaigns |
| **Email Templates** | `/settings/email-templates` | Manage email templates |

---

## 2. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    MARKETING MODULE ARCHITECTURE                         │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐               │
│  │   Research   │───▶│   Insights   │───▶│  Promotions  │               │
│  │    Agents    │    │   Service    │    │   Service    │               │
│  └──────────────┘    └──────────────┘    └──────────────┘               │
│         │                   │                    │                       │
│         │                   │                    │                       │
│         ▼                   ▼                    ▼                       │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐               │
│  │  Creative    │───▶│  Campaign    │───▶│  Analytics   │               │
│  │  Generator   │    │  Orchestrator│    │   Service    │               │
│  └──────────────┘    └──────────────┘    └──────────────┘               │
│         │                   │                    │                       │
│         │                   │                    │                       │
│         ▼                   ▼                    ▼                       │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐               │
│  │    Brand     │    │   Inquiry    │    │   AI Agent   │               │
│  │     Hub      │    │   Handler    │    │  (Chat)      │               │
│  └──────────────┘    └──────────────┘    └──────────────┘               │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### Key Services

| Service | Location | Purpose |
|---------|----------|---------|
| `AnalyticsService` | `marketing-hub/analytics/` | Campaign metrics, ROI, funnel analysis |
| `InsightService` | `marketing-hub/insights/` | Store and manage AI-generated insights |
| `AgentService` | `ai-services/agent.service.ts` | Conversational AI with tool use |
| `CreativeService` | `marketing-hub/creatives/` | Generate images and copy |
| `CampaignService` | `marketing-hub/campaigns/` | Campaign orchestration |

---

## 3. AI Agent (Chat Assistant)

### Location
**Marketing Command Center** > **AI Assistant** tab

### How to Test

#### Step 1: Open AI Assistant
1. Navigate to `/marketing`
2. Click the **"AI Assistant"** tab

#### Step 2: Start a Conversation
The AI agent supports these tools:

| Tool | Example Prompt | What It Does |
|------|----------------|--------------|
| `generate_images` | "Generate a promotional image for a 2024 Toyota Corolla" | Creates marketing images |
| `generate_copy` | "Write a promotional email for our year-end sale" | Generates marketing copy |
| `generate_subject_lines` | "Give me 5 subject lines for a service reminder email" | Creates email subject variations |
| `generate_vehicle_description` | "Write a description for a 2023 BMW X5 with 15,000km" | Creates vehicle listing copy |
| `check_brand_compliance` | "Check if this text follows our brand guidelines: [text]" | Validates brand compliance |
| `get_brand_info` | "What are our brand colors and tone?" | Returns brand context |

#### Step 3: Test Scenarios

**Scenario A: Image Generation**
```
User: "Create a promotional banner for our summer sale"
Expected:
- Tool call: generate_images
- Returns: Image URLs, dimensions, cost
- UI: Shows generated images with download button
```

**Scenario B: Copy Generation**
```
User: "Write 3 variations of copy for a lease-end promotion"
Expected:
- Tool call: generate_copy
- Returns: 3 copy variations
- UI: Shows variations with brand compliance score
```

**Scenario C: Multi-step Conversation**
```
User: "I need to create content for our new 2024 inventory"
[Agent responds with clarifying questions]
User: "Focus on the Toyota range, emphasize value"
[Agent generates content]
User: "Now check that against our brand guidelines"
[Agent uses check_brand_compliance tool]
```

### Where AI Insights Appear
- **Response text**: Streamed in real-time to the chat interface
- **Tool results**: Displayed below the assistant message
- **Generated images**: Shown as thumbnails with download option
- **Cost tracking**: Displayed in the conversation header

### API Endpoints
```
POST /api/ai-services/agent/message     # Send message (non-streaming)
POST /api/ai-services/agent/stream      # Send message (SSE streaming)
GET  /api/ai-services/agent/conversations # List conversations
GET  /api/ai-services/agent/conversations/:id # Get conversation
DELETE /api/ai-services/agent/conversations/:id # Archive conversation
```

---

## 4. Research Agents & Insights

### Location
Insights appear in the **Marketing Command Center** > **Overview** dashboard

### Available Agents

#### 4.1 Inventory Intelligence Agent
**Purpose**: Identifies vehicles needing attention

**Insight Types**:
- `stale_inventory` - Vehicles on lot > 45 days
- `price_adjustment` - Vehicles priced 15%+ above/below market

**How to Test**:
1. Ensure you have vehicles in the database with various ages
2. Insights are generated automatically via scheduled jobs
3. To trigger manually (API):
```bash
POST /api/marketing-hub/research/run
{
  "agentId": "inventory-intelligence",
  "params": {
    "staleDaysThreshold": 30,
    "priceDeviationThreshold": 10
  }
}
```

**Where to See Results**:
- Marketing Command Center dashboard
- API: `GET /api/marketing-hub/insights`

**Expected Insight Structure**:
```json
{
  "type": "stale_inventory",
  "priority": "high",
  "title": "2023 Toyota Corolla (67 days on lot)",
  "description": "This vehicle has exceeded the stale threshold...",
  "reasoning": "AI-generated explanation of why action is needed",
  "confidence": 0.9,
  "suggestedAction": {
    "type": "price_reduction",
    "parameters": {
      "vehicleId": "xxx",
      "suggestedReduction": 15000
    }
  },
  "dataPoints": [
    { "label": "Days on Lot", "value": 67, "trend": "up" },
    { "label": "Price", "value": "R350,000" }
  ]
}
```

#### 4.2 Customer Lifecycle Agent
**Purpose**: Identifies customer outreach opportunities

**Insight Types**:
- `service_reminder` - Service due based on mileage/time
- `lease_expiry` - Lease ending in 30/60/90 days
- `trade_in_opportunity` - Good time to offer trade-in
- `cross_sell` - Opportunity for additional products

**How to Test**:
1. Create contacts with vehicle ownership records
2. Set lease end dates in the past/future
3. Run the agent or wait for scheduled execution

### Insight Lifecycle

```
[New] → [Reviewed] → [Actioned/Dismissed]
   │         │              │
   │         └──────────────┤
   ▼                        ▼
[Expired]              [Completed]
```

**Status Transitions**:
```bash
# Mark as reviewed
POST /api/marketing-hub/insights/:id/review

# Take action on insight
POST /api/marketing-hub/insights/:id/action

# Dismiss insight
POST /api/marketing-hub/insights/:id/dismiss
```

---

## 5. Creative Studio

### Location
**Marketing Command Center** > **Creative Studio** tab

### Features

#### 5.1 Image Generator
**How to Test**:
1. Navigate to Creative Studio
2. Select "Image Generator" tab
3. Fill in:
   - Prompt: "Professional photo of a red 2024 BMW X5 in showroom"
   - Aspect Ratio: 16:9
   - Style: photorealistic
   - Brand Context: Select your brand
4. Click "Generate"

**Expected Results**:
- Loading state with progress indicator
- Generated images displayed in grid
- Download button on hover
- Cost displayed (per generation)

**API**:
```bash
POST /api/ai-services/generate/images
{
  "prompt": "...",
  "aspectRatio": "16:9",
  "style": "photorealistic",
  "numberOfImages": 2,
  "brandId": "optional-brand-id"
}
```

#### 5.2 Copy Generator
**How to Test**:
1. Select "Copy Generator" tab
2. Fill in:
   - Prompt: "Email body for service reminder"
   - Length: medium
   - Format: html
   - Variations: 3
3. Click "Generate"

**Expected Results**:
- 3 copy variations
- Each with different angles/tones
- Brand compliance score per variation

#### 5.3 Subject Line Generator
**How to Test**:
1. Select "Subject Line Generator" tab
2. Enter context: "Promotional email for year-end clearance sale"
3. Click "Generate"

**Expected Results**:
- 5 subject line options
- Various lengths and styles
- Optimized for open rates

### Where AI Insights Appear
- **Usage Stats Card**: Shows monthly generation counts and costs
- **Recent Generations**: Lists last 5 generations with status
- **Brand Compliance Score**: Shown for each generation (0-100)

---

## 6. Campaigns & Email

### Location
- Campaign List: `/settings/campaigns`
- Campaign Builder: `/settings/campaigns/new`
- Campaign Detail: `/settings/campaigns/:id`

### Testing Campaign Creation

#### Step 1: Create Campaign
1. Navigate to `/settings/campaigns`
2. Click "New Campaign"
3. Fill in:
   - **Name**: "Test Campaign"
   - **Type**: Select from:
     - `service_reminder`
     - `inventory_alert`
     - `promotional`
     - `lease_maturity`
     - `deal_followup`
     - `recall_notification`
     - `seasonal`
   - **Template**: Select email template

#### Step 2: Configure Audience
1. Click "Next"
2. Set filters:
   - Vehicle filters (make, model, year)
   - Contact filters (lifecycle stage, tags)
   - Date filters (purchase date, last service)
3. View estimated recipients

#### Step 3: Schedule
1. Click "Next"
2. Choose:
   - **Send Immediately**: Execute now
   - **Schedule for Later**: Pick date/time

#### Step 4: Review & Send
1. Review all settings
2. Click "Send Campaign" or "Save as Draft"

### Campaign Performance Insights

**Where to See**:
Navigate to `/settings/campaigns/:id` after campaign sends

**Metrics Displayed**:
- **Delivery Rate**: % successfully delivered
- **Open Rate**: % opened (vs 21.5% benchmark)
- **Click Rate**: % clicked (vs 2.8% benchmark)
- **Bounce Rate**: % bounced (vs 0.5% benchmark)

**AI Insights Generated**:
```json
{
  "type": "success",
  "title": "Excellent open rate",
  "description": "Your campaign achieved 28% open rate, 30% above industry average",
  "metric": "+30%",
  "recommendation": "Consider replicating this send time and subject line pattern"
}
```

### Campaign Status Flow
```
[Draft] → [Scheduled] → [Sending] → [Completed]
              ↓            ↓
          [Paused]     [Failed]
```

---

## 7. Analytics & Intelligence

### Location
**Marketing Command Center** > **Overview** tab

### Available Analytics

#### 7.1 Executive Dashboard
**What You'll See**:
- **Key Metrics Row**: 6 cards showing:
  - Total Inquiries
  - Conversion Rate
  - ROI
  - Revenue
  - Avg Response Time
  - Marketing Costs

**API**:
```bash
GET /api/marketing-hub/analytics/executive-dashboard
?startDate=2024-01-01&endDate=2024-01-31
```

#### 7.2 Marketing Funnel
**What You'll See**:
```
[Impressions] → [Clicks] → [Inquiries] → [Qualified] → [Deals]
    1000           100          20            10          3
         10%        20%         50%          30%
```

**AI Insights**:
- Bottleneck detection (yellow highlight)
- Conversion rate vs benchmarks
- Recommendations for improvement

**API**:
```bash
GET /api/marketing-hub/analytics/funnel
?startDate=2024-01-01&endDate=2024-01-31
```

#### 7.3 ROI Analysis
**What You'll See**:
- Cost breakdown: AI, Email, Campaign costs
- Revenue breakdown: Deals from marketing
- ROI percentage
- Cost per lead/deal

**API**:
```bash
GET /api/marketing-hub/analytics/roi
?startDate=2024-01-01&endDate=2024-01-31
```

#### 7.4 Channel Performance
**What You'll See**:
- Breakdown by source (email, social, website, etc.)
- Leads/deals per channel
- ROI per channel

**API**:
```bash
GET /api/marketing-hub/analytics/roi-by-channel
?startDate=2024-01-01&endDate=2024-01-31
```

### AI Recommendations

**Where**: Marketing Command Center > Overview (bottom section)

**What You'll See**:
- Optimization suggestions
- Send time recommendations
- Audience segment suggestions
- Content recommendations

**API**:
```bash
GET /api/marketing-hub/analytics/recommendations
?startDate=2024-01-01&endDate=2024-01-31
```

---

## 8. Brand Hub

### Location
**Marketing Command Center** > **Brand Hub** tab

### How to Test

#### Step 1: Create Brand Identity
1. Navigate to Brand Hub
2. Click "Create New Brand"
3. Fill in:
   - Name: "My Dealership"
   - Primary Color: #1a56db
   - Secondary Color: #f97316
   - Accent Color: #10b981
   - Voice/Tone: Professional, Friendly
   - Guidelines: Upload or enter text

#### Step 2: Use Brand in Generation
1. Go to Creative Studio
2. Select your brand from dropdown
3. Generate content
4. Verify colors/tone match brand

#### Step 3: Check Compliance
1. In AI Assistant, ask:
   "Check this against our brand guidelines: [paste content]"
2. Review compliance score and suggestions

**Expected Compliance Result**:
```json
{
  "score": 85,
  "issues": [
    "Avoided word 'cheap' used - consider 'affordable'"
  ],
  "suggestions": [
    "Add brand tagline for consistency"
  ]
}
```

---

## 9. A/B Testing

### Location
Create A/B tests when setting up campaigns

### How to Test

#### Step 1: Create A/B Test
1. In Campaign Builder or Campaign Detail
2. Click "Create A/B Test"
3. Configure:
   - **Test Type**: subject_line | content | send_time | sender_name
   - **Variants**: 2-4 variations
   - **Traffic Split**: Even or weighted
   - **Winner Criteria**: open_rate | click_rate | conversion_rate
   - **Confidence Level**: 90%, 95%, or 99%

#### Step 2: Run Test
1. Save test configuration
2. Start the A/B test
3. Monitor results in real-time

#### Step 3: View Results
**Where**: Campaign Detail > A/B Tests tab

**What You'll See**:
- Variant performance comparison
- Statistical significance indicator
- Winner recommendation
- Lift percentage

**API**:
```bash
GET /api/marketing-hub/ab-tests/:id/results
```

---

## 10. API Endpoints Reference

### AI Services
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/ai-services/agent/message` | Send message to AI agent |
| POST | `/api/ai-services/agent/stream` | Stream AI response (SSE) |
| POST | `/api/ai-services/generate/images` | Generate images |
| POST | `/api/ai-services/generate/copy` | Generate marketing copy |
| POST | `/api/ai-services/generate/subject-lines` | Generate subject lines |
| POST | `/api/ai-services/generate/vehicle-description` | Generate vehicle description |
| POST | `/api/ai-services/check-compliance` | Check brand compliance |
| GET | `/api/ai-services/usage` | Get AI usage stats |

### Marketing Hub
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/marketing-hub/insights` | List insights |
| GET | `/api/marketing-hub/insights/:id` | Get insight detail |
| POST | `/api/marketing-hub/insights/:id/review` | Mark reviewed |
| POST | `/api/marketing-hub/insights/:id/action` | Mark actioned |
| POST | `/api/marketing-hub/insights/:id/dismiss` | Dismiss insight |
| POST | `/api/marketing-hub/research/run` | Trigger research agent |

### Analytics
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/marketing-hub/analytics/executive-dashboard` | Full dashboard |
| GET | `/api/marketing-hub/analytics/funnel` | Funnel analysis |
| GET | `/api/marketing-hub/analytics/roi` | ROI metrics |
| GET | `/api/marketing-hub/analytics/roi-by-channel` | Channel ROI |
| GET | `/api/marketing-hub/analytics/campaigns` | Campaign metrics |
| GET | `/api/marketing-hub/analytics/inquiries` | Inquiry metrics |
| GET | `/api/marketing-hub/analytics/ai-usage` | AI usage metrics |
| GET | `/api/marketing-hub/analytics/recommendations` | AI recommendations |

### Campaigns
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/campaigns` | List campaigns |
| POST | `/api/campaigns` | Create campaign |
| GET | `/api/campaigns/:id` | Get campaign |
| POST | `/api/campaigns/:id/execute` | Execute campaign |
| POST | `/api/campaigns/:id/pause` | Pause campaign |
| POST | `/api/campaigns/:id/resume` | Resume campaign |
| GET | `/api/campaigns/:id/stats` | Get campaign stats |

### Brands
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/brands` | List brand identities |
| POST | `/api/brands` | Create brand |
| PUT | `/api/brands/:id` | Update brand |
| DELETE | `/api/brands/:id` | Delete brand |

---

## 11. Troubleshooting

### Common Issues

#### AI Agent Not Responding
**Symptoms**: Blank response or timeout
**Solutions**:
1. Check `ANTHROPIC_API_KEY` is set
2. Check backend logs for API errors
3. Verify network connectivity

#### Insights Not Generating
**Symptoms**: No insights appearing
**Solutions**:
1. Verify vehicles exist with `createdAt` dates > 45 days ago
2. Check research agent job is scheduled
3. Manually trigger: `POST /api/marketing-hub/research/run`

#### Images Not Generating
**Symptoms**: Image generation fails
**Solutions**:
1. Check Gemini API key if using Gemini
2. Check generation limits
3. Review error in `AIGeneration` table

#### Campaign Not Sending
**Symptoms**: Campaign stuck in "sending"
**Solutions**:
1. Check SES configuration
2. Verify queue workers are running
3. Check BullMQ dashboard for failed jobs

### Logging

**Backend Logs**: Check for AI-related logs
```bash
# Filter for AI operations
grep "agent" backend.log
grep "generate" backend.log
grep "insight" backend.log
```

**Database Tables to Check**:
- `AgentConversation` - AI chat history
- `AIGeneration` - Generation history
- `AIUsage` - Usage/cost tracking
- `MarketingHubInsight` - Generated insights
- `Campaign` - Campaign records

### Cost Monitoring

**Where to Check**: Marketing Command Center > Creative Studio

**Usage Stats**:
- Images generated this month
- Copy variations generated
- Agent messages
- Total cost

**API**:
```bash
GET /api/ai-services/usage
```

---

## Testing Checklist

### Phase 1: Basic Functionality
- [ ] Can access Marketing Command Center
- [ ] Overview tab loads with metrics
- [ ] Date range selector works
- [ ] Tab navigation works

### Phase 2: AI Agent
- [ ] Start new conversation
- [ ] Send text message, receive response
- [ ] Use generate_images tool
- [ ] Use generate_copy tool
- [ ] Conversation history persists
- [ ] Cost tracking updates

### Phase 3: Creative Studio
- [ ] Generate images with different aspect ratios
- [ ] Generate copy with variations
- [ ] Generate subject lines
- [ ] Select brand context
- [ ] Download generated images
- [ ] View generation history

### Phase 4: Research & Insights
- [ ] Trigger research agent manually
- [ ] View generated insights
- [ ] Review/dismiss insights
- [ ] Action an insight

### Phase 5: Campaigns
- [ ] Create new campaign
- [ ] Configure audience filters
- [ ] Schedule campaign
- [ ] Send campaign
- [ ] View campaign stats
- [ ] View AI performance insights

### Phase 6: Analytics
- [ ] View executive dashboard
- [ ] View funnel analysis
- [ ] View ROI metrics
- [ ] View channel breakdown
- [ ] View AI recommendations

### Phase 7: Brand Hub
- [ ] Create brand identity
- [ ] Use brand in generation
- [ ] Check brand compliance

### Phase 8: A/B Testing
- [ ] Create A/B test
- [ ] Run test
- [ ] View results
- [ ] Select winner

---

*End of Testing Guide*
