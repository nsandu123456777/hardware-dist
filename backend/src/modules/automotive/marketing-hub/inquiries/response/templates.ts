/**
 * Response Templates
 * Pre-defined templates for common response scenarios
 */

import type { InquiryIntent } from '../inquiry.schema.js'

export interface ResponseTemplate {
  id: string
  name: string
  intent: InquiryIntent | 'all'
  subject: string
  body: string
  variables: string[]
}

/**
 * Available template variables
 */
export const TEMPLATE_VARIABLES = {
  '{{customerName}}': 'Customer full name',
  '{{customerFirstName}}': 'Customer first name',
  '{{vehicleMake}}': 'Vehicle make',
  '{{vehicleModel}}': 'Vehicle model',
  '{{vehicleYear}}': 'Vehicle year',
  '{{vehiclePrice}}': 'Vehicle price formatted',
  '{{vehicleUrl}}': 'Link to vehicle on website',
  '{{dealershipName}}': 'Dealership/branch name',
  '{{salesRepName}}': 'Assigned sales rep name',
  '{{salesRepEmail}}': 'Sales rep email',
  '{{salesRepPhone}}': 'Sales rep phone',
  '{{branchAddress}}': 'Branch physical address',
  '{{branchPhone}}': 'Branch phone number',
  '{{workingHours}}': 'Branch working hours',
  '{{currentDate}}': 'Current date formatted',
} as const

/**
 * Default response templates
 */
export const DEFAULT_TEMPLATES: ResponseTemplate[] = [
  // Acknowledgment templates
  {
    id: 'ack_general',
    name: 'General Acknowledgment',
    intent: 'all',
    subject: 'Thank you for contacting {{dealershipName}}',
    body: `Dear {{customerFirstName}},

Thank you for reaching out to {{dealershipName}}. We have received your inquiry and one of our team members will be in touch with you shortly.

If you have any urgent questions, please don't hesitate to call us at {{branchPhone}}.

Best regards,
{{dealershipName}} Team`,
    variables: ['customerFirstName', 'dealershipName', 'branchPhone'],
  },

  // Purchase inquiry templates
  {
    id: 'purchase_vehicle_available',
    name: 'Purchase - Vehicle Available',
    intent: 'purchase_inquiry',
    subject: 'Re: Your inquiry about the {{vehicleYear}} {{vehicleMake}} {{vehicleModel}}',
    body: `Dear {{customerFirstName}},

Thank you for your interest in the {{vehicleYear}} {{vehicleMake}} {{vehicleModel}}. Great news - this vehicle is still available!

**Vehicle Details:**
- Year: {{vehicleYear}}
- Make: {{vehicleMake}}
- Model: {{vehicleModel}}
- Price: {{vehiclePrice}}

I would love to arrange a viewing or test drive at your convenience. When would work best for you?

You can also view more details and photos here: {{vehicleUrl}}

Feel free to reply to this email or call me directly at {{salesRepPhone}}.

Best regards,
{{salesRepName}}
{{dealershipName}}
{{salesRepPhone}} | {{salesRepEmail}}`,
    variables: [
      'customerFirstName',
      'vehicleYear',
      'vehicleMake',
      'vehicleModel',
      'vehiclePrice',
      'vehicleUrl',
      'salesRepName',
      'salesRepPhone',
      'salesRepEmail',
      'dealershipName',
    ],
  },

  // Test drive templates
  {
    id: 'test_drive_confirmation',
    name: 'Test Drive - Scheduling',
    intent: 'test_drive_request',
    subject: "Let's schedule your test drive - {{vehicleMake}} {{vehicleModel}}",
    body: `Dear {{customerFirstName}},

Thank you for your interest in test driving the {{vehicleYear}} {{vehicleMake}} {{vehicleModel}}!

I would be happy to arrange a test drive for you. Please let me know:

1. Your preferred date and time
2. Any specific features you'd like to explore
3. Whether you have a vehicle to trade in

Our dealership is located at:
{{branchAddress}}

Working hours: {{workingHours}}

Looking forward to seeing you soon!

Best regards,
{{salesRepName}}
{{dealershipName}}
{{salesRepPhone}}`,
    variables: [
      'customerFirstName',
      'vehicleYear',
      'vehicleMake',
      'vehicleModel',
      'branchAddress',
      'workingHours',
      'salesRepName',
      'dealershipName',
      'salesRepPhone',
    ],
  },

  // Finance inquiry templates
  {
    id: 'finance_initial',
    name: 'Finance - Initial Response',
    intent: 'finance_inquiry',
    subject: 'Re: Finance inquiry - {{dealershipName}}',
    body: `Dear {{customerFirstName}},

Thank you for your inquiry about financing options. We work with multiple finance houses to ensure you get the best possible deal.

To provide you with accurate finance quotes, I'll need a few details:

1. Which vehicle are you interested in?
2. What deposit amount are you considering?
3. What monthly payment range works for your budget?
4. Preferred finance term (24, 36, 48, 60, or 72 months)?

Once I have these details, I can prepare personalized finance options for you.

Feel free to reply to this email or call me at {{salesRepPhone}}.

Best regards,
{{salesRepName}}
{{dealershipName}}`,
    variables: ['customerFirstName', 'dealershipName', 'salesRepName', 'salesRepPhone'],
  },

  // Trade-in templates
  {
    id: 'trade_in_initial',
    name: 'Trade-in - Initial Response',
    intent: 'trade_in_inquiry',
    subject: 'Re: Your trade-in inquiry',
    body: `Dear {{customerFirstName}},

Thank you for considering trading in your vehicle with us! We'd be happy to provide you with a competitive trade-in valuation.

To give you an accurate assessment, please provide:

1. Vehicle make, model, and year
2. Current mileage
3. Service history status
4. Any existing finance outstanding
5. A few photos if possible (exterior, interior, dashboard)

Alternatively, bring your vehicle in for a free, no-obligation valuation. We're open {{workingHours}}.

I look forward to helping you upgrade to your next vehicle!

Best regards,
{{salesRepName}}
{{dealershipName}}
{{branchAddress}}`,
    variables: ['customerFirstName', 'workingHours', 'salesRepName', 'dealershipName', 'branchAddress'],
  },

  // Service inquiry templates
  {
    id: 'service_initial',
    name: 'Service - Initial Response',
    intent: 'service_inquiry',
    subject: 'Re: Service inquiry - {{dealershipName}}',
    body: `Dear {{customerFirstName}},

Thank you for contacting our Service Department.

To assist you better, please provide:

1. Vehicle make, model, and year
2. Current mileage
3. Description of the service required or any issues you're experiencing
4. Your preferred date and time for the service

You can also book your service online or call us directly at {{branchPhone}}.

Our service hours: {{workingHours}}
Location: {{branchAddress}}

Best regards,
{{dealershipName}} Service Team`,
    variables: ['customerFirstName', 'dealershipName', 'branchPhone', 'workingHours', 'branchAddress'],
  },

  // Complaint acknowledgment
  {
    id: 'complaint_ack',
    name: 'Complaint - Acknowledgment',
    intent: 'complaint',
    subject: 'We have received your feedback - Reference {{inquiryId}}',
    body: `Dear {{customerFirstName}},

Thank you for bringing this matter to our attention. We take all customer feedback seriously and apologize for any inconvenience you may have experienced.

Your concern has been escalated to our management team, and you will receive a response within 24 hours.

Reference number: {{inquiryId}}

If you need immediate assistance, please contact our Customer Care line at {{branchPhone}}.

Sincerely,
{{dealershipName}} Customer Care Team`,
    variables: ['customerFirstName', 'inquiryId', 'branchPhone', 'dealershipName'],
  },
]

/**
 * Get template by ID
 */
export function getTemplate(templateId: string): ResponseTemplate | undefined {
  return DEFAULT_TEMPLATES.find((t) => t.id === templateId)
}

/**
 * Get templates for specific intent
 */
export function getTemplatesForIntent(intent: InquiryIntent): ResponseTemplate[] {
  return DEFAULT_TEMPLATES.filter((t) => t.intent === intent || t.intent === 'all')
}

/**
 * Render template with variables
 */
export function renderTemplate(
  template: ResponseTemplate,
  variables: Record<string, string>
): { subject: string; body: string } {
  let subject = template.subject
  let body = template.body

  // Replace all variables
  for (const [key, value] of Object.entries(variables)) {
    const placeholder = `{{${key}}}`
    subject = subject.replace(new RegExp(placeholder, 'g'), value || '')
    body = body.replace(new RegExp(placeholder, 'g'), value || '')
  }

  return { subject, body }
}
