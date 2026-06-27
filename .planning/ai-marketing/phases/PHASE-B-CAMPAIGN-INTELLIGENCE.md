# Phase B: Campaign Intelligence Enhancement

## Objective
Replace mock data in SmartCampaignSuggestions.tsx with real analytics from campaign history.

## Current State
- Frontend has hardcoded `OPTIMAL_SEND_TIMES` and `SUGGESTED_SEGMENTS` constants
- These should be derived from actual campaign performance data

## Backend Service to Create

### campaign-intelligence.service.ts
A service that analyzes historical campaign data to provide intelligent recommendations.

## Endpoints Required

```typescript
// Get optimal send times based on historical performance
GET /campaigns/intelligence/send-times?campaignType=service_reminder

// Get suggested audience segments with engagement scores
GET /campaigns/intelligence/segments?campaignType=promotional

// Get performance prediction for campaign parameters
POST /campaigns/intelligence/predict
{
  subjectLine: string,
  audienceSize: number,
  campaignType: string,
  brandId?: string
}
```

## Analytics Logic

### Optimal Send Times
1. Query campaign_sends grouped by day of week and hour
2. Calculate open rates for each time slot
3. Filter by campaign type
4. Return top 3 time slots with scores

```sql
SELECT
  EXTRACT(DOW FROM sent_at) as day,
  EXTRACT(HOUR FROM sent_at) as hour,
  COUNT(*) as total_sends,
  SUM(CASE WHEN status IN ('opened', 'clicked') THEN 1 ELSE 0 END) as opens,
  (opens::float / total_sends * 100) as open_rate
FROM campaign_sends
JOIN campaigns ON campaign_sends.campaign_id = campaigns.id
WHERE campaigns.type = $1
  AND campaigns.tenant_id = $2
  AND sent_at > NOW() - INTERVAL '90 days'
GROUP BY day, hour
ORDER BY open_rate DESC
LIMIT 10
```

### Audience Segments
Query contacts with engagement metrics:
- Last interaction date
- Total emails opened/clicked
- Purchase history
- Service history

### Performance Prediction
Based on:
- Subject line length and keywords
- Historical rates for campaign type
- Audience engagement scores
- Brand's average performance

## Implementation Steps

1. Create `/modules/campaigns/campaign-intelligence.ts`
2. Add routes to campaign.routes.ts
3. Update frontend to fetch real data
4. Fallback to mock data if no history

## Frontend Changes

Modify `SmartCampaignSuggestions.tsx` to:
1. Fetch data from new endpoints
2. Fall back to defaults if API fails
3. Show loading states

## Success Criteria
- Recommendations based on real tenant data
- Graceful fallback when no historical data
- TypeScript compiles without errors
