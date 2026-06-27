import { useState } from 'react'
import { Search } from 'lucide-react'
import { SettingsPageWrapper } from '@/components/settings'
import { IntegrationGrid } from '@/components/settings/integrations'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { INTEGRATION_CATEGORIES, type IntegrationCategory } from '@/lib/integrations/registry'
import { cn } from '@/utils/cn'

type ViewFilter = 'all' | 'installed' | 'available'

/**
 * Integrations Marketplace page.
 *
 * Displays all integrations in a card grid with:
 * - Search filtering by name/description
 * - Category filter chips (Email, Calendar, Messaging, Social)
 * - View filter tabs (All, Installed, Available)
 */
export default function IntegrationsMarketplace() {
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<IntegrationCategory | 'all'>('all')
  const [viewFilter, setViewFilter] = useState<ViewFilter>('all')

  return (
    <SettingsPageWrapper
      title="Integrations"
      description="Connect your favorite tools and services to Zorah CRM"
      breadcrumbs={[{ label: 'Integrations' }]}
    >
      <div className="space-y-6">
        {/* Search and View Filter */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          {/* Search */}
          <div className="relative max-w-sm flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search integrations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          {/* View Filter */}
          <Tabs value={viewFilter} onValueChange={(v) => setViewFilter(v as ViewFilter)}>
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="installed">Installed</TabsTrigger>
              <TabsTrigger value="available">Available</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Category Filter Chips */}
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setCategoryFilter('all')}
            className={cn(
              'rounded-full border px-2.5 py-0.5 text-xs transition-colors',
              categoryFilter === 'all'
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border hover:border-primary/50'
            )}
          >
            All Categories
          </button>
          {INTEGRATION_CATEGORIES.map((category) => (
            <button
              key={category.id}
              onClick={() => setCategoryFilter(category.id as IntegrationCategory)}
              className={cn(
                'rounded-full border px-2.5 py-0.5 text-xs transition-colors',
                categoryFilter === category.id
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border hover:border-primary/50'
              )}
            >
              {category.label}
            </button>
          ))}
        </div>

        {/* Integration Grid */}
        <IntegrationGrid searchQuery={searchQuery} categoryFilter={categoryFilter} viewFilter={viewFilter} />
      </div>
    </SettingsPageWrapper>
  )
}
