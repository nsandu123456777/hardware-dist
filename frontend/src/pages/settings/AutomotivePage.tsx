import { SettingsPageWrapper } from '@/components/settings'
import { TradeInSettings } from '@/components/settings/TradeInSettings'

/**
 * Automotive settings page.
 *
 * Configures dealership-specific trade-in workflow settings including:
 * - Photo requirements for appraisals
 * - Required condition ratings
 * - Approval thresholds and manager requirements
 * - SA compliance toggles (roadworthy, NaTIS, finance clearance)
 * - Field locking rules during workflow progression
 */
export default function AutomotivePage() {
  return (
    <SettingsPageWrapper
      title="Automotive"
      description="Configure trade-in workflow and compliance settings"
      breadcrumbs={[{ label: 'Automotive' }]}
      maxWidth="2xl"
    >
      <TradeInSettings />
    </SettingsPageWrapper>
  )
}
