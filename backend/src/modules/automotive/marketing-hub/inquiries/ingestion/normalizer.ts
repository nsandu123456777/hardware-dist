/**
 * Inquiry Normalizer
 * Converts webhook payloads from different sources to common format
 */

import type {
  CreateInquiryInput,
  InquirySource,
  InquiryChannel,
  WebsiteFormWebhook,
  FacebookLeadWebhook,
  AutotraderWebhook,
  CarsCozaWebhook,
} from '../inquiry.schema.js'

/**
 * Normalized inquiry data ready for creation
 */
export interface NormalizedInquiry extends CreateInquiryInput {
  externalId: string
  receivedAt: Date
}

/**
 * Normalizer interface
 */
export interface InquiryNormalizer<T> {
  source: InquirySource
  channel: InquiryChannel
  normalize(payload: T, branchMapping?: Record<string, string>): NormalizedInquiry
}

/**
 * Website Form Normalizer
 */
export const websiteFormNormalizer: InquiryNormalizer<WebsiteFormWebhook> = {
  source: 'website_form',
  channel: 'web',

  normalize(payload): NormalizedInquiry {
    return {
      source: 'website_form',
      channel: 'web',
      externalId: `web_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      subject: payload.subject || 'Website Inquiry',
      message: payload.message,
      contactInfo: {
        firstName: payload.firstName,
        lastName: payload.lastName,
        email: payload.email,
        phone: payload.phone,
        preferredContact: 'email',
      },
      vehicleId: payload.vehicleId,
      metadata: {
        formId: payload.formId,
        pageUrl: payload.pageUrl,
        stockNumber: payload.stockNumber,
        utm: {
          source: payload.utmSource,
          medium: payload.utmMedium,
          campaign: payload.utmCampaign,
        },
      },
      rawPayload: payload as unknown as Record<string, unknown>,
      receivedAt: new Date(),
    }
  },
}

/**
 * Facebook Lead Ads Normalizer
 */
export const facebookLeadNormalizer: InquiryNormalizer<FacebookLeadWebhook> = {
  source: 'facebook_leads',
  channel: 'social',

  normalize(payload): NormalizedInquiry {
    // Extract lead data from Facebook webhook format
    const entry = payload.entry[0]
    const change = entry.changes[0]
    const leadData = change.value

    // Parse field data into map
    const fields = new Map<string, string>()
    for (const field of leadData.field_data) {
      fields.set(field.name.toLowerCase(), field.values[0] || '')
    }

    // Extract common fields (Facebook field names can vary)
    const firstName = fields.get('first_name') || fields.get('full_name')?.split(' ')[0] || ''
    const lastName = fields.get('last_name') || fields.get('full_name')?.split(' ').slice(1).join(' ') || ''
    const email = fields.get('email') || ''
    const phone = fields.get('phone_number') || fields.get('phone') || ''

    // Try to find message field
    const message =
      fields.get('message') ||
      fields.get('comments') ||
      fields.get('what_are_you_interested_in') ||
      'Facebook Lead Inquiry'

    return {
      source: 'facebook_leads',
      channel: 'social',
      externalId: leadData.leadgen_id,
      subject: 'Facebook Lead',
      message,
      contactInfo: {
        firstName,
        lastName,
        email,
        phone,
        preferredContact: email ? 'email' : phone ? 'phone' : undefined,
      },
      metadata: {
        formId: leadData.form_id,
        pageId: leadData.page_id,
        adgroupId: leadData.adgroup_id,
        adId: leadData.ad_id,
        createdTime: leadData.created_time,
        allFields: Object.fromEntries(fields),
      },
      rawPayload: payload as unknown as Record<string, unknown>,
      receivedAt: new Date(leadData.created_time * 1000),
    }
  },
}

/**
 * AutoTrader.co.za Normalizer
 */
export const autotraderNormalizer: InquiryNormalizer<AutotraderWebhook> = {
  source: 'autotrader',
  channel: 'web',

  normalize(payload, branchMapping?): NormalizedInquiry {
    const dealerBranchId = branchMapping?.[payload.dealer.id]

    return {
      source: 'autotrader',
      channel: 'web',
      externalId: payload.leadId,
      subject: payload.vehicle ? `AutoTrader: ${payload.vehicle.make} ${payload.vehicle.model}` : 'AutoTrader Inquiry',
      message: payload.message || `Inquiry about ${payload.vehicle?.make || ''} ${payload.vehicle?.model || ''}`,
      contactInfo: {
        firstName: payload.customer.firstName,
        lastName: payload.customer.lastName,
        email: payload.customer.email,
        phone: payload.customer.phone,
        preferredContact: payload.customer.email ? 'email' : 'phone',
      },
      metadata: {
        dealerId: payload.dealer.id,
        dealerName: payload.dealer.name,
        branchId: dealerBranchId,
        vehicle: payload.vehicle,
        inquiryType: payload.inquiryType,
        timestamp: payload.timestamp,
      },
      rawPayload: payload as unknown as Record<string, unknown>,
      receivedAt: new Date(payload.timestamp),
    }
  },
}

/**
 * Cars.co.za Normalizer
 */
export const carsCozaNormalizer: InquiryNormalizer<CarsCozaWebhook> = {
  source: 'cars_coza',
  channel: 'web',

  normalize(payload, branchMapping?): NormalizedInquiry {
    const dealerBranchId = branchMapping?.[payload.dealer_id]

    // Parse customer name
    const nameParts = (payload.customer.name || '').split(' ')
    const firstName = nameParts[0] || ''
    const lastName = nameParts.slice(1).join(' ') || ''

    return {
      source: 'cars_coza',
      channel: 'web',
      externalId: payload.enquiry_id,
      subject: payload.vehicle ? `Cars.co.za: ${payload.vehicle.make} ${payload.vehicle.model}` : 'Cars.co.za Inquiry',
      message: payload.message || `Enquiry about ${payload.vehicle?.make || ''} ${payload.vehicle?.model || ''}`,
      contactInfo: {
        firstName,
        lastName,
        email: payload.customer.email,
        phone: payload.customer.phone,
        preferredContact: payload.customer.email ? 'email' : 'phone',
      },
      metadata: {
        dealerId: payload.dealer_id,
        branchId: dealerBranchId,
        vehicle: payload.vehicle
          ? {
              reference: payload.vehicle.reference,
              make: payload.vehicle.make,
              model: payload.vehicle.model,
              year: payload.vehicle.year ? parseInt(payload.vehicle.year) : undefined,
              price: payload.vehicle.price ? parseFloat(payload.vehicle.price.replace(/[^0-9.]/g, '')) : undefined,
            }
          : undefined,
        enquiryType: payload.type,
        customerLocation: payload.customer.location,
      },
      rawPayload: payload as unknown as Record<string, unknown>,
      receivedAt: new Date(payload.enquiry_date),
    }
  },
}

/**
 * Get normalizer for source
 */
export function getNormalizer(source: InquirySource): InquiryNormalizer<unknown> | undefined {
  const normalizers: Record<string, InquiryNormalizer<unknown>> = {
    website_form: websiteFormNormalizer as InquiryNormalizer<unknown>,
    facebook_leads: facebookLeadNormalizer as InquiryNormalizer<unknown>,
    autotrader: autotraderNormalizer as InquiryNormalizer<unknown>,
    cars_coza: carsCozaNormalizer as InquiryNormalizer<unknown>,
  }

  return normalizers[source]
}
