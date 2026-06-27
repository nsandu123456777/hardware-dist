/**
 * DocumentsTab Component
 *
 * View-only tab for displaying compliance documents uploaded to a trade-in.
 * Documents are uploaded from the workflow form (FinanceStage), this tab is for viewing.
 */

import { useMemo, useState } from 'react'
import { FileText, Download, ExternalLink, Calendar, AlertTriangle, CheckCircle } from 'lucide-react'
import { useTradeInMedia } from '@/hooks/api/useTradeInMedia'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { DOCUMENT_SLOT_CONFIGS } from '@/types/trade-in-media'
import type { TradeInMediaItem } from '@/types/trade-in'
import { formatDate } from '@/utils/format'

interface DocumentsTabProps {
  tradeInId: string
}

const DOCUMENT_TYPES = new Set<string>(DOCUMENT_SLOT_CONFIGS.map((c) => c.type))

export function DocumentsTab({ tradeInId }: DocumentsTabProps) {
  const { data: mediaItems = [], isLoading } = useTradeInMedia(tradeInId)

  // Filter to only document types
  const documents = useMemo(() => {
    return mediaItems.filter((item) => item.category && DOCUMENT_TYPES.has(item.category))
  }, [mediaItems])

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
          Compliance Documents
        </h3>
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      </div>
    )
  }

  if (documents.length === 0) {
    return (
      <div className="p-6">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-4">
          Compliance Documents
        </h3>
        <div className="text-center py-12 border-2 border-dashed rounded-lg">
          <FileText className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
          <p className="text-sm text-muted-foreground">No documents uploaded yet</p>
          <p className="text-xs text-muted-foreground mt-1">
            Upload documents from the Finance stage in the Overview tab
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Compliance Documents</h3>
        <Badge variant="secondary">
          {documents.length} document{documents.length !== 1 ? 's' : ''}
        </Badge>
      </div>

      <div className="space-y-3">
        {documents.map((doc) => (
          <DocumentCard key={doc.id} document={doc} />
        ))}
      </div>
    </div>
  )
}

interface DocumentCardProps {
  document: TradeInMediaItem
}

function DocumentCard({ document }: DocumentCardProps) {
  const [isHovered, setIsHovered] = useState(false)

  // Get config for this document type
  const config = DOCUMENT_SLOT_CONFIGS.find((c) => c.type === document.category)
  const label = config?.label || document.category || 'Document'
  const hasExpiry = config?.hasExpiry

  // Check if document has expiry and if it's expired
  // For now, we'll check if there's metadata with expiry date (future enhancement)
  const isExpired = false // Placeholder for expiry logic

  return (
    <div
      className="flex items-center gap-4 p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Icon */}
      <div className="shrink-0 h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
        <FileText className="h-5 w-5 text-primary" />
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm truncate">{label}</span>
          {hasExpiry &&
            (isExpired ? (
              <Badge variant="destructive" className="text-[10px]">
                <AlertTriangle className="h-3 w-3 mr-1" />
                Expired
              </Badge>
            ) : (
              <Badge variant="outline" className="text-[10px] text-green-600 border-green-600">
                <CheckCircle className="h-3 w-3 mr-1" />
                Valid
              </Badge>
            ))}
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
          <span className="truncate">{document.filename}</span>
          {document.createdAt && (
            <>
              <span>·</span>
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {formatDate(document.createdAt)}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className={`flex items-center gap-1 transition-opacity ${isHovered ? 'opacity-100' : 'opacity-0'}`}>
        <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
          <a href={document.url} target="_blank" rel="noopener noreferrer" title="View document">
            <ExternalLink className="h-4 w-4" />
          </a>
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
          <a href={document.url} download={document.filename} title="Download document">
            <Download className="h-4 w-4" />
          </a>
        </Button>
      </div>
    </div>
  )
}
