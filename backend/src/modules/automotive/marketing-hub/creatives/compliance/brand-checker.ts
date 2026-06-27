/**
 * Brand Compliance Checker
 * Validates creative content against brand guidelines
 */

import type { CreativeContent, CreativeChannel, ComplianceResult } from '../creative.schema.js'

export interface BrandGuidelines {
  prohibitedWords?: string[]
  requiredDisclaimers?: string[]
  toneGuidelines?: {
    preferred: string[]
    avoid: string[]
  }
  lengthRequirements?: {
    email?: {
      subjectMin?: number
      subjectMax?: number
      bodyMin?: number
      bodyMax?: number
    }
    sms?: {
      max?: number
    }
    social?: {
      captionMax?: number
      hashtagsMin?: number
      hashtagsMax?: number
    }
  }
  requiredElements?: {
    email?: ('subject' | 'headline' | 'cta' | 'disclaimer')[]
    sms?: 'cta'[]
    social?: ('hashtags' | 'link')[]
  }
  brandVoice?: {
    mustInclude?: string[] // Brand name, tagline, etc.
    mustNotInclude?: string[] // Competitor names, etc.
  }
}

/**
 * Default automotive brand guidelines
 */
export const DEFAULT_GUIDELINES: BrandGuidelines = {
  prohibitedWords: ['guaranteed', 'free money', 'no risk', 'limited time only', 'act now'],
  requiredDisclaimers: ['terms and conditions apply', 'while stocks last', 'subject to availability'],
  toneGuidelines: {
    preferred: ['professional', 'trustworthy', 'customer-focused', 'transparent'],
    avoid: ['aggressive', 'misleading', 'exaggerated'],
  },
  lengthRequirements: {
    email: {
      subjectMax: 50,
      bodyMin: 50,
      bodyMax: 1000,
    },
    sms: {
      max: 160,
    },
    social: {
      captionMax: 2200,
      hashtagsMin: 3,
      hashtagsMax: 15,
    },
  },
}

/**
 * Check creative content against brand guidelines
 */
export async function checkBrandCompliance(
  content: CreativeContent,
  channel: CreativeChannel,
  guidelines: BrandGuidelines = DEFAULT_GUIDELINES
): Promise<ComplianceResult> {
  const issues: ComplianceResult['issues'] = []

  // Extract text content based on channel
  const textContent = extractTextContent(content, channel)

  // Check prohibited words
  if (guidelines.prohibitedWords) {
    const foundProhibited = checkProhibitedWords(textContent, guidelines.prohibitedWords)
    if (foundProhibited.length > 0) {
      issues.push({
        severity: 'error',
        category: 'prohibited_words',
        message: `Contains prohibited words: ${foundProhibited.join(', ')}`,
        suggestion: 'Remove or replace these words with brand-appropriate alternatives',
      })
    }
  }

  // Check required disclaimers
  if (guidelines.requiredDisclaimers && channel === 'email') {
    const hasDisclaimer = checkRequiredDisclaimers(textContent.toLowerCase(), guidelines.requiredDisclaimers)
    if (!hasDisclaimer) {
      issues.push({
        severity: 'warning',
        category: 'missing_disclaimer',
        message: 'Missing required disclaimer',
        suggestion: `Include at least one: ${guidelines.requiredDisclaimers.join(' OR ')}`,
      })
    }
  }

  // Check length requirements
  const lengthIssues = checkLengthRequirements(content, channel, guidelines.lengthRequirements)
  issues.push(...lengthIssues)

  // Check required elements
  const elementIssues = checkRequiredElements(content, channel, guidelines.requiredElements)
  issues.push(...elementIssues)

  // Check brand voice
  if (guidelines.brandVoice) {
    const voiceIssues = checkBrandVoice(textContent, guidelines.brandVoice)
    issues.push(...voiceIssues)
  }

  // Channel-specific checks
  const channelIssues = performChannelSpecificChecks(content, channel)
  issues.push(...channelIssues)

  // Calculate compliance score
  const score = calculateComplianceScore(issues)

  // Determine pass/fail
  const hasErrors = issues.some((issue) => issue.severity === 'error')
  const passed = !hasErrors && score >= 70

  return {
    passed,
    score,
    issues,
    checkedAt: new Date(),
  }
}

/**
 * Extract all text content from creative
 */
function extractTextContent(content: CreativeContent, channel: CreativeChannel): string {
  const parts: string[] = []

  if ('subject' in content) {
    parts.push(content.subject)
    if (content.previewText) parts.push(content.previewText)
    if (content.headline) parts.push(content.headline)
    if (content.body) parts.push(content.body)
    if (content.callToAction) parts.push(content.callToAction.text)
    if (content.disclaimer) parts.push(content.disclaimer)
  } else if ('message' in content) {
    parts.push(content.message)
  } else if ('caption' in content) {
    parts.push(content.caption)
    if (content.linkDescription) parts.push(content.linkDescription)
  }

  return parts.join(' ')
}

/**
 * Check for prohibited words
 */
function checkProhibitedWords(text: string, prohibitedWords: string[]): string[] {
  const lowerText = text.toLowerCase()
  return prohibitedWords.filter((word) => lowerText.includes(word.toLowerCase()))
}

/**
 * Check for required disclaimers
 */
function checkRequiredDisclaimers(text: string, requiredDisclaimers: string[]): boolean {
  return requiredDisclaimers.some((disclaimer) => text.includes(disclaimer.toLowerCase()))
}

/**
 * Check length requirements
 */
function checkLengthRequirements(
  content: CreativeContent,
  channel: CreativeChannel,
  requirements?: BrandGuidelines['lengthRequirements']
): ComplianceResult['issues'] {
  const issues: ComplianceResult['issues'] = []

  if (!requirements) return issues

  if (channel === 'email' && 'subject' in content && requirements.email) {
    const { subjectMax, bodyMin, bodyMax } = requirements.email

    if (subjectMax && content.subject.length > subjectMax) {
      issues.push({
        severity: 'warning',
        category: 'length',
        message: `Subject line exceeds ${subjectMax} characters (${content.subject.length})`,
        suggestion: 'Shorten subject line for better mobile display',
      })
    }

    if (bodyMin && content.body.length < bodyMin) {
      issues.push({
        severity: 'warning',
        category: 'length',
        message: `Body text too short (${content.body.length} < ${bodyMin} characters)`,
        suggestion: 'Add more detail to provide value to readers',
      })
    }

    if (bodyMax && content.body.length > bodyMax) {
      issues.push({
        severity: 'info',
        category: 'length',
        message: `Body text is long (${content.body.length} characters)`,
        suggestion: 'Consider breaking into shorter paragraphs for readability',
      })
    }
  }

  if (channel === 'sms' && 'message' in content && requirements.sms) {
    const { max } = requirements.sms
    if (max && content.message.length > max) {
      issues.push({
        severity: 'error',
        category: 'length',
        message: `SMS exceeds ${max} characters (${content.message.length})`,
        suggestion: 'Reduce message length to fit single SMS segment',
      })
    }
  }

  if (
    (channel === 'social_facebook' || channel === 'social_instagram') &&
    'caption' in content &&
    requirements.social
  ) {
    const { captionMax, hashtagsMin, hashtagsMax } = requirements.social

    if (captionMax && content.caption.length > captionMax) {
      issues.push({
        severity: 'error',
        category: 'length',
        message: `Caption exceeds ${captionMax} characters`,
        suggestion: 'Shorten caption to meet platform limits',
      })
    }

    if (content.hashtags) {
      if (hashtagsMin && content.hashtags.length < hashtagsMin) {
        issues.push({
          severity: 'warning',
          category: 'hashtags',
          message: `Too few hashtags (${content.hashtags.length} < ${hashtagsMin})`,
          suggestion: 'Add more relevant hashtags for discoverability',
        })
      }

      if (hashtagsMax && content.hashtags.length > hashtagsMax) {
        issues.push({
          severity: 'warning',
          category: 'hashtags',
          message: `Too many hashtags (${content.hashtags.length} > ${hashtagsMax})`,
          suggestion: 'Focus on most relevant hashtags only',
        })
      }
    }
  }

  return issues
}

/**
 * Check required elements
 */
function checkRequiredElements(
  content: CreativeContent,
  channel: CreativeChannel,
  requirements?: BrandGuidelines['requiredElements']
): ComplianceResult['issues'] {
  const issues: ComplianceResult['issues'] = []

  if (!requirements) return issues

  if (channel === 'email' && 'subject' in content && requirements.email) {
    for (const element of requirements.email) {
      if (element === 'subject' && !content.subject) {
        issues.push({
          severity: 'error',
          category: 'missing_element',
          message: 'Missing required element: subject',
          suggestion: 'Add subject line',
        })
      }
      if (element === 'headline' && !content.headline) {
        issues.push({
          severity: 'warning',
          category: 'missing_element',
          message: 'Missing recommended element: headline',
          suggestion: 'Add compelling headline for better engagement',
        })
      }
      if (element === 'disclaimer' && !content.disclaimer) {
        issues.push({
          severity: 'warning',
          category: 'missing_element',
          message: 'Missing disclaimer',
          suggestion: 'Add legal disclaimer for compliance',
        })
      }
    }
  }

  return issues
}

/**
 * Check brand voice requirements
 */
function checkBrandVoice(
  text: string,
  brandVoice: NonNullable<BrandGuidelines['brandVoice']>
): ComplianceResult['issues'] {
  const issues: ComplianceResult['issues'] = []
  const lowerText = text.toLowerCase()

  if (brandVoice.mustInclude) {
    for (const required of brandVoice.mustInclude) {
      if (!lowerText.includes(required.toLowerCase())) {
        issues.push({
          severity: 'warning',
          category: 'brand_voice',
          message: `Missing brand element: "${required}"`,
          suggestion: `Include "${required}" for brand consistency`,
        })
      }
    }
  }

  if (brandVoice.mustNotInclude) {
    for (const forbidden of brandVoice.mustNotInclude) {
      if (lowerText.includes(forbidden.toLowerCase())) {
        issues.push({
          severity: 'error',
          category: 'brand_voice',
          message: `Contains forbidden element: "${forbidden}"`,
          suggestion: `Remove "${forbidden}" immediately`,
        })
      }
    }
  }

  return issues
}

/**
 * Perform channel-specific compliance checks
 */
function performChannelSpecificChecks(content: CreativeContent, channel: CreativeChannel): ComplianceResult['issues'] {
  const issues: ComplianceResult['issues'] = []

  if (channel === 'email' && 'callToAction' in content) {
    if (!content.callToAction || !content.callToAction.text) {
      issues.push({
        severity: 'error',
        category: 'missing_cta',
        message: 'Email missing call-to-action',
        suggestion: 'Add clear call-to-action button',
      })
    }
  }

  if (channel === 'sms' && 'message' in content) {
    // Check for opt-out language
    const lowerMessage = content.message.toLowerCase()
    if (!lowerMessage.includes('stop') && !lowerMessage.includes('opt out')) {
      issues.push({
        severity: 'warning',
        category: 'compliance',
        message: 'SMS missing opt-out instructions',
        suggestion: 'Add "Reply STOP to opt out" for compliance',
      })
    }
  }

  return issues
}

/**
 * Calculate compliance score based on issues
 */
function calculateComplianceScore(issues: ComplianceResult['issues']): number {
  if (issues.length === 0) return 100

  let deductions = 0

  for (const issue of issues) {
    switch (issue.severity) {
      case 'error':
        deductions += 20
        break
      case 'warning':
        deductions += 10
        break
      case 'info':
        deductions += 5
        break
    }
  }

  return Math.max(0, 100 - deductions)
}
