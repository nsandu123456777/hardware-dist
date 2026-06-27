/**
 * Analytics Routes
 * Define HTTP routes for analytics endpoints
 */

import type { FastifyInstance, FastifyPluginOptions } from 'fastify'
import { analyticsController } from './analytics.controller.js'

export async function analyticsRoutes(fastify: FastifyInstance, _opts: FastifyPluginOptions) {
  // All routes require authentication
  fastify.addHook('onRequest', async (request, reply) => {
    try {
      await request.jwtVerify()
    } catch (err) {
      reply.send(err)
    }
  })

  // ==========================================
  // Campaign Analytics
  // ==========================================

  fastify.get('/campaigns/metrics', {
    schema: {
      description: 'Get campaign performance metrics',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
        },
      },
    },
    handler: (req, reply) => analyticsController.getCampaignMetrics(req, reply),
  })

  fastify.get('/campaigns/time-series', {
    schema: {
      description: 'Get campaign metrics over time',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
          granularity: { type: 'string', enum: ['hour', 'day', 'week', 'month'] },
        },
      },
    },
    handler: (req, reply) => analyticsController.getCampaignTimeSeries(req, reply),
  })

  fastify.get('/campaigns/top', {
    schema: {
      description: 'Get top performing campaigns',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
          limit: { type: 'integer', minimum: 1, maximum: 100 },
          metric: { type: 'string', enum: ['openRate', 'clickRate', 'sent'] },
        },
      },
    },
    handler: (req, reply) => analyticsController.getTopCampaigns(req, reply),
  })

  // ==========================================
  // Inquiry Analytics
  // ==========================================

  fastify.get('/inquiries/metrics', {
    schema: {
      description: 'Get inquiry performance metrics',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
        },
      },
    },
    handler: (req, reply) => analyticsController.getInquiryMetrics(req, reply),
  })

  fastify.get('/inquiries/time-series', {
    schema: {
      description: 'Get inquiry metrics over time',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
          granularity: { type: 'string', enum: ['hour', 'day', 'week', 'month'] },
        },
      },
    },
    handler: (req, reply) => analyticsController.getInquiryTimeSeries(req, reply),
  })

  fastify.get('/inquiries/by-source', {
    schema: {
      description: 'Get inquiries grouped by source',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
        },
      },
    },
    handler: (req, reply) => analyticsController.getInquiriesBySource(req, reply),
  })

  fastify.get('/inquiries/by-intent', {
    schema: {
      description: 'Get inquiries grouped by intent',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
        },
      },
    },
    handler: (req, reply) => analyticsController.getInquiriesByIntent(req, reply),
  })

  fastify.get('/inquiries/by-branch', {
    schema: {
      description: 'Get inquiries grouped by branch',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
        },
      },
    },
    handler: (req, reply) => analyticsController.getInquiriesByBranch(req, reply),
  })

  fastify.get('/inquiries/sales-rep-performance', {
    schema: {
      description: 'Get sales rep performance metrics',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
        },
      },
    },
    handler: (req, reply) => analyticsController.getSalesRepPerformance(req, reply),
  })

  // ==========================================
  // Insight Analytics
  // ==========================================

  fastify.get('/insights/metrics', {
    schema: {
      description: 'Get insight generation metrics',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
        },
      },
    },
    handler: (req, reply) => analyticsController.getInsightMetrics(req, reply),
  })

  fastify.get('/insights/ai-usage', {
    schema: {
      description: 'Get AI usage metrics',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
        },
      },
    },
    handler: (req, reply) => analyticsController.getAIUsageMetrics(req, reply),
  })

  fastify.get('/insights/by-type', {
    schema: {
      description: 'Get insights grouped by type',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
        },
      },
    },
    handler: (req, reply) => analyticsController.getInsightsByType(req, reply),
  })

  // ==========================================
  // Funnel Analytics
  // ==========================================

  fastify.get('/funnel', {
    schema: {
      description: 'Analyze marketing funnel',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
          branchId: { type: 'string' },
        },
      },
    },
    handler: (req, reply) => analyticsController.analyzeFunnel(req, reply),
  })

  fastify.get('/funnel/by-source/:source', {
    schema: {
      description: 'Get funnel analysis for a specific source',
      tags: ['Marketing Hub - Analytics'],
      params: {
        type: 'object',
        required: ['source'],
        properties: {
          source: { type: 'string' },
        },
      },
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
        },
      },
    },
    handler: (req, reply) => analyticsController.getFunnelBySource(req, reply),
  })

  fastify.post('/funnel/compare', {
    schema: {
      description: 'Compare funnels between two periods',
      tags: ['Marketing Hub - Analytics'],
      body: {
        type: 'object',
        required: ['currentRange', 'previousRange'],
        properties: {
          currentRange: {
            type: 'object',
            required: ['start', 'end'],
            properties: {
              start: { type: 'string', format: 'date-time' },
              end: { type: 'string', format: 'date-time' },
            },
          },
          previousRange: {
            type: 'object',
            required: ['start', 'end'],
            properties: {
              start: { type: 'string', format: 'date-time' },
              end: { type: 'string', format: 'date-time' },
            },
          },
        },
      },
    },
    handler: (req, reply) => analyticsController.compareFunnels(req, reply),
  })

  // ==========================================
  // ROI Analytics
  // ==========================================

  fastify.get('/roi', {
    schema: {
      description: 'Calculate overall ROI',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
        },
      },
    },
    handler: (req, reply) => analyticsController.calculateROI(req, reply),
  })

  fastify.get('/roi/by-channel', {
    schema: {
      description: 'Calculate ROI by channel',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
        },
      },
    },
    handler: (req, reply) => analyticsController.calculateROIByChannel(req, reply),
  })

  fastify.get('/roi/by-campaign', {
    schema: {
      description: 'Calculate ROI by campaign',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
        },
      },
    },
    handler: (req, reply) => analyticsController.calculateCampaignROI(req, reply),
  })

  // ==========================================
  // Dashboard
  // ==========================================

  fastify.get('/dashboard/executive', {
    schema: {
      description: 'Get executive dashboard data',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
        },
      },
    },
    handler: (req, reply) => analyticsController.getExecutiveDashboard(req, reply),
  })

  fastify.get('/snapshot', {
    schema: {
      description: 'Get comprehensive analytics snapshot',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
        },
      },
    },
    handler: (req, reply) => analyticsController.getAnalyticsSnapshot(req, reply),
  })

  // ==========================================
  // Optimization
  // ==========================================

  fastify.get('/recommendations', {
    schema: {
      description: 'Get AI-powered optimization recommendations',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
        },
      },
    },
    handler: (req, reply) => analyticsController.getRecommendations(req, reply),
  })

  fastify.post('/feedback', {
    schema: {
      description: 'Record a feedback event',
      tags: ['Marketing Hub - Analytics'],
      body: {
        type: 'object',
        required: ['type', 'entityType', 'entityId', 'outcome', 'metrics', 'context'],
        properties: {
          type: {
            type: 'string',
            enum: ['campaign_result', 'inquiry_outcome', 'response_effectiveness', 'ai_accuracy'],
          },
          entityType: { type: 'string' },
          entityId: { type: 'string' },
          outcome: { type: 'string', enum: ['positive', 'negative', 'neutral'] },
          metrics: { type: 'object' },
          context: { type: 'object' },
        },
      },
    },
    handler: (req, reply) => analyticsController.recordFeedback(req, reply),
  })

  fastify.get('/feedback/analysis', {
    schema: {
      description: 'Analyze feedback patterns',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        properties: {
          type: { type: 'string' },
          daysBack: { type: 'integer', minimum: 1, maximum: 365 },
        },
      },
    },
    handler: (req, reply) => analyticsController.analyzeFeedback(req, reply),
  })

  fastify.get('/optimization/suggestions', {
    schema: {
      description: 'Get optimization suggestions based on feedback',
      tags: ['Marketing Hub - Analytics'],
    },
    handler: (req, reply) => analyticsController.getOptimizationSuggestions(req, reply),
  })

  // ==========================================
  // Reports
  // ==========================================

  fastify.post('/reports/generate', {
    schema: {
      description: 'Generate a report from template',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
        },
      },
      body: {
        type: 'object',
        required: ['templateId'],
        properties: {
          templateId: { type: 'string' },
          customSections: { type: 'array', items: { type: 'string' } },
          branchFilter: { type: 'string' },
        },
      },
    },
    handler: (req, reply) => analyticsController.generateReport(req, reply),
  })

  fastify.get('/reports', {
    schema: {
      description: 'Get historical reports',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        properties: {
          templateId: { type: 'string' },
          limit: { type: 'integer', minimum: 1, maximum: 100 },
        },
      },
    },
    handler: (req, reply) => analyticsController.getReports(req, reply),
  })

  fastify.get('/reports/:reportId', {
    schema: {
      description: 'Get a specific report',
      tags: ['Marketing Hub - Analytics'],
      params: {
        type: 'object',
        required: ['reportId'],
        properties: {
          reportId: { type: 'string' },
        },
      },
    },
    handler: (req, reply) => analyticsController.getReport(req, reply),
  })

  fastify.get('/reports/templates', {
    schema: {
      description: 'Get available report templates',
      tags: ['Marketing Hub - Analytics'],
    },
    handler: (req, reply) => analyticsController.getReportTemplates(req, reply),
  })

  fastify.get('/reports/templates/schedulable', {
    schema: {
      description: 'Get schedulable report templates',
      tags: ['Marketing Hub - Analytics'],
    },
    handler: (req, reply) => analyticsController.getSchedulableTemplates(req, reply),
  })

  // ==========================================
  // Report Schedules
  // ==========================================

  fastify.post('/schedules', {
    schema: {
      description: 'Create a report schedule',
      tags: ['Marketing Hub - Analytics'],
      body: {
        type: 'object',
        required: ['templateId', 'frequency', 'hour', 'timezone', 'recipients'],
        properties: {
          templateId: { type: 'string' },
          frequency: { type: 'string', enum: ['daily', 'weekly', 'monthly'] },
          dayOfWeek: { type: 'integer', minimum: 0, maximum: 6 },
          dayOfMonth: { type: 'integer', minimum: 1, maximum: 31 },
          hour: { type: 'integer', minimum: 0, maximum: 23 },
          timezone: { type: 'string' },
          recipients: { type: 'array', items: { type: 'string', format: 'email' } },
        },
      },
    },
    handler: (req, reply) => analyticsController.createSchedule(req, reply),
  })

  fastify.patch('/schedules/:scheduleId', {
    schema: {
      description: 'Update a report schedule',
      tags: ['Marketing Hub - Analytics'],
      params: {
        type: 'object',
        required: ['scheduleId'],
        properties: {
          scheduleId: { type: 'string' },
        },
      },
      body: {
        type: 'object',
        properties: {
          templateId: { type: 'string' },
          frequency: { type: 'string', enum: ['daily', 'weekly', 'monthly'] },
          dayOfWeek: { type: 'integer', minimum: 0, maximum: 6 },
          dayOfMonth: { type: 'integer', minimum: 1, maximum: 31 },
          hour: { type: 'integer', minimum: 0, maximum: 23 },
          timezone: { type: 'string' },
          recipients: { type: 'array', items: { type: 'string', format: 'email' } },
          isActive: { type: 'boolean' },
        },
      },
    },
    handler: (req, reply) => analyticsController.updateSchedule(req, reply),
  })

  fastify.delete('/schedules/:scheduleId', {
    schema: {
      description: 'Delete a report schedule',
      tags: ['Marketing Hub - Analytics'],
      params: {
        type: 'object',
        required: ['scheduleId'],
        properties: {
          scheduleId: { type: 'string' },
        },
      },
    },
    handler: (req, reply) => analyticsController.deleteSchedule(req, reply),
  })

  fastify.get('/schedules', {
    schema: {
      description: 'Get all report schedules',
      tags: ['Marketing Hub - Analytics'],
    },
    handler: (req, reply) => analyticsController.getSchedules(req, reply),
  })

  fastify.get('/schedules/:scheduleId', {
    schema: {
      description: 'Get a specific report schedule',
      tags: ['Marketing Hub - Analytics'],
      params: {
        type: 'object',
        required: ['scheduleId'],
        properties: {
          scheduleId: { type: 'string' },
        },
      },
    },
    handler: (req, reply) => analyticsController.getSchedule(req, reply),
  })

  // ==========================================
  // Dimension Query
  // ==========================================

  fastify.get('/by-dimension', {
    schema: {
      description: 'Get metrics by dimension',
      tags: ['Marketing Hub - Analytics'],
      querystring: {
        type: 'object',
        required: ['start', 'end', 'dimension'],
        properties: {
          start: { type: 'string', format: 'date-time' },
          end: { type: 'string', format: 'date-time' },
          dimension: {
            type: 'string',
            enum: [
              'branch',
              'campaign',
              'source',
              'channel',
              'intent',
              'urgency',
              'sales_rep',
              'vehicle_make',
              'offer_type',
            ],
          },
        },
      },
    },
    handler: (req, reply) => analyticsController.getMetricsByDimension(req, reply),
  })
}

export default analyticsRoutes
