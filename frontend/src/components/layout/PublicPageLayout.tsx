/**
 * Public Page Layout Component
 *
 * A minimal layout shell for public-facing pages (test drive booking,
 * public quotes, etc.) with optional branding support.
 *
 * @module components/layout/PublicPageLayout
 */

import { cn } from '@/utils/cn'

export interface PublicPageLayoutProps {
  children: React.ReactNode
  /** Company/tenant name for header fallback */
  tenantName?: string
  /** Logo URL for header branding */
  logoUrl?: string | null
  /** Use wider container (for two-column layouts) */
  wide?: boolean
  /** Optional footer content override */
  footerText?: string
}

export function PublicPageLayout({
  children,
  tenantName,
  logoUrl,
  wide = false,
  footerText = 'Powered by Zorah CRM',
}: PublicPageLayoutProps) {
  const containerClass = wide ? 'max-w-5xl' : 'max-w-xl'

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Header */}
      <header className="border-b bg-background">
        <div className={cn('mx-auto px-4 py-4', containerClass)}>
          <div className="flex items-center gap-3">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={tenantName || 'Company logo'}
                className="h-10 w-auto max-w-[140px] object-contain"
              />
            ) : tenantName ? (
              <span className="text-lg font-semibold">{tenantName}</span>
            ) : null}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className={cn('mx-auto px-4 py-8', containerClass)}>
        <div className={cn('rounded-xl border bg-background p-6 shadow-sm', wide ? 'sm:p-8' : 'sm:p-8')}>
          {children}
        </div>
      </main>

      {/* Footer */}
      <footer className="pb-8">
        <p className="text-center text-xs text-muted-foreground">{footerText}</p>
      </footer>
    </div>
  )
}

export default PublicPageLayout
