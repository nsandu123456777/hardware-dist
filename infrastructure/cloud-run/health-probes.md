# Cloud Run Health Probe Configuration

## Recommended Settings for Zorah CRM

Configure health probes for reliable container lifecycle management in Cloud Run.

## Configuration

### YAML Configuration

```yaml
# In Cloud Run service.yaml or via gcloud
spec:
  template:
    spec:
      containers:
        - image: gcr.io/project/zorah-crm-api
          ports:
            - containerPort: 4000
          startupProbe:
            httpGet:
              path: /health/startup
              port: 4000
            initialDelaySeconds: 5
            periodSeconds: 5
            failureThreshold: 30  # Allow 2.5min for cold start
          livenessProbe:
            httpGet:
              path: /health
              port: 4000
            periodSeconds: 10
            failureThreshold: 3
          readinessProbe:
            httpGet:
              path: /ready
              port: 4000
            periodSeconds: 10
            failureThreshold: 3
```

### gcloud CLI Commands

```bash
# Deploy with health probes configured
gcloud run services replace service.yaml --project=your-project --region=us-central1

# Or update existing service
gcloud run services update zorah-crm-api \
  --region=us-central1 \
  --startup-probe-http-path=/health/startup \
  --startup-probe-initial-delay-seconds=5 \
  --startup-probe-period-seconds=5 \
  --startup-probe-failure-threshold=30 \
  --liveness-probe-http-path=/health \
  --liveness-probe-period-seconds=10 \
  --liveness-probe-failure-threshold=3 \
  --readiness-probe-http-path=/ready \
  --readiness-probe-period-seconds=10 \
  --readiness-probe-failure-threshold=3
```

## Health Endpoints

### `/health` - Liveness Probe

**Purpose:** Determine if container should be restarted

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2026-01-19T13:30:00.000Z",
  "uptime": 123.456
}
```

**When to use:** Basic uptime check, always returns 200 unless process is deadlocked

### `/health/startup` - Startup Probe

**Purpose:** Determine if container has finished starting up

**Response (ready):**
```json
{
  "status": "started"
}
```

**Response (not ready):**
```json
{
  "status": "starting",
  "message": "Waiting for database connection"
}
```

**When to use:** Initial startup check, allows longer timeout for cold starts

### `/ready` - Readiness Probe

**Purpose:** Determine if container can accept traffic

**Response (ready):**
```json
{
  "status": "ready",
  "timestamp": "2026-01-19T13:30:00.000Z",
  "checks": {
    "database": "ok",
    "redis": "ok"
  }
}
```

**Response (not ready):**
```json
{
  "status": "not_ready",
  "timestamp": "2026-01-19T13:30:00.000Z",
  "checks": {
    "database": "error",
    "redis": "ok"
  }
}
```

**When to use:** Continuous health check including dependencies (DB, Redis)

## Probe Types Explained

### Startup Probe
- **First check:** Runs before liveness/readiness probes
- **Purpose:** Allow slow container initialization
- **On failure:** Container is killed and restarted (after all attempts)
- **Best for:** Database connections, asset preloading, migrations

### Liveness Probe
- **Purpose:** Detect deadlocked/frozen processes
- **On failure:** Container is killed and restarted
- **Best for:** Basic process health (not dependencies)

### Readiness Probe
- **Purpose:** Determine if ready to receive traffic
- **On failure:** Traffic is NOT routed to container (not killed)
- **Best for:** Dependency checks (database, cache, external services)

## Monitoring Health Metrics

Health check performance is exported via Prometheus metrics:

```bash
# View health check metrics
curl http://localhost:4000/metrics | grep zorah_crm_health

# Expected metrics:
# zorah_crm_health_check_duration_seconds{check="database"} 0.012
# zorah_crm_health_check_duration_seconds{check="redis"} 0.003
# zorah_crm_health_status{check="database"} 1
# zorah_crm_health_status{check="redis"} 1
```

## Troubleshooting

### Container keeps restarting
- Check startup probe timeout: increase `failureThreshold` or `periodSeconds`
- Verify database connectivity from container
- Check logs: `gcloud run services logs read zorah-crm-api`

### Traffic not routing to container
- Check readiness probe: `curl http://pod-ip:4000/ready`
- Verify database/redis connectivity
- Review health check metrics for slow checks

### Cold start failures
- Increase startup probe `initialDelaySeconds`
- Increase startup probe `failureThreshold` (current: 30 = 2.5min)
- Consider increasing Cloud Run CPU allocation for faster startup

## References

- [Cloud Run Health Checks Documentation](https://cloud.google.com/run/docs/configuring/healthchecks)
- [Kubernetes Probes Best Practices](https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/)
