# Service Level Objectives

## Availability SLO
- **Target**: 99.9% uptime (43 minutes/month downtime budget)
- **Measurement**: (successful requests / total requests) per 28-day window
- **Alert**: When burn rate indicates budget exhaustion in <14 days

## Latency SLO
- **Target**: P99 < 500ms for API requests
- **Measurement**: 99th percentile of HTTP request duration

## Error Rate SLO
- **Target**: < 0.1% 5xx errors
- **Measurement**: (5xx responses / total responses) per rolling window

## Alert Thresholds

| Metric | Warning | Critical |
|--------|---------|----------|
| Error Rate | 0.5% for 15min | 1% for 5min AND burn rate >2x |
| P99 Latency | 500ms for 10min | 1s for 5min AND error rate >0.5% |
| Event Loop Lag | 100ms for 10min | - |
| Memory Usage | 80% for 10min | 90% for 5min |
| Noisy Neighbor | 50% traffic for 15min | - |

## Error Budget Policy

1. **Budget Exhausted (99.9% violated)**
   - Halt all feature development
   - Focus 100% on reliability improvements
   - Daily standups until recovery

2. **50% Budget Consumed**
   - Mandatory postmortem for incidents >10% of budget
   - Review deployment practices

3. **25% Budget Consumed**
   - Review SLO appropriateness
   - Evaluate if targets are too tight or too loose
