/**
 * OpenTelemetry Instrumentation for Worker Process
 *
 * Similar to the API server instrumentation but with a different service name
 * to distinguish worker traces from API traces in observability tools.
 */

import { NodeSDK } from '@opentelemetry/sdk-node'
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node'
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-grpc'
import { resourceFromAttributes } from '@opentelemetry/resources'
import { SEMRESATTRS_SERVICE_NAME, SEMRESATTRS_DEPLOYMENT_ENVIRONMENT } from '@opentelemetry/semantic-conventions'
import { BatchSpanProcessor } from '@opentelemetry/sdk-trace-node'

const isProduction = process.env.NODE_ENV === 'production'
const hasOtelEndpoint = !!process.env.OTEL_EXPORTER_OTLP_ENDPOINT

// Only initialize OpenTelemetry SDK if we have somewhere to send traces
// This avoids startup delays in local development
const shouldEnableOtel = isProduction || hasOtelEndpoint

export let sdk: NodeSDK | null = null

if (shouldEnableOtel) {
  const otlpEndpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT || 'http://localhost:4317'

  const resource = resourceFromAttributes({
    [SEMRESATTRS_SERVICE_NAME]: 'zorah-crm-workers', // Different from API
    [SEMRESATTRS_DEPLOYMENT_ENVIRONMENT]: process.env.NODE_ENV || 'development',
  })

  const traceExporter = new OTLPTraceExporter({ url: otlpEndpoint })

  sdk = new NodeSDK({
    resource,
    traceExporter,
    spanProcessor: new BatchSpanProcessor(traceExporter),
    instrumentations: [
      getNodeAutoInstrumentations({
        '@opentelemetry/instrumentation-fs': { enabled: false }, // Too noisy
        '@opentelemetry/instrumentation-dns': { enabled: false }, // Not useful
        '@opentelemetry/instrumentation-pg': { enabled: false }, // Conflicts with Prisma+PgBouncer
        '@opentelemetry/instrumentation-http': { enabled: false }, // Workers don't serve HTTP
        '@opentelemetry/instrumentation-pino': {
          logKeys: {
            traceId: 'trace_id',
            spanId: 'span_id',
            traceFlags: 'trace_flags',
          },
        },
        // Enable ioredis instrumentation for BullMQ tracing
        '@opentelemetry/instrumentation-ioredis': { enabled: true },
      }),
    ],
  })

  sdk.start()

  // Graceful shutdown
  process.on('SIGTERM', () => {
    sdk
      ?.shutdown()
      .then(() => console.log('OpenTelemetry SDK shut down successfully'))
      .catch((error) => console.error('Error shutting down OpenTelemetry SDK', error))
      .finally(() => process.exit(0))
  })
}
