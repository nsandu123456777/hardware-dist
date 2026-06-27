# AI Inquiry Classification System

## Technical Design Document

---

## 1. Overview

### Purpose
Automatically classify incoming customer communications in automotive dealerships to:
- Route inquiries to the appropriate department/person
- Extract vehicle interest and customer intent
- Enable quick actions and workflow automation
- Improve response times and customer experience

### Classification Tasks
1. **Intent Classification** - What does the customer want?
2. **Entity Extraction** - What vehicle/details are mentioned?
3. **Sentiment Analysis** - Customer mood (for priority routing)
4. **Urgency Detection** - How time-sensitive is this?

---

## 2. Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Incoming Message                              │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Preprocessing Layer                           │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐              │
│  │ Normalize   │  │ Language    │  │ Tokenize    │              │
│  │ Text        │  │ Detection   │  │             │              │
│  └─────────────┘  └─────────────┘  └─────────────┘              │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Classification Layer                          │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │              LLM-based Classifier                        │    │
│  │         (Claude Haiku / GPT-4o-mini)                     │    │
│  │                                                          │    │
│  │  Input: Message + Conversation History + Inventory       │    │
│  │  Output: Structured JSON                                 │    │
│  └─────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Post-Processing Layer                         │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐              │
│  │ Vehicle     │  │ Confidence  │  │ Context     │              │
│  │ Matching    │  │ Thresholds  │  │ Enrichment  │              │
│  └─────────────┘  └─────────────┘  └─────────────┘              │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Output: ClassificationResult                  │
│  {                                                               │
│    inquiryType: "VEHICLE_INQUIRY",                              │
│    confidence: 0.94,                                            │
│    entities: { make: "Toyota", model: "Hilux", ... },           │
│    sentiment: "positive",                                        │
│    urgency: "medium",                                           │
│    suggestedActions: ["send_vehicle_info", "offer_test_drive"]  │
│  }                                                               │
└─────────────────────────────────────────────────────────────────┘
```

---

## 3. Intent Classification

### 3.1 Inquiry Types (Labels)

| Type | Description | Example Messages |
|------|-------------|------------------|
| `VEHICLE_INQUIRY` | Asking about specific vehicle | "Is the white Hilux still available?", "Tell me about the 2024 Polo" |
| `PRICE_INQUIRY` | Asking about pricing | "How much is the Fortuner?", "What's your best price?" |
| `AVAILABILITY_INQUIRY` | Checking stock | "Do you have any RAV4s?", "What SUVs do you have under 500k?" |
| `TEST_DRIVE_REQUEST` | Wants to test drive | "Can I come see the car?", "I'd like to book a test drive" |
| `TRADE_IN_INQUIRY` | Has trade-in questions | "What would you give me for my 2019 Polo?", "I want to trade in" |
| `FINANCE_INQUIRY` | Finance/payment questions | "What are your finance rates?", "Can I afford R8000/month?" |
| `SERVICE_INQUIRY` | Service/workshop related | "I need to book a service", "My car is making a noise" |
| `PARTS_INQUIRY` | Parts related | "Do you have brake pads for Corolla?", "I need a side mirror" |
| `COMPLAINT` | Customer complaint | "I'm very unhappy with...", "This is unacceptable" |
| `GENERAL_INQUIRY` | General questions | "What are your opening hours?", "Where are you located?" |
| `FOLLOW_UP` | Following up on previous | "Any update on my application?", "Did you get my documents?" |
| `NEGOTIATION` | Price negotiation | "Can you do better on the price?", "I'll take it for 450k" |
| `READY_TO_BUY` | Ready to purchase | "I want to buy it", "Let's do the deal", "I'll take it" |

### 3.2 Multi-Label Support

Messages can have multiple intents:
- "Is the Hilux available and can I trade in my Polo?" → `[VEHICLE_INQUIRY, TRADE_IN_INQUIRY]`
- "How much is finance on the Fortuner?" → `[PRICE_INQUIRY, FINANCE_INQUIRY]`

---

## 4. Entity Extraction

### 4.1 Entities to Extract

| Entity | Type | Examples |
|--------|------|----------|
| `vehicle_make` | string | Toyota, VW, Ford, BMW |
| `vehicle_model` | string | Hilux, Polo, Ranger, 3 Series |
| `vehicle_variant` | string | 2.8 GD-6, GTI, Wildtrak |
| `vehicle_year` | number | 2024, 2023 |
| `vehicle_color` | string | white, silver, blue |
| `stock_number` | string | STK1234 |
| `budget_min` | number | 300000 |
| `budget_max` | number | 500000 |
| `monthly_budget` | number | 8000 |
| `trade_in_make` | string | Current vehicle make |
| `trade_in_model` | string | Current vehicle model |
| `trade_in_year` | number | Current vehicle year |
| `trade_in_mileage` | number | 85000 |
| `preferred_date` | date | "Saturday", "next week" |
| `preferred_time` | time | "morning", "after 2pm" |
| `preferred_branch` | string | "Sandton", "Cape Town" |
| `contact_name` | string | Customer name if mentioned |
| `contact_phone` | string | Phone number if mentioned |

### 4.2 Vehicle Matching

After extraction, match against inventory:
```typescript
async function matchVehicle(entities: ExtractedEntities): Promise<Vehicle | null> {
  const query = {
    make: entities.vehicle_make,
    model: entities.vehicle_model,
    year: entities.vehicle_year,
    status: 'IN_STOCK',
  };

  // Fuzzy matching for typos/variations
  const matches = await vehicleService.search({
    ...query,
    fuzzyMatch: true,
    limit: 5,
  });

  // Return best match above confidence threshold
  return matches.find(m => m.score > 0.8) || null;
}
```

---

## 5. Model Selection

### 5.1 Primary Model: Claude Haiku (claude-3-haiku-20240307)

**Rationale:**
- Fast response time (~200-400ms)
- Cost-effective for high-volume classification
- Excellent at structured output (JSON)
- Strong at South African English variations
- Good multi-language support (Afrikaans, Zulu, etc.)

**Cost Estimate:**
- Input: ~$0.25 / 1M tokens
- Output: ~$1.25 / 1M tokens
- Average message: ~100 tokens input, ~200 tokens output
- Cost per classification: ~$0.0003 (R0.005)
- 10,000 messages/month: ~R50/month

### 5.2 Fallback: GPT-4o-mini

For comparison/validation during eval phase.

### 5.3 Future: Fine-tuned Model

After collecting enough labeled data (10,000+ examples), consider fine-tuning a smaller model for:
- Lower latency
- Lower cost
- Offline capability

---

## 6. Prompt Engineering

### 6.1 System Prompt

```
You are an AI assistant for an automotive dealership. Your task is to classify customer inquiries and extract relevant information.

CONTEXT:
- Dealership Name: {{tenant.name}}
- Available Makes: {{tenant.makes}}
- Branches: {{tenant.branches}}

CLASSIFICATION RULES:
1. Analyze the customer message carefully
2. Consider conversation history for context
3. Identify primary and secondary intents
4. Extract all mentioned entities
5. Assess sentiment and urgency
6. Suggest appropriate actions

OUTPUT FORMAT:
Return a JSON object with the following structure:
{
  "intents": [
    {"type": "INTENT_TYPE", "confidence": 0.0-1.0}
  ],
  "entities": {
    "vehicle_make": string | null,
    "vehicle_model": string | null,
    ...
  },
  "sentiment": "positive" | "neutral" | "negative",
  "urgency": "low" | "medium" | "high" | "critical",
  "suggested_actions": ["action1", "action2"],
  "reasoning": "Brief explanation of classification"
}

IMPORTANT:
- confidence must be between 0.0 and 1.0
- Only include entities that are explicitly mentioned
- For ambiguous cases, include multiple intents with varying confidence
- "critical" urgency is for complaints or ready-to-buy signals
```

### 6.2 User Prompt Template

```
CONVERSATION HISTORY:
{{#each history}}
[{{this.sender}}]: {{this.content}}
{{/each}}

CURRENT MESSAGE:
[Customer]: {{message.content}}

AVAILABLE INVENTORY (relevant matches):
{{#each inventory}}
- {{this.year}} {{this.make}} {{this.model}} {{this.variant}} - {{this.price}} - {{this.branch}}
{{/each}}

Classify this inquiry and extract entities.
```

---

## 7. Evaluation Framework

### 7.1 Evaluation Metrics

| Metric | Description | Target |
|--------|-------------|--------|
| **Accuracy** | Overall correct classifications | >90% |
| **Precision** | Correct positive predictions / All positive predictions | >85% per class |
| **Recall** | Correct positive predictions / All actual positives | >85% per class |
| **F1 Score** | Harmonic mean of precision and recall | >85% |
| **Latency** | Time to classify | <500ms p95 |
| **Entity Extraction Accuracy** | Correct entity values | >90% |

### 7.2 Test Dataset Structure

```typescript
interface EvalCase {
  id: string;
  message: string;
  conversationHistory?: Message[];
  inventory?: Vehicle[];  // Available vehicles for context

  // Expected outputs
  expectedIntents: {
    type: InquiryType;
    minConfidence: number;
  }[];
  expectedEntities: Partial<ExtractedEntities>;
  expectedSentiment: Sentiment;
  expectedUrgency: Urgency;

  // Metadata
  difficulty: 'easy' | 'medium' | 'hard';
  category: string;  // For grouped analysis
  notes?: string;
}
```

### 7.3 Test Cases

See `eval/test-cases.json` for full dataset. Sample cases below:

```json
[
  {
    "id": "001",
    "message": "Is the white Hilux still available?",
    "expectedIntents": [
      {"type": "VEHICLE_INQUIRY", "minConfidence": 0.9},
      {"type": "AVAILABILITY_INQUIRY", "minConfidence": 0.8}
    ],
    "expectedEntities": {
      "vehicle_make": "Toyota",
      "vehicle_model": "Hilux",
      "vehicle_color": "white"
    },
    "expectedSentiment": "neutral",
    "expectedUrgency": "medium",
    "difficulty": "easy",
    "category": "vehicle_availability"
  },
  {
    "id": "002",
    "message": "Ek soek 'n bakkie onder R500k, het 'n 2019 Polo om in te trade",
    "expectedIntents": [
      {"type": "AVAILABILITY_INQUIRY", "minConfidence": 0.8},
      {"type": "TRADE_IN_INQUIRY", "minConfidence": 0.9}
    ],
    "expectedEntities": {
      "budget_max": 500000,
      "trade_in_make": "Volkswagen",
      "trade_in_model": "Polo",
      "trade_in_year": 2019
    },
    "expectedSentiment": "neutral",
    "expectedUrgency": "medium",
    "difficulty": "medium",
    "category": "afrikaans_mixed",
    "notes": "Afrikaans message with trade-in"
  },
  {
    "id": "003",
    "message": "I've been waiting 3 weeks for a callback. This is ridiculous! I wanted to buy the Ranger but now I'm going elsewhere.",
    "expectedIntents": [
      {"type": "COMPLAINT", "minConfidence": 0.95},
      {"type": "READY_TO_BUY", "minConfidence": 0.6}
    ],
    "expectedEntities": {
      "vehicle_make": "Ford",
      "vehicle_model": "Ranger"
    },
    "expectedSentiment": "negative",
    "expectedUrgency": "critical",
    "difficulty": "medium",
    "category": "complaint"
  },
  {
    "id": "004",
    "message": "What would my monthly payments be on the Fortuner if I put down R100k and finance over 72 months?",
    "expectedIntents": [
      {"type": "FINANCE_INQUIRY", "minConfidence": 0.95},
      {"type": "PRICE_INQUIRY", "minConfidence": 0.7}
    ],
    "expectedEntities": {
      "vehicle_make": "Toyota",
      "vehicle_model": "Fortuner",
      "deposit": 100000,
      "term_months": 72
    },
    "expectedSentiment": "neutral",
    "expectedUrgency": "medium",
    "difficulty": "easy",
    "category": "finance"
  },
  {
    "id": "005",
    "message": "Hi there",
    "expectedIntents": [
      {"type": "GENERAL_INQUIRY", "minConfidence": 0.7}
    ],
    "expectedEntities": {},
    "expectedSentiment": "neutral",
    "expectedUrgency": "low",
    "difficulty": "easy",
    "category": "greeting"
  },
  {
    "id": "006",
    "message": "Perfect, let's do it. I'll take the Tiguan. When can I collect?",
    "expectedIntents": [
      {"type": "READY_TO_BUY", "minConfidence": 0.95}
    ],
    "expectedEntities": {
      "vehicle_make": "Volkswagen",
      "vehicle_model": "Tiguan"
    },
    "expectedSentiment": "positive",
    "expectedUrgency": "critical",
    "difficulty": "easy",
    "category": "purchase_intent"
  },
  {
    "id": "007",
    "message": "Can you do R420k cash, collect today?",
    "expectedIntents": [
      {"type": "NEGOTIATION", "minConfidence": 0.9},
      {"type": "READY_TO_BUY", "minConfidence": 0.85}
    ],
    "expectedEntities": {
      "budget_max": 420000
    },
    "expectedSentiment": "neutral",
    "expectedUrgency": "critical",
    "difficulty": "medium",
    "category": "negotiation"
  },
  {
    "id": "008",
    "message": "My X3 needs new brake pads, how much and when can you fit me in?",
    "expectedIntents": [
      {"type": "SERVICE_INQUIRY", "minConfidence": 0.8},
      {"type": "PARTS_INQUIRY", "minConfidence": 0.85}
    ],
    "expectedEntities": {
      "vehicle_make": "BMW",
      "vehicle_model": "X3"
    },
    "expectedSentiment": "neutral",
    "expectedUrgency": "medium",
    "difficulty": "medium",
    "category": "service_parts"
  },
  {
    "id": "009",
    "message": "I saw stock number STK4521 on your website, is it still there?",
    "expectedIntents": [
      {"type": "VEHICLE_INQUIRY", "minConfidence": 0.9},
      {"type": "AVAILABILITY_INQUIRY", "minConfidence": 0.9}
    ],
    "expectedEntities": {
      "stock_number": "STK4521"
    },
    "expectedSentiment": "neutral",
    "expectedUrgency": "medium",
    "difficulty": "easy",
    "category": "stock_reference"
  },
  {
    "id": "010",
    "message": "Looking for something for the wife, maybe a small SUV or crossover, budget around 400-500k, must be automatic and have good safety",
    "expectedIntents": [
      {"type": "AVAILABILITY_INQUIRY", "minConfidence": 0.85}
    ],
    "expectedEntities": {
      "budget_min": 400000,
      "budget_max": 500000,
      "vehicle_type": "SUV"
    },
    "expectedSentiment": "neutral",
    "expectedUrgency": "low",
    "difficulty": "medium",
    "category": "requirements_based"
  }
]
```

---

## 8. Evaluation Runner

### 8.1 CLI Tool

```bash
# Run full evaluation suite
npm run eval:classification

# Run specific category
npm run eval:classification -- --category=complaint

# Run single test case
npm run eval:classification -- --id=003

# Generate report
npm run eval:classification -- --report=html

# Compare models
npm run eval:classification -- --compare=haiku,gpt4o-mini
```

### 8.2 Evaluation Script

```typescript
// backend/src/modules/automotive/communication/eval/run-eval.ts

import { ClassificationService } from '../inquiry-classifier.service';
import testCases from './test-cases.json';

interface EvalResult {
  caseId: string;
  passed: boolean;
  intentMatch: boolean;
  entityMatch: boolean;
  sentimentMatch: boolean;
  urgencyMatch: boolean;
  latencyMs: number;
  details: {
    expected: any;
    actual: any;
    errors: string[];
  };
}

async function runEvaluation(options: EvalOptions): Promise<EvalReport> {
  const classifier = new ClassificationService();
  const results: EvalResult[] = [];

  for (const testCase of testCases) {
    if (options.category && testCase.category !== options.category) continue;
    if (options.id && testCase.id !== options.id) continue;

    const startTime = Date.now();

    const actual = await classifier.classify({
      message: testCase.message,
      conversationHistory: testCase.conversationHistory,
      inventory: testCase.inventory,
    });

    const latencyMs = Date.now() - startTime;

    const result = evaluateResult(testCase, actual, latencyMs);
    results.push(result);

    console.log(`${result.passed ? '✅' : '❌'} ${testCase.id}: ${testCase.message.slice(0, 50)}...`);
  }

  return generateReport(results);
}

function evaluateResult(
  testCase: EvalCase,
  actual: ClassificationResult,
  latencyMs: number
): EvalResult {
  const errors: string[] = [];

  // Check intents
  const intentMatch = testCase.expectedIntents.every(expected => {
    const found = actual.intents.find(a => a.type === expected.type);
    if (!found) {
      errors.push(`Missing intent: ${expected.type}`);
      return false;
    }
    if (found.confidence < expected.minConfidence) {
      errors.push(`Intent ${expected.type} confidence ${found.confidence} < ${expected.minConfidence}`);
      return false;
    }
    return true;
  });

  // Check entities
  const entityMatch = Object.entries(testCase.expectedEntities).every(([key, expected]) => {
    const actualValue = actual.entities[key];
    if (actualValue !== expected) {
      errors.push(`Entity ${key}: expected "${expected}", got "${actualValue}"`);
      return false;
    }
    return true;
  });

  // Check sentiment
  const sentimentMatch = actual.sentiment === testCase.expectedSentiment;
  if (!sentimentMatch) {
    errors.push(`Sentiment: expected "${testCase.expectedSentiment}", got "${actual.sentiment}"`);
  }

  // Check urgency
  const urgencyMatch = actual.urgency === testCase.expectedUrgency;
  if (!urgencyMatch) {
    errors.push(`Urgency: expected "${testCase.expectedUrgency}", got "${actual.urgency}"`);
  }

  return {
    caseId: testCase.id,
    passed: intentMatch && entityMatch && sentimentMatch && urgencyMatch,
    intentMatch,
    entityMatch,
    sentimentMatch,
    urgencyMatch,
    latencyMs,
    details: {
      expected: testCase,
      actual,
      errors,
    },
  };
}

function generateReport(results: EvalResult[]): EvalReport {
  const total = results.length;
  const passed = results.filter(r => r.passed).length;
  const avgLatency = results.reduce((sum, r) => sum + r.latencyMs, 0) / total;

  // Calculate per-metric accuracy
  const intentAccuracy = results.filter(r => r.intentMatch).length / total;
  const entityAccuracy = results.filter(r => r.entityMatch).length / total;
  const sentimentAccuracy = results.filter(r => r.sentimentMatch).length / total;
  const urgencyAccuracy = results.filter(r => r.urgencyMatch).length / total;

  // Calculate per-category breakdown
  const byCategory = groupBy(results, r => testCases.find(tc => tc.id === r.caseId)?.category);
  const categoryStats = Object.entries(byCategory).map(([category, categoryResults]) => ({
    category,
    total: categoryResults.length,
    passed: categoryResults.filter(r => r.passed).length,
    accuracy: categoryResults.filter(r => r.passed).length / categoryResults.length,
  }));

  // Find failure patterns
  const failures = results.filter(r => !r.passed);
  const failurePatterns = analyzeFailures(failures);

  return {
    summary: {
      total,
      passed,
      failed: total - passed,
      accuracy: passed / total,
      avgLatencyMs: avgLatency,
      p95LatencyMs: percentile(results.map(r => r.latencyMs), 95),
    },
    metrics: {
      intentAccuracy,
      entityAccuracy,
      sentimentAccuracy,
      urgencyAccuracy,
    },
    byCategory: categoryStats,
    failures: failures.map(f => ({
      caseId: f.caseId,
      errors: f.details.errors,
    })),
    failurePatterns,
    timestamp: new Date().toISOString(),
  };
}
```

### 8.3 Sample Report Output

```
================================================================================
                     INQUIRY CLASSIFICATION EVALUATION REPORT
================================================================================

Run Date: 2024-01-24 09:00:00
Model: claude-3-haiku-20240307
Test Cases: 150

SUMMARY
-------
Total:     150
Passed:    138 (92.0%)
Failed:    12 (8.0%)

LATENCY
-------
Average:   287ms
P50:       245ms
P95:       412ms
P99:       589ms

METRIC BREAKDOWN
----------------
Intent Classification:    94.7%
Entity Extraction:        91.3%
Sentiment Analysis:       96.0%
Urgency Detection:        93.3%

BY CATEGORY
-----------
Category              Total   Passed   Accuracy
-------------------------------------------------
vehicle_availability     25       24      96.0%
finance                  20       19      95.0%
trade_in                 15       14      93.3%
complaint                10       10     100.0%
negotiation              12       10      83.3%
service_parts            15       13      86.7%
afrikaans_mixed          10        8      80.0%
greeting                  8        8     100.0%
purchase_intent          15       14      93.3%
requirements_based       20       18      90.0%

FAILURES
--------
ID    Message                                          Error
----------------------------------------------------------------------
007   "Can you do R420k cash..."                       Missing: NEGOTIATION
023   "Ek wil 'n bakkie koop"                          Entity: vehicle_type null
045   "The car has a problem"                          Intent: SERVICE vs COMPLAINT
...

FAILURE PATTERNS
----------------
1. Afrikaans messages: 20% failure rate (language model limitation)
2. Ambiguous service/complaint: 15% confusion between categories
3. Implicit vehicle types: 10% miss when type not explicitly stated

RECOMMENDATIONS
---------------
1. Add more Afrikaans training examples
2. Improve service vs complaint differentiation in prompt
3. Add vehicle type inference from context
================================================================================
```

---

## 9. Continuous Improvement

### 9.1 Feedback Loop

```typescript
// Record human corrections for model improvement
interface ClassificationFeedback {
  conversationId: string;
  originalClassification: ClassificationResult;
  correctedIntents?: InquiryType[];
  correctedEntities?: Partial<ExtractedEntities>;
  correctedSentiment?: Sentiment;
  correctedUrgency?: Urgency;
  correctedBy: string;
  correctedAt: Date;
  notes?: string;
}

// Store corrections for retraining
await feedbackService.recordCorrection(feedback);

// Weekly: Add corrections to test cases
await evalService.updateTestCases(recentCorrections);

// Monthly: Analyze patterns and update prompt
await promptService.refineFromFeedback(monthlyCorrections);
```

### 9.2 A/B Testing

```typescript
// Route 10% of traffic to experimental model
const experimentConfig = {
  control: { model: 'claude-3-haiku', weight: 0.9 },
  treatment: { model: 'gpt-4o-mini', weight: 0.1 },
};

// Track performance metrics per variant
await experimentService.recordClassification({
  variant: selectedVariant,
  latencyMs,
  wasCorrect: userDidNotOverride,
});
```

### 9.3 Model Versioning

```
models/
├── v1.0.0/
│   ├── prompt.txt
│   ├── config.json
│   └── eval-results.json (92% accuracy)
├── v1.1.0/
│   ├── prompt.txt (improved Afrikaans handling)
│   ├── config.json
│   └── eval-results.json (94% accuracy)
└── current -> v1.1.0
```

---

## 10. Integration Points

### 10.1 Webhook Handler

```typescript
// On new message received
async function onIncomingMessage(message: IncomingMessage) {
  // 1. Classify
  const classification = await classificationService.classify({
    message: message.content,
    conversationHistory: await getHistory(message.conversationId),
    inventory: await getRelevantInventory(message.tenantId),
  });

  // 2. Store context
  await automotiveContextService.upsert(message.conversationId, {
    inquiryType: classification.intents[0]?.type,
    confidence: classification.intents[0]?.confidence,
    ...classification.entities,
    sentiment: classification.sentiment,
  });

  // 3. Auto-route if enabled
  if (tenant.featureFlags.automotive.communication.autoRoute) {
    await autoRouter.route(message.conversationId, classification);
  }

  // 4. Notify (with classification context)
  await notificationService.notify(message, classification);
}
```

### 10.2 Real-time Classification

```typescript
// Frontend: Show classification as user types (debounced)
const useRealtimeClassification = (message: string) => {
  const [classification, setClassification] = useState(null);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (message.length > 10) {
        const result = await api.post('/classify-preview', { message });
        setClassification(result);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [message]);

  return classification;
};
```

---

## 11. Monitoring & Alerts

### 11.1 Metrics to Track

- Classification latency (p50, p95, p99)
- Classification volume per hour
- Confidence distribution
- Intent distribution
- Human override rate (indicates accuracy issues)
- Model API errors

### 11.2 Alerts

| Alert | Condition | Action |
|-------|-----------|--------|
| High latency | p95 > 1000ms | Check model API status |
| Low confidence | >20% below 0.7 | Review recent messages |
| High override rate | >15% corrections | Retrain model |
| API errors | >1% error rate | Failover to backup model |

---

## 12. Files to Create

```
backend/src/modules/automotive/communication/
├── inquiry-classifier.service.ts      # Main classification service
├── inquiry-classifier.types.ts        # Type definitions
├── prompts/
│   ├── v1.0.0.txt                    # Prompt version 1
│   └── current.txt -> v1.0.0.txt
├── eval/
│   ├── test-cases.json               # Evaluation dataset
│   ├── run-eval.ts                   # Evaluation runner
│   ├── report-generator.ts           # Report generation
│   └── results/                      # Historical results
├── feedback/
│   ├── feedback.service.ts           # Record corrections
│   └── feedback.schema.ts            # Feedback schemas
└── monitoring/
    ├── metrics.service.ts            # Track performance
    └── alerts.service.ts             # Alert on issues
```

---

## 13. Getting Started

### 13.1 Prerequisites

1. Anthropic API key (for Claude Haiku)
2. Test dataset (`test-cases.json`)
3. Sample inventory data

### 13.2 Run First Evaluation

```bash
# Install dependencies
cd backend
npm install

# Set API key
export ANTHROPIC_API_KEY=sk-ant-...

# Run evaluation
npm run eval:classification

# View report
open eval/results/latest-report.html
```

### 13.3 Iterate

1. Review failed cases
2. Improve prompt
3. Add new test cases
4. Re-run evaluation
5. Repeat until >90% accuracy

---

## Questions?

Contact the engineering team for:
- Adding new intent types
- Customizing for specific dealership needs
- Fine-tuning model options
- Integration with other systems
