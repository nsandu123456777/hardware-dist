import { useCallback, useRef, useEffect, useState, useMemo } from 'react'
import { NavLink, useLocation, Link, useNavigate } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
// Workspace badge renders a letter monogram (no logo asset for the demo).
import {
  LayoutDashboard,
  Building2,
  CalendarCheck,
  BarChart3,
  Settings,
  Pin,
  PinOff,
  Inbox,
  Bot,
  Zap,
  Package,
  FileText,
  Receipt,
  ArrowUpDown,
  Mail,
  BookOpen,
  Tag,
  MessagesSquare,
  Car,
  ChevronDown,
  HelpCircle,
  LogOut,
  Check,
  ShoppingCart,
  Sparkles,
  Shield,
  Lightbulb,
  MessageSquare,
  PieChart,
  FileBarChart,
  Workflow,
  TrendingUp,
  Briefcase,
  Calendar,
  HardHat,
  BookUser,
  FileSignature,
  UserPlus,
  UsersRound,
  Target,
  Truck,
  Warehouse,
  CalendarClock,
  LifeBuoy,
} from 'lucide-react'
import { AnimatedIcon, type IconAnimationVariant } from '@/components/ui/animated-icon'
import { cn } from '@/utils/cn'
import { useSidebarStore, useSidebarState } from '@/store/sidebar'
import { NAVIGATION_ITEMS, NAV_GROUPS } from '@/lib/constants'
import { useBranchAccess } from '@/hooks/useBranchAccess'
import { useBranch } from '@/hooks/api/useBranches'
import { useAuthStore } from '@/store/auth'
import { useTenantLabels } from '@/hooks/useTenantLabels'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { resetQueryCache } from '@/utils/queryCache'
import { prefetchDashboard } from '@/hooks/api/useDashboard'
import { queryClient } from '@/lib/queryClient'
import { ContactGroupsPopoverContent } from '@/components/contacts'
import { ContactGroupDialog } from '@/components/contacts'
import { InboxOrganizationPopoverContent, FolderTagDialog } from '@/components/inbox/Organization'
import type { ContactGroup } from '@/types/api'
import type { InboxFolder, InboxTag } from '@/hooks/api'

// Hover timing constants (in ms)
const HOVER_EXPAND_DELAY = 150 // Delay before expanding on hover
const HOVER_COLLAPSE_DELAY = 300 // Delay before collapsing on leave (longer to prevent flicker)

// Icon mapping for navigation items with animation variants
// Each icon has a specific animation that matches its semantic meaning
type NavIconConfig = {
  icon: LucideIcon
  animation: IconAnimationVariant
  rotated?: boolean // Rotate icon 90° (e.g., for trade-ins exchange icon)
}

const navigationIcons: Record<string, NavIconConfig> = {
  '/': { icon: LayoutDashboard, animation: 'pulse' }, // Dashboard
  '/security/dashboard': { icon: LayoutDashboard, animation: 'pulse' }, // Security dashboard (Phase 6.5)
  '/inbox': { icon: Inbox, animation: 'wiggle' }, // Inbox
  '/copilot': { icon: Bot, animation: 'nod' }, // AI workspace — Copilot
  // Hardware Distribution — Stage 2/3 lifecycle workspaces (unique icons)
  '/today': { icon: CalendarClock, animation: 'pulse' },
  '/command-centre': { icon: LayoutDashboard, animation: 'pulse' },
  '/accounts': { icon: Building2, animation: 'pulse' },
  '/orders': { icon: ShoppingCart, animation: 'bounce' },
  '/invoicing': { icon: Receipt, animation: 'slide-up' },
  '/procurement': { icon: Truck, animation: 'drive' },
  '/inventory': { icon: Warehouse, animation: 'pulse' },
  '/service': { icon: LifeBuoy, animation: 'pulse' },
  // NSA Security demo items — distinct icons per item (Phase 6.5 fix)
  '/security/quote-requests': { icon: Sparkles, animation: 'zap' }, // AI-parsed quote enquiries
  '/security/calendar': { icon: Calendar, animation: 'pulse' }, // Operations calendar
  '/security/contractors': { icon: HardHat, animation: 'bounce' }, // Contractors roster
  // Recruitment (Phase R.4) — funnel surfaces under the Recruitment nav group.
  // The Inbox entry shares the /inbox route with Overview's Inbox but deep-links
  // to the recruitment workflow filter; mirror the Inbox icon for visual parity.
  '/inbox?inbox=recruitment': { icon: Inbox, animation: 'wiggle' },
  '/recruitment/candidates': { icon: UserPlus, animation: 'bounce' },
  '/recruitment/groups': { icon: UsersRound, animation: 'bounce' },
  '/recruitment/ranges': { icon: Target, animation: 'pulse' },
  '/team': { icon: MessagesSquare, animation: 'bounce' }, // Team chat
  '/contacts': { icon: BookUser, animation: 'nod' }, // Contacts directory (NSA fork uses BookUser; Users now belongs to contractors-adjacent surfaces)
  '/deals': { icon: Briefcase, animation: 'shake' }, // Jobs (deals — NSA fork relabels to Jobs)
  '/billing': { icon: Receipt, animation: 'slide-up' }, // Billing (consolidated)
  '/billing?tab=quotes': { icon: FileSignature, animation: 'slide-up' }, // Quotes sub-route
  '/billing?tab=invoices': { icon: Receipt, animation: 'slide-up' }, // Invoices sub-route
  '/activities': { icon: CalendarCheck, animation: 'bounce' }, // Activities - check bounce
  '/branches': { icon: Building2, animation: 'pulse' }, // Branches - stable pulse
  '/vehicles': { icon: Car, animation: 'drive' }, // Vehicles - driving motion
  '/parts': { icon: Package, animation: 'bounce' }, // Parts - package bounce
  '/counter-sales': { icon: ShoppingCart, animation: 'bounce' }, // Counter sales - cart bounce
  '/trade-ins': { icon: ArrowUpDown, animation: 'bounce', rotated: true }, // Trade-ins - exchange arrows (rotated 90°)
  '/test-drives': { icon: CalendarCheck, animation: 'bounce' }, // Test drives - calendar check bounce
  '/inventory/fi-products': { icon: Package, animation: 'bounce' }, // F&I Products - product catalog (in Inventory)
  '/fi/providers': { icon: Building2, animation: 'pulse' }, // F&I Providers - insurance companies
  '/fi/finance-applications': { icon: FileText, animation: 'flip' }, // Finance Applications - loan tracking
  '/fi/claims-v2': { icon: Shield, animation: 'pulse' }, // Insurance Claims
  '/fi/reports': { icon: BarChart3, animation: 'bars' }, // F&I Reports - analytics
  '/agents': { icon: Bot, animation: 'nod' }, // Agents - bot nod
  '/knowledge': { icon: BookOpen, animation: 'flip' }, // Knowledge - book flip
  '/automations': { icon: Zap, animation: 'zap' }, // Automations - electric zap
  '/sequences': { icon: Mail, animation: 'slide-up' }, // Sequences - mail slide
  '/marketing': { icon: Sparkles, animation: 'zap' }, // Marketing - sparkle animation
  '/marketing/insights': { icon: Lightbulb, animation: 'pulse' }, // Insights - lightbulb pulse
  '/marketing/promotions': { icon: Tag, animation: 'swing' }, // Promotions Hub - tag swing
  '/marketing/inquiries': { icon: MessageSquare, animation: 'bounce' }, // Inquiry Queue - message bounce
  '/marketing/analytics': { icon: PieChart, animation: 'pulse' }, // Marketing Analytics - chart pulse
  '/marketing/reports': { icon: FileBarChart, animation: 'bars' }, // Marketing Reports - bars grow
  '/marketing/workflows': { icon: Workflow, animation: 'pulse' }, // Marketing Workflows - flow animation
  '/marketing/performance': { icon: TrendingUp, animation: 'bars' }, // Marketing Performance - trending up
  '/campaigns': { icon: Mail, animation: 'slide-up' }, // Campaigns - multi-channel marketing
  '/reports': { icon: BarChart3, animation: 'bars' }, // Reports - bars grow
  '/settings': { icon: Settings, animation: 'spin' }, // Settings - gear spin
}

// Default config for unknown paths
const defaultIconConfig: NavIconConfig = {
  icon: LayoutDashboard,
  animation: 'pulse',
}

// NavGroup component - shows label when expanded, subtle divider when collapsed
interface NavGroupSectionProps {
  label: string
  children: React.ReactNode
  isExpanded: boolean
  isFirst?: boolean
}

function NavGroupSection({ label, children, isExpanded, isFirst }: NavGroupSectionProps) {
  return (
    <div>
      {/* Group label - visible when expanded, hidden when collapsed */}
      <div
        className={cn('transition-all duration-150 overflow-hidden', isExpanded ? 'h-6 opacity-100' : 'h-0 opacity-0')}
      >
        <h3 className="px-2.5 pt-1 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/40">
          {label}
        </h3>
      </div>
      {/* Divider - visible when collapsed, hidden when expanded */}
      {!isFirst && (
        <div
          className={cn(
            'transition-all duration-150 overflow-hidden mx-2',
            !isExpanded ? 'h-px opacity-100 my-1 bg-sidebar-border/50' : 'h-0 opacity-0'
          )}
        />
      )}
      <div className="flex flex-col">{children}</div>
    </div>
  )
}

interface NavItemProps {
  item: { name: string; href: string; icon: LucideIcon; animation: IconAnimationVariant; rotated?: boolean }
  isExpanded: boolean
  onHover?: () => void
  allNavHrefs: Set<string>
}

/**
 * Determines if a nav item should be active for the current pathname.
 *
 * Rules:
 * 1. Exact match always wins (pathname === item.href)
 * 2. If pathname is itself a nav item, only exact match counts
 * 3. For detail pages (not in nav), use startsWith BUT only if no more specific nav item matches
 *    Example: On /inventory/fi-products/123, match /inventory/fi-products (not /fi)
 */
function isNavItemActive(pathname: string, itemHref: string, allNavHrefs: Set<string>): boolean {
  // Rule 1: Exact match always wins
  if (pathname === itemHref) return true

  // Rule 2: If pathname is a nav item, only exact match counts (already checked above)
  if (allNavHrefs.has(pathname)) return false

  // Rule 3: For detail pages, check startsWith but ensure no more specific nav item exists
  // Skip root path to avoid matching everything
  if (itemHref === '/') return false

  // Check if pathname starts with this item's href
  if (!pathname.startsWith(itemHref)) return false

  // Ensure the match is at a path boundary (e.g., /inventory/fi-products matches /inventory/fi-products/123 but not /inventory/fi-productsXYZ)
  const nextChar = pathname[itemHref.length]
  if (nextChar && nextChar !== '/') return false

  // Check if there's a more specific nav item that also matches
  // A more specific item has a longer href that the pathname also starts with
  for (const href of allNavHrefs) {
    if (href.length > itemHref.length && pathname.startsWith(href) && href.startsWith(itemHref)) {
      // There's a more specific nav item (e.g., /inventory/fi-products is more specific than /fi)
      // Check path boundary for the more specific match too
      const specificNextChar = pathname[href.length]
      if (!specificNextChar || specificNextChar === '/') {
        return false // Let the more specific item match instead
      }
    }
  }

  return true
}

function NavItem({ item, isExpanded, onHover, allNavHrefs }: NavItemProps) {
  const location = useLocation()
  const pathname = location.pathname

  const isActive = isNavItemActive(pathname, item.href, allNavHrefs)

  const content = (
    <NavLink
      to={item.href}
      onMouseEnter={onHover}
      className={cn(
        'group flex items-center rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all duration-150',
        'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus:outline-none focus-visible:outline-none',
        isActive ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'text-sidebar-foreground/70',
        isExpanded ? 'gap-2.5' : 'justify-center px-2'
      )}
    >
      <AnimatedIcon icon={item.icon} animation={item.animation} className={item.rotated ? 'rotate-90' : undefined} />
      <span
        className={cn(
          'whitespace-nowrap transition-all duration-150',
          isExpanded ? 'opacity-100 w-auto' : 'opacity-0 w-0 overflow-hidden'
        )}
      >
        {item.name}
      </span>
    </NavLink>
  )

  // Show tooltip only when collapsed
  if (!isExpanded) {
    return (
      <Tooltip delayDuration={0}>
        <TooltipTrigger asChild>{content}</TooltipTrigger>
        <TooltipContent side="right" className="flex items-center gap-4">
          {item.name}
        </TooltipContent>
      </Tooltip>
    )
  }

  return content
}

// Timing constants for popover hover
const POPOVER_SHOW_DELAY = 150
const POPOVER_HIDE_DELAY = 300

interface NavItemWithContactGroupsProps {
  item: { name: string; href: string; icon: LucideIcon; animation: IconAnimationVariant }
  isExpanded: boolean
  onCreateGroup: () => void
  onEditGroup: (group: ContactGroup) => void
  onCollapseSidebar: () => void
  allNavHrefs: Set<string>
}

/**
 * Nav item for Contacts that shows a popover with contact groups on hover.
 * Uses Radix Popover with Portal to escape ScrollArea's overflow:hidden.
 */
function NavItemWithContactGroups({
  item,
  isExpanded,
  onCreateGroup,
  onEditGroup,
  onCollapseSidebar,
  allNavHrefs,
}: NavItemWithContactGroupsProps) {
  const location = useLocation()
  const [isOpen, setIsOpen] = useState(false)
  const showTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pathname = location.pathname

  const isActive = isNavItemActive(pathname, item.href, allNavHrefs)

  const clearTimers = useCallback(() => {
    if (showTimerRef.current) {
      clearTimeout(showTimerRef.current)
      showTimerRef.current = null
    }
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current)
      hideTimerRef.current = null
    }
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => clearTimers()
  }, [clearTimers])

  const handleMouseEnter = useCallback(() => {
    clearTimers()
    showTimerRef.current = setTimeout(() => {
      setIsOpen(true)
    }, POPOVER_SHOW_DELAY)
  }, [clearTimers])

  const handleMouseLeave = useCallback(() => {
    clearTimers()
    hideTimerRef.current = setTimeout(() => {
      setIsOpen(false)
    }, POPOVER_HIDE_DELAY)
  }, [clearTimers])

  const handleClose = useCallback(() => {
    clearTimers()
    setIsOpen(false)
    // Collapse sidebar when selecting an option (if not pinned)
    onCollapseSidebar()
  }, [clearTimers, onCollapseSidebar])

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <div onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
        <PopoverTrigger asChild>
          <NavLink
            to={item.href}
            className={cn(
              'group flex items-center rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all duration-150',
              'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus:outline-none focus-visible:outline-none',
              isActive ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'text-sidebar-foreground/70',
              isExpanded ? 'gap-2.5' : 'justify-center px-2'
            )}
          >
            <AnimatedIcon icon={item.icon} animation={item.animation} />
            <span
              className={cn(
                'whitespace-nowrap transition-all duration-150',
                isExpanded ? 'opacity-100 w-auto' : 'opacity-0 w-0 overflow-hidden'
              )}
            >
              {item.name}
            </span>
          </NavLink>
        </PopoverTrigger>
      </div>
      <PopoverContent
        side="right"
        align="start"
        sideOffset={8}
        className="w-56 p-2"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <ContactGroupsPopoverContent onCreateGroup={onCreateGroup} onEditGroup={onEditGroup} onClose={handleClose} />
      </PopoverContent>
    </Popover>
  )
}

interface NavItemWithInboxOrganizationProps {
  item: { name: string; href: string; icon: LucideIcon; animation: IconAnimationVariant }
  isExpanded: boolean
  onCreateFolder: () => void
  onEditFolder: (folder: InboxFolder) => void
  onCreateTag: () => void
  onEditTag: (tag: InboxTag) => void
  onCollapseSidebar: () => void
  allNavHrefs: Set<string>
}

/**
 * Nav item for Inbox that shows a popover with folders/tags on hover.
 * Uses Radix Popover with Portal to escape ScrollArea's overflow:hidden.
 */
function NavItemWithInboxOrganization({
  item,
  isExpanded,
  onCreateFolder,
  onEditFolder,
  onCreateTag,
  onEditTag,
  onCollapseSidebar,
  allNavHrefs,
}: NavItemWithInboxOrganizationProps) {
  const location = useLocation()
  const [isOpen, setIsOpen] = useState(false)
  const showTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pathname = location.pathname

  const isActive = isNavItemActive(pathname, item.href, allNavHrefs)

  const clearTimers = useCallback(() => {
    if (showTimerRef.current) {
      clearTimeout(showTimerRef.current)
      showTimerRef.current = null
    }
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current)
      hideTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => clearTimers()
  }, [clearTimers])

  const handleMouseEnter = useCallback(() => {
    clearTimers()
    showTimerRef.current = setTimeout(() => {
      setIsOpen(true)
    }, POPOVER_SHOW_DELAY)
  }, [clearTimers])

  const handleMouseLeave = useCallback(() => {
    clearTimers()
    hideTimerRef.current = setTimeout(() => {
      setIsOpen(false)
    }, POPOVER_HIDE_DELAY)
  }, [clearTimers])

  const handleClose = useCallback(() => {
    clearTimers()
    setIsOpen(false)
    onCollapseSidebar()
  }, [clearTimers, onCollapseSidebar])

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <div onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
        <PopoverTrigger asChild>
          <NavLink
            to={item.href}
            className={cn(
              'group flex items-center rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all duration-150',
              'hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus:outline-none focus-visible:outline-none',
              isActive ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'text-sidebar-foreground/70',
              isExpanded ? 'gap-2.5' : 'justify-center px-2'
            )}
          >
            <AnimatedIcon icon={item.icon} animation={item.animation} />
            <span
              className={cn(
                'whitespace-nowrap transition-all duration-150',
                isExpanded ? 'opacity-100 w-auto' : 'opacity-0 w-0 overflow-hidden'
              )}
            >
              {item.name}
            </span>
          </NavLink>
        </PopoverTrigger>
      </div>
      <PopoverContent
        side="right"
        align="start"
        sideOffset={8}
        className="w-56 p-2"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <InboxOrganizationPopoverContent
          onCreateFolder={onCreateFolder}
          onEditFolder={onEditFolder}
          onCreateTag={onCreateTag}
          onEditTag={onEditTag}
          onClose={handleClose}
        />
      </PopoverContent>
    </Popover>
  )
}

export function Sidebar() {
  const { isPinned, isExpanded } = useSidebarState()
  const { togglePinned, setHovered } = useSidebarStore()
  const { tenants, currentTenant, logout, setCurrentTenant } = useAuthStore()
  const { isCorporate, isOwner, primaryBranchId, branchIds } = useBranchAccess()

  // For non-corporate users, fetch primary branch to show name
  const shouldShowBranchContext = !isCorporate && !isOwner && primaryBranchId
  const { data: primaryBranch } = useBranch(primaryBranchId || '')

  // Determine what name to show in the sidebar header
  const contextName = shouldShowBranchContext && primaryBranch ? primaryBranch.name : currentTenant?.name || 'Zorah'
  const hasMultipleBranches = branchIds.length > 1
  const navigate = useNavigate()

  // Handle logout - clears cache and navigates to login
  const handleLogout = useCallback(() => {
    resetQueryCache()
    logout()
    navigate('/login')
  }, [logout, navigate])

  // Handle tenant/workspace switch
  const handleTenantSwitch = useCallback(
    (tenant: typeof currentTenant) => {
      if (tenant && currentTenant?.id !== tenant.id) {
        resetQueryCache()
        setCurrentTenant(tenant)
        navigate('/')
      }
    },
    [currentTenant?.id, setCurrentTenant, navigate]
  )

  // Phase R.6 — relabel the Contractors nav entry to "Manpower" on the NSA
  // tenant. Route and data layer stay as-is; only the visible label changes.
  const { contractorLabelPlural, isManpowerTenant } = useTenantLabels()

  // Navigation items (no longer filtering by automotive mode - always automotive)
  const filteredNavigationItems = NAVIGATION_ITEMS

  // Derive navigation from shared config with icons and animations
  const navigation = filteredNavigationItems.map((item) => {
    const config = navigationIcons[item.href] || defaultIconConfig
    // R.6 — swap the visible name for the Contractors entry on tenants that
    // call them "Manpower". Anchored on href so we don't accidentally rename
    // an unrelated item if the constants list ever grows another "Contractors".
    const displayName =
      isManpowerTenant && item.href === '/security/contractors' ? contractorLabelPlural : item.name
    return {
      ...item,
      name: displayName,
      icon: config.icon,
      animation: config.animation,
      rotated: config.rotated,
    }
  })

  // Create a lookup map for navigation items by href
  const navigationByHref = new Map<string, (typeof navigation)[number]>(navigation.map((item) => [item.href, item]))

  // Create a Set of all nav hrefs for active state detection
  // Used to determine if current pathname is a nav item (exact match only)
  // vs a detail page (use startsWith for parent matching)
  const allNavHrefs = useMemo(() => {
    return new Set(navigation.map((item) => item.href))
  }, [navigation])

  // NAV_GROUPS (no longer filtering by automotive mode - always automotive)
  const filteredNavGroups = NAV_GROUPS

  // Contact groups dialog state
  const [groupDialogOpen, setGroupDialogOpen] = useState(false)
  const [editingGroup, setEditingGroup] = useState<ContactGroup | null>(null)

  const handleCreateGroup = useCallback(() => {
    setEditingGroup(null)
    setGroupDialogOpen(true)
  }, [])

  const handleEditGroup = useCallback((group: ContactGroup) => {
    setEditingGroup(group)
    setGroupDialogOpen(true)
  }, [])

  // Inbox organization dialog state
  const [folderTagDialogOpen, setFolderTagDialogOpen] = useState(false)
  const [folderTagDialogType, setFolderTagDialogType] = useState<'folder' | 'tag'>('folder')
  const [folderTagEditItem, setFolderTagEditItem] = useState<InboxFolder | InboxTag | null>(null)

  const handleCreateFolder = useCallback(() => {
    setFolderTagDialogType('folder')
    setFolderTagEditItem(null)
    setFolderTagDialogOpen(true)
  }, [])

  const handleEditFolder = useCallback((folder: InboxFolder) => {
    setFolderTagDialogType('folder')
    setFolderTagEditItem(folder)
    setFolderTagDialogOpen(true)
  }, [])

  const handleCreateTag = useCallback(() => {
    setFolderTagDialogType('tag')
    setFolderTagEditItem(null)
    setFolderTagDialogOpen(true)
  }, [])

  const handleEditTag = useCallback((tag: InboxTag) => {
    setFolderTagDialogType('tag')
    setFolderTagEditItem(tag)
    setFolderTagDialogOpen(true)
  }, [])

  // Refs for debounce timers
  const expandTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const collapseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (expandTimerRef.current) clearTimeout(expandTimerRef.current)
      if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current)
    }
  }, [])

  // Clear both timers helper
  const clearTimers = useCallback(() => {
    if (expandTimerRef.current) {
      clearTimeout(expandTimerRef.current)
      expandTimerRef.current = null
    }
    if (collapseTimerRef.current) {
      clearTimeout(collapseTimerRef.current)
      collapseTimerRef.current = null
    }
  }, [])

  // Handle mouse enter - expand after delay (only when unpinned)
  const handleMouseEnter = useCallback(() => {
    if (isPinned) return // Don't do anything if pinned

    clearTimers()
    expandTimerRef.current = setTimeout(() => {
      setHovered(true)
    }, HOVER_EXPAND_DELAY)
  }, [isPinned, clearTimers, setHovered])

  // Handle mouse leave - collapse after delay (only when unpinned)
  const handleMouseLeave = useCallback(() => {
    if (isPinned) return // Don't do anything if pinned

    clearTimers()
    collapseTimerRef.current = setTimeout(() => {
      setHovered(false)
    }, HOVER_COLLAPSE_DELAY)
  }, [isPinned, clearTimers, setHovered])

  // Prefetch dashboard data on hover for faster navigation
  const handleDashboardHover = useCallback(() => {
    prefetchDashboard(queryClient).catch(() => {
      // Silently ignore prefetch errors
    })
  }, [])

  // Collapse sidebar immediately (used when selecting from popover)
  const handleCollapseSidebar = useCallback(() => {
    if (isPinned) return // Don't collapse if pinned
    clearTimers()
    setHovered(false)
  }, [isPinned, clearTimers, setHovered])

  return (
    <TooltipProvider>
      <aside
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={cn(
          'fixed left-0 top-0 z-40 flex h-screen flex-col border-r border-sidebar-border/50 bg-sidebar',
          'transition-[width] duration-200 ease-out will-change-[width]',
          isExpanded ? 'w-56' : 'w-14',
          // When not pinned but expanded (hover), overlay content with higher z-index and shadow
          !isPinned && isExpanded && 'z-50 shadow-xl'
        )}
        role="navigation"
        aria-label="Main navigation"
      >
        {/* Top Row: Workspace dropdown */}
        <div className={cn('flex h-12 items-center px-3', !isExpanded && 'justify-center px-2')}>
          {/* Workspace dropdown (Logo + Name) */}
          {isExpanded ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-sidebar-accent transition-colors">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-bold uppercase text-primary-foreground">
                    {contextName?.charAt(0) ?? 'H'}
                  </span>
                  <span className="whitespace-nowrap text-xs font-semibold text-sidebar-foreground">{contextName}</span>
                  <ChevronDown className="h-3 w-3 text-sidebar-foreground/60" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                {/* Context section - Branches for automotive staff, Workspaces for others */}
                <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  {shouldShowBranchContext ? (hasMultipleBranches ? 'Branches' : 'Branch') : 'Workspaces'}
                </DropdownMenuLabel>
                {shouldShowBranchContext ? (
                  /* Automotive branch-level user: show their assigned branches */
                  branchIds.length > 0 ? (
                    <DropdownMenuItem className="flex items-center justify-between opacity-70 cursor-default">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-3.5 w-3.5 text-primary" />
                        <span className="text-xs">{contextName}</span>
                      </div>
                      <Check className="h-3.5 w-3.5 text-primary" />
                    </DropdownMenuItem>
                  ) : null
                ) : (
                  /* Corporate/Owner/Non-automotive: show tenant switcher */
                  tenants?.map((membership) => (
                    <DropdownMenuItem
                      key={membership.tenant.id}
                      onClick={() => handleTenantSwitch(membership.tenant)}
                      className="flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2">
                        <div className="flex h-5 w-5 items-center justify-center rounded bg-primary/20">
                          <span className="text-[10px] font-bold text-primary">
                            {membership.tenant.name.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <span className="text-xs">{membership.tenant.name}</span>
                      </div>
                      {currentTenant?.id === membership.tenant.id && <Check className="h-3.5 w-3.5 text-primary" />}
                    </DropdownMenuItem>
                  ))
                )}
                <DropdownMenuSeparator />
                {/* Settings */}
                <DropdownMenuItem asChild>
                  <Link to="/settings" className="flex items-center gap-2">
                    <Settings className="h-3.5 w-3.5" />
                    <span className="text-xs">Settings</span>
                  </Link>
                </DropdownMenuItem>
                {/* Help */}
                <DropdownMenuItem asChild>
                  <a
                    href="https://docs.zorah.io"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2"
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    <span className="text-xs">Help</span>
                  </a>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {/* Log out */}
                <DropdownMenuItem
                  onClick={handleLogout}
                  className="flex items-center gap-2 text-destructive focus:text-destructive"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="text-xs">Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            /* Collapsed: Just logo with tooltip */
            <Tooltip delayDuration={0}>
              <TooltipTrigger asChild>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-xs font-bold uppercase text-primary-foreground">
                  {contextName?.charAt(0) ?? 'H'}
                </span>
              </TooltipTrigger>
              <TooltipContent side="right">{contextName}</TooltipContent>
            </Tooltip>
          )}
        </div>

        <Separator className="bg-sidebar-border/50" />

        {/* Main Navigation - Grouped */}
        <ScrollArea className="flex-1 px-3 py-2">
          <nav className="flex flex-col">
            {filteredNavGroups.map((group, groupIndex) => (
              <NavGroupSection key={group.id} label={group.label} isExpanded={isExpanded} isFirst={groupIndex === 0}>
                {group.items.map((href) => {
                  const item = navigationByHref.get(href)
                  if (!item) return null
                  // Use special component for Contacts to show groups flyout
                  if (item.href === '/contacts') {
                    return (
                      <NavItemWithContactGroups
                        key={item.name}
                        item={item}
                        isExpanded={isExpanded}
                        onCreateGroup={handleCreateGroup}
                        onEditGroup={handleEditGroup}
                        onCollapseSidebar={handleCollapseSidebar}
                        allNavHrefs={allNavHrefs}
                      />
                    )
                  }
                  // Use special component for Inbox to show folders/tags flyout
                  if (item.href === '/inbox') {
                    return (
                      <NavItemWithInboxOrganization
                        key={item.name}
                        item={item}
                        isExpanded={isExpanded}
                        onCreateFolder={handleCreateFolder}
                        onEditFolder={handleEditFolder}
                        onCreateTag={handleCreateTag}
                        onEditTag={handleEditTag}
                        onCollapseSidebar={handleCollapseSidebar}
                        allNavHrefs={allNavHrefs}
                      />
                    )
                  }
                  return (
                    <NavItem
                      key={item.name}
                      item={item}
                      isExpanded={isExpanded}
                      onHover={item.href === '/dashboard' ? handleDashboardHover : undefined}
                      allNavHrefs={allNavHrefs}
                    />
                  )
                })}
              </NavGroupSection>
            ))}
          </nav>
        </ScrollArea>

        {/* Pin/Unpin Toggle */}
        <div className="absolute -right-3 top-16">
          <Tooltip delayDuration={0}>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="h-6 w-6 rounded-full border-sidebar-border bg-sidebar hover:bg-sidebar-accent"
                onClick={togglePinned}
                aria-label={isPinned ? 'Unpin sidebar' : 'Pin sidebar open'}
                aria-pressed={isPinned}
              >
                {isPinned ? (
                  <Pin className="h-3 w-3 text-sidebar-foreground" />
                ) : (
                  <PinOff className="h-3 w-3 text-sidebar-foreground" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">{isPinned ? 'Unpin sidebar' : 'Pin sidebar open'}</TooltipContent>
          </Tooltip>
        </div>
      </aside>

      {/* Contact Group Dialog */}
      <ContactGroupDialog open={groupDialogOpen} onOpenChange={setGroupDialogOpen} group={editingGroup} />

      {/* Inbox Folder/Tag Dialog */}
      <FolderTagDialog
        open={folderTagDialogOpen}
        onOpenChange={setFolderTagDialogOpen}
        type={folderTagDialogType}
        editItem={folderTagEditItem}
      />
    </TooltipProvider>
  )
}
