import { useState } from 'react'
import { Loader2, MessageSquare, Send } from 'lucide-react'
import { format, parseISO } from 'date-fns'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { useCreateActivity } from '@/hooks/api'
import { toast } from 'sonner'
import type { Activity } from '@/types/api'

interface DealQuickCommentProps {
  dealId: string
  recentNotes?: Activity[]
  onCommentAdded?: () => void
}

export function DealQuickComment({
  dealId,
  recentNotes = [],
  onCommentAdded,
}: DealQuickCommentProps): React.ReactElement {
  const [comment, setComment] = useState('')
  const createActivity = useCreateActivity()

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!comment.trim()) return

    try {
      await createActivity.mutateAsync({
        type: 'note',
        subject: comment.trim(),
        dealId,
        priority: 'medium',
      })
      setComment('')
      toast.success('Note added')
      onCommentAdded?.()
    } catch {
      toast.error('Failed to add note')
    }
  }

  // Get just the notes (filter out other activity types)
  const notes = recentNotes.filter((a) => a.type === 'note').slice(0, 3)

  return (
    <div className="rounded-lg border p-3 space-y-2">
      <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Quick Note</h3>

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="flex gap-1.5">
        <Input
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Add a note..."
          className="h-7 text-xs"
          disabled={createActivity.isPending}
        />
        <Button
          type="submit"
          size="icon"
          className="h-7 w-7 shrink-0"
          disabled={!comment.trim() || createActivity.isPending}
        >
          {createActivity.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
        </Button>
      </form>

      {/* Recent Notes */}
      {notes.length > 0 && (
        <div className="space-y-1.5 pt-1">
          {notes.map((note) => (
            <div key={note.id} className="flex items-start gap-1.5">
              <MessageSquare className="h-3 w-3 text-muted-foreground shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] text-foreground line-clamp-2">{note.subject}</p>
                <p className="text-[9px] text-muted-foreground">
                  {note.owner.firstName}, {format(parseISO(note.createdAt), 'MMM d, h:mm a')}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {notes.length === 0 && <p className="text-[10px] text-muted-foreground text-center py-1">No notes yet</p>}
    </div>
  )
}
