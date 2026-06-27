import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { SettingsBreadcrumb } from '@/components/settings'
import { Button } from '@/components/ui/button'
import { getIntegration } from '@/lib/integrations/registry'

interface IntegrationDetailLayoutProps {
  integrationId: string
  children?: ReactNode
  overview?: ReactNode
  connectedSection?: ReactNode
  addSection?: ReactNode
}

/**
 * Template layout for integration detail pages.
 * Provides consistent structure with header, overview, connections list, and add section.
 */
export function IntegrationDetailLayout({
  integrationId,
  children,
  overview,
  connectedSection,
  addSection,
}: IntegrationDetailLayoutProps) {
  const integration = getIntegration(integrationId)

  if (!integration) {
    return (
      <div className="p-6">
        <p className="text-muted-foreground">Integration not found</p>
      </div>
    )
  }

  const Logo = integration.logo

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      {/* Breadcrumb */}
      <SettingsBreadcrumb
        items={[{ label: 'Integrations', href: '/settings/integrations' }, { label: integration.name }]}
      />

      {/* Back Link */}
      <Link
        to="/settings/integrations"
        className="mb-5 inline-flex items-center text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="mr-1 h-3.5 w-3.5" />
        Back to Integrations
      </Link>

      {/* Header */}
      <div className="mb-6 flex items-start gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-md border bg-background">
          <span style={integration.logoColor ? { color: integration.logoColor } : undefined}>
            <Logo className="h-6 w-6" />
          </span>
        </div>
        <div className="flex-1">
          <h1 className="text-xl font-semibold">{integration.name}</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">{integration.description}</p>
          {(integration.websiteUrl || integration.docsUrl) && (
            <div className="mt-2.5 flex gap-2">
              {integration.websiteUrl && (
                <Button variant="outline" size="sm" asChild>
                  <a href={integration.websiteUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                    Website
                  </a>
                </Button>
              )}
              {integration.docsUrl && (
                <Button variant="outline" size="sm" asChild>
                  <a href={integration.docsUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                    Documentation
                  </a>
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Custom content (for flexible layouts) */}
      {children}

      {/* Overview Section */}
      {overview && (
        <section className="mb-6">
          <h2 className="mb-3 text-base font-medium">Overview</h2>
          {overview}
        </section>
      )}

      {/* Connected Accounts Section */}
      {connectedSection && <section className="mb-6">{connectedSection}</section>}

      {/* Add Connection Section */}
      {addSection && (
        <section className="rounded-lg border border-dashed p-5">
          <h2 className="mb-3 text-base font-medium">Add New Connection</h2>
          {addSection}
        </section>
      )}
    </div>
  )
}
