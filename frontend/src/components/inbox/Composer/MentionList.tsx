/**
 * MentionList Component
 *
 * Autocomplete dropdown for @mentions in private notes.
 * Uses Tiptap's suggestion plugin for positioning.
 */

import { forwardRef, useEffect, useImperativeHandle, useState } from 'react'
import { cn } from '@/utils/cn'

export interface MentionItem {
  id: string
  label: string
  email?: string
}

interface MentionListProps {
  items: MentionItem[]
  command: (item: MentionItem) => void
}

export interface MentionListRef {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean
}

export const MentionList = forwardRef<MentionListRef, MentionListProps>(({ items, command }, ref) => {
  const [selectedIndex, setSelectedIndex] = useState(0)

  useEffect(() => {
    setSelectedIndex(0)
  }, [items])

  const selectItem = (index: number) => {
    const item = items[index]
    if (item) {
      command(item)
    }
  }

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      if (event.key === 'ArrowUp') {
        setSelectedIndex((prev) => (prev + items.length - 1) % items.length)
        return true
      }

      if (event.key === 'ArrowDown') {
        setSelectedIndex((prev) => (prev + 1) % items.length)
        return true
      }

      if (event.key === 'Enter') {
        selectItem(selectedIndex)
        return true
      }

      return false
    },
  }))

  if (items.length === 0) {
    return (
      <div className="rounded-md border bg-popover p-2 text-sm text-muted-foreground shadow-md">
        No team members found
      </div>
    )
  }

  return (
    <div className="rounded-md border bg-popover shadow-md overflow-hidden">
      {items.map((item, index) => (
        <button
          key={item.id}
          onClick={() => selectItem(index)}
          className={cn(
            'flex w-full items-center gap-2 px-3 py-2 text-left text-sm',
            index === selectedIndex ? 'bg-accent text-accent-foreground' : 'hover:bg-muted'
          )}
        >
          <span className="font-medium">{item.label}</span>
          {item.email && <span className="text-xs text-muted-foreground">{item.email}</span>}
        </button>
      ))}
    </div>
  )
})

MentionList.displayName = 'MentionList'
