import { useState } from 'react'
// =============================================================================
// COMPACT STYLING APPLIED - To revert, change these values back:
// - Stat cards: p-3 → p-4, text-xl → text-2xl, p-1.5 h-4 w-4 → p-2 h-5 w-5
// - Grid gaps: gap-3 → gap-4
// - Automation cards: p-3 → p-5, p-2 h-4 w-4 → p-2.5 h-5 w-5
// - Card title: text-sm font-semibold → font-semibold
// - Workflow preview: mt-3 → mt-4
// - Stats row: mt-3 pt-3 gap-4 → mt-4 pt-4 gap-6
// - Empty state: h-8 w-8 p-8 → h-12 w-12 p-12, text-sm → text-lg
// - Dialog: space-y-3 py-3 → space-y-4 py-4
// =============================================================================
import {
  Plus,
  Search,
  Zap,
  MoreHorizontal,
  Play,
  Pause,
  Settings,
  Copy,
  Trash2,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Mail,
  MessageSquare,
  Users,
  Handshake,
  Calendar,
  Bell,
  GitBranch,
  Filter,
  ChevronDown,
} from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { PageTitle } from '@/components/ui/page-title'
import { Input } from '@/components/ui/input'
import { PageContainer } from '@/components/layout'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'

// Mock automations data
const automations = [
  {
    id: 'welcome-email',
    name: 'Welcome Email Sequence',
    description: 'Send welcome emails to new contacts over 7 days',
    status: 'active',
    trigger: 'Contact created',
    triggerIcon: Users,
    actions: ['Send email', 'Wait 2 days', 'Send email', 'Wait 3 days', 'Send email'],
    actionIcon: Mail,
    stats: { runs: 234, success: 228, failed: 6 },
    lastRun: '5 minutes ago',
    createdBy: 'You',
  },
  {
    id: 'deal-follow-up',
    name: 'Deal Stage Follow-up',
    description: 'Notify owner when deal is stuck in stage for 7+ days',
    status: 'active',
    trigger: 'Deal stage unchanged',
    triggerIcon: Handshake,
    actions: ['Check duration', 'Send notification', 'Create task'],
    actionIcon: Bell,
    stats: { runs: 89, success: 89, failed: 0 },
    lastRun: '2 hours ago',
    createdBy: 'You',
  },
  {
    id: 'lead-assignment',
    name: 'Round-Robin Lead Assignment',
    description: 'Automatically assign new leads to sales team members',
    status: 'active',
    trigger: 'Lead created',
    triggerIcon: Users,
    actions: ['Get next assignee', 'Update owner', 'Send notification'],
    actionIcon: Users,
    stats: { runs: 156, success: 154, failed: 2 },
    lastRun: '30 minutes ago',
    createdBy: 'Sarah',
  },
  {
    id: 'meeting-reminder',
    name: 'Meeting Reminder',
    description: 'Send SMS reminder 1 hour before scheduled meetings',
    status: 'active',
    trigger: 'Meeting scheduled',
    triggerIcon: Calendar,
    actions: ['Wait until 1hr before', 'Send SMS'],
    actionIcon: MessageSquare,
    stats: { runs: 67, success: 65, failed: 2 },
    lastRun: '1 day ago',
    createdBy: 'You',
  },
  {
    id: 'win-notification',
    name: 'Deal Won Celebration',
    description: 'Notify team and update metrics when deal is won',
    status: 'active',
    trigger: 'Deal marked won',
    triggerIcon: Handshake,
    actions: ['Send Slack message', 'Update dashboard', 'Create invoice task'],
    actionIcon: Bell,
    stats: { runs: 23, success: 23, failed: 0 },
    lastRun: '3 days ago',
    createdBy: 'You',
  },
  {
    id: 'inactive-contact',
    name: 'Re-engagement Campaign',
    description: 'Email contacts with no activity for 90 days',
    status: 'paused',
    trigger: 'No activity for 90 days',
    triggerIcon: Clock,
    actions: ['Filter contacts', 'Send re-engagement email'],
    actionIcon: Mail,
    stats: { runs: 12, success: 10, failed: 2 },
    lastRun: '1 week ago',
    createdBy: 'Marketing',
  },
  {
    id: 'data-cleanup',
    name: 'Duplicate Detection',
    description: 'Flag potential duplicate contacts for review',
    status: 'draft',
    trigger: 'Daily schedule',
    triggerIcon: Clock,
    actions: ['Scan contacts', 'Flag duplicates', 'Create review task'],
    actionIcon: Filter,
    stats: { runs: 0, success: 0, failed: 0 },
    lastRun: 'Never',
    createdBy: 'You',
  },
]

const automationTemplates = [
  {
    id: 'blank',
    name: 'Blank Workflow',
    description: 'Start from scratch',
    icon: GitBranch,
  },
  {
    id: 'welcome',
    name: 'Welcome Series',
    description: 'Onboard new contacts',
    icon: Mail,
  },
  {
    id: 'lead-nurture',
    name: 'Lead Nurturing',
    description: 'Warm up cold leads',
    icon: Users,
  },
  {
    id: 'deal-alerts',
    name: 'Deal Alerts',
    description: 'Pipeline notifications',
    icon: Handshake,
  },
  {
    id: 'task-automation',
    name: 'Task Automation',
    description: 'Auto-create tasks',
    icon: CheckCircle2,
  },
]

export default function Automations() {
  const [searchQuery, setSearchQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [selectedTemplate, setSelectedTemplate] = useState('blank')
  const [newAutomationName, setNewAutomationName] = useState('')

  const filteredAutomations = automations.filter((automation) => {
    const matchesSearch =
      automation.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      automation.description.toLowerCase().includes(searchQuery.toLowerCase())

    if (filter === 'all') return matchesSearch
    if (filter === 'active') return matchesSearch && automation.status === 'active'
    if (filter === 'paused') return matchesSearch && automation.status === 'paused'
    if (filter === 'draft') return matchesSearch && automation.status === 'draft'
    return matchesSearch
  })

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700 dark:bg-green-900/30 dark:text-green-400">
            <CheckCircle2 className="h-3 w-3" />
            Active
          </span>
        )
      case 'paused':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400">
            <Pause className="h-3 w-3" />
            Paused
          </span>
        )
      case 'draft':
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700 dark:bg-gray-900/30 dark:text-gray-400">
            <AlertCircle className="h-3 w-3" />
            Draft
          </span>
        )
      default:
        return null
    }
  }

  const activeCount = automations.filter((a) => a.status === 'active').length
  const totalRuns = automations.reduce((sum, a) => sum + a.stats.runs, 0)
  const successRate = Math.round((automations.reduce((sum, a) => sum + a.stats.success, 0) / totalRuns) * 100) || 0

  return (
    <PageContainer className="space-y-4">
      <PageTitle
        title="Automations"
        description="Automate repetitive tasks with workflow triggers"
        actions={
          <Button className="gap-2" onClick={() => setIsCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Create Automation
          </Button>
        }
      />

      {/* Stats */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border bg-card p-3">
          <div className="flex items-center gap-2">
            <div className="rounded-full bg-green-100 p-1.5 dark:bg-green-900/30">
              <Zap className="h-4 w-4 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-xl font-bold">{activeCount}</p>
              <p className="text-xs text-muted-foreground">Active Automations</p>
            </div>
          </div>
        </div>
        <div className="rounded-lg border bg-card p-3">
          <div className="flex items-center gap-2">
            <div className="rounded-full bg-blue-100 p-1.5 dark:bg-blue-900/30">
              <Play className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-xl font-bold">{totalRuns}</p>
              <p className="text-xs text-muted-foreground">Total Runs</p>
            </div>
          </div>
        </div>
        <div className="rounded-lg border bg-card p-3">
          <div className="flex items-center gap-2">
            <div className="rounded-full bg-primary/10 p-1.5">
              <CheckCircle2 className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-xl font-bold">{successRate}%</p>
              <p className="text-xs text-muted-foreground">Success Rate</p>
            </div>
          </div>
        </div>
        <div className="rounded-lg border bg-card p-3">
          <div className="flex items-center gap-2">
            <div className="rounded-full bg-purple-100 p-1.5 dark:bg-purple-900/30">
              <Clock className="h-4 w-4 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="text-xl font-bold">156</p>
              <p className="text-xs text-muted-foreground">Hours Saved</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search automations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="gap-2">
              <Filter className="h-4 w-4" />
              {filter === 'all' ? 'All' : filter.charAt(0).toUpperCase() + filter.slice(1)}
              <ChevronDown className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setFilter('all')}>All</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setFilter('active')}>Active</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setFilter('paused')}>Paused</DropdownMenuItem>
            <DropdownMenuItem onClick={() => setFilter('draft')}>Drafts</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Automation List */}
      <div className="space-y-3">
        {filteredAutomations.map((automation) => (
          <div
            key={automation.id}
            className="group rounded-lg border bg-card p-3 transition-all hover:border-primary/50 hover:shadow-md"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <div className="rounded-lg bg-primary/10 p-2">
                  <Zap className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold">{automation.name}</h3>
                    {getStatusBadge(automation.status)}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{automation.description}</p>

                  {/* Workflow Preview */}
                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-xs">
                      <automation.triggerIcon className="h-3 w-3" />
                      {automation.trigger}
                    </div>
                    <ArrowRight className="h-3 w-3 text-muted-foreground" />
                    <div className="flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-xs">
                      <automation.actionIcon className="h-3 w-3" />
                      {automation.actions.length} actions
                    </div>
                  </div>
                </div>
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 opacity-0 transition-opacity group-hover:opacity-100"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {automation.status === 'active' ? (
                    <DropdownMenuItem>
                      <Pause className="mr-2 h-4 w-4" />
                      Pause
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem>
                      <Play className="mr-2 h-4 w-4" />
                      Activate
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem>
                    <Settings className="mr-2 h-4 w-4" />
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <Copy className="mr-2 h-4 w-4" />
                    Duplicate
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive focus:text-destructive">
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {/* Stats Row */}
            {automation.status !== 'draft' && (
              <div className="mt-3 flex items-center justify-between border-t pt-3">
                <div className="flex items-center gap-4 text-xs">
                  <div>
                    <span className="font-medium">{automation.stats.runs}</span>
                    <span className="text-muted-foreground"> runs</span>
                  </div>
                  <div>
                    <span className="font-medium text-green-600">{automation.stats.success}</span>
                    <span className="text-muted-foreground"> success</span>
                  </div>
                  {automation.stats.failed > 0 && (
                    <div>
                      <span className="font-medium text-red-600">{automation.stats.failed}</span>
                      <span className="text-muted-foreground"> failed</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span>Created by {automation.createdBy}</span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {automation.lastRun}
                  </span>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Empty State */}
      {filteredAutomations.length === 0 && (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <Zap className="mx-auto h-8 w-8 text-muted-foreground/50" />
          <h3 className="mt-3 text-sm font-medium">No automations found</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Create your first automation to save time on repetitive tasks
          </p>
          <Button className="mt-3 gap-2" size="sm" onClick={() => setIsCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Create Automation
          </Button>
        </div>
      )}

      {/* Create Automation Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Automation</DialogTitle>
            <DialogDescription>Choose a template or start from scratch</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-3">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Automation Name</label>
              <Input
                placeholder="e.g., Welcome Email Series..."
                value={newAutomationName}
                onChange={(e) => setNewAutomationName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Start from template</label>
              <div className="grid grid-cols-2 gap-2">
                {automationTemplates.map((template) => (
                  <button
                    key={template.id}
                    onClick={() => setSelectedTemplate(template.id)}
                    className={cn(
                      'flex items-center gap-2 rounded-lg border p-2 text-left transition-colors',
                      selectedTemplate === template.id ? 'border-primary bg-primary/5' : 'hover:border-primary/50'
                    )}
                  >
                    <template.icon className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">{template.name}</p>
                      <p className="text-xs text-muted-foreground">{template.description}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setIsCreateOpen(false)}>Create Automation</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  )
}
