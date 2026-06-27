/**
 * Header Component
 *
 * Main application header with:
 * - Page title based on current route
 * - Quick create dropdown
 * - Real-time notifications from API
 * - Theme toggle
 * - User profile menu with workspace switching
 */

import { useCallback } from 'react'
import { useLocation, Link, useNavigate } from 'react-router-dom'
import {
  Moon,
  Sun,
  Monitor,
  Bell,
  Plus,
  User as UserIcon,
  Handshake,
  CheckSquare,
  Mail,
  MessageSquare,
  Bot,
  Zap,
  Check,
  Clock,
  LogOut,
  Settings,
  ChevronsUpDown,
  Loader2,
  Eye,
  FileText,
  Calendar,
} from 'lucide-react'
import { cn } from '@/utils/cn'
import { resetQueryCache } from '@/utils/queryCache'
import { getPageTitle } from '@/lib/constants'
import { useSidebarState } from '@/store/sidebar'
import { useTheme } from '@/hooks/useTheme'
import { useAuthStore } from '@/store/auth'
import { useTenantLabels } from '@/hooks/useTenantLabels'
import type { Tenant } from '@/types/api'
import {
  useNotifications,
  useMarkAsRead,
  useMarkAllAsRead,
  formatNotificationTime,
  type Notification,
  type NotificationType,
} from '@/hooks/api/useNotifications'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { BranchSelector } from '@/components/branches/BranchSelector'

export function Header() {
  const { shouldPushContent } = useSidebarState()
  const { theme, setTheme, resetToSystemDefaults, isResetting } = useTheme()
  const { user, tenants, currentTenant, logout, setCurrentTenant } = useAuthStore()
  const location = useLocation()
  const navigate = useNavigate()

  // Notifications from API
  const { data: notificationsData, isLoading: notificationsLoading } = useNotifications()
  const markAsRead = useMarkAsRead()
  const markAllAsRead = useMarkAllAsRead()

  const notifications = notificationsData?.notifications || []
  const unreadCount = notificationsData?.unreadCount || 0

  /**
   * Handle logout - clears cache and navigates to login
   *
   * SECURITY: Must clear React Query cache to prevent data leakage
   * if another user logs in on the same browser session.
   */
  const handleLogout = useCallback(() => {
    resetQueryCache()
    logout()
    navigate('/login')
  }, [logout, navigate])

  /**
   * Handle tenant/workspace switch
   *
   * SECURITY: Must clear React Query cache to prevent cross-tenant data leakage.
   * This ensures cached data from the previous tenant is not visible after switching.
   */
  const handleTenantSwitch = useCallback(
    (tenant: Tenant) => {
      if (currentTenant?.id !== tenant.id) {
        resetQueryCache()
        setCurrentTenant(tenant)
        navigate('/')
      }
    },
    [currentTenant?.id, setCurrentTenant, navigate]
  )

  const getUserInitials = () => {
    if (!user) return 'U'
    const first = user.firstName?.charAt(0) || ''
    const last = user.lastName?.charAt(0) || ''
    return (first + last).toUpperCase() || user.email.charAt(0).toUpperCase()
  }

  const getUserDisplayName = () => {
    if (!user) return 'User'
    if (user.firstName || user.lastName) {
      return `${user.firstName || ''} ${user.lastName || ''}`.trim()
    }
    return user.email
  }

  // Phase R.6 — relabel "Contractors" → "Manpower" in the header for the
  // NSA tenant. getPageTitle is a pure helper that reads from NAVIGATION_ITEMS,
  // so we swap the resolved string here instead of forking the helper.
  const { contractorLabelPlural, isManpowerTenant } = useTenantLabels()
  const basePageTitle = getPageTitle(location.pathname)
  const pageTitle =
    isManpowerTenant && location.pathname.startsWith('/security/contractors')
      ? contractorLabelPlural
      : basePageTitle

  const getNotificationIcon = (type: NotificationType) => {
    switch (type) {
      case 'deal_won':
        return <Handshake className="h-4 w-4 text-green-500" />
      case 'deal_lost':
        return <Handshake className="h-4 w-4 text-red-500" />
      case 'task_assigned':
      case 'task_due':
      case 'task_completed':
        return <CheckSquare className="h-4 w-4 text-orange-500" />
      case 'email_received':
        return <Mail className="h-4 w-4 text-blue-500" />
      case 'sequence_reply':
        return <Zap className="h-4 w-4 text-purple-500" />
      case 'contact_created':
        return <UserIcon className="h-4 w-4 text-green-500" />
      case 'mention':
        return <MessageSquare className="h-4 w-4 text-cyan-500" />
      case 'quote_viewed':
        return <Eye className="h-4 w-4 text-blue-500" />
      case 'quote_accepted':
        return <FileText className="h-4 w-4 text-green-500" />
      case 'quote_rejected':
        return <FileText className="h-4 w-4 text-red-500" />
      case 'meeting_booked':
        return <Calendar className="h-4 w-4 text-purple-500" />
      case 'meeting_cancelled':
        return <Calendar className="h-4 w-4 text-red-500" />
      case 'meeting_rescheduled':
        return <Calendar className="h-4 w-4 text-orange-500" />
      case 'meeting_reminder':
        return <Calendar className="h-4 w-4 text-blue-500" />
      case 'conversation_assigned':
        return <UserIcon className="h-4 w-4 text-blue-500" />
      case 'system':
      default:
        return <Bell className="h-4 w-4" />
    }
  }

  const handleMarkAllAsRead = () => {
    markAllAsRead.mutate()
  }

  const handleNotificationClick = (notification: Notification) => {
    // Mark as read
    if (!notification.isRead) {
      markAsRead.mutate(notification.id)
    }
    // Navigate if there's a link
    if (notification.link) {
      navigate(notification.link)
    }
  }

  return (
    <TooltipProvider>
      <header
        className={cn(
          'fixed top-0 z-30 flex h-14 items-center justify-between border-b border-border/50 bg-background/95 px-6 backdrop-blur supports-[backdrop-filter]:bg-background/60',
          // Header offset matches content - only pushed when sidebar is pinned
          shouldPushContent ? 'left-56' : 'left-14',
          'right-0 transition-all duration-200'
        )}
      >
        <div className="flex items-center gap-4">
          <h1 className="text-lg font-semibold">{pageTitle}</h1>
        </div>

        <div className="flex items-center gap-3">
          {/* Branch Selector */}
          <BranchSelector />
          {/* Quick Add Button */}
          <DropdownMenu>
            <Tooltip delayDuration={0}>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" className="gap-2">
                    <Plus className="h-4 w-4" />
                    <span className="hidden sm:inline">New</span>
                  </Button>
                </DropdownMenuTrigger>
              </TooltipTrigger>
              <TooltipContent>Quick create</TooltipContent>
            </Tooltip>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>Operations</DropdownMenuLabel>
              <DropdownMenuItem asChild>
                <Link to="/contacts/new" className="flex items-center">
                  <UserIcon className="mr-2 h-4 w-4" />
                  New contact
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/deals?action=create" className="flex items-center">
                  <Handshake className="mr-2 h-4 w-4" />
                  New job
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/activities/new?type=task" className="flex items-center">
                  <CheckSquare className="mr-2 h-4 w-4" />
                  New task
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Communication</DropdownMenuLabel>
              <DropdownMenuItem asChild>
                <Link to="/inbox?compose=true" className="flex items-center">
                  <Mail className="mr-2 h-4 w-4" />
                  Compose Email
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/inbox?compose=sms" className="flex items-center">
                  <MessageSquare className="mr-2 h-4 w-4" />
                  Send SMS
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Automation</DropdownMenuLabel>
              <DropdownMenuItem asChild>
                <Link to="/automations?create=true" className="flex items-center">
                  <Zap className="mr-2 h-4 w-4" />
                  New Automation
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/agents?create=true" className="flex items-center">
                  <Bot className="mr-2 h-4 w-4" />
                  New AI Agent
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Notifications */}
          <DropdownMenu>
            <Tooltip delayDuration={0}>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="relative">
                    <Bell className="h-5 w-5" />
                    {unreadCount > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </Button>
                </DropdownMenuTrigger>
              </TooltipTrigger>
              <TooltipContent>Notifications</TooltipContent>
            </Tooltip>
            <DropdownMenuContent align="end" className="w-80">
              <div className="flex items-center justify-between px-3 py-2">
                <DropdownMenuLabel className="p-0">Notifications</DropdownMenuLabel>
                {unreadCount > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-auto p-0 text-xs text-muted-foreground hover:text-foreground"
                    onClick={handleMarkAllAsRead}
                    disabled={markAllAsRead.isPending}
                  >
                    {markAllAsRead.isPending ? (
                      <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                    ) : (
                      <Check className="mr-1 h-3 w-3" />
                    )}
                    Mark all read
                  </Button>
                )}
              </div>
              <DropdownMenuSeparator />
              <ScrollArea className="h-80">
                {notificationsLoading ? (
                  <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                    <Loader2 className="h-8 w-8 animate-spin mb-2" />
                    <p className="text-sm">Loading...</p>
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                    <Bell className="h-8 w-8 mb-2" />
                    <p className="text-sm">No notifications</p>
                    <p className="text-xs mt-1">You're all caught up!</p>
                  </div>
                ) : (
                  notifications.map((notification) => (
                    <div
                      key={notification.id}
                      className={cn(
                        'flex gap-3 px-3 py-3 cursor-pointer hover:bg-muted/50 transition-colors group',
                        !notification.isRead && 'bg-primary/5'
                      )}
                      onClick={() => handleNotificationClick(notification)}
                    >
                      <div className="mt-0.5">{getNotificationIcon(notification.type)}</div>
                      <div className="flex-1 space-y-1 min-w-0">
                        <p className={cn('text-sm', !notification.isRead && 'font-medium')}>{notification.title}</p>
                        {notification.message && (
                          <p className="text-xs text-muted-foreground line-clamp-2">{notification.message}</p>
                        )}
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {formatNotificationTime(notification.createdAt)}
                        </div>
                      </div>
                      {!notification.isRead && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              className="mt-0.5 p-1 rounded hover:bg-muted opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                              onClick={(e) => {
                                e.stopPropagation()
                                markAsRead.mutate(notification.id)
                              }}
                              disabled={markAsRead.isPending}
                            >
                              <Check className="h-3.5 w-3.5 text-muted-foreground" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent side="left">Mark as read</TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  ))
                )}
              </ScrollArea>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Theme Toggle */}
          <DropdownMenu>
            <Tooltip delayDuration={0}>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon">
                    <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                    <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
                    <span className="sr-only">Toggle theme</span>
                  </Button>
                </DropdownMenuTrigger>
              </TooltipTrigger>
              <TooltipContent>Toggle theme</TooltipContent>
            </Tooltip>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setTheme('light')}>
                <Sun className="mr-2 h-4 w-4" />
                Light
                {theme === 'light' && <span className="ml-auto text-xs text-muted-foreground">Active</span>}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTheme('dark')}>
                <Moon className="mr-2 h-4 w-4" />
                Dark
                {theme === 'dark' && <span className="ml-auto text-xs text-muted-foreground">Active</span>}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => resetToSystemDefaults()} disabled={isResetting}>
                <Monitor className="mr-2 h-4 w-4" />
                System
                {theme === 'system' && <span className="ml-auto text-xs text-muted-foreground">Active</span>}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* User Profile */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="gap-2 px-2">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={user?.avatar || ''} alt={getUserDisplayName()} />
                  <AvatarFallback className="bg-primary text-primary-foreground text-sm font-medium">
                    {getUserInitials()}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden sm:inline text-sm">{getUserDisplayName()}</span>
                <ChevronsUpDown className="h-4 w-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium">{getUserDisplayName()}</p>
                  <p className="text-xs text-muted-foreground">{user?.email}</p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {tenants.length > 1 && (
                <>
                  <DropdownMenuLabel className="text-xs text-muted-foreground">Switch Workspace</DropdownMenuLabel>
                  {tenants.map((membership) => (
                    <DropdownMenuItem
                      key={membership.tenantId}
                      onClick={() => handleTenantSwitch(membership.tenant)}
                      className="flex items-center justify-between"
                    >
                      <span>{membership.tenant.name}</span>
                      {currentTenant?.id === membership.tenantId && <Check className="h-4 w-4 text-primary" />}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                </>
              )}
              {currentTenant && (
                <div className="px-2 py-1.5">
                  <p className="text-xs text-muted-foreground">Current Workspace</p>
                  <p className="text-sm font-medium">{currentTenant.name}</p>
                </div>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/settings" className="flex items-center">
                  <Settings className="mr-2 h-4 w-4" />
                  Settings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleLogout} className="text-destructive">
                <LogOut className="mr-2 h-4 w-4" />
                Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
    </TooltipProvider>
  )
}
