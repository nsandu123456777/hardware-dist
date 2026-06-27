// =============================================================================
// COMPACT STYLING APPLIED - To revert, change these values back:
// - Grid gap: gap-3 → gap-4
// - Card padding: p-3 → p-4
// - Icon container: p-2 h-4 w-4 → p-3 h-6 w-6
// - Title: text-sm → default, mt-3 → mt-4
// =============================================================================
import { useNavigate } from 'react-router-dom'
import { Folder } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { type KnowledgeDocument, STATUS_CONFIG, TYPE_CONFIG, formatFileSize, formatDate } from './types'

interface DocumentGridProps {
  documents: KnowledgeDocument[]
}

export function DocumentGrid({ documents }: DocumentGridProps) {
  const navigate = useNavigate()

  return (
    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {documents.map((doc) => {
        const statusInfo = STATUS_CONFIG[doc.status]
        const StatusIcon = statusInfo.icon
        const typeInfo = TYPE_CONFIG[doc.type]
        const TypeIcon = typeInfo.icon

        return (
          <Card
            key={doc.id}
            className="cursor-pointer transition-all hover:border-primary hover:shadow-md"
            onClick={() => navigate(`/knowledge/${doc.id}`)}
          >
            <CardContent className="p-3">
              <div className="flex items-start justify-between">
                <div className={cn('rounded-lg bg-muted p-2', typeInfo.color)}>
                  <TypeIcon className="h-4 w-4" />
                </div>
                <Badge className={cn('gap-1', statusInfo.color)}>
                  <StatusIcon className={cn('h-3 w-3', doc.status === 'processing' && 'animate-spin')} />
                  {statusInfo.label}
                </Badge>
              </div>
              <div className="mt-3">
                <h3 className="text-sm font-medium line-clamp-2">{doc.name}</h3>
                <div className="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{formatFileSize(doc.size)}</span>
                  <span>•</span>
                  <span>{formatDate(doc.uploadedAt)}</span>
                </div>
                {doc.folder && (
                  <div className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
                    <Folder className="h-3 w-3" />
                    {doc.folder}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
