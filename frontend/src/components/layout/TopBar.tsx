/**
 * TopBar Component
 *
 * Minimal top bar with right-aligned icons (in order):
 * - Notifications (with unread badge)
 * - Search (opens command palette)
 * - AI Assistant (lightning bolt - opens helpdesk sheet)
 * - Help (links to docs)
 * - Settings (links to /settings)
 */

import { Link, useNavigate } from 'react-router-dom'
import { Search, HelpCircle, Bell, Check, Clock, Loader2, Zap as ZapIcon, Settings } from 'lucide-react'
import { cn } from '@/utils/cn'
import { useSidebarState } from '@/store/sidebar'
import { useAIHelpdeskStore } from '@/store/ai-helpdesk'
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
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Handshake,
  CheckSquare,
  Mail,
  Zap,
  User as UserIcon,
  MessageSquare,
  Eye,
  FileText,
  Calendar,
} from 'lucide-react'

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

export function TopBar() {
  const { shouldPushContent } = useSidebarState()
  const openAIHelpdesk = useAIHelpdeskStore((state) => state.open)
  const navigate = useNavigate()

  // Notifications
  const { data: notificationsData, isLoading: notificationsLoading } = useNotifications()
  const markAsRead = useMarkAsRead()
  const markAllAsRead = useMarkAllAsRead()

  const notifications = notificationsData?.notifications || []
  const unreadCount = notificationsData?.unreadCount || 0

  const handleMarkAllAsRead = () => {
    markAllAsRead.mutate()
  }

  const handleNotificationClick = (notification: Notification) => {
    if (!notification.isRead) {
      markAsRead.mutate(notification.id)
    }
    if (notification.link) {
      navigate(notification.link)
    }
  }

  const openSearch = () => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))
  }

  return (
    <TooltipProvider>
      <header
        className={cn(
          'fixed top-0 z-30 flex h-10 items-center justify-end gap-1 px-3',
          'bg-background/80 backdrop-blur-sm',
          'border-b border-border/30',
          shouldPushContent ? 'left-56' : 'left-14',
          'right-0 transition-all duration-200'
        )}
      >
        {/* Notifications */}
        <DropdownMenu>
          <Tooltip delayDuration={0}>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative h-7 w-7 text-muted-foreground hover:text-foreground"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-primary text-[9px] font-medium text-primary-foreground">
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
                  <Loader2 className="mb-2 h-8 w-8 animate-spin" />
                  <p className="text-sm">Loading...</p>
                </div>
              ) : notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                  <Bell className="mb-2 h-8 w-8" />
                  <p className="text-sm">No notifications</p>
                  <p className="mt-1 text-xs">You're all caught up!</p>
                </div>
              ) : (
                notifications.map((notification) => (
                  <div
                    key={notification.id}
                    className={cn(
                      'group flex cursor-pointer gap-3 px-3 py-3 transition-colors hover:bg-muted/50',
                      !notification.isRead && 'bg-primary/5'
                    )}
                    onClick={() => handleNotificationClick(notification)}
                  >
                    <div className="mt-0.5">{getNotificationIcon(notification.type)}</div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className={cn('text-sm', !notification.isRead && 'font-medium')}>{notification.title}</p>
                      {notification.message && (
                        <p className="line-clamp-2 text-xs text-muted-foreground">{notification.message}</p>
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
                            className="mt-0.5 shrink-0 rounded p-1 opacity-0 transition-opacity hover:bg-muted group-hover:opacity-100"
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

        {/* Search */}
        <Tooltip delayDuration={0}>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
              onClick={openSearch}
            >
              <Search className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            Search <kbd className="ml-1.5 text-[10px] opacity-60">⌘K</kbd>
          </TooltipContent>
        </Tooltip>

        {/* AI Assistant */}
        <Tooltip delayDuration={0}>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
              onClick={openAIHelpdesk}
            >
              <ZapIcon className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>AI Assistant</TooltipContent>
        </Tooltip>

        {/* Help */}
        <Tooltip delayDuration={0}>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground" asChild>
              <a href="https://docs.zorah.io" target="_blank" rel="noopener noreferrer">
                <HelpCircle className="h-4 w-4" />
              </a>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Help & Documentation</TooltipContent>
        </Tooltip>

        {/* Settings */}
        <Tooltip delayDuration={0}>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground" asChild>
              <Link to="/settings">
                <Settings className="h-4 w-4" />
              </Link>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Settings</TooltipContent>
        </Tooltip>
      </header>
    </TooltipProvider>
  )
}
