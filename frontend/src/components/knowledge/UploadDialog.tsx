import { useState } from 'react'
import { Upload, Link, ClipboardPaste, FileText, X } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { type KnowledgeFolder, type UploadTab, formatFileSize } from './types'

interface UploadDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  folders: KnowledgeFolder[]
  onUpload: () => void
}

export function UploadDialog({ open, onOpenChange, folders, onUpload }: UploadDialogProps) {
  const [uploadTab, setUploadTab] = useState<UploadTab>('file')
  const [uploadFiles, setUploadFiles] = useState<File[]>([])
  const [importUrl, setImportUrl] = useState('')
  const [crawlChildPages, setCrawlChildPages] = useState(false)
  const [crawlDepth, setCrawlDepth] = useState('1')
  const [pasteText, setPasteText] = useState('')
  const [pasteDocName, setPasteDocName] = useState('')
  const [uploadFolder, setUploadFolder] = useState('')
  const [uploadTags, setUploadTags] = useState('')

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    setUploadFiles((prev) => [...prev, ...files])
  }

  const removeUploadFile = (index: number) => {
    setUploadFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const handleUpload = () => {
    onUpload()
    // Reset state
    setUploadFiles([])
    setImportUrl('')
    setPasteText('')
    setPasteDocName('')
    setUploadFolder('')
    setUploadTags('')
  }

  const tabs = [
    { id: 'file' as const, label: 'File Upload', icon: Upload },
    { id: 'url' as const, label: 'Import from URL', icon: Link },
    { id: 'text' as const, label: 'Paste Text', icon: ClipboardPaste },
  ]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Upload Documents</DialogTitle>
          <DialogDescription>Add documents to your knowledge base for AI training</DialogDescription>
        </DialogHeader>

        {/* Tabs */}
        <div className="flex gap-1 rounded-lg bg-muted p-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setUploadTab(tab.id)}
              className={cn(
                'flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                uploadTab === tab.id ? 'bg-background shadow' : 'hover:bg-background/50'
              )}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
            </button>
          ))}
        </div>

        <div className="py-4">
          {/* File Upload Tab */}
          {uploadTab === 'file' && (
            <FileUploadTab files={uploadFiles} onFileSelect={handleFileSelect} onRemoveFile={removeUploadFile} />
          )}

          {/* URL Import Tab */}
          {uploadTab === 'url' && (
            <UrlImportTab
              url={importUrl}
              onUrlChange={setImportUrl}
              crawlChildPages={crawlChildPages}
              onCrawlChange={setCrawlChildPages}
              crawlDepth={crawlDepth}
              onDepthChange={setCrawlDepth}
            />
          )}

          {/* Paste Text Tab */}
          {uploadTab === 'text' && (
            <PasteTextTab
              docName={pasteDocName}
              onDocNameChange={setPasteDocName}
              text={pasteText}
              onTextChange={setPasteText}
            />
          )}

          <Separator className="my-4" />

          {/* Common Options */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Folder (Optional)</Label>
              <Select value={uploadFolder} onValueChange={setUploadFolder}>
                <SelectTrigger>
                  <SelectValue placeholder="Select folder" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No folder</SelectItem>
                  {folders.map((folder) => (
                    <SelectItem key={folder.id} value={folder.name}>
                      {folder.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Tags (Optional)</Label>
              <Input
                placeholder="e.g., sales, product, faq"
                value={uploadTags}
                onChange={(e) => setUploadTags(e.target.value)}
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleUpload}>
            <Upload className="mr-2 h-4 w-4" />
            Upload
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

interface FileUploadTabProps {
  files: File[]
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void
  onRemoveFile: (index: number) => void
}

function FileUploadTab({ files, onFileSelect, onRemoveFile }: FileUploadTabProps) {
  return (
    <div className="space-y-4">
      <div
        className={cn(
          'relative flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 transition-colors',
          files.length > 0 ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-primary/50'
        )}
      >
        <Upload className="h-10 w-10 text-muted-foreground" />
        <p className="mt-2 font-medium">Drop your files here</p>
        <p className="text-sm text-muted-foreground">or click to browse</p>
        <p className="mt-2 text-xs text-muted-foreground">PDF, DOC, DOCX, TXT, XLSX, CSV, PPTX • Max 50MB per file</p>
        <Input
          type="file"
          multiple
          accept=".pdf,.doc,.docx,.txt,.xlsx,.csv,.pptx"
          className="absolute inset-0 cursor-pointer opacity-0"
          onChange={onFileSelect}
        />
      </div>

      {files.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Selected Files ({files.length})</p>
          {files.map((file, index) => (
            <div key={index} className="flex items-center justify-between rounded-lg border p-3">
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">{file.name}</p>
                  <p className="text-xs text-muted-foreground">{formatFileSize(file.size)}</p>
                </div>
              </div>
              <Button variant="ghost" size="icon" onClick={() => onRemoveFile(index)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

interface UrlImportTabProps {
  url: string
  onUrlChange: (url: string) => void
  crawlChildPages: boolean
  onCrawlChange: (crawl: boolean) => void
  crawlDepth: string
  onDepthChange: (depth: string) => void
}

function UrlImportTab({
  url,
  onUrlChange,
  crawlChildPages,
  onCrawlChange,
  crawlDepth,
  onDepthChange,
}: UrlImportTabProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>URL</Label>
        <Input placeholder="https://example.com/docs/page" value={url} onChange={(e) => onUrlChange(e.target.value)} />
      </div>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <Checkbox
            id="crawl"
            checked={crawlChildPages}
            onCheckedChange={(checked) => onCrawlChange(checked as boolean)}
          />
          <Label htmlFor="crawl" className="text-sm">
            Crawl child pages
          </Label>
        </div>
        {crawlChildPages && (
          <Select value={crawlDepth} onValueChange={onDepthChange}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">1 level deep</SelectItem>
              <SelectItem value="2">2 levels deep</SelectItem>
              <SelectItem value="3">3 levels deep</SelectItem>
            </SelectContent>
          </Select>
        )}
      </div>
    </div>
  )
}

interface PasteTextTabProps {
  docName: string
  onDocNameChange: (name: string) => void
  text: string
  onTextChange: (text: string) => void
}

function PasteTextTab({ docName, onDocNameChange, text, onTextChange }: PasteTextTabProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Document Name</Label>
        <Input placeholder="e.g., Product FAQ" value={docName} onChange={(e) => onDocNameChange(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label>Content</Label>
        <Textarea
          placeholder="Paste your text content here..."
          value={text}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => onTextChange(e.target.value)}
          rows={8}
        />
      </div>
    </div>
  )
}
