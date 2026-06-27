# Phase 6: Analytics & Optimization

## Context

This phase implements the analytics engine, AI feedback loop, executive dashboards, and report generation for the Marketing Hub.

**Reference Documents**:
- `/Users/joecronje/zorah_crm/.planning/marketing-hub/10-IMPLEMENTATION-PLAN.md` - Phase 6 details

## Overview

The Analytics & Optimization system consists of:
1. **Analytics Engine** - Funnel analysis, cohort tracking, attribution
2. **AI Feedback Loop** - Learn from campaign/inquiry outcomes
3. **Executive Dashboards** - Real-time KPI visualization
4. **Report Generation** - Scheduled and on-demand reports
5. **Optimization Recommendations** - AI-powered suggestions

## File Structure

```
backend/src/modules/automotive/marketing-hub/
├── analytics/
│   ├── index.ts                      # Barrel export
│   ├── analytics.schema.ts           # Zod validation
│   ├── analytics.service.ts          # Main analytics service
│   ├── analytics.controller.ts       # API controller
│   ├── analytics.routes.ts           # Route definitions
│   ├── engines/
│   │   ├── index.ts
│   │   ├── funnel-engine.ts          # Marketing funnel analysis
│   │   ├── cohort-engine.ts          # Cohort analysis
│   │   ├── attribution-engine.ts     # Multi-touch attribution
│   │   └── roi-calculator.ts         # ROI calculations
│   ├── aggregators/
│   │   ├── index.ts
│   │   ├── campaign-aggregator.ts    # Campaign metrics
│   │   ├── inquiry-aggregator.ts     # Inquiry metrics
│   │   ├── insight-aggregator.ts     # Insight metrics
│   │   └── time-series.ts            # Time-series helpers
│   ├── dashboards/
│   │   ├── index.ts
│   │   ├── executive-dashboard.ts    # Executive KPIs
│   │   ├── campaign-dashboard.ts     # Campaign performance
│   │   └── inquiry-dashboard.ts      # Inquiry performance
│   ├── reports/
│   │   ├── index.ts
│   │   ├── report-generator.ts       # Report generation
│   │   ├── report-templates.ts       # Report templates
│   │   └── report-scheduler.ts       # Scheduled reports
│   └── optimization/
│       ├── index.ts
│       ├── ai-recommendations.ts     # AI-powered suggestions
│       └── feedback-loop.ts          # Learning from outcomes
├── queues/processors/
│   ├── analytics-aggregation.processor.ts
│   └── report-generation.processor.ts
```

## Analytics Dimensions

### Time Dimensions
- Hourly, Daily, Weekly, Monthly, Quarterly, Yearly
- Rolling periods (last 7 days, last 30 days)
- Custom date ranges

### Entity Dimensions
- By Branch
- By Campaign
- By Source/Channel
- By Intent/Urgency
- By Sales Rep

## Funnel Stages

```
Insight Generated → Promotion Created → Campaign Sent → Email Opened →
Link Clicked → Inquiry Received → Lead Qualified → Deal Created →
Deal Won
```

## API Endpoints

### Analytics Routes (/marketing-hub/analytics)
- GET /overview - Executive dashboard data
- GET /campaigns - Campaign performance
- GET /inquiries - Inquiry analytics
- GET /funnel - Funnel analysis
- GET /cohorts - Cohort analysis
- GET /attribution - Attribution report
- GET /roi - ROI calculations
- GET /trends - Trend analysis
- POST /custom - Custom analytics query

### Report Routes (/marketing-hub/reports)
- GET / - List reports
- GET /:id - Get report
- POST / - Generate report
- POST /schedule - Schedule recurring report
- DELETE /schedule/:id - Cancel scheduled report

## Metrics Calculated

### Campaign Metrics
- Send rate, delivery rate, open rate, click rate
- Unsubscribe rate, bounce rate, complaint rate
- Revenue per email, cost per acquisition
- A/B test lift

### Inquiry Metrics
- Response time (first, average)
- Conversion rate (inquiry → deal)
- Assignment efficiency
- Source ROI

### AI Performance Metrics
- Classification accuracy
- Response approval rate
- Recommendation adoption rate
- Cost per insight actioned

## Queue Jobs

### AggregateAnalyticsJob
```typescript
{
  tenantId: string;
  aggregationType: 'daily' | 'weekly' | 'monthly';
  date: string;
  dimensions?: string[];
}
```

### GenerateReportJob
```typescript
{
  tenantId: string;
  reportType: string;
  parameters: Record<string, unknown>;
  outputFormat: 'pdf' | 'csv' | 'excel';
  deliveryMethod: 'email' | 'download';
  recipients?: string[];
}
```

## Report Types

- Executive Summary
- Campaign Performance
- Inquiry Analysis
- ROI Report
- Channel Comparison
- Sales Rep Performance
- Trend Analysis
