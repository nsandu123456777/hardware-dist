# Runbook: High Error Rate

## Alert
HighErrorBudgetBurnRate - Error rate consuming error budget faster than sustainable

## Impact
Users experiencing errors, potential revenue impact, SLO at risk

## Investigation Steps

1. **Check Cloud Logging for error details**
   ```
   gcloud logging read 'severity>=ERROR AND resource.type="cloud_run_revision"' --limit=50
   ```

2. **Check Sentry for stack traces**
   - Look for new errors in last hour
   - Check affected tenants

3. **Check specific endpoint errors in Cloud Monitoring**
   - Filter by route with highest error rate
   - Check if specific tenant affected

4. **Check recent deployments**
   ```
   gcloud run revisions list --service=zorah-crm-api
   ```

5. **Check database health**
   ```
   curl https://api.zorahcrm.com/ready
   ```

## Common Causes & Fixes

### Database Connection Pool Exhausted
- **Symptom**: Errors mention "connection timeout"
- **Fix**: Increase pool size in DATABASE_URL, redeploy

### Rate Limiting
- **Symptom**: 429 errors from specific tenant
- **Fix**: Check Redis, review tenant usage, adjust limits

### Memory Issues
- **Symptom**: Random errors, instance restarts
- **Fix**: Check memory metrics, increase Cloud Run memory limit

## Escalation
If not resolved within 30 minutes:
1. Page on-call engineer via PagerDuty
2. Escalate to Engineering lead
3. CTO if revenue-impacting

## Recovery Verification
1. Error rate below 0.5% for 15 minutes
2. P99 latency back to normal
3. No new Sentry alerts
