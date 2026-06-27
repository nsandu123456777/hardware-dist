import * as React from 'react'
import * as TabsPrimitive from '@radix-ui/react-tabs'

import { cn } from '@/utils/cn'

const Tabs = TabsPrimitive.Root

const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      'inline-flex h-7 items-center justify-center rounded-lg bg-muted p-0.5 text-muted-foreground',
      className
    )}
    {...props}
  />
))
TabsList.displayName = TabsPrimitive.List.displayName

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      'inline-flex items-center justify-center whitespace-nowrap rounded-md px-2.5 py-0.5 text-xs font-medium',
      // Smooth transitions for color and background
      'transition-all duration-200 ease-out',
      'focus:outline-none focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
      'data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow',
      className
    )}
    {...props}
  />
))
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn('mt-2 focus:outline-none focus-visible:outline-none', className)}
    {...props}
  />
))
TabsContent.displayName = TabsPrimitive.Content.displayName

/**
 * AnimatedTabs - Tabs with a sliding indicator
 *
 * Uses a shared layout animation for a smooth sliding effect
 * when switching between tabs.
 */
interface AnimatedTabsProps {
  tabs: { value: string; label: string }[]
  value: string
  onValueChange: (value: string) => void
  className?: string
}

function AnimatedTabs({ tabs, value, onValueChange, className }: AnimatedTabsProps): JSX.Element {
  const [indicatorStyle, setIndicatorStyle] = React.useState({ left: 0, width: 0 })
  const tabsRef = React.useRef<Map<string, HTMLButtonElement>>(new Map())

  React.useEffect(() => {
    const activeTab = tabsRef.current.get(value)
    if (activeTab) {
      const parent = activeTab.parentElement
      if (parent) {
        const parentRect = parent.getBoundingClientRect()
        const tabRect = activeTab.getBoundingClientRect()
        setIndicatorStyle({
          left: tabRect.left - parentRect.left,
          width: tabRect.width,
        })
      }
    }
  }, [value])

  return (
    <div className={cn('relative inline-flex h-7 items-center rounded-lg bg-muted p-0.5', className)}>
      {/* Sliding indicator */}
      <div
        className="absolute h-[calc(100%-4px)] rounded-md bg-background shadow transition-all duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
        style={{
          left: indicatorStyle.left,
          width: indicatorStyle.width,
        }}
      />
      {/* Tab buttons */}
      {tabs.map((tab) => (
        <button
          key={tab.value}
          ref={(el) => {
            if (el) {
              tabsRef.current.set(tab.value, el)
            }
          }}
          onClick={() => onValueChange(tab.value)}
          className={cn(
            'relative z-10 inline-flex items-center justify-center whitespace-nowrap rounded-md px-2.5 py-0.5 text-xs font-medium',
            'transition-colors duration-200',
            'focus:outline-none focus-visible:outline-none',
            value === tab.value ? 'text-foreground' : 'text-muted-foreground hover:text-foreground/80'
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}
AnimatedTabs.displayName = 'AnimatedTabs'

/**
 * UnderlineTabs - Tabs with an underline indicator
 *
 * Clean horizontal tabs with an animated underline on the active tab.
 * Similar to Stripe's tab navigation style.
 */
interface UnderlineTabsProps {
  tabs: { value: string; label: string }[]
  value: string
  onValueChange: (value: string) => void
  className?: string
}

function UnderlineTabs({ tabs, value, onValueChange, className }: UnderlineTabsProps): JSX.Element {
  const [indicatorStyle, setIndicatorStyle] = React.useState({ left: 0, width: 0 })
  const tabsRef = React.useRef<Map<string, HTMLButtonElement>>(new Map())

  React.useEffect(() => {
    const activeTab = tabsRef.current.get(value)
    if (activeTab) {
      const parent = activeTab.parentElement
      if (parent) {
        const parentRect = parent.getBoundingClientRect()
        const tabRect = activeTab.getBoundingClientRect()
        setIndicatorStyle({
          left: tabRect.left - parentRect.left,
          width: tabRect.width,
        })
      }
    }
  }, [value])

  return (
    <div className={cn('relative inline-flex items-center border-b border-border', className)}>
      {/* Tab buttons */}
      {tabs.map((tab) => (
        <button
          key={tab.value}
          ref={(el) => {
            if (el) {
              tabsRef.current.set(tab.value, el)
            }
          }}
          onClick={() => onValueChange(tab.value)}
          className={cn(
            'relative px-4 pb-2.5 text-sm font-medium',
            'transition-colors duration-200',
            'focus:outline-none focus-visible:outline-none',
            value === tab.value ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {tab.label}
        </button>
      ))}
      {/* Sliding underline indicator */}
      <div
        className="absolute bottom-0 h-0.5 bg-primary transition-all duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
        style={{
          left: indicatorStyle.left,
          width: indicatorStyle.width,
        }}
      />
    </div>
  )
}
UnderlineTabs.displayName = 'UnderlineTabs'

export { Tabs, TabsList, TabsTrigger, TabsContent, AnimatedTabs, UnderlineTabs }
