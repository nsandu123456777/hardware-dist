import type { LucideIcon } from 'lucide-react'
import { Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/utils/cn'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description: string
  action?: {
    label: string
    onClick: () => void
    disabled?: boolean
    variant?: 'default' | 'outline' | 'secondary'
  }
  secondaryAction?: {
    label: string
    onClick: () => void
  }
  comingSoon?: boolean
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const sizeConfig = {
  sm: {
    container: 'py-6',
    iconWrapper: 'p-2',
    icon: 'w-5 h-5',
    title: 'text-sm',
    description: 'text-xs max-w-xs',
    gap: 'mb-2',
  },
  md: {
    container: 'py-10',
    iconWrapper: 'p-3',
    icon: 'w-6 h-6',
    title: 'text-base',
    description: 'text-sm max-w-sm',
    gap: 'mb-3',
  },
  lg: {
    container: 'py-16',
    iconWrapper: 'p-4',
    icon: 'w-8 h-8',
    title: 'text-lg',
    description: 'text-sm max-w-md',
    gap: 'mb-4',
  },
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  secondaryAction,
  comingSoon,
  size = 'md',
  className,
}: EmptyStateProps) {
  const config = sizeConfig[size]

  return (
    <div className={cn('flex flex-col items-center justify-center text-center', config.container, className)}>
      <div className={cn('rounded-full bg-muted', config.iconWrapper, config.gap)}>
        <Icon className={cn(config.icon, 'text-muted-foreground')} />
      </div>
      <h3 className={cn('font-semibold', config.title, config.gap)}>{title}</h3>
      <p className={cn('text-muted-foreground', config.description, (action || comingSoon) && config.gap)}>
        {description}
      </p>
      {comingSoon && (
        <Badge
          variant="outline"
          className="bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800 mt-2"
        >
          <Clock className="w-3 h-3 mr-1" />
          Coming Soon
        </Badge>
      )}
      {action && !comingSoon && (
        <div className="flex items-center gap-2 mt-4">
          <Button variant={action.variant || 'default'} onClick={action.onClick} disabled={action.disabled}>
            {action.label}
          </Button>
          {secondaryAction && (
            <Button variant="ghost" onClick={secondaryAction.onClick}>
              {secondaryAction.label}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
