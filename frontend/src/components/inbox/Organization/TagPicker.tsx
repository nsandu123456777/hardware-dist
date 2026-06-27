import { useState } from 'react'
import { Tag, Check, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useInboxTags, useSetConversationTags } from '@/hooks/api/useInboxTags'
import { toast } from 'sonner'
import { cn } from '@/utils/cn'

interface TagPickerProps {
  conversationId: string
  currentTagIds: string[]
  onCreateTag?: () => void
}

export function TagPicker({ conversationId, currentTagIds, onCreateTag }: TagPickerProps) {
  const [open, setOpen] = useState(false)
  const { data: tags = [] } = useInboxTags()
  const setTags = useSetConversationTags()

  const handleToggleTag = async (tagId: string) => {
    const newTagIds = currentTagIds.includes(tagId)
      ? currentTagIds.filter((id) => id !== tagId)
      : [...currentTagIds, tagId]

    try {
      await setTags.mutateAsync({ conversationId, tagIds: newTagIds })
    } catch {
      toast.error('Failed to update tags')
    }
  }

  const handleCreateTag = () => {
    setOpen(false)
    onCreateTag?.()
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="h-7 px-2 gap-1">
          <Tag className="h-3.5 w-3.5" />
          {currentTagIds.length > 0 && <span className="text-xs">{currentTagIds.length}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-48 p-1" align="start">
        <div className="max-h-64 overflow-y-auto">
          {tags.length === 0 ? (
            <div className="px-2 py-4 text-sm text-muted-foreground text-center">No tags created yet</div>
          ) : (
            tags.map((tag) => {
              const isSelected = currentTagIds.includes(tag.id)
              return (
                <button
                  key={tag.id}
                  className={cn(
                    'w-full flex items-center gap-2 px-2 py-1.5 rounded-sm text-sm hover:bg-accent transition-colors',
                    isSelected && 'bg-accent'
                  )}
                  onClick={() => handleToggleTag(tag.id)}
                >
                  <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: tag.color }} />
                  <span className="flex-1 text-left truncate">{tag.name}</span>
                  {isSelected && <Check className="h-3.5 w-3.5" />}
                </button>
              )
            })
          )}
        </div>
        {onCreateTag && (
          <>
            <div className="h-px bg-border my-1" />
            <button
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-sm text-sm hover:bg-accent transition-colors text-muted-foreground"
              onClick={handleCreateTag}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create tag</span>
            </button>
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}
