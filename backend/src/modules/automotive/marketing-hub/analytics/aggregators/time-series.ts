/**
 * Time Series Helpers
 * Utilities for time-series data manipulation
 */

import type { Granularity, DateRange } from '../analytics.schema.js'

export interface TimeSeriesPoint {
  timestamp: Date
  label: string
  value: number
}

export interface TimeSeriesData {
  points: TimeSeriesPoint[]
  total: number
  average: number
  min: number
  max: number
  trend: 'up' | 'down' | 'stable'
  trendPercentage: number
}

/**
 * Generate time buckets for a date range
 */
export function generateTimeBuckets(dateRange: DateRange, granularity: Granularity): Date[] {
  const start = new Date(dateRange.start)
  const end = new Date(dateRange.end)
  const buckets: Date[] = []

  const current = new Date(start)

  while (current <= end) {
    buckets.push(new Date(current))

    switch (granularity) {
      case 'hour':
        current.setHours(current.getHours() + 1)
        break
      case 'day':
        current.setDate(current.getDate() + 1)
        break
      case 'week':
        current.setDate(current.getDate() + 7)
        break
      case 'month':
        current.setMonth(current.getMonth() + 1)
        break
      case 'quarter':
        current.setMonth(current.getMonth() + 3)
        break
      case 'year':
        current.setFullYear(current.getFullYear() + 1)
        break
    }
  }

  return buckets
}

/**
 * Format date label based on granularity
 */
export function formatDateLabel(date: Date, granularity: Granularity): string {
  const options: Intl.DateTimeFormatOptions = {}

  switch (granularity) {
    case 'hour':
      options.month = 'short'
      options.day = 'numeric'
      options.hour = 'numeric'
      break
    case 'day':
      options.month = 'short'
      options.day = 'numeric'
      break
    case 'week':
      options.month = 'short'
      options.day = 'numeric'
      break
    case 'month':
      options.year = 'numeric'
      options.month = 'short'
      break
    case 'quarter':
      return `Q${Math.floor(date.getMonth() / 3) + 1} ${date.getFullYear()}`
    case 'year':
      options.year = 'numeric'
      break
  }

  return date.toLocaleDateString('en-ZA', options)
}

/**
 * Fill missing time buckets with zero values
 */
export function fillMissingBuckets(
  data: Map<string, number>,
  buckets: Date[],
  granularity: Granularity
): TimeSeriesPoint[] {
  return buckets.map((bucket) => {
    const key = truncateToGranularity(bucket, granularity).toISOString()
    return {
      timestamp: bucket,
      label: formatDateLabel(bucket, granularity),
      value: data.get(key) || 0,
    }
  })
}

/**
 * Truncate date to granularity boundary
 */
export function truncateToGranularity(date: Date, granularity: Granularity): Date {
  const result = new Date(date)

  switch (granularity) {
    case 'hour':
      result.setMinutes(0, 0, 0)
      break
    case 'day':
      result.setHours(0, 0, 0, 0)
      break
    case 'week': {
      const dayOfWeek = result.getDay()
      result.setDate(result.getDate() - dayOfWeek)
      result.setHours(0, 0, 0, 0)
      break
    }
    case 'month':
      result.setDate(1)
      result.setHours(0, 0, 0, 0)
      break
    case 'quarter':
      result.setMonth(Math.floor(result.getMonth() / 3) * 3)
      result.setDate(1)
      result.setHours(0, 0, 0, 0)
      break
    case 'year':
      result.setMonth(0, 1)
      result.setHours(0, 0, 0, 0)
      break
  }

  return result
}

/**
 * Calculate time series statistics
 */
export function calculateTimeSeriesStats(points: TimeSeriesPoint[]): Omit<TimeSeriesData, 'points'> {
  if (points.length === 0) {
    return {
      total: 0,
      average: 0,
      min: 0,
      max: 0,
      trend: 'stable',
      trendPercentage: 0,
    }
  }

  const values = points.map((p) => p.value)
  const total = values.reduce((a, b) => a + b, 0)
  const average = total / values.length
  const min = Math.min(...values)
  const max = Math.max(...values)

  // Calculate trend (comparing first half to second half)
  const midpoint = Math.floor(values.length / 2)
  const firstHalf = values.slice(0, midpoint)
  const secondHalf = values.slice(midpoint)

  const firstAvg = firstHalf.length > 0 ? firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length : 0
  const secondAvg = secondHalf.length > 0 ? secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length : 0

  let trend: 'up' | 'down' | 'stable'
  let trendPercentage = 0

  if (firstAvg === 0) {
    trend = secondAvg > 0 ? 'up' : 'stable'
    trendPercentage = secondAvg > 0 ? 100 : 0
  } else {
    trendPercentage = ((secondAvg - firstAvg) / firstAvg) * 100

    if (trendPercentage > 5) {
      trend = 'up'
    } else if (trendPercentage < -5) {
      trend = 'down'
    } else {
      trend = 'stable'
    }
  }

  return {
    total,
    average,
    min,
    max,
    trend,
    trendPercentage,
  }
}

/**
 * Calculate period-over-period comparison
 */
export function calculateComparison(
  current: number,
  previous: number
): { change: number; changePercentage: number; direction: 'up' | 'down' | 'stable' } {
  const change = current - previous
  const changePercentage = previous === 0 ? (current > 0 ? 100 : 0) : (change / previous) * 100

  let direction: 'up' | 'down' | 'stable'
  if (changePercentage > 1) {
    direction = 'up'
  } else if (changePercentage < -1) {
    direction = 'down'
  } else {
    direction = 'stable'
  }

  return { change, changePercentage, direction }
}

/**
 * Get previous period date range
 */
export function getPreviousPeriod(dateRange: DateRange): DateRange {
  const start = new Date(dateRange.start)
  const end = new Date(dateRange.end)
  const duration = end.getTime() - start.getTime()

  return {
    start: new Date(start.getTime() - duration),
    end: new Date(start.getTime() - 1),
  }
}

/**
 * SQL date truncation expression by granularity
 */
export function getDateTruncSql(granularity: Granularity, column: string): string {
  switch (granularity) {
    case 'hour':
      return `DATE_TRUNC('hour', ${column})`
    case 'day':
      return `DATE_TRUNC('day', ${column})`
    case 'week':
      return `DATE_TRUNC('week', ${column})`
    case 'month':
      return `DATE_TRUNC('month', ${column})`
    case 'quarter':
      return `DATE_TRUNC('quarter', ${column})`
    case 'year':
      return `DATE_TRUNC('year', ${column})`
    default:
      return `DATE_TRUNC('day', ${column})`
  }
}
