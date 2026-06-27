/**
 * Hook for responsive breakpoint detection.
 *
 * Detects whether the viewport is below a specified breakpoint,
 * useful for conditional rendering of mobile vs desktop layouts.
 *
 * @module hooks/useIsMobile
 */

import { useState, useEffect } from 'react'

/**
 * Detect if viewport width is below a breakpoint.
 *
 * @param breakpoint - Width threshold in pixels (default: 1024 for lg breakpoint)
 * @returns True if viewport is narrower than breakpoint
 *
 * @example
 * function MyComponent() {
 *   const isMobile = useIsMobile() // Uses default 1024px
 *   const isTablet = useIsMobile(768) // Uses 768px breakpoint
 *
 *   return isMobile ? <MobileLayout /> : <DesktopLayout />
 * }
 */
export function useIsMobile(breakpoint = 1024): boolean {
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    function checkMobile(): void {
      setIsMobile(window.innerWidth < breakpoint)
    }

    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [breakpoint])

  return isMobile
}

export default useIsMobile
