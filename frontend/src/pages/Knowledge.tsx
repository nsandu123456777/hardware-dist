import { useState } from 'react'
// =============================================================================
// COMPACT STYLING APPLIED - To revert, change these values back:
// - Stat cards: pt-4 pb-4 → pt-6, text-xl → text-2xl
// - Grid gaps: gap-3 → gap-4
// =============================================================================
import { Upload, Search, Filter, Archive, RefreshCw, Trash2, Grid3X3, List } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageTitle } from '@/components/ui/page-title'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageContainer } from '@/components/layout'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  FolderSidebar,
  DocumentTable,
  DocumentGrid,
  UploadDialog,
  type ViewMode,
  type KnowledgeDocument,
  type KnowledgeFolder,
} from '@/components/knowledge'

// Mock data - in production this would come from API
const MOCK_DOCUMENTS: KnowledgeDocument[] = [
  {
    id: '1',
    name: 'Product Pricing Guide 2024.pdf',
    type: 'pdf',
    size: 2457600,
    status: 'ready',
    uploadedAt: '2024-01-15',
    uploadedBy: { id: '1', name: 'Sarah Johnson' },
    folder: 'Products',
    chunkCount: 45,
    pageCount: 12,
  },
  {
    id: '2',
    name: 'Customer FAQ.docx',
    type: 'word',
    size: 159744,
    status: 'ready',
    uploadedAt: '2024-01-14',
    uploadedBy: { id: '2', name: 'Michael van der Berg' },
    folder: 'FAQs',
    chunkCount: 28,
  },
  {
    id: '3',
    name: 'Onboarding Process.pdf',
    type: 'pdf',
    size: 911360,
    status: 'ready',
    uploadedAt: '2024-01-12',
    uploadedBy: { id: '1', name: 'Sarah Johnson' },
    folder: 'Training',
    chunkCount: 32,
    pageCount: 8,
  },
  {
    id: '4',
    name: 'API Documentation.pdf',
    type: 'pdf',
    size: 3250585,
    status: 'ready',
    uploadedAt: '2024-01-10',
    uploadedBy: { id: '3', name: 'Emma Naidoo' },
    folder: 'Technical',
    chunkCount: 89,
    pageCount: 24,
  },
  {
    id: '5',
    name: 'Company Policies.docx',
    type: 'word',
    size: 250880,
    status: 'ready',
    uploadedAt: '2024-01-08',
    uploadedBy: { id: '2', name: 'Michael van der Berg' },
    folder: 'Policies',
    chunkCount: 18,
  },
  {
    id: '6',
    name: 'Sales Playbook.pdf',
    type: 'pdf',
    size: 1887436,
    status: 'processing',
    uploadedAt: '2024-01-20',
    uploadedBy: { id: '1', name: 'Sarah Johnson' },
    folder: 'Training',
  },
  {
    id: '7',
    name: 'Return Policy.txt',
    type: 'text',
    size: 12288,
    status: 'ready',
    uploadedAt: '2024-01-05',
    uploadedBy: { id: '3', name: 'Emma Naidoo' },
    folder: 'Policies',
    chunkCount: 4,
  },
  {
    id: '8',
    name: 'Product Specs Sheet.xlsx',
    type: 'spreadsheet',
    size: 348160,
    status: 'ready',
    uploadedAt: '2024-01-03',
    uploadedBy: { id: '2', name: 'Michael van der Berg' },
    folder: 'Products',
    chunkCount: 156,
  },
  {
    id: '9',
    name: 'https://help.example.com/getting-started',
    type: 'web',
    size: 91136,
    status: 'failed',
    uploadedAt: '2024-01-18',
    uploadedBy: { id: '1', name: 'Sarah Johnson' },
    sourceUrl: 'https://help.example.com/getting-started',
  },
  {
    id: '10',
    name: 'Meeting Notes Q4.docx',
    type: 'word',
    size: 79872,
    status: 'ready',
    uploadedAt: '2024-01-02',
    uploadedBy: { id: '3', name: 'Emma Naidoo' },
    chunkCount: 12,
  },
]

const MOCK_FOLDERS: KnowledgeFolder[] = [
  { id: '1', name: 'Products', documentCount: 3 },
  { id: '2', name: 'FAQs', documentCount: 1 },
  { id: '3', name: 'Training', documentCount: 2 },
  { id: '4', name: 'Policies', documentCount: 2 },
  { id: '5', name: 'Technical', documentCount: 1 },
]

export default function Knowledge() {
  const [viewMode, setViewMode] = useState<ViewMode>('list')
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [selectedFolder, setSelectedFolder] = useState<string>('all')
  const [selectedDocuments, setSelectedDocuments] = useState<string[]>([])
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)
  const [createFolderDialogOpen, setCreateFolderDialogOpen] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')

  // Storage stats
  const storageUsed = 2.4
  const storageTotal = 10

  // Filter documents
  const filteredDocuments = MOCK_DOCUMENTS.filter((doc) => {
    const matchesSearch = doc.name.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesStatus = statusFilter === 'all' || doc.status === statusFilter
    const matchesType = typeFilter === 'all' || doc.type === typeFilter
    const matchesFolder =
      selectedFolder === 'all' || (selectedFolder === 'uncategorized' ? !doc.folder : doc.folder === selectedFolder)
    return matchesSearch && matchesStatus && matchesType && matchesFolder
  })

  const toggleDocumentSelection = (id: string) => {
    setSelectedDocuments((prev) => (prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id]))
  }

  const toggleAllDocuments = () => {
    if (selectedDocuments.length === filteredDocuments.length) {
      setSelectedDocuments([])
    } else {
      setSelectedDocuments(filteredDocuments.map((d) => d.id))
    }
  }

  const handleUpload = () => {
    setUploadDialogOpen(false)
  }

  const uncategorizedCount = MOCK_DOCUMENTS.filter((d) => !d.folder).length
  const readyCount = MOCK_DOCUMENTS.filter((d) => d.status === 'ready').length

  return (
    <PageContainer variant="full" className="flex">
      {/* Sidebar - Folders */}
      <FolderSidebar
        folders={MOCK_FOLDERS}
        selectedFolder={selectedFolder}
        onSelectFolder={setSelectedFolder}
        onCreateFolder={() => setCreateFolderDialogOpen(true)}
        totalDocuments={MOCK_DOCUMENTS.length}
        uncategorizedCount={uncategorizedCount}
        storageUsed={storageUsed}
        storageTotal={storageTotal}
      />

      {/* Main Content */}
      <div className="flex-1 overflow-auto">
        <div className="p-6 space-y-6">
          <PageTitle
            title="Knowledge Base"
            description="Upload documents to train your AI agents"
            actions={
              <Button onClick={() => setUploadDialogOpen(true)}>
                <Upload className="mr-2 h-4 w-4" />
                Upload Documents
              </Button>
            }
          />

          {/* Stats */}
          <div className="grid gap-3 md:grid-cols-4">
            <StatCard label="Total Documents" value={MOCK_DOCUMENTS.length} />
            <StatCard label="Chunks Created" value={847} />
            <StatCard label="Queries This Month" value="1,204" />
            <StatCard label="Ready for AI" value={readyCount} />
          </div>

          {/* Filters & Actions */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 items-center gap-4">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search documents..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[130px]">
                  <Filter className="mr-2 h-4 w-4" />
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="ready">Ready</SelectItem>
                  <SelectItem value="processing">Processing</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-[130px]">
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="pdf">PDF</SelectItem>
                  <SelectItem value="word">Word</SelectItem>
                  <SelectItem value="text">Text</SelectItem>
                  <SelectItem value="spreadsheet">Spreadsheet</SelectItem>
                  <SelectItem value="web">Web Page</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              {selectedDocuments.length > 0 && <BulkActions count={selectedDocuments.length} />}
              <ViewToggle viewMode={viewMode} onViewModeChange={setViewMode} />
            </div>
          </div>

          {/* Document List/Grid */}
          {viewMode === 'list' ? (
            <DocumentTable
              documents={filteredDocuments}
              selectedDocuments={selectedDocuments}
              onToggleDocument={toggleDocumentSelection}
              onToggleAll={toggleAllDocuments}
            />
          ) : (
            <DocumentGrid documents={filteredDocuments} />
          )}
        </div>
      </div>

      {/* Upload Dialog */}
      <UploadDialog
        open={uploadDialogOpen}
        onOpenChange={setUploadDialogOpen}
        folders={MOCK_FOLDERS}
        onUpload={handleUpload}
      />

      {/* Create Folder Dialog */}
      <Dialog open={createFolderDialogOpen} onOpenChange={setCreateFolderDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Folder</DialogTitle>
            <DialogDescription>Create a new folder to organize your documents</DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="space-y-2">
              <Label>Folder Name</Label>
              <Input
                placeholder="e.g., Marketing Materials"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateFolderDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                setCreateFolderDialogOpen(false)
                setNewFolderName('')
              }}
              disabled={!newFolderName}
            >
              Create Folder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  )
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <CardContent className="pt-4 pb-4">
        <div className="text-center">
          <p className="text-xl font-bold">{value}</p>
          <p className="text-sm text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function BulkActions({ count }: { count: number }) {
  return (
    <div className="flex items-center gap-2 mr-2">
      <span className="text-sm text-muted-foreground">{count} selected</span>
      <Button variant="outline" size="sm">
        <Archive className="mr-2 h-4 w-4" />
        Archive
      </Button>
      <Button variant="outline" size="sm">
        <RefreshCw className="mr-2 h-4 w-4" />
        Reprocess
      </Button>
      <Button variant="outline" size="sm" className="text-destructive">
        <Trash2 className="mr-2 h-4 w-4" />
        Delete
      </Button>
    </div>
  )
}

function ViewToggle({
  viewMode,
  onViewModeChange,
}: {
  viewMode: ViewMode
  onViewModeChange: (mode: ViewMode) => void
}) {
  return (
    <div className="flex items-center rounded-lg border p-1">
      <Button
        variant={viewMode === 'list' ? 'secondary' : 'ghost'}
        size="icon"
        className="h-8 w-8"
        onClick={() => onViewModeChange('list')}
      >
        <List className="h-4 w-4" />
      </Button>
      <Button
        variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
        size="icon"
        className="h-8 w-8"
        onClick={() => onViewModeChange('grid')}
      >
        <Grid3X3 className="h-4 w-4" />
      </Button>
    </div>
  )
}
