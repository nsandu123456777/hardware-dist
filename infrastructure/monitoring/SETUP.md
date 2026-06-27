# Cloud Monitoring Setup Guide

## Prerequisites
- Google Cloud project with Cloud Monitoring enabled
- Cloud Run service deployed
- Prometheus metrics endpoint accessible from Cloud Monitoring

## Notification Channels

### Slack Integration
1. Go to Cloud Monitoring > Alerting > Notification Channels
2. Click "Add New" > Slack
3. Authorize Google Cloud to access your Slack workspace
4. Select channels:
   - `#incidents` for critical alerts (paging)
   - `#engineering` for warnings (no paging)

### PagerDuty Integration
1. Go to Cloud Monitoring > Alerting > Notification Channels
2. Click "Add New" > PagerDuty
3. Enter PagerDuty service key

## Deploying Dashboards

```bash
# Create dashboards from JSON
gcloud monitoring dashboards create --config-from-file=dashboards/service-health.json
gcloud monitoring dashboards create --config-from-file=dashboards/infrastructure.json
gcloud monitoring dashboards create --config-from-file=dashboards/multi-tenant.json
```

## SLO Configuration

**Primary SLO: 99.9% availability over 28 days**
- Error budget: 0.1% = ~40 minutes of total downtime per month
- Alert when burn rate > 2x (will exhaust budget in <14 days)

### Error Budget Policy
1. **Budget Exhausted (99.9% violated):** Halt feature development, focus on reliability
2. **50% Budget Consumed:** Mandatory postmortem for incidents >10% of budget
3. **25% Budget Consumed:** Review SLO appropriateness
