/**
 * tremor.ts - Tremor Dashboard Components Export Module
 *
 * This file serves as the central export point for all Tremor-based
 * visualization components used in the dashboard.
 *
 * Tremor is a React library for building charts and dashboards that:
 * - Provides beautiful, polished UI components out of the box
 * - Integrates seamlessly with Tailwind CSS
 * - Offers built-in animations, tooltips, and responsive behavior
 * - Has a consistent design language across all components
 *
 * When to use Tremor components (Tremor*) vs Recharts (basic charts):
 *
 * Use Tremor when:
 * - Building executive/marketing dashboards where aesthetics matter
 * - You want consistent styling across multiple chart types
 * - You need quick development with sensible defaults
 * - The chart will be displayed alongside other Tremor components
 *
 * Use Recharts when:
 * - You need fine-grained control over chart appearance
 * - Building custom visualizations not supported by Tremor
 * - Performance is critical with very large datasets
 * - You need specific chart types not available in Tremor
 *
 * @example
 * // Import custom wrappers
 * import { TremorMetricCard, TremorAreaChart } from '@/components/dashboard/tremor'
 *
 * // Or import Tremor primitives directly
 * import { Card, Title, Flex } from '@/components/dashboard/tremor'
 */

// Export custom Tremor wrapper components
// These provide pre-configured, themed versions of Tremor visualizations
export { TremorMetricCard } from './TremorMetricCard'
export { TremorAreaChart } from './TremorAreaChart'
export { TremorDonutChart } from './TremorDonutChart'
export { TremorBarList } from './TremorBarList'
export { TremorProgressBar } from './TremorProgressBar'

/**
 * Re-export commonly used Tremor primitives for convenience
 *
 * This allows importing both custom components and Tremor primitives
 * from the same location, reducing import statements in consuming files.
 *
 * Layout components:
 * - Card: Container component for dashboard sections
 * - Flex: Flexbox layout helper
 * - Grid, Col: CSS grid layout helpers
 * - Divider: Visual separator
 *
 * Text components:
 * - Title: Section headings
 * - Text: Body text with muted options
 * - Metric: Large KPI values
 *
 * Feedback components:
 * - Badge: Status labels
 * - BadgeDelta: Trend indicators (up/down/unchanged)
 *
 * Navigation components:
 * - Tab, TabGroup, TabList, TabPanel, TabPanels: Tabbed interfaces
 *
 * Types:
 * - Color: Tremor color palette type
 * - DeltaType: Types for BadgeDelta (increase, decrease, unchanged, etc.)
 */
// Re-export commonly used Tremor primitives for convenience
export {
  Card,
  Metric,
  Text,
  Title,
  Flex,
  Grid,
  Col,
  Badge,
  BadgeDelta,
  Divider,
  Tab,
  TabGroup,
  TabList,
  TabPanel,
  TabPanels,
  type Color,
  type DeltaType,
} from '@tremor/react'
