import { useRef, useState, useEffect, useCallback } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface SegmentTab {
  value: string
  label: string
  /** Show a chevron icon indicating more options */
  hasMore?: boolean
}

interface SegmentTabsProps {
  tabs: SegmentTab[]
  value: string
  onValueChange: (value: string) => void
  className?: string
}

/**
 * SegmentTabs - Stripe-style segment tabs
 *
 * Design:
 * - Rounded rectangles, all same width
 * - Text left aligned within each tab
 * - No container background - sits on page background
 * - Thin gray border on inactive, accent border on active
 * - Gray text inactive, accent text active
 * - Horizontal overflow with right arrow to scroll
 */
export function SegmentTabs({ tabs, value, onValueChange, className }: SegmentTabsProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const [showLeftArrow, setShowLeftArrow] = useState(false)
  const [showRightArrow, setShowRightArrow] = useState(false)

  const checkScroll = useCallback(() => {
    const container = scrollContainerRef.current
    if (!container) return
    const { scrollLeft, scrollWidth, clientWidth } = container
    setShowLeftArrow(scrollLeft > 0)
    setShowRightArrow(scrollLeft + clientWidth < scrollWidth - 1)
  }, [])

  useEffect(() => {
    checkScroll()
    const container = scrollContainerRef.current
    if (container) {
      container.addEventListener('scroll', checkScroll)
      window.addEventListener('resize', checkScroll)
      return () => {
        container.removeEventListener('scroll', checkScroll)
        window.removeEventListener('resize', checkScroll)
      }
    }
  }, [checkScroll, tabs])

  const scrollLeft = () => {
    const container = scrollContainerRef.current
    if (!container) return
    container.scrollBy({ left: -200, behavior: 'smooth' })
  }

  const scrollRight = () => {
    const container = scrollContainerRef.current
    if (!container) return
    container.scrollBy({ left: 200, behavior: 'smooth' })
  }

  return (
    <div className={cn('relative flex items-center', className)}>
      {/* Left scroll arrow */}
      <button
        onClick={scrollLeft}
        aria-label="Scroll left"
        className={cn(
          'flex h-8 shrink-0 items-center justify-center rounded-full border border-gray-300/80 bg-white text-gray-500 transition-all duration-300 hover:bg-gray-100',
          showLeftArrow ? 'w-8 mr-2 opacity-100' : 'w-0 mr-0 opacity-0 pointer-events-none overflow-hidden border-0'
        )}
      >
        <ChevronLeft className="h-4 w-4 shrink-0" />
      </button>

      {/* Scrollable tabs container */}
      <div
        ref={scrollContainerRef}
        role="tablist"
        className="flex items-center gap-1.5 overflow-x-auto scrollbar-none"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {tabs.map((tab) => {
          const isActive = value === tab.value
          return (
            <button
              key={tab.value}
              role="tab"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onValueChange(tab.value)}
              className={cn(
                // Base - rounded rectangle, fixed width, left-aligned text
                'inline-flex items-center whitespace-nowrap',
                'w-40 shrink-0 rounded-md pl-2.5 pr-4 py-2.5 text-sm transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                // Inactive: light gray border, medium gray text (darker than border)
                !isActive && ['border border-gray-300/80', 'text-gray-500 font-normal', 'hover:border-primary/50'],
                // Active: thin accent border, accent text, medium weight
                isActive && ['border border-primary', 'text-primary font-medium']
              )}
            >
              <span className="text-left">{tab.label}</span>
              {tab.hasMore && (
                <span
                  className={cn(
                    'ml-auto flex h-5 w-5 items-center justify-center rounded-full border',
                    isActive ? 'border-primary text-primary' : 'border-border text-muted-foreground'
                  )}
                >
                  <ChevronRight className="h-3 w-3" />
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Right scroll arrow */}
      {showRightArrow && (
        <button
          onClick={scrollRight}
          aria-label="Scroll right"
          className="ml-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gray-300/80 bg-white text-gray-500 transition-colors hover:bg-gray-100"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}
