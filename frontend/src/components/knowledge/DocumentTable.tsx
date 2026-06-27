// =============================================================================
// COMPACT STYLING APPLIED - To revert, change these values back:
// - Document name: text-sm font-medium → font-medium
// - Icon container: p-1.5 h-3.5 w-3.5 → p-2 h-4 w-4
// - Avatar: h-5 w-5 → h-6 w-6
// =============================================================================
import { useNavigate } from 'react-router-dom'
import { FileText, Folder, MoreHorizontal, Download, RefreshCw, Archive, Trash2 } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { type KnowledgeDocument, STATUS_CONFIG, TYPE_CONFIG, formatFileSize, formatDate } from './types'

interface DocumentTableProps {
  documents: KnowledgeDocument[]
  selectedDocuments: string[]
  onToggleDocument: (id: string) => void
  onToggleAll: () => void
}

export function DocumentTable({ documents, selectedDocuments, onToggleDocument, onToggleAll }: DocumentTableProps) {
  const navigate = useNavigate()

  if (documents.length === 0) {
    return (
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[40px]">
                <Checkbox disabled />
              </TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Size</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Uploaded</TableHead>
              <TableHead>Uploaded By</TableHead>
              <TableHead className="w-[50px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell colSpan={8} className="h-24 text-center">
                <div className="flex flex-col items-center justify-center text-muted-foreground">
                  <FileText className="h-8 w-8 mb-2" />
                  <p>No documents found</p>
                </div>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    )
  }

  return (
    <div className="rounded-lg border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[40px]">
              <Checkbox
                checked={selectedDocuments.length === documents.length && documents.length > 0}
                onCheckedChange={onToggleAll}
              />
            </TableHead>
            <TableHead>Name</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Size</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Uploaded</TableHead>
            <TableHead>Uploaded By</TableHead>
            <TableHead className="w-[50px]"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {documents.map((doc) => {
            const statusInfo = STATUS_CONFIG[doc.status]
            const StatusIcon = statusInfo.icon
            const typeInfo = TYPE_CONFIG[doc.type]
            const TypeIcon = typeInfo.icon

            return (
              <TableRow key={doc.id} className="cursor-pointer" onClick={() => navigate(`/knowledge/${doc.id}`)}>
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={selectedDocuments.includes(doc.id)}
                    onCheckedChange={() => onToggleDocument(doc.id)}
                  />
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <div className={cn('rounded-lg bg-muted p-1.5', typeInfo.color)}>
                      <TypeIcon className="h-3.5 w-3.5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">{doc.name}</p>
                      {doc.folder && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          <Folder className="h-3 w-3" />
                          {doc.folder}
                        </p>
                      )}
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <span className="text-sm">{typeInfo.label}</span>
                </TableCell>
                <TableCell>
                  <span className="text-sm text-muted-foreground">{formatFileSize(doc.size)}</span>
                </TableCell>
                <TableCell>
                  <Badge className={cn('gap-1', statusInfo.color)}>
                    <StatusIcon className={cn('h-3 w-3', doc.status === 'processing' && 'animate-spin')} />
                    {statusInfo.label}
                  </Badge>
                </TableCell>
                <TableCell>
                  <span className="text-sm text-muted-foreground">{formatDate(doc.uploadedAt)}</span>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Avatar className="h-5 w-5">
                      <AvatarFallback className="text-[10px]">
                        {doc.uploadedBy.name
                          .split(' ')
                          .map((n) => n[0])
                          .join('')}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-sm">{doc.uploadedBy.name.split(' ')[0]}</span>
                  </div>
                </TableCell>
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <DocumentActionsMenu documentId={doc.id} />
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}

function DocumentActionsMenu({ documentId }: { documentId: string }) {
  const navigate = useNavigate()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => navigate(`/knowledge/${documentId}`)}>
          <FileText className="mr-2 h-4 w-4" />
          View Details
        </DropdownMenuItem>
        <DropdownMenuItem>
          <Download className="mr-2 h-4 w-4" />
          Download
        </DropdownMenuItem>
        <DropdownMenuItem>
          <RefreshCw className="mr-2 h-4 w-4" />
          Reprocess
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem>
          <Archive className="mr-2 h-4 w-4" />
          Archive
        </DropdownMenuItem>
        <DropdownMenuItem className="text-destructive focus:text-destructive">
          <Trash2 className="mr-2 h-4 w-4" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
