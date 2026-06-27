/**
 * Marketing Hub Reports Page
 * Generate, schedule, and download marketing reports
 */

import { useState } from 'react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Switch } from '@/components/ui/switch'
import {
  FileText,
  Download,
  Calendar,
  Clock,
  Plus,
  MoreHorizontal,
  Play,
  Trash2,
  Edit,
  Mail,
  RefreshCw,
  Loader2,
  FileBarChart,
  CheckCircle,
  AlertTriangle,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { format, formatDistanceToNow } from 'date-fns'
import {
  useReportTemplates,
  useGeneratedReports,
  useGeneratedReport,
  useGenerateReport,
  useReportSchedules,
  useCreateReportSchedule,
  useUpdateReportSchedule,
  useDeleteReportSchedule,
} from '@/hooks/api/useMarketingHub'
import type { ReportTemplate, GeneratedReport, ReportSchedule, CreateScheduleInput } from '@/types/marketing-hub'

const reportStatusColors: Record<GeneratedReport['status'], string> = {
  pending: 'text-yellow-600 bg-yellow-100',
  processing: 'text-blue-600 bg-blue-100',
  ready: 'text-green-600 bg-green-100',
  expired: 'text-gray-600 bg-gray-100',
}

const reportStatusIcons: Record<GeneratedReport['status'], React.ElementType> = {
  pending: Clock,
  processing: Loader2,
  ready: CheckCircle,
  expired: AlertTriangle,
}

const frequencyLabels: Record<ReportSchedule['frequency'], string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
}

function ReportTemplateCard({
  template,
  onGenerate,
  isGenerating,
}: {
  template: ReportTemplate
  onGenerate: () => void
  isGenerating: boolean
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <FileBarChart className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>{template.name}</CardTitle>
              <CardDescription className="text-xs mt-0.5">{template.description}</CardDescription>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex flex-wrap gap-1.5 mb-3">
          {template.sections.slice(0, 4).map((section) => (
            <Badge key={section.id} variant="secondary" className="text-[10px]">
              {section.title}
            </Badge>
          ))}
          {template.sections.length > 4 && (
            <Badge variant="secondary" className="text-[10px]">
              +{template.sections.length - 4} more
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={onGenerate} disabled={isGenerating} className="flex-1 gap-1.5">
            {isGenerating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                Generate
              </>
            )}
          </Button>
          {template.schedulable && (
            <Badge variant="outline" className="text-[10px]">
              <Calendar className="h-3 w-3 mr-1" />
              Schedulable
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function GeneratedReportRow({ report }: { report: GeneratedReport }) {
  const StatusIcon = reportStatusIcons[report.status]
  const isProcessing = report.status === 'pending' || report.status === 'processing'

  // Auto-refresh if processing
  const { data: liveReport } = useGeneratedReport(isProcessing ? report.reportId : '')

  const currentReport = liveReport || report

  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">{currentReport.templateId}</span>
        </div>
      </TableCell>
      <TableCell>
        <Badge className={cn('gap-1', reportStatusColors[currentReport.status])}>
          <StatusIcon className={cn('h-3 w-3', currentReport.status === 'processing' && 'animate-spin')} />
          <span className="capitalize">{currentReport.status}</span>
        </Badge>
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {formatDistanceToNow(new Date(currentReport.generatedAt), { addSuffix: true })}
      </TableCell>
      <TableCell>
        {currentReport.status === 'ready' && currentReport.downloadUrl && (
          <Button variant="ghost" size="sm" asChild className="gap-1.5">
            <a href={currentReport.downloadUrl} target="_blank" rel="noopener noreferrer">
              <Download className="h-3.5 w-3.5" />
              Download
            </a>
          </Button>
        )}
      </TableCell>
    </TableRow>
  )
}

function ScheduleRow({
  schedule,
  onToggle,
  onEdit,
  onDelete,
}: {
  schedule: ReportSchedule
  onToggle: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">{schedule.templateId}</span>
        </div>
      </TableCell>
      <TableCell>
        <Badge variant="outline" className="text-[10px]">
          {frequencyLabels[schedule.frequency]}
        </Badge>
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {format(new Date(schedule.nextRun), 'MMM d, yyyy h:mm a')}
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-1">
          <Mail className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-xs text-muted-foreground">{schedule.recipients.length}</span>
        </div>
      </TableCell>
      <TableCell>
        <Switch checked={schedule.isActive} onCheckedChange={onToggle} />
      </TableCell>
      <TableCell>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onEdit}>
              <Edit className="h-4 w-4 mr-2" />
              Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onDelete} className="text-red-600">
              <Trash2 className="h-4 w-4 mr-2" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  )
}

function CreateScheduleDialog({
  open,
  onOpenChange,
  templates,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  templates?: ReportTemplate[]
}) {
  const createSchedule = useCreateReportSchedule()

  const [formData, setFormData] = useState<Partial<CreateScheduleInput>>({
    templateId: '',
    frequency: 'weekly',
    hour: 9,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    recipients: [],
  })
  const [recipientInput, setRecipientInput] = useState('')

  const schedulableTemplates = templates?.filter((t) => t.schedulable) || []

  const handleAddRecipient = () => {
    if (recipientInput && !formData.recipients?.includes(recipientInput)) {
      setFormData({
        ...formData,
        recipients: [...(formData.recipients || []), recipientInput],
      })
      setRecipientInput('')
    }
  }

  const handleRemoveRecipient = (email: string) => {
    setFormData({
      ...formData,
      recipients: formData.recipients?.filter((r) => r !== email) || [],
    })
  }

  const handleSubmit = async () => {
    if (!formData.templateId || !formData.recipients?.length) return

    await createSchedule.mutateAsync(formData as CreateScheduleInput)
    onOpenChange(false)
    setFormData({
      templateId: '',
      frequency: 'weekly',
      hour: 9,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      recipients: [],
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Schedule Report</DialogTitle>
          <DialogDescription>Set up automatic report generation and delivery.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Report Template</Label>
            <Select value={formData.templateId} onValueChange={(v) => setFormData({ ...formData, templateId: v })}>
              <SelectTrigger>
                <SelectValue placeholder="Select a template" />
              </SelectTrigger>
              <SelectContent>
                {schedulableTemplates.map((template) => (
                  <SelectItem key={template.id} value={template.id}>
                    {template.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Frequency</Label>
              <Select
                value={formData.frequency}
                onValueChange={(v) => setFormData({ ...formData, frequency: v as 'daily' | 'weekly' | 'monthly' })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Time (Hour)</Label>
              <Select
                value={String(formData.hour)}
                onValueChange={(v) => setFormData({ ...formData, hour: parseInt(v) })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 24 }, (_, i) => (
                    <SelectItem key={i} value={String(i)}>
                      {i.toString().padStart(2, '0')}:00
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {formData.frequency === 'weekly' && (
            <div className="space-y-2">
              <Label>Day of Week</Label>
              <Select
                value={String(formData.dayOfWeek || 1)}
                onValueChange={(v) => setFormData({ ...formData, dayOfWeek: parseInt(v) })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Sunday</SelectItem>
                  <SelectItem value="1">Monday</SelectItem>
                  <SelectItem value="2">Tuesday</SelectItem>
                  <SelectItem value="3">Wednesday</SelectItem>
                  <SelectItem value="4">Thursday</SelectItem>
                  <SelectItem value="5">Friday</SelectItem>
                  <SelectItem value="6">Saturday</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {formData.frequency === 'monthly' && (
            <div className="space-y-2">
              <Label>Day of Month</Label>
              <Select
                value={String(formData.dayOfMonth || 1)}
                onValueChange={(v) => setFormData({ ...formData, dayOfMonth: parseInt(v) })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 28 }, (_, i) => (
                    <SelectItem key={i + 1} value={String(i + 1)}>
                      {i + 1}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label>Recipients</Label>
            <div className="flex gap-2">
              <Input
                type="email"
                placeholder="email@example.com"
                value={recipientInput}
                onChange={(e) => setRecipientInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddRecipient())}
              />
              <Button type="button" variant="outline" onClick={handleAddRecipient}>
                Add
              </Button>
            </div>
            {formData.recipients && formData.recipients.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {formData.recipients.map((email) => (
                  <Badge key={email} variant="secondary" className="gap-1">
                    {email}
                    <button onClick={() => handleRemoveRecipient(email)} className="ml-1 hover:text-red-600">
                      &times;
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!formData.templateId || !formData.recipients?.length || createSchedule.isPending}
          >
            {createSchedule.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
            Create Schedule
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default function ReportsPage() {
  const [activeTab, setActiveTab] = useState<'templates' | 'generated' | 'schedules'>('templates')
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false)
  const [generatingTemplate, setGeneratingTemplate] = useState<string | null>(null)

  const { data: templates, isLoading: templatesLoading } = useReportTemplates()
  const { data: reports, isLoading: reportsLoading, refetch: refetchReports } = useGeneratedReports()
  const { data: schedules, isLoading: schedulesLoading } = useReportSchedules()

  const generateReport = useGenerateReport()
  const updateSchedule = useUpdateReportSchedule()
  const deleteSchedule = useDeleteReportSchedule()

  const handleGenerate = async (templateId: string) => {
    setGeneratingTemplate(templateId)
    try {
      await generateReport.mutateAsync({ templateId })
      refetchReports()
    } finally {
      setGeneratingTemplate(null)
    }
  }

  const handleToggleSchedule = async (schedule: ReportSchedule) => {
    await updateSchedule.mutateAsync({
      id: schedule.scheduleId,
      data: { isActive: !schedule.isActive },
    })
  }

  const handleDeleteSchedule = async (scheduleId: string) => {
    await deleteSchedule.mutateAsync(scheduleId)
  }

  return (
    <PageContainer className="space-y-6">
      <PageTitle
        title="Reports"
        description="Generate and schedule marketing reports"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => refetchReports()} className="gap-1.5">
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
            <Button size="sm" onClick={() => setScheduleDialogOpen(true)} className="gap-1.5">
              <Plus className="h-3.5 w-3.5" />
              Schedule Report
            </Button>
          </div>
        }
      />

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
        <TabsList>
          <TabsTrigger value="templates" className="gap-1.5">
            <FileBarChart className="h-3.5 w-3.5" />
            Templates
          </TabsTrigger>
          <TabsTrigger value="generated" className="gap-1.5">
            <FileText className="h-3.5 w-3.5" />
            Generated
          </TabsTrigger>
          <TabsTrigger value="schedules" className="gap-1.5">
            <Calendar className="h-3.5 w-3.5" />
            Schedules
          </TabsTrigger>
        </TabsList>

        <TabsContent value="templates" className="mt-4">
          {templatesLoading ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-40" />
              ))}
            </div>
          ) : templates?.length ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {templates.map((template) => (
                <ReportTemplateCard
                  key={template.id}
                  template={template}
                  onGenerate={() => handleGenerate(template.id)}
                  isGenerating={generatingTemplate === template.id}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <FileBarChart className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p className="text-sm">No report templates available</p>
              <p className="text-xs mt-1">Report templates will be configured by your administrator</p>
            </div>
          )}
        </TabsContent>

        <TabsContent value="generated" className="mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Generated Reports</CardTitle>
              <CardDescription className="text-xs">Recently generated reports and their status</CardDescription>
            </CardHeader>
            <CardContent>
              {reportsLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : reports?.length ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Report</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Generated</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reports.map((report) => (
                      <GeneratedReportRow key={report.reportId} report={report} />
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No reports generated yet</p>
                  <p className="text-xs mt-1">Generate a report from the Templates tab</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="schedules" className="mt-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Scheduled Reports</CardTitle>
                  <CardDescription className="text-xs">Automatic report generation schedules</CardDescription>
                </div>
                <Button size="sm" onClick={() => setScheduleDialogOpen(true)} className="gap-1.5">
                  <Plus className="h-3.5 w-3.5" />
                  New Schedule
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {schedulesLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : schedules?.length ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Report</TableHead>
                      <TableHead>Frequency</TableHead>
                      <TableHead>Next Run</TableHead>
                      <TableHead>Recipients</TableHead>
                      <TableHead>Active</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {schedules.map((schedule) => (
                      <ScheduleRow
                        key={schedule.scheduleId}
                        schedule={schedule}
                        onToggle={() => handleToggleSchedule(schedule)}
                        onEdit={() => {
                          /* TODO: Edit dialog */
                        }}
                        onDelete={() => handleDeleteSchedule(schedule.scheduleId)}
                      />
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <Calendar className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No scheduled reports</p>
                  <p className="text-xs mt-1">Schedule automatic report delivery</p>
                  <Button size="sm" variant="outline" className="mt-3" onClick={() => setScheduleDialogOpen(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Schedule
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <CreateScheduleDialog open={scheduleDialogOpen} onOpenChange={setScheduleDialogOpen} templates={templates} />
    </PageContainer>
  )
}
