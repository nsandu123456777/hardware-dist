import { cn } from '@/utils/cn'

/**
 * Page container variants for different layout needs.
 *
 * - `default`: Full-width page with consistent padding (Stripe-like density)
 * - `full`: Full-height page that fills available space (for apps like Inbox)
 * - `narrow`: Centered container for focused content (forms, wizards)
 * - `wide`: Alias for default (kept for backwards compatibility)
 */
export type PageContainerVariant = 'default' | 'full' | 'narrow' | 'wide'

export interface PageContainerProps {
  /** Page content */
  children: React.ReactNode
  /** Layout variant - controls container width and spacing */
  variant?: PageContainerVariant
  /** Additional CSS classes */
  className?: string
}

/**
 * Production-grade page container component.
 *
 * Provides consistent page structure across the application with
 * Stripe-like information density (tight margins, full-width content).
 *
 * @example
 * // Standard page - full width with tight padding
 * <PageContainer>
 *   <PageTitle title="Contacts" />
 *   <ContactsList />
 * </PageContainer>
 *
 * @example
 * // Full-height page (inbox, data table)
 * <PageContainer variant="full">
 *   <InboxContent />
 * </PageContainer>
 *
 * @example
 * // Narrow centered page (wizard, focused form)
 * <PageContainer variant="narrow">
 *   <SetupWizard />
 * </PageContainer>
 */
export function PageContainer({ children, variant = 'default', className }: PageContainerProps) {
  const variantStyles: Record<PageContainerVariant, string> = {
    // Standard: full-width with tight Stripe-like padding
    default: 'px-4 py-4 sm:px-6',
    // Full height: fills available space, no padding (page controls its own)
    full: 'h-full',
    // Narrow: centered container for focused content (forms, wizards)
    narrow: 'max-w-4xl mx-auto px-4 py-4 sm:px-6',
    // Wide: same as default (alias for backwards compatibility)
    wide: 'px-4 py-4 sm:px-6',
  }

  return <div className={cn(variantStyles[variant], className)}>{children}</div>
}
