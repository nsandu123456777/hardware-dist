import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Mail,
  Plus,
  Search,
  MoreHorizontal,
  Edit,
  Trash2,
  Copy,
  Loader2,
  ArrowLeft,
  AlertCircle,
  RefreshCw,
} from 'lucide-react'
import { toast } from 'sonner'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useEmailTemplates, useDeleteEmailTemplate, useDuplicateEmailTemplate } from '@/hooks/api/useEmailTemplates'
import { formatDate } from '@/utils/format'
import type { EmailTemplate } from '@/types/email-template'

const TEMPLATE_TYPES = [
  { value: 'all', label: 'All Types' },
  { value: 'service_reminder', label: 'Service Reminder' },
  { value: 'inventory_alert', label: 'Inventory Alert' },
  { value: 'promotional', label: 'Promotional' },
  { value: 'lease_maturity', label: 'Lease Maturity' },
  { value: 'deal_followup', label: 'Deal Follow-up' },
  { value: 'recall_notification', label: 'Recall Notification' },
  { value: 'seasonal', label: 'Seasonal' },
]

export default function EmailTemplates() {
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [templateToDelete, setTemplateToDelete] = useState<EmailTemplate | null>(null)

  // API queries
  const { data: templates = [], isLoading, error, refetch } = useEmailTemplates()
  const deleteTemplate = useDeleteEmailTemplate()
  const duplicateTemplate = useDuplicateEmailTemplate()

  // Filter templates
  const filteredTemplates = templates.filter((template) => {
    const matchesSearch =
      !searchQuery ||
      template.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      template.subject.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesType = typeFilter === 'all' || template.type === typeFilter
    return matchesSearch && matchesType
  })

  const handleCreateNew = () => {
    navigate('/campaigns/templates/new')
  }

  const handleEdit = (template: EmailTemplate) => {
    navigate(`/campaigns/templates/${template.id}`)
  }

  const handleDuplicate = async (template: EmailTemplate) => {
    try {
      await duplicateTemplate.mutateAsync(template.id)
      toast.success('Template duplicated successfully')
    } catch (error) {
      toast.error('Failed to duplicate template')
      console.error('Duplicate error:', error)
    }
  }

  const handleDeleteClick = (template: EmailTemplate) => {
    setTemplateToDelete(template)
    setDeleteDialogOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (!templateToDelete) return

    try {
      await deleteTemplate.mutateAsync(templateToDelete.id)
      toast.success('Template deleted successfully')
      setDeleteDialogOpen(false)
      setTemplateToDelete(null)
    } catch (error) {
      toast.error('Failed to delete template')
      console.error('Delete error:', error)
    }
  }

  return (
    <>
      <PageContainer className="space-y-6">
        <PageTitle
          title="Email Templates"
          description="Create and manage email templates for campaigns"
          actions={
            <>
              <Button variant="outline" onClick={() => navigate('/campaigns')}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Campaigns
              </Button>
              <Button onClick={handleCreateNew}>
                <Plus className="mr-2 h-4 w-4" />
                Create Template
              </Button>
            </>
          }
        />
        <div className="space-y-4">
          {/* Search and Filters */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search templates..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="Filter by type" />
              </SelectTrigger>
              <SelectContent>
                {TEMPLATE_TYPES.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Templates List */}
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <AlertCircle className="h-10 w-10 text-destructive mb-4" />
              <h3 className="text-lg font-medium">Failed to load templates</h3>
              <p className="text-sm text-muted-foreground mt-1 mb-4">
                There was an error loading your email templates. Please try again.
              </p>
              <Button variant="outline" onClick={() => refetch()}>
                <RefreshCw className="mr-2 h-4 w-4" />
                Retry
              </Button>
            </div>
          ) : filteredTemplates.length === 0 ? (
            <EmptyState
              icon={Mail}
              title={searchQuery || typeFilter !== 'all' ? 'No templates found' : 'No email templates yet'}
              description={
                searchQuery || typeFilter !== 'all'
                  ? 'Try adjusting your search or filters'
                  : 'Create your first email template to start sending campaigns'
              }
              action={
                !searchQuery && typeFilter === 'all'
                  ? {
                      label: 'Create Template',
                      onClick: handleCreateNew,
                    }
                  : undefined
              }
            />
          ) : (
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Updated</TableHead>
                    <TableHead className="w-[50px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredTemplates.map((template) => (
                    <TableRow key={template.id}>
                      <TableCell className="font-medium">
                        {template.name}
                        {template.isDefault && (
                          <Badge variant="secondary" className="ml-2">
                            Default
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="max-w-xs truncate text-muted-foreground">{template.subject}</TableCell>
                      <TableCell>
                        {template.type ? (
                          <Badge variant="outline">
                            {TEMPLATE_TYPES.find((t) => t.value === template.type)?.label || template.type}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={template.isActive ? 'default' : 'secondary'}>
                          {template.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{formatDate(template.updatedAt)}</TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                              <span className="sr-only">Open menu</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleEdit(template)}>
                              <Edit className="h-3.5 w-3.5" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDuplicate(template)}>
                              <Copy className="h-3.5 w-3.5" />
                              Duplicate
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => handleDeleteClick(template)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </PageContainer>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Email Template</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{templateToDelete?.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
