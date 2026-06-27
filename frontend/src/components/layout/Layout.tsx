import { Suspense, useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { PageLoader } from '@/components/ui/page-loader'
import { PageErrorBoundary } from '@/components/ui/error-boundary'
import { cn } from '@/utils/cn'
import { useSidebarState } from '@/store/sidebar'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { CommandPalette } from './CommandPalette'
import { AIHelpdeskSheet } from '@/components/ai-helpdesk'

/**
 * Main application layout component.
 *
 * Provides a stable shell structure that never changes during navigation.
 * This eliminates "flash" issues caused by conditional wrapper switching.
 *
 * Structure:
 * - Sidebar (collapsible, contains logo + search + navigation + user avatar)
 * - Main content area (scrollable, renders page via Outlet)
 * - Command palette (global)
 *
 * No fixed header - pages control their own title/actions inline.
 * This follows the Great SaaS UI pattern for cleaner, more spacious layouts.
 *
 * Suspense Boundary:
 * The Outlet is wrapped in a Suspense boundary so that when lazy-loaded
 * pages suspend, only the main content area shows the fallback loader.
 * The Sidebar remains visible during all page transitions.
 *
 * Pages control their own internal layout using the PageContainer component.
 * Layout only provides the stable outer shell and scroll management.
 */
export function Layout() {
  const { shouldPushContent } = useSidebarState()
  const location = useLocation()
  const mainRef = useRef<HTMLDivElement>(null)

  // Reset scroll position on route change
  // This ensures consistent behavior when navigating between pages
  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTo(0, 0)
    }
  }, [location.pathname])

  return (
    <div className="h-screen overflow-hidden bg-background">
      <Sidebar />
      <TopBar />
      <main
        ref={mainRef}
        className={cn(
          // Base: full viewport height minus top bar, with sidebar offset
          'h-[calc(100vh-2.5rem)] transition-all duration-200',
          // Top offset for TopBar (h-10 = 2.5rem)
          'mt-10',
          // Overflow: scrollable main area - pages opt out via PageContainer variant="full"
          'overflow-auto',
          // Sidebar offset: only pushed when pinned (w-14 = 3.5rem, w-56 = 14rem)
          // When not pinned, sidebar overlays content on hover
          shouldPushContent ? 'ml-56' : 'ml-14'
        )}
      >
        <PageErrorBoundary>
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </PageErrorBoundary>
      </main>
      <CommandPalette />
      <AIHelpdeskSheet />
    </div>
  )
}
