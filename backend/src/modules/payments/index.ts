/**
 * Payments Module
 *
 * Multi-provider payment gateway integration.
 * Currently supports PayFast with extensibility for future providers.
 */

export { paymentGatewayService } from './payment-gateway.service.js'
export { paymentRoutes } from './payments.routes.js'
export type {
  PaymentProvider,
  CreatePaymentParams,
  PaymentUrlResult,
  WebhookResult,
  TestConnectionResult,
  RefundResult,
} from './payment-gateway.interface.js'
