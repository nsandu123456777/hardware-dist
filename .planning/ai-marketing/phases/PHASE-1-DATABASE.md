# Phase 1: Database Foundation

## Objective
Ensure all required Prisma models exist for the AI Marketing Command Center.

## Required Models

### 1. BrandIdentity
```prisma
model BrandIdentity {
  id          String   @id @default(uuid())
  tenantId    String
  name        String
  description String?
  isDefault   Boolean  @default(false)
  isActive    Boolean  @default(true)

  // Logos (JSON)
  logos       Json     @default("{}")
  // { primary?: string, secondary?: string, icon?: string, watermark?: string }

  // Colors (JSON)
  colors      Json     @default("{}")
  // { primary?: string, secondary?: string, accent?: string, background?: string, text?: string }

  // Voice/Tone (JSON)
  voice       Json     @default("{}")
  // { personality: string[], toneExamples: { formal: string, casual: string },
  //   preferredWords: string[], avoidWords: string[], writingStyle: string }

  // Typography (JSON)
  typography  Json     @default("{}")
  // { primaryFont?: string, secondaryFont?: string, headingStyle?: string }

  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  createdBy   String?

  tenant      Tenant   @relation(fields: [tenantId], references: [id])
  assets      BrandAsset[]
  generations AIGeneration[]

  @@index([tenantId])
  @@index([tenantId, isDefault])
}
```

### 2. BrandAsset
```prisma
model BrandAsset {
  id            String   @id @default(uuid())
  tenantId      String
  brandId       String

  name          String
  description   String?
  category      String   // logo, icon, pattern, photo, template
  type          String   // image, video, document
  fileUrl       String
  thumbnailUrl  String?
  mimeType      String?
  fileSize      Int?

  metadata      Json     @default("{}")
  tags          String[] @default([])
  isActive      Boolean  @default(true)

  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
  createdBy     String?

  tenant        Tenant   @relation(fields: [tenantId], references: [id])
  brand         BrandIdentity @relation(fields: [brandId], references: [id])

  @@index([tenantId])
  @@index([brandId])
  @@index([category])
}
```

### 3. AIGeneration
```prisma
model AIGeneration {
  id            String   @id @default(uuid())
  tenantId      String
  brandId       String?

  type          String   // image, copy, subject_line, vehicle_description, spotlight
  provider      String   // gemini, claude, openai
  model         String   // specific model used

  prompt        String
  systemPrompt  String?
  parameters    Json     @default("{}")

  status        String   @default("pending") // pending, processing, completed, failed
  error         String?

  // Results
  result        Json?
  tokensUsed    Int?
  imagesGenerated Int?

  // Scoring
  brandScore    Int?     // 0-100

  // Cost tracking
  cost          Decimal? @db.Decimal(10, 6)

  createdAt     DateTime @default(now())
  completedAt   DateTime?
  createdBy     String?

  tenant        Tenant   @relation(fields: [tenantId], references: [id])
  brand         BrandIdentity? @relation(fields: [brandId], references: [id])
  assets        GeneratedAsset[]

  @@index([tenantId])
  @@index([brandId])
  @@index([type])
  @@index([createdAt])
}
```

### 4. GeneratedAsset
```prisma
model GeneratedAsset {
  id              String   @id @default(uuid())
  tenantId        String
  generationId    String

  type            String   // image, text, html
  content         String?  // For text content
  fileUrl         String?  // For image/file content
  thumbnailUrl    String?

  metadata        Json     @default("{}")
  savedToLibrary  Boolean  @default(false)

  createdAt       DateTime @default(now())

  tenant          Tenant   @relation(fields: [tenantId], references: [id])
  generation      AIGeneration @relation(fields: [generationId], references: [id])

  @@index([tenantId])
  @@index([generationId])
  @@index([savedToLibrary])
}
```

### 5. AgentConversation
```prisma
model AgentConversation {
  id          String   @id @default(uuid())
  tenantId    String
  brandId     String?

  title       String?
  context     Json     @default("{}")

  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  createdBy   String?

  tenant      Tenant   @relation(fields: [tenantId], references: [id])
  messages    AgentMessage[]

  @@index([tenantId])
  @@index([createdAt])
}
```

### 6. AgentMessage
```prisma
model AgentMessage {
  id              String   @id @default(uuid())
  conversationId  String

  role            String   // user, assistant, system, tool
  content         String

  toolCalls       Json?    // For assistant tool calls
  toolResults     Json?    // For tool execution results

  tokensUsed      Int?
  cost            Decimal? @db.Decimal(10, 6)

  createdAt       DateTime @default(now())

  conversation    AgentConversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)

  @@index([conversationId])
  @@index([createdAt])
}
```

### 7. ABTest
```prisma
model ABTest {
  id                  String   @id @default(uuid())
  tenantId            String
  campaignId          String

  name                String
  description         String?

  testType            String   // subject_line, content, send_time, sender_name
  status              String   @default("draft") // draft, running, paused, completed, cancelled

  winnerCriteria      String   // open_rate, click_rate, conversion_rate
  confidenceLevel     Int      @default(95) // 90, 95, 99
  minimumSampleSize   Int      @default(100)
  testDurationHours   Int      @default(24)

  startedAt           DateTime?
  completedAt         DateTime?

  winnerId            String?  // Winning variant ID
  winnerSelectedAt    DateTime?
  winnerSelectedBy    String?  // user_id or "auto"

  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt
  createdBy           String?

  tenant              Tenant   @relation(fields: [tenantId], references: [id])
  campaign            Campaign @relation(fields: [campaignId], references: [id])
  variants            ABTestVariant[]

  @@index([tenantId])
  @@index([campaignId])
  @@index([status])
}
```

### 8. ABTestVariant
```prisma
model ABTestVariant {
  id              String   @id @default(uuid())
  testId          String

  name            String   // Variant A, Variant B, etc.
  percentage      Int      // Traffic allocation percentage

  // Variant content (depends on test type)
  subjectLine     String?
  previewText     String?
  senderName      String?
  content         String?
  sendTime        DateTime?

  // Results
  sent            Int      @default(0)
  delivered       Int      @default(0)
  opened          Int      @default(0)
  clicked         Int      @default(0)
  converted       Int      @default(0)
  bounced         Int      @default(0)
  unsubscribed    Int      @default(0)

  isWinner        Boolean  @default(false)

  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  test            ABTest   @relation(fields: [testId], references: [id], onDelete: Cascade)

  @@index([testId])
}
```

## Verification Steps

1. Check if models exist in schema.prisma
2. Add missing models
3. Run prisma migrate dev
4. Verify migration success

## Output
- Updated schema.prisma
- Migration file
- Confirmation of database state
