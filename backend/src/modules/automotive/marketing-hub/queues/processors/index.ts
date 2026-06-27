/**
 * Marketing Hub Processors Index
 *
 * Exports all queue processors for easy importing.
 * Specific processors (e.g., ResearchAgentProcessor, CampaignProcessor)
 * will extend BaseProcessor and be added here as they are implemented.
 */

export { BaseProcessor } from './base.processor.js'

// Research Agent Processor
export { ResearchAgentProcessor, researchAgentProcessor } from './research-agent.processor.js'

// Creative Generation Processor
export { CreativeGenerationProcessor, creativeGenerationProcessor } from './creative-generation.processor.js'

// Brand Compliance Processor
export { BrandComplianceProcessor, brandComplianceProcessor } from './brand-compliance.processor.js'

// Placeholder for future processors:
// export { CampaignProcessor } from './campaign.processor.js';
// export { InquiryProcessor } from './inquiry.processor.js';
// export { AnalyticsProcessor } from './analytics.processor.js';
