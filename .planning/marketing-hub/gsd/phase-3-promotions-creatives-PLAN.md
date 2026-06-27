# Phase 3: Promotions & Creatives

## Context

This phase implements promotional offers and AI-generated marketing creatives. Insights from Phase 2 can be actioned into promotional offers.

**Reference Documents**:
- `/Users/joecronje/zorah_crm/.planning/marketing-hub/10-IMPLEMENTATION-PLAN.md` - Phase 3 details

## Overview

The Promotions & Creatives system consists of:
1. **Promotional Offers** - Discount rules, validity, approval workflow
2. **Creative Generator** - AI-powered ad content generation
3. **Brand Compliance** - Check creatives against brand guidelines
4. **Approval Workflow** - Review and approve before use

## File Structure

```
backend/src/modules/automotive/marketing-hub/
├── promotions/
│   ├── index.ts                   # Barrel export
│   ├── promotion.schema.ts        # Zod validation
│   ├── promotion.service.ts       # CRUD + business logic
│   ├── promotion.controller.ts    # API controller
│   ├── promotion.routes.ts        # Route definitions
│   ├── validation.ts              # Offer validation rules
│   ├── targeting.ts               # Audience targeting logic
│   └── approval-workflow.ts       # Approval state machine
├── creatives/
│   ├── index.ts                   # Barrel export
│   ├── creative.schema.ts         # Zod validation
│   ├── creative.service.ts        # CRUD + business logic
│   ├── creative.controller.ts     # API controller
│   ├── creative.routes.ts         # Route definitions
│   ├── generator/
│   │   ├── index.ts
│   │   ├── creative-generator.ts  # Main generator
│   │   ├── email-template.ts      # Email-specific
│   │   ├── sms-template.ts        # SMS-specific
│   │   └── social-template.ts     # Social media
│   ├── compliance/
│   │   ├── index.ts
│   │   └── brand-checker.ts       # Brand compliance
│   └── variants/
│       ├── index.ts
│       └── ab-variant-generator.ts # A/B testing variants
├── queues/processors/
│   ├── creative-generation.processor.ts
│   └── brand-compliance.processor.ts
```

## Promotional Offer Types

```typescript
type OfferType =
  | 'percentage_discount'    // 10% off
  | 'fixed_discount'         // R5,000 off
  | 'trade_in_bonus'         // Extra R10,000 on trade-in
  | 'finance_special'        // 0% interest
  | 'service_package'        // Free service plan
  | 'accessory_bundle'       // Free accessories
  | 'cash_back'              // R15,000 cash back
  | 'loyalty_reward';        // Loyalty points/benefits
```

## Creative Channels

- **Email** - HTML email with personalization
- **SMS** - Short message with link
- **WhatsApp** - Rich message with media
- **Social** - Facebook/Instagram posts

## API Endpoints

### Promotion Routes (/marketing-hub/promotions)
- GET / - List promotions
- GET /:id - Get promotion detail
- POST / - Create promotion
- PATCH /:id - Update promotion
- DELETE /:id - Delete promotion
- POST /:id/submit-for-approval - Submit for approval
- POST /:id/approve - Approve promotion
- POST /:id/reject - Reject promotion
- POST /from-insight/:insightId - Create from insight

### Creative Routes (/marketing-hub/creatives)
- GET / - List creatives
- GET /:id - Get creative detail
- POST / - Create creative (manual)
- POST /generate - Generate with AI
- PATCH /:id - Update creative
- DELETE /:id - Delete creative
- POST /:id/check-compliance - Run brand check
- POST /:id/approve - Approve creative
- POST /:id/generate-variants - Generate A/B variants
- GET /:id/preview - Preview rendered creative

## AI Creative Generation

### Email Generation Prompt Structure
```
You are a marketing copywriter for {brandName}, an automotive dealership.

Generate an email for the following promotion:
- Offer: {offerDetails}
- Target Audience: {audienceDescription}
- Brand Voice: {brandVoice}
- Key Messages: {keyMessages}

Requirements:
- Subject line (max 50 chars)
- Preview text (max 90 chars)
- Headline
- Body (2-3 paragraphs)
- Call to action
- Legal disclaimer

Output as JSON with the specified structure.
```

## Brand Compliance Checks

- Logo usage
- Color palette adherence
- Typography compliance
- Tone of voice
- Prohibited terms
- Legal requirements
- Disclaimer presence

## Queue Jobs

### GenerateCreativeJob
```typescript
{
  tenantId: string;
  promotionalOfferId: string;
  channel: 'email' | 'sms' | 'whatsapp' | 'social';
  brandIdentityId?: string;
  variants?: number; // Number of A/B variants
}
```

### CheckBrandComplianceJob
```typescript
{
  tenantId: string;
  creativeId: string;
}
```
