// =============================================================================
// COMPACT STYLING APPLIED - To revert, change these values back:
// - Sidebar title: font-semibold → text-sm font-semibold
// - Folder buttons: py-2 → py-1.5
// - Storage card: p-3 → p-2, mt-6 → mt-4
// =============================================================================
import { FileText, File, Folder, FolderPlus, HardDrive } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import type { KnowledgeFolder } from './types'

interface FolderSidebarProps {
  folders: KnowledgeFolder[]
  selectedFolder: string
  onSelectFolder: (folder: string) => void
  onCreateFolder: () => void
  totalDocuments: number
  uncategorizedCount: number
  storageUsed: number
  storageTotal: number
}

export function FolderSidebar({
  folders,
  selectedFolder,
  onSelectFolder,
  onCreateFolder,
  totalDocuments,
  uncategorizedCount,
  storageUsed,
  storageTotal,
}: FolderSidebarProps) {
  const storagePercent = (storageUsed / storageTotal) * 100

  return (
    <div className="w-64 shrink-0 border-r bg-muted/30 p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold">Folders</h3>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onCreateFolder}>
          <FolderPlus className="h-4 w-4" />
        </Button>
      </div>

      <div className="space-y-1">
        <FolderButton
          icon={FileText}
          label="All Documents"
          count={totalDocuments}
          isSelected={selectedFolder === 'all'}
          onClick={() => onSelectFolder('all')}
        />

        <FolderButton
          icon={File}
          label="Uncategorized"
          count={uncategorizedCount}
          isSelected={selectedFolder === 'uncategorized'}
          onClick={() => onSelectFolder('uncategorized')}
        />

        <Separator className="my-2" />

        {folders.map((folder) => (
          <FolderButton
            key={folder.id}
            icon={Folder}
            label={folder.name}
            count={folder.documentCount}
            isSelected={selectedFolder === folder.name}
            onClick={() => onSelectFolder(folder.name)}
          />
        ))}
      </div>

      {/* Storage Usage */}
      <div className="mt-4 rounded-lg border bg-card p-2">
        <div className="flex items-center gap-2 text-sm font-medium">
          <HardDrive className="h-4 w-4" />
          Storage
        </div>
        <div className="mt-2">
          <div className="h-2 w-full rounded-full bg-muted">
            <div className="h-2 rounded-full bg-primary" style={{ width: `${storagePercent}%` }} />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {storageUsed} GB / {storageTotal} GB used
          </p>
        </div>
      </div>
    </div>
  )
}

interface FolderButtonProps {
  icon: React.ElementType
  label: string
  count: number
  isSelected: boolean
  onClick: () => void
}

function FolderButton({ icon: Icon, label, count, isSelected, onClick }: FolderButtonProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-sm transition-colors',
        isSelected ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'
      )}
    >
      <div className="flex items-center gap-2">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <span className="text-xs">{count}</span>
    </button>
  )
}
