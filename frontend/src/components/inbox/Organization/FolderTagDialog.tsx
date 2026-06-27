import { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import type { InboxFolder } from '@/hooks/api/useInboxFolders'
import { useCreateInboxFolder, useUpdateInboxFolder } from '@/hooks/api/useInboxFolders'
import type { InboxTag } from '@/hooks/api/useInboxTags'
import { useCreateInboxTag, useUpdateInboxTag } from '@/hooks/api/useInboxTags'

// Predefined colors
const COLORS = [
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#14b8a6',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#6b7280',
  '#1f2937',
]

interface FolderTagDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  type: 'folder' | 'tag'
  editItem?: InboxFolder | InboxTag | null
}

export function FolderTagDialog({ open, onOpenChange, type, editItem }: FolderTagDialogProps) {
  const [name, setName] = useState('')
  const [color, setColor] = useState('#6b7280')

  const createFolder = useCreateInboxFolder()
  const updateFolder = useUpdateInboxFolder()
  const createTag = useCreateInboxTag()
  const updateTag = useUpdateInboxTag()

  useEffect(() => {
    if (editItem) {
      setName(editItem.name)
      setColor(editItem.color)
    } else {
      setName('')
      setColor('#6b7280')
    }
  }, [editItem, open])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return

    try {
      if (editItem) {
        if (type === 'folder') {
          await updateFolder.mutateAsync({ id: editItem.id, data: { name, color } })
        } else {
          await updateTag.mutateAsync({ id: editItem.id, data: { name, color } })
        }
        toast.success(`${type === 'folder' ? 'Folder' : 'Tag'} updated`)
      } else {
        if (type === 'folder') {
          await createFolder.mutateAsync({ name, color })
        } else {
          await createTag.mutateAsync({ name, color })
        }
        toast.success(`${type === 'folder' ? 'Folder' : 'Tag'} created`)
      }
      onOpenChange(false)
    } catch {
      toast.error(`Failed to ${editItem ? 'update' : 'create'} ${type}`)
    }
  }

  const isPending = createFolder.isPending || updateFolder.isPending || createTag.isPending || updateTag.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>
            {editItem ? 'Edit' : 'Create'} {type === 'folder' ? 'Folder' : 'Tag'}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={`${type === 'folder' ? 'Folder' : 'Tag'} name`}
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label>Color</Label>
              <div className="flex flex-wrap gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`w-6 h-6 rounded-full ring-offset-2 transition-all ${color === c ? 'ring-2 ring-primary' : ''}`}
                    style={{ backgroundColor: c }}
                    onClick={() => setColor(c)}
                  />
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!name.trim() || isPending}>
              {isPending ? 'Saving...' : editItem ? 'Save' : 'Create'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
