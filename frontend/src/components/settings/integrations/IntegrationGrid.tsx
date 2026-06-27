import { useMemo } from 'react'
import { IntegrationCard } from './IntegrationCard'
import { INTEGRATION_REGISTRY, type IntegrationCategory } from '@/lib/integrations/registry'
import { useIntegrationStatuses } from '@/hooks/api/useIntegrationStatuses'

interface IntegrationGridProps {
  searchQuery?: string
  categoryFilter?: IntegrationCategory | 'all'
  viewFilter?: 'all' | 'installed' | 'available'
}

/**
 * Grid of integration cards with filtering support.
 * Responsive: 2 cols (mobile) → 3 cols (tablet) → 4 cols (desktop)
 */
export function IntegrationGrid({
  searchQuery = '',
  categoryFilter = 'all',
  viewFilter = 'all',
}: IntegrationGridProps) {
  const statuses = useIntegrationStatuses()

  const filteredIntegrations = useMemo(() => {
    let integrations = [...INTEGRATION_REGISTRY]

    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      integrations = integrations.filter(
        (i) => i.name.toLowerCase().includes(query) || i.description.toLowerCase().includes(query)
      )
    }

    // Category filter
    if (categoryFilter !== 'all') {
      integrations = integrations.filter((i) => i.category === categoryFilter)
    }

    // View filter (installed/available)
    if (viewFilter === 'installed') {
      integrations = integrations.filter((i) => {
        const status = statuses.get(i.id)
        return status?.installed
      })
    } else if (viewFilter === 'available') {
      integrations = integrations.filter((i) => {
        const status = statuses.get(i.id)
        return !status?.installed
      })
    }

    return integrations
  }, [searchQuery, categoryFilter, viewFilter, statuses])

  if (filteredIntegrations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12">
        <p className="text-muted-foreground">No integrations found</p>
        {searchQuery && <p className="mt-1 text-sm text-muted-foreground">Try a different search term</p>}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {filteredIntegrations.map((integration) => {
        const status = statuses.get(integration.id)
        return (
          <IntegrationCard
            key={integration.id}
            integration={integration}
            installed={status?.installed}
            connectionCount={status?.connectionCount}
          />
        )
      })}
    </div>
  )
}
