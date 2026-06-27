import { useState } from 'react'
// =============================================================================
// COMPACT STYLING APPLIED - To revert, change these values back:
// - Header: text-lg → text-2xl, h-4 w-4 → h-6 w-6, p-2 → p-3, gap-3 → gap-4
// - Back button: h-4 w-4 → h-5 w-5
// - Tabs: py-2 → py-3, h-3.5 w-3.5 → h-4 w-4
// - Grid gaps: gap-4 → gap-6
// - Chunk cards: p-3 → p-4
// =============================================================================
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  FileText,
  Download,
  RefreshCw,
  Archive,
  Trash2,
  MoreHorizontal,
  Folder,
  Tag,
  Globe,
  CheckCircle,
  Bot,
  Search,
  BarChart3,
  Settings,
  Layers,
  Calendar,
  HardDrive,
  Link,
  FileSpreadsheet,
  File,
  Mic,
  FileImage,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import { cn } from '@/utils/cn'
import { PageContainer } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'

type DocumentStatus = 'processing' | 'ready' | 'failed' | 'archived'
type DocumentType = 'pdf' | 'word' | 'text' | 'spreadsheet' | 'presentation' | 'web' | 'audio'
type TabType = 'content' | 'usage' | 'metadata' | 'chunks'

interface Chunk {
  id: string
  text: string
  charCount: number
  tokenCount: number
}

interface QueryLog {
  id: string
  query: string
  agent: string
  relevanceScore: number
  timestamp: string
}

interface Agent {
  id: string
  name: string
  hasAccess: boolean
}

const mockDocument = {
  id: '1',
  name: 'Product Pricing Guide 2024.pdf',
  type: 'pdf' as DocumentType,
  size: 2457600,
  status: 'ready' as DocumentStatus,
  uploadedAt: '2024-01-15T10:30:00',
  uploadedBy: { id: '1', name: 'Sarah Johnson', email: 'sarah@company.com' },
  folder: 'Products',
  description:
    'Comprehensive pricing guide for all products and services offered in 2024. Includes volume discounts and enterprise pricing.',
  tags: ['pricing', 'products', 'sales'],
  chunkCount: 45,
  pageCount: 12,
  sourceUrl: undefined,
  extractedText: `Product Pricing Guide 2024

Welcome to the 2024 pricing guide for Zorah CRM products and services. This document contains all current pricing information, volume discounts, and enterprise pricing options.

Standard Plans:
- Starter: R299/user/month (up to 5 users)
- Professional: R599/user/month (up to 25 users)
- Enterprise: R999/user/month (unlimited users)

All plans include:
- Core CRM features
- Email integration
- Mobile app access
- Basic reporting

Professional and Enterprise plans also include:
- Advanced reporting
- Custom fields
- API access
- Priority support

Volume Discounts:
- 10-24 users: 10% discount
- 25-49 users: 15% discount
- 50-99 users: 20% discount
- 100+ users: Contact sales for custom pricing

For enterprise clients requiring custom solutions, dedicated support, or SLA agreements, please contact our enterprise sales team at enterprise@zorahcrm.com...`,
}

const mockChunks: Chunk[] = [
  {
    id: '1',
    text: 'Product Pricing Guide 2024\n\nWelcome to the 2024 pricing guide for Zorah CRM products and services. This document contains all current pricing information, volume discounts, and enterprise pricing options.',
    charCount: 234,
    tokenCount: 45,
  },
  {
    id: '2',
    text: 'Standard Plans:\n- Starter: R299/user/month (up to 5 users)\n- Professional: R599/user/month (up to 25 users)\n- Enterprise: R999/user/month (unlimited users)',
    charCount: 178,
    tokenCount: 52,
  },
  {
    id: '3',
    text: 'All plans include:\n- Core CRM features\n- Email integration\n- Mobile app access\n- Basic reporting',
    charCount: 102,
    tokenCount: 24,
  },
  {
    id: '4',
    text: 'Professional and Enterprise plans also include:\n- Advanced reporting\n- Custom fields\n- API access\n- Priority support',
    charCount: 118,
    tokenCount: 28,
  },
  {
    id: '5',
    text: 'Volume Discounts:\n- 10-24 users: 10% discount\n- 25-49 users: 15% discount\n- 50-99 users: 20% discount\n- 100+ users: Contact sales for custom pricing',
    charCount: 164,
    tokenCount: 48,
  },
]

const mockQueryLog: QueryLog[] = [
  {
    id: '1',
    query: 'What is the price for the Professional plan?',
    agent: 'Sales Assistant',
    relevanceScore: 0.94,
    timestamp: '2024-01-20T14:32:00',
  },
  {
    id: '2',
    query: 'Do you offer volume discounts?',
    agent: 'Sales Assistant',
    relevanceScore: 0.89,
    timestamp: '2024-01-20T11:15:00',
  },
  {
    id: '3',
    query: 'What features are included in the Enterprise plan?',
    agent: 'Support Bot',
    relevanceScore: 0.92,
    timestamp: '2024-01-19T16:45:00',
  },
  {
    id: '4',
    query: 'How much does the Starter plan cost?',
    agent: 'Sales Assistant',
    relevanceScore: 0.96,
    timestamp: '2024-01-19T09:22:00',
  },
  {
    id: '5',
    query: 'What is included in basic reporting?',
    agent: 'Support Bot',
    relevanceScore: 0.78,
    timestamp: '2024-01-18T13:55:00',
  },
]

const mockAgents: Agent[] = [
  { id: '1', name: 'Sales Assistant', hasAccess: true },
  { id: '2', name: 'Support Bot', hasAccess: true },
  { id: '3', name: 'Lead Qualifier', hasAccess: false },
  { id: '4', name: 'Onboarding Guide', hasAccess: false },
]

const statusConfig: Record<DocumentStatus, { label: string; color: string; icon: React.ElementType }> = {
  processing: {
    label: 'Processing',
    color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
    icon: Loader2,
  },
  ready: {
    label: 'Ready',
    color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
    icon: CheckCircle,
  },
  failed: { label: 'Failed', color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400', icon: AlertCircle },
  archived: { label: 'Archived', color: 'bg-muted text-muted-foreground', icon: Archive },
}

const typeConfig: Record<DocumentType, { label: string; icon: React.ElementType; color: string }> = {
  pdf: { label: 'PDF', icon: FileText, color: 'text-red-500' },
  word: { label: 'Word', icon: FileText, color: 'text-blue-500' },
  text: { label: 'Text', icon: File, color: 'text-gray-500' },
  spreadsheet: { label: 'Spreadsheet', icon: FileSpreadsheet, color: 'text-green-500' },
  presentation: { label: 'Presentation', icon: FileImage, color: 'text-orange-500' },
  web: { label: 'Web Page', icon: Globe, color: 'text-purple-500' },
  audio: { label: 'Audio', icon: Mic, color: 'text-pink-500' },
}

const mockFolders = [
  { id: '1', name: 'Products' },
  { id: '2', name: 'FAQs' },
  { id: '3', name: 'Training' },
  { id: '4', name: 'Policies' },
  { id: '5', name: 'Technical' },
]

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function formatDateTime(dateString: string): string {
  return new Date(dateString).toLocaleString('en-ZA', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function KnowledgeDetail() {
  const navigate = useNavigate()
  useParams()
  const [activeTab, setActiveTab] = useState<TabType>('content')
  const [showFullText, setShowFullText] = useState(false)
  const [agents, setAgents] = useState<Agent[]>(mockAgents)

  // Edit state
  const [editName, setEditName] = useState(mockDocument.name)
  const [editDescription, setEditDescription] = useState(mockDocument.description || '')
  const [editFolder, setEditFolder] = useState(mockDocument.folder || '')
  const [editTags, setEditTags] = useState(mockDocument.tags?.join(', ') || '')

  const doc = mockDocument
  const statusInfo = statusConfig[doc.status]
  const StatusIcon = statusInfo.icon
  const typeInfo = typeConfig[doc.type]
  const TypeIcon = typeInfo.icon

  const toggleAgentAccess = (agentId: string) => {
    setAgents(agents.map((a) => (a.id === agentId ? { ...a, hasAccess: !a.hasAccess } : a)))
  }

  const previewText = showFullText
    ? doc.extractedText
    : doc.extractedText?.slice(0, 1000) + (doc.extractedText && doc.extractedText.length > 1000 ? '...' : '')

  return (
    <PageContainer className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/knowledge')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-3">
            <div className={cn('rounded-lg bg-muted p-2', typeInfo.color)}>
              <TypeIcon className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-lg font-semibold">{doc.name}</h1>
                <Badge className={cn('gap-1', statusInfo.color)}>
                  <StatusIcon className={cn('h-3 w-3', doc.status === 'processing' && 'animate-spin')} />
                  {statusInfo.label}
                </Badge>
              </div>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <HardDrive className="h-3 w-3" />
                  {formatFileSize(doc.size)}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {formatDate(doc.uploadedAt)}
                </span>
                {doc.folder && (
                  <span className="flex items-center gap-1">
                    <Folder className="h-3 w-3" />
                    {doc.folder}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline">
            <Download className="mr-2 h-4 w-4" />
            Download
          </Button>
          <Button variant="outline">
            <RefreshCw className="mr-2 h-4 w-4" />
            Reprocess
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>
                <Archive className="mr-2 h-4 w-4" />
                Archive
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive focus:text-destructive">
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b">
        <div className="flex gap-3">
          {[
            { id: 'content', label: 'Content', icon: FileText },
            { id: 'usage', label: 'Usage', icon: BarChart3 },
            { id: 'metadata', label: 'Metadata', icon: Settings },
            { id: 'chunks', label: 'Chunks', icon: Layers },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as TabType)}
              className={cn(
                'flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition-colors',
                activeTab === tab.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              <tab.icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content Tab */}
      {activeTab === 'content' && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Extracted Content</CardTitle>
                <CardDescription>Text extracted from the document for AI processing</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-lg bg-muted/50 p-4">
                  <pre className="whitespace-pre-wrap text-sm font-mono">{previewText}</pre>
                </div>
                {doc.extractedText && doc.extractedText.length > 1000 && (
                  <Button variant="ghost" className="mt-2" onClick={() => setShowFullText(!showFullText)}>
                    {showFullText ? 'Show Less' : 'Show More'}
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Document Info</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Type</span>
                  <span className="text-sm font-medium">{typeInfo.label}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Size</span>
                  <span className="text-sm font-medium">{formatFileSize(doc.size)}</span>
                </div>
                {doc.pageCount && (
                  <div className="flex justify-between">
                    <span className="text-sm text-muted-foreground">Pages</span>
                    <span className="text-sm font-medium">{doc.pageCount}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Chunks</span>
                  <span className="text-sm font-medium">{doc.chunkCount}</span>
                </div>
                <Separator />
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Uploaded</span>
                  <span className="text-sm font-medium">{formatDate(doc.uploadedAt)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">By</span>
                  <div className="flex items-center gap-2">
                    <Avatar className="h-5 w-5">
                      <AvatarFallback className="text-[10px]">
                        {doc.uploadedBy.name
                          .split(' ')
                          .map((n) => n[0])
                          .join('')}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-sm font-medium">{doc.uploadedBy.name}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {doc.tags && doc.tags.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Tag className="h-4 w-4" />
                    Tags
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {doc.tags.map((tag) => (
                      <Badge key={tag} variant="secondary">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* Usage Tab */}
      {activeTab === 'usage' && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Recent Queries</CardTitle>
                <CardDescription>Questions that retrieved this document from the knowledge base</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Query</TableHead>
                      <TableHead>Agent</TableHead>
                      <TableHead>Relevance</TableHead>
                      <TableHead>Time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {mockQueryLog.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Search className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm">{log.query}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{log.agent}</Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-16 rounded-full bg-muted">
                              <div
                                className="h-2 rounded-full bg-primary"
                                style={{ width: `${log.relevanceScore * 100}%` }}
                              />
                            </div>
                            <span className="text-sm text-muted-foreground">
                              {(log.relevanceScore * 100).toFixed(0)}%
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{formatDateTime(log.timestamp)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bot className="h-4 w-4" />
                  Agent Access
                </CardTitle>
                <CardDescription>Which agents can use this document</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {agents.map((agent) => (
                  <div key={agent.id} className="flex items-center justify-between">
                    <span className="text-sm">{agent.name}</span>
                    <Button
                      variant={agent.hasAccess ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => toggleAgentAccess(agent.id)}
                    >
                      {agent.hasAccess ? 'Enabled' : 'Disabled'}
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Usage Stats</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Queries this month</span>
                  <span className="text-sm font-medium">47</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Avg. relevance score</span>
                  <span className="text-sm font-medium">89%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Unique agents</span>
                  <span className="text-sm font-medium">2</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Metadata Tab */}
      {activeTab === 'metadata' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Edit Document</CardTitle>
              <CardDescription>Update document name, description, and organization</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Document Name</Label>
                <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea
                  value={editDescription}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditDescription(e.target.value)}
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label>Folder</Label>
                <Select value={editFolder} onValueChange={setEditFolder}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select folder" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No folder</SelectItem>
                    {mockFolders.map((folder) => (
                      <SelectItem key={folder.id} value={folder.name}>
                        {folder.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Tags</Label>
                <Input
                  value={editTags}
                  onChange={(e) => setEditTags(e.target.value)}
                  placeholder="Comma-separated tags"
                />
              </div>
              <Button>Save Changes</Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Source Information</CardTitle>
              <CardDescription>Original file details and source</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Original filename</p>
                <p className="font-medium">{doc.name}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">File type</p>
                <p className="font-medium">
                  {typeInfo.label} ({doc.type.toUpperCase()})
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">File size</p>
                <p className="font-medium">{formatFileSize(doc.size)}</p>
              </div>
              {doc.sourceUrl && (
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">Source URL</p>
                  <a href={doc.sourceUrl} className="text-primary hover:underline flex items-center gap-1">
                    <Link className="h-3 w-3" />
                    {doc.sourceUrl}
                  </a>
                </div>
              )}
              <Separator />
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Uploaded by</p>
                <div className="flex items-center gap-2">
                  <Avatar className="h-6 w-6">
                    <AvatarFallback className="text-xs">
                      {doc.uploadedBy.name
                        .split(' ')
                        .map((n) => n[0])
                        .join('')}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-medium">{doc.uploadedBy.name}</p>
                    <p className="text-xs text-muted-foreground">{doc.uploadedBy.email}</p>
                  </div>
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-sm text-muted-foreground">Upload date</p>
                <p className="font-medium">{formatDateTime(doc.uploadedAt)}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Chunks Tab */}
      {activeTab === 'chunks' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Document Chunks</CardTitle>
              <CardDescription>
                The document has been split into {doc.chunkCount} chunks for efficient retrieval. Each chunk is embedded
                as a vector for semantic search.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {mockChunks.map((chunk, index) => (
                  <div key={chunk.id} className="rounded-lg border p-3">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">Chunk {index + 1}</Badge>
                        <span className="text-xs text-muted-foreground">
                          {chunk.charCount} characters • {chunk.tokenCount} tokens
                        </span>
                      </div>
                      <Badge className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                        <CheckCircle className="mr-1 h-3 w-3" />
                        Embedded
                      </Badge>
                    </div>
                    <div className="rounded bg-muted/50 p-2">
                      <pre className="whitespace-pre-wrap text-sm font-mono text-muted-foreground">{chunk.text}</pre>
                    </div>
                  </div>
                ))}
              </div>
              {mockChunks.length < (doc.chunkCount || 0) && (
                <div className="mt-4 text-center">
                  <Button variant="outline">
                    Load More Chunks ({(doc.chunkCount || 0) - mockChunks.length} remaining)
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </PageContainer>
  )
}
