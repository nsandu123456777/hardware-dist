import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  Building2,
  Handshake,
  CalendarCheck,
  BarChart3,
  Settings,
  Plus,
  Search,
  Inbox,
  Phone,
  Bot,
  Zap,
  Database,
  Mail,
  MessageSquare,
} from 'lucide-react'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'

const pages = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Inbox', href: '/inbox', icon: Inbox },
  { name: 'Contacts', href: '/contacts', icon: Users },
  { name: 'Companies', href: '/companies', icon: Building2 },
  { name: 'Deals', href: '/deals', icon: Handshake },
  { name: 'Activities', href: '/activities', icon: CalendarCheck },
  { name: 'Calls', href: '/calls', icon: Phone },
  { name: 'AI Agents', href: '/agents', icon: Bot },
  { name: 'Automations', href: '/automations', icon: Zap },
  { name: 'Data', href: '/data', icon: Database },
  { name: 'Reports', href: '/reports', icon: BarChart3 },
  { name: 'Settings', href: '/settings', icon: Settings },
]

const quickActions = [
  { name: 'Create Contact', action: 'create-contact', icon: Plus },
  { name: 'Create Company', action: 'create-company', icon: Plus },
  { name: 'Create Deal', action: 'create-deal', icon: Plus },
  { name: 'Create Task', action: 'create-task', icon: Plus },
  { name: 'Compose Email', action: 'compose-email', icon: Mail },
  { name: 'Log Call', action: 'log-call', icon: Phone },
  { name: 'Send SMS', action: 'send-sms', icon: MessageSquare },
  { name: 'Create Automation', action: 'create-automation', icon: Zap },
  { name: 'Create Agent', action: 'create-agent', icon: Bot },
]

export function CommandPalette() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((open) => !open)
      }
    }

    document.addEventListener('keydown', down)
    return () => document.removeEventListener('keydown', down)
  }, [])

  const handleSelect = (value: string) => {
    setOpen(false)

    // Check if it's a navigation
    const page = pages.find((p) => p.href === value)
    if (page) {
      navigate(page.href)
      return
    }

    // Handle quick actions
    switch (value) {
      case 'create-contact':
        navigate('/contacts/new')
        break
      case 'create-company':
        navigate('/companies/new')
        break
      case 'create-deal':
        navigate('/deals/new')
        break
      case 'create-task':
        navigate('/activities/new?type=task')
        break
      case 'compose-email':
        navigate('/inbox?compose=true')
        break
      case 'log-call':
        navigate('/calls?log=true')
        break
      case 'send-sms':
        navigate('/inbox?compose=sms')
        break
      case 'create-automation':
        navigate('/automations?create=true')
        break
      case 'create-agent':
        navigate('/agents?create=true')
        break
    }
  }

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Type a command or search..." />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        <CommandGroup heading="Quick Actions">
          {quickActions.map((action) => (
            <CommandItem key={action.action} value={action.action} onSelect={handleSelect}>
              <action.icon className="mr-2 h-4 w-4" />
              {action.name}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Navigation">
          {pages.map((page) => (
            <CommandItem key={page.href} value={page.href} onSelect={handleSelect}>
              <page.icon className="mr-2 h-4 w-4" />
              {page.name}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Search">
          <CommandItem
            value="search-contacts"
            onSelect={() => {
              setOpen(false)
              navigate('/contacts?search=true')
            }}
          >
            <Search className="mr-2 h-4 w-4" />
            Search Contacts...
          </CommandItem>
          <CommandItem
            value="search-companies"
            onSelect={() => {
              setOpen(false)
              navigate('/companies?search=true')
            }}
          >
            <Search className="mr-2 h-4 w-4" />
            Search Companies...
          </CommandItem>
          <CommandItem
            value="search-deals"
            onSelect={() => {
              setOpen(false)
              navigate('/deals?search=true')
            }}
          >
            <Search className="mr-2 h-4 w-4" />
            Search Deals...
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  )
}
