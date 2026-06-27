import { useState } from 'react'
import { Download, Upload, Shield, Loader2, CheckCircle, XCircle } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { SettingsPageWrapper } from '@/components/settings'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { DatePicker } from '@/components/ui/date-picker'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Progress } from '@/components/ui/progress'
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
import {
  useCreateExport,
  useExportJobStatus,
  useImportData,
  useGdprDataAccess,
  useGdprDataDelete,
  useDataRetentionStats,
} from '@/hooks/api/useSettings'
import { toast } from 'sonner'

const EXPORT_ENTITIES = [
  { id: 'contacts', label: 'Contacts' },
  { id: 'companies', label: 'Companies' },
  { id: 'deals', label: 'Deals' },
  { id: 'invoices', label: 'Invoices' },
  { id: 'products', label: 'Products' },
  { id: 'activities', label: 'Activities' },
]

/**
 * Data Management page with Export, Import, and GDPR tabs.
 *
 * Features:
 * - Export data to CSV/JSON
 * - Import data from CSV/JSON
 * - GDPR data access and deletion requests
 * - Data retention statistics
 */
export default function DataManagementPage() {
  const [activeTab, setActiveTab] = useState('export')

  return (
    <SettingsPageWrapper
      title="Data Management"
      description="Export, import, and manage your data"
      breadcrumbs={[{ label: 'Data Management' }]}
    >
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-6">
          <TabsTrigger value="export">Export</TabsTrigger>
          <TabsTrigger value="import">Import</TabsTrigger>
          <TabsTrigger value="gdpr">GDPR</TabsTrigger>
        </TabsList>

        <TabsContent value="export" className="mt-0">
          <ExportTab />
        </TabsContent>

        <TabsContent value="import" className="mt-0">
          <ImportTab />
        </TabsContent>

        <TabsContent value="gdpr" className="mt-0">
          <GdprTab />
        </TabsContent>
      </Tabs>
    </SettingsPageWrapper>
  )
}

/**
 * Export Tab - Export data to CSV/JSON
 */
function ExportTab() {
  const createExport = useCreateExport()
  const [selectedEntities, setSelectedEntities] = useState<string[]>(['contacts'])
  const [format, setFormat] = useState<'csv' | 'json'>('csv')
  const [includeDeleted, setIncludeDeleted] = useState(false)
  const [dateRange, setDateRange] = useState({ start: '', end: '' })
  const [jobId, setJobId] = useState<string | null>(null)

  // Poll job status when jobId is set
  const { data: exportJob } = useExportJobStatus(jobId)

  const handleExport = () => {
    if (selectedEntities.length === 0) {
      toast.error('Select at least one entity to export')
      return
    }

    // Reset previous job
    setJobId(null)

    createExport.mutate(
      {
        entities: selectedEntities,
        format,
        includeDeleted,
        dateRange: dateRange.start && dateRange.end ? dateRange : undefined,
      },
      {
        onSuccess: (job) => {
          setJobId(job.jobId)
          if (job.status === 'completed' && job.downloadUrl) {
            toast.success('Export complete! Click download to get your file.')
          } else if (job.status === 'pending' || job.status === 'processing') {
            toast.info('Export started. This may take a few minutes for large datasets.')
          }
        },
        onError: () => {
          toast.error('Failed to start export')
        },
      }
    )
  }

  const handleDownload = () => {
    if (!exportJob?.downloadUrl) return
    // GCS signed URL - can open directly
    window.open(exportJob.downloadUrl, '_blank')
  }

  const toggleEntity = (entityId: string) => {
    setSelectedEntities((prev) =>
      prev.includes(entityId) ? prev.filter((id) => id !== entityId) : [...prev, entityId]
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Export Data</CardTitle>
          <CardDescription>Download your data in CSV or JSON format</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Entity Selection */}
          <div className="space-y-2">
            <Label>Select Entities</Label>
            <div className="border rounded-lg p-3 space-y-2">
              {EXPORT_ENTITIES.map((entity) => (
                <div key={entity.id} className="flex items-center gap-2">
                  <Checkbox
                    id={entity.id}
                    checked={selectedEntities.includes(entity.id)}
                    onCheckedChange={() => toggleEntity(entity.id)}
                  />
                  <Label htmlFor={entity.id} className="text-sm font-normal cursor-pointer">
                    {entity.label}
                  </Label>
                </div>
              ))}
            </div>
          </div>

          {/* Format Selection */}
          <div className="space-y-2">
            <Label htmlFor="format">Format</Label>
            <Select value={format} onValueChange={(val) => setFormat(val as 'csv' | 'json')}>
              <SelectTrigger id="format">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="csv">CSV</SelectItem>
                <SelectItem value="json">JSON</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Date Range */}
          <div className="space-y-2">
            <Label>Date Range (optional)</Label>
            <div className="flex gap-2">
              <DatePicker
                value={dateRange.start}
                onChange={(date) => setDateRange({ ...dateRange, start: date || '' })}
                placeholder="Start date"
              />
              <DatePicker
                value={dateRange.end}
                onChange={(date) => setDateRange({ ...dateRange, end: date || '' })}
                placeholder="End date"
              />
            </div>
          </div>

          {/* Include Deleted */}
          <div className="flex items-center gap-2">
            <Checkbox
              id="include-deleted"
              checked={includeDeleted}
              onCheckedChange={(checked) => setIncludeDeleted(checked as boolean)}
            />
            <Label htmlFor="include-deleted" className="text-sm font-normal cursor-pointer">
              Include deleted records
            </Label>
          </div>

          {/* Export Button */}
          <Button onClick={handleExport} disabled={createExport.isPending} className="w-full">
            {createExport.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Exporting...
              </>
            ) : (
              <>
                <Download className="mr-2 h-4 w-4" />
                Export Data
              </>
            )}
          </Button>

          {/* Export Status (appears after export starts) */}
          {exportJob && (
            <Card>
              <CardHeader>
                <CardTitle>Export Status</CardTitle>
              </CardHeader>
              <CardContent>
                {exportJob.status === 'processing' && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Processing... {exportJob.progress}%</span>
                    </div>
                    <Progress value={exportJob.progress} />
                    <p className="text-sm text-muted-foreground">
                      {exportJob.processedRecords} of {exportJob.totalRecords} records
                    </p>
                  </div>
                )}

                {exportJob.status === 'pending' && (
                  <div className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Queued... waiting to start</span>
                  </div>
                )}

                {exportJob.status === 'completed' && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-green-600">
                      <CheckCircle className="h-4 w-4" />
                      <span>Export complete!</span>
                    </div>
                    <Button onClick={handleDownload}>
                      <Download className="h-4 w-4 mr-2" />
                      Download
                    </Button>
                    {exportJob.expiresAt && (
                      <p className="text-sm text-muted-foreground">
                        Link expires {formatDistanceToNow(new Date(exportJob.expiresAt), { addSuffix: true })}
                      </p>
                    )}
                  </div>
                )}

                {exportJob.status === 'failed' && (
                  <div className="flex items-center gap-2 text-red-600">
                    <XCircle className="h-4 w-4" />
                    <span>Export failed: {exportJob.error}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

/**
 * Import Tab - Import data from CSV/JSON
 */
function ImportTab() {
  const importData = useImportData()
  const [entity, setEntity] = useState<'contacts' | 'companies' | 'products'>('contacts')
  const [file, setFile] = useState<File | null>(null)
  const [importResult, setImportResult] = useState<{
    success: boolean
    totalRows: number
    imported: number
    skipped: number
    errors: Array<{ row: number; error: string }>
  } | null>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      setFile(selectedFile)
      setImportResult(null)
    }
  }

  const handleImport = async () => {
    if (!file) {
      toast.error('Select a file to import')
      return
    }

    // Parse file content
    const text = await file.text()
    let data: Array<Record<string, unknown>>

    try {
      if (file.name.endsWith('.json')) {
        data = JSON.parse(text)
      } else {
        // Simple CSV parsing (in production, use a proper CSV parser)
        const lines = text.split('\n')
        const headers = lines[0].split(',')
        data = lines.slice(1).map((line) => {
          const values = line.split(',')
          return headers.reduce(
            (obj, header, i) => {
              obj[header.trim()] = values[i]?.trim()
              return obj
            },
            {} as Record<string, unknown>
          )
        })
      }
    } catch (_error) {
      toast.error('Failed to parse file')
      return
    }

    importData.mutate(
      { entity, data },
      {
        onSuccess: (result) => {
          setImportResult(result)
          toast.success(`Imported ${result.imported} of ${result.totalRows} rows`)
        },
        onError: () => {
          toast.error('Failed to import data')
        },
      }
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Import Data</CardTitle>
          <CardDescription>Upload CSV or JSON files to import data</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Entity Selection */}
          <div className="space-y-2">
            <Label htmlFor="import-entity">Entity Type</Label>
            <Select value={entity} onValueChange={(val) => setEntity(val as typeof entity)}>
              <SelectTrigger id="import-entity">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="contacts">Contacts</SelectItem>
                <SelectItem value="companies">Companies</SelectItem>
                <SelectItem value="products">Products</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* File Upload */}
          <div className="space-y-2">
            <Label htmlFor="file">File</Label>
            <Input id="file" type="file" accept=".csv,.json" onChange={handleFileChange} />
            {file && <p className="text-sm text-muted-foreground">Selected: {file.name}</p>}
          </div>

          {/* Import Button */}
          <Button onClick={handleImport} disabled={!file || importData.isPending} className="w-full">
            {importData.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Importing...
              </>
            ) : (
              <>
                <Upload className="mr-2 h-4 w-4" />
                Import Data
              </>
            )}
          </Button>

          {/* Import Results */}
          {importResult && (
            <div className="border rounded-lg p-3 space-y-2">
              <div className="font-medium">Import Results</div>
              <div className="text-sm space-y-1">
                <div>Total rows: {importResult.totalRows}</div>
                <div className="text-green-600">Imported: {importResult.imported}</div>
                <div className="text-yellow-600">Skipped: {importResult.skipped}</div>
                {importResult.errors.length > 0 && (
                  <div className="text-destructive">
                    Errors: {importResult.errors.length}
                    <div className="ml-4 mt-1 space-y-1">
                      {importResult.errors.slice(0, 5).map((error, i) => (
                        <div key={i} className="text-xs">
                          Row {error.row}: {error.error}
                        </div>
                      ))}
                      {importResult.errors.length > 5 && (
                        <div className="text-xs">... and {importResult.errors.length - 5} more errors</div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

/**
 * GDPR Tab - Data access and deletion requests
 */
function GdprTab() {
  const { data: stats } = useDataRetentionStats()
  const gdprAccess = useGdprDataAccess()
  const gdprDelete = useGdprDataDelete()

  const [accessEmail, setAccessEmail] = useState('')
  const [deleteEmail, setDeleteEmail] = useState('')
  const [deleteConfirmEmail, setDeleteConfirmEmail] = useState('')
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)

  const handleDataAccess = () => {
    if (!accessEmail) {
      toast.error('Enter an email address')
      return
    }

    gdprAccess.mutate(accessEmail, {
      onSuccess: () => {
        toast.success('Data access report generated')
        setAccessEmail('')
      },
      onError: () => {
        toast.error('Failed to generate data access report')
      },
    })
  }

  const handleDataDelete = () => {
    if (deleteEmail !== deleteConfirmEmail) {
      toast.error('Email addresses do not match')
      return
    }

    gdprDelete.mutate(deleteEmail, {
      onSuccess: () => {
        toast.success('Data deletion request processed')
        setDeleteEmail('')
        setDeleteConfirmEmail('')
        setShowDeleteDialog(false)
      },
      onError: () => {
        toast.error('Failed to process deletion request')
      },
    })
  }

  return (
    <div className="space-y-6">
      {/* Data Access Request */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Data Access Request
          </CardTitle>
          <CardDescription>Generate a report of all data for a contact</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="access-email">Email Address</Label>
            <Input
              id="access-email"
              type="email"
              placeholder="contact@example.com"
              value={accessEmail}
              onChange={(e) => setAccessEmail(e.target.value)}
            />
          </div>
          <Button onClick={handleDataAccess} disabled={gdprAccess.isPending} className="w-full">
            {gdprAccess.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Download className="mr-2 h-4 w-4" />
                Generate Report
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Data Deletion Request */}
      <Card>
        <CardHeader>
          <CardTitle className="text-destructive">Data Deletion Request</CardTitle>
          <CardDescription>Permanently delete all data for a contact</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-yellow-50 dark:bg-yellow-950 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3">
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              <strong>Warning:</strong> This action is permanent and cannot be undone. All data associated with this
              contact will be permanently deleted.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="delete-email">Email Address</Label>
            <Input
              id="delete-email"
              type="email"
              placeholder="contact@example.com"
              value={deleteEmail}
              onChange={(e) => setDeleteEmail(e.target.value)}
            />
          </div>
          <Button
            variant="destructive"
            onClick={() => setShowDeleteDialog(true)}
            disabled={!deleteEmail}
            className="w-full"
          >
            Request Deletion
          </Button>
        </CardContent>
      </Card>

      {/* Data Retention Statistics */}
      {stats && (
        <Card>
          <CardHeader>
            <CardTitle>Data Retention Statistics</CardTitle>
            <CardDescription>Overview of your data retention</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Total Contacts</div>
                <div className="text-xl font-bold">{stats.totalContacts.toLocaleString()}</div>
              </div>
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Deleted Contacts</div>
                <div className="text-xl font-bold">{stats.deletedContacts.toLocaleString()}</div>
              </div>
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Inactive (30 days)</div>
                <div className="text-xl font-bold">{stats.inactiveContacts30d.toLocaleString()}</div>
              </div>
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Inactive (90 days)</div>
                <div className="text-xl font-bold">{stats.inactiveContacts90d.toLocaleString()}</div>
              </div>
              <div className="space-y-1">
                <div className="text-sm text-muted-foreground">Old (1 year+)</div>
                <div className="text-xl font-bold">{stats.oldContacts1y.toLocaleString()}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Data Deletion</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete all data for this contact. Type the email address again to confirm.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <Input
              type="email"
              placeholder="Type email to confirm"
              value={deleteConfirmEmail}
              onChange={(e) => setDeleteConfirmEmail(e.target.value)}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDataDelete}
              disabled={deleteEmail !== deleteConfirmEmail || gdprDelete.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {gdprDelete.isPending ? 'Deleting...' : 'Delete Data'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
