/**
 * Email Creative Generator
 * AI prompts and templates for email content generation
 */

import type { EmailContent } from '../creative.schema.js'

export interface EmailGenerationContext {
  brandName: string
  brandVoice?: string
  offerName: string
  offerDescription: string
  offerValue: string
  offerTerms: string
  targetAudience?: string
  tone?: 'professional' | 'friendly' | 'urgent' | 'luxury' | 'casual'
}

/**
 * Build system prompt for email generation
 */
export function buildEmailSystemPrompt(ctx: EmailGenerationContext): string {
  const brandVoice = ctx.brandVoice || 'professional and customer-focused'
  const tone = ctx.tone || 'professional'

  return `You are an expert marketing copywriter for ${ctx.brandName}, an automotive dealership.

Brand Voice: ${brandVoice}
Tone: ${tone}

Your task is to write compelling email marketing content that drives customer engagement and conversions.

Guidelines:
- Keep subject lines under 50 characters for mobile optimization
- Make preview text enticing and complement the subject line
- Use clear, benefit-focused headlines
- Write concise, scannable body copy (2-3 paragraphs max)
- Include strong, action-oriented CTAs
- Add required legal disclaimers
- Maintain brand voice and tone throughout
- Focus on customer benefits, not just features
- Create urgency without being pushy`
}

/**
 * Build user prompt for email generation
 */
export function buildEmailUserPrompt(ctx: EmailGenerationContext): string {
  return `Generate email marketing content for the following promotional offer:

Offer Name: ${ctx.offerName}
Description: ${ctx.offerDescription}
Value: ${ctx.offerValue}
Terms: ${ctx.offerTerms}
${ctx.targetAudience ? `Target Audience: ${ctx.targetAudience}` : ''}

Please generate:
1. Subject line (max 50 characters)
2. Preview text (max 90 characters)
3. Headline
4. Body (2-3 paragraphs)
5. Call to action (text and optional URL structure)
6. Legal disclaimer

Return the content in JSON format with the following structure:
{
  "subject": "string",
  "previewText": "string",
  "headline": "string",
  "body": "string (use \\n\\n for paragraph breaks)",
  "callToAction": {
    "text": "string",
    "url": "string (placeholder like /promotions/offer-slug)"
  },
  "disclaimer": "string"
}`
}

/**
 * Parse AI response to EmailContent
 */
export function parseEmailContent(response: string): EmailContent {
  try {
    const parsed = JSON.parse(response)
    return {
      subject: parsed.subject,
      previewText: parsed.previewText,
      headline: parsed.headline,
      body: parsed.body,
      callToAction: parsed.callToAction,
      disclaimer: parsed.disclaimer,
    }
  } catch (error) {
    throw new Error('Failed to parse AI email response')
  }
}

/**
 * Generate HTML from email content
 */
export function generateEmailHtml(content: EmailContent, brandName: string): string {
  const bodyParagraphs = content.body
    .split('\n\n')
    .map((p) => `<p style="margin: 0 0 16px 0; color: #374151; font-size: 16px; line-height: 24px;">${p}</p>`)
    .join('')

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${content.subject}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f9fafb; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <table role="presentation" style="width: 100%; border-collapse: collapse;">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table role="presentation" style="width: 100%; max-width: 600px; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
          <!-- Header -->
          <tr>
            <td style="padding: 32px 32px 24px; text-align: center; background-color: #1f2937;">
              <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600;">${brandName}</h1>
            </td>
          </tr>

          <!-- Headline -->
          <tr>
            <td style="padding: 32px 32px 16px;">
              <h2 style="margin: 0 0 16px 0; color: #111827; font-size: 28px; font-weight: 700; line-height: 36px;">
                ${content.headline}
              </h2>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding: 0 32px 24px;">
              ${bodyParagraphs}
            </td>
          </tr>

          <!-- CTA Button -->
          <tr>
            <td style="padding: 0 32px 32px;">
              <table role="presentation" style="margin: 0 auto;">
                <tr>
                  <td style="border-radius: 6px; background-color: #2563eb;">
                    <a href="${content.callToAction.url || '#'}" style="display: inline-block; padding: 14px 32px; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 16px;">
                      ${content.callToAction.text}
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${
            content.disclaimer
              ? `
          <!-- Disclaimer -->
          <tr>
            <td style="padding: 24px 32px 32px; border-top: 1px solid #e5e7eb;">
              <p style="margin: 0; color: #6b7280; font-size: 12px; line-height: 18px;">
                ${content.disclaimer}
              </p>
            </td>
          </tr>
          `
              : ''
          }
        </table>

        <!-- Footer -->
        <table role="presentation" style="width: 100%; max-width: 600px; margin-top: 16px;">
          <tr>
            <td style="padding: 16px; text-align: center;">
              <p style="margin: 0 0 8px 0; color: #6b7280; font-size: 14px;">
                ${brandName}
              </p>
              <p style="margin: 0; color: #9ca3af; font-size: 12px;">
                You received this email because you opted in to marketing communications.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}
