import { cn } from '@/utils/cn'

interface ConversationTagsProps {
  tags: Array<{ id: string; name: string; color: string }>
  maxVisible?: number
  className?: string
}

export function ConversationTags({ tags, maxVisible = 3, className }: ConversationTagsProps) {
  if (!tags.length) return null

  const visibleTags = tags.slice(0, maxVisible)
  const remainingCount = tags.length - maxVisible

  return (
    <div className={cn('flex items-center gap-0.5', className)}>
      {visibleTags.map((tag) => (
        <div key={tag.id} className="h-2 w-2 rounded-full" style={{ backgroundColor: tag.color }} title={tag.name} />
      ))}
      {remainingCount > 0 && <span className="text-[10px] text-muted-foreground ml-0.5">+{remainingCount}</span>}
    </div>
  )
}
