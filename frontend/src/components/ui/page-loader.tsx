/**
 * Minimal page loader for lazy-loaded routes.
 *
 * Shows nothing visible - just maintains the background color
 * to prevent white flash. Pages appear when ready without
 * intrusive loading spinners.
 *
 * For actual loading states (data fetching), individual pages
 * should handle their own skeleton/loading UI.
 */
export function PageLoader() {
  return <div className="h-full w-full bg-background" />
}
