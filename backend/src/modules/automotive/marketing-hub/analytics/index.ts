/**
 * Analytics Module
 * Barrel export for all analytics functionality
 */

// Schema
export * from './analytics.schema.js'

// Aggregators
export * from './aggregators/index.js'

// Engines
export * from './engines/index.js'

// Dashboards
export * from './dashboards/index.js'

// Optimization
export * from './optimization/index.js'

// Reports
export * from './reports/index.js'

// Service, Controller, Routes
export * from './analytics.service.js'
export * from './analytics.controller.js'
export { default as analyticsRoutes } from './analytics.routes.js'
