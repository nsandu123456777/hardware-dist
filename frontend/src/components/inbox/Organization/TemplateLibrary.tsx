import {
  Plus,
  Inbox,
  UserCheck,
  Clock,
  AlertCircle,
  Users,
  Tag,
  Flame,
  AlertTriangle,
  Calendar,
  Banknote,
  Repeat,
  Car,
  Wrench,
  MessageCircle,
  Hash,
  TrendingUp,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { FilterTemplate } from '@/hooks/api/useInboxFolders'
import { useFilterTemplates } from '@/hooks/api/useInboxFolders'

interface TemplateLibraryProps {
  onSelectTemplate: (template: FilterTemplate) => void
  onCreateCustom: () => void
}

export function TemplateLibrary({ onSelectTemplate, onCreateCustom }: TemplateLibraryProps) {
  const { data: templates, isLoading } = useFilterTemplates()

  // Group templates by category
  const inboxTemplates = templates?.filter((t) => t.category === 'inbox') ?? []

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-medium">Create Smart Folder</h3>
        </div>
        <div className="text-center py-8 text-muted-foreground">Loading templates...</div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium">Create Smart Folder</h3>
      </div>

      {/* Template grid */}
      {inboxTemplates.length > 0 ? (
        <div className="grid grid-cols-2 gap-3">
          {inboxTemplates.map((template) => (
            <TemplateCard key={template.id} template={template} onClick={() => onSelectTemplate(template)} />
          ))}
        </div>
      ) : (
        <div className="text-center py-8 text-muted-foreground">No templates available</div>
      )}

      {/* Custom option */}
      <div className="border-t pt-4">
        <Button variant="outline" onClick={onCreateCustom} className="w-full">
          <Plus className="h-4 w-4 mr-2" />
          Create Custom Filter
        </Button>
      </div>
    </div>
  )
}

interface TemplateCardProps {
  template: FilterTemplate
  onClick: () => void
}

function TemplateCard({ template, onClick }: TemplateCardProps) {
  const Icon = getIconComponent(template.icon)
  const needsConfig = (template.requiresConfiguration?.length ?? 0) > 0

  return (
    <button onClick={onClick} className="p-3 border rounded-lg text-left hover:bg-accent transition-colors">
      <div className="flex items-center gap-2 mb-1">
        <Icon className="h-4 w-4 text-muted-foreground" />
        <span className="font-medium text-sm">{template.name}</span>
      </div>
      <p className="text-xs text-muted-foreground">{template.description}</p>
      {needsConfig && <span className="text-xs text-primary mt-1 block">Requires configuration</span>}
    </button>
  )
}

// Icon mapping helper
function getIconComponent(iconName: string) {
  const icons: Record<string, typeof Inbox> = {
    // General icons
    inbox: Inbox,
    'user-check': UserCheck,
    clock: Clock,
    'alert-circle': AlertCircle,
    users: Users,
    tag: Tag,
    'message-circle': MessageCircle,
    hash: Hash,
    'trending-up': TrendingUp,
    // Automotive icons
    flame: Flame,
    'alert-triangle': AlertTriangle,
    calendar: Calendar,
    banknote: Banknote,
    repeat: Repeat,
    car: Car,
    wrench: Wrench,
  }

  return icons[iconName] || Inbox
}
