# Observability

## Trace-Log Correlation

All logs within an HTTP request automatically include `trace_id` and `span_id` fields
when OpenTelemetry is configured. This enables:

1. **Filtering logs by trace:** In Cloud Logging, filter by `jsonPayload.trace_id="<trace-id>"`
2. **Jumping from trace to logs:** Click a span in Cloud Trace to see related logs
3. **Debugging slow requests:** Find the trace, see all logs for that request

### Example Log Output

```json
{
  "level": 30,
  "time": 1705680000000,
  "trace_id": "5e9c7c3d1f2a3b4c5d6e7f8a",
  "span_id": "3f2a1b0c9d8e7f6a",
  "msg": "User logged in",
  "userId": 123
}
```

### Manual Trace Context

Use utilities for manual trace context access:

```typescript
import { getTraceContext, addSpanAttributes } from './observability'

// Get current trace context
const { traceId, spanId } = getTraceContext()

// Add custom attributes to current span
addSpanAttributes({ 'custom.key': 'value' })
```

## Metrics

Prometheus metrics are exposed at `/metrics` endpoint and include:

- HTTP request duration histogram (by tenant, route, method, status)
- HTTP request total counter (by tenant, route, method, status)
- WebSocket active connections gauge
- Database query duration histogram

All metrics include `tenant_id` label for multi-tenant visibility.

## Slow Query Logging

Database queries taking longer than 100ms are automatically logged with trace context:

```json
{
  "level": "warn",
  "duration_ms": 150,
  "query": "SELECT * FROM conversations WHERE...",
  "trace_id": "5e9c7c3d1f2a3b4c5d6e7f8a",
  "span_id": "3f2a1b0c9d8e7f6a",
  "msg": "Slow database query detected"
}
```

This enables correlation between slow traces and the specific queries causing the slowness.

## Configuration

### Environment Variables

- `OTEL_EXPORTER_OTLP_ENDPOINT` - OpenTelemetry collector endpoint (default: http://localhost:4317)
- `NODE_ENV` - Set to 'production' to enable trace export even without explicit endpoint

### Trace Sampling

- Development: 100% of traces sampled
- Production: 10% of traces sampled (see instrumentation.ts)

### Instrumentation

Automatic instrumentation is enabled for:
- HTTP (Fastify)
- Database (Prisma)
- Pino logging (trace correlation)

File system and DNS instrumentation are disabled to reduce noise.
