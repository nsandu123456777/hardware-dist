import { useState, useEffect } from 'react'
import { Loader2, Settings, Clock, FileText, Bell, Building2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { useBranch, useUpdateBranch } from '@/hooks/api/useBranches'
import { toast } from 'sonner'
import type { BusinessHours, DayHours } from '@/types/branch'

// Types for test drive settings (matches backend schema)
interface TestDriveSettings {
  defaultDuration: number
  bufferBetween: number
  minNotice: number // hours
  maxAdvance: number // days
  autoAssignStrategy: 'round_robin' | 'load_balanced' | 'weighted' | 'manual'
  licenseCapture: {
    requireLicenseNumber: boolean
    requireLicenseCode: boolean
    requireExpiryDate: boolean
    requireLicenseUpload: boolean
    blockExpiredLicense: boolean
  }
  indemnity: {
    requireAcceptance: boolean
    termsUrl?: string
    termsVersion: string
  }
  preDriveSurvey: {
    showPurchaseTimeline: boolean
    showFinancingPreference: boolean
    showTradeInQuestion: boolean
    showVehiclePreferences: boolean
    showMarketingAttribution: boolean
  }
  sendConfirmationEmail: boolean
  sendReminderSms: boolean
  reminderHoursBefore: number
}

const DEFAULT_TEST_DRIVE_SETTINGS: TestDriveSettings = {
  defaultDuration: 30,
  bufferBetween: 15,
  minNotice: 1, // 1 hour minimum notice by default
  maxAdvance: 30,
  autoAssignStrategy: 'round_robin',
  licenseCapture: {
    requireLicenseNumber: true,
    requireLicenseCode: true,
    requireExpiryDate: true,
    requireLicenseUpload: false,
    blockExpiredLicense: true,
  },
  indemnity: {
    requireAcceptance: true,
    termsVersion: '1.0',
  },
  preDriveSurvey: {
    showPurchaseTimeline: true,
    showFinancingPreference: true,
    showTradeInQuestion: true,
    showVehiclePreferences: false,
    showMarketingAttribution: true,
  },
  sendConfirmationEmail: true,
  sendReminderSms: false,
  reminderHoursBefore: 24,
}

const DEFAULT_BUSINESS_HOURS: BusinessHours = {
  monday: { open: '08:00', close: '17:00' },
  tuesday: { open: '08:00', close: '17:00' },
  wednesday: { open: '08:00', close: '17:00' },
  thursday: { open: '08:00', close: '17:00' },
  friday: { open: '08:00', close: '17:00' },
  saturday: { open: '08:00', close: '13:00', closed: false },
  sunday: { open: '09:00', close: '13:00', closed: true },
}

const DAYS_OF_WEEK = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const
type DayOfWeek = (typeof DAYS_OF_WEEK)[number]

const DAY_LABELS: Record<DayOfWeek, string> = {
  monday: 'Monday',
  tuesday: 'Tuesday',
  wednesday: 'Wednesday',
  thursday: 'Thursday',
  friday: 'Friday',
  saturday: 'Saturday',
  sunday: 'Sunday',
}

// Generate time options in 30-minute increments
const TIME_OPTIONS = Array.from({ length: 24 * 2 }, (_, i) => {
  const hours = Math.floor(i / 2)
  const minutes = (i % 2) * 30
  const value = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
  return { value, label: value }
})

interface TestDriveSettingsDialogProps {
  branchId: string
  trigger?: React.ReactNode
}

export function TestDriveSettingsDialog({ branchId, trigger }: TestDriveSettingsDialogProps) {
  const [open, setOpen] = useState(false)
  const [activeTab, setActiveTab] = useState('hours')
  const [businessHours, setBusinessHours] = useState<BusinessHours>(DEFAULT_BUSINESS_HOURS)
  const [settings, setSettings] = useState<TestDriveSettings>(DEFAULT_TEST_DRIVE_SETTINGS)
  const [hasChanges, setHasChanges] = useState(false)

  const { data: branch, isLoading: isLoadingBranch } = useBranch(branchId)
  const updateBranch = useUpdateBranch()

  // Load branch data when dialog opens
  useEffect(() => {
    if (branch && open) {
      // Load business hours
      if (branch.businessHours) {
        setBusinessHours({ ...DEFAULT_BUSINESS_HOURS, ...branch.businessHours })
      }
      // Load test drive settings from branch.settings.testDrive
      const branchSettings = branch.settings as { testDrive?: Partial<TestDriveSettings> } | undefined
      if (branchSettings?.testDrive) {
        setSettings({ ...DEFAULT_TEST_DRIVE_SETTINGS, ...branchSettings.testDrive })
      }
      setHasChanges(false)
    }
  }, [branch, open])

  const handleSave = async () => {
    try {
      await updateBranch.mutateAsync({
        id: branchId,
        data: {
          businessHours,
          settings: {
            ...(branch?.settings as Record<string, unknown>),
            testDrive: settings,
          },
        } as Parameters<typeof updateBranch.mutateAsync>[0]['data'],
      })
      toast.success('Test drive settings saved')
      setHasChanges(false)
    } catch {
      toast.error('Failed to save settings')
    }
  }

  const updateBusinessHours = (day: DayOfWeek, field: keyof DayHours, value: string | boolean) => {
    setBusinessHours((prev) => ({
      ...prev,
      [day]: {
        ...prev[day],
        [field]: value,
      },
    }))
    setHasChanges(true)
  }

  const toggleDayClosed = (day: DayOfWeek) => {
    setBusinessHours((prev) => ({
      ...prev,
      [day]: {
        ...prev[day],
        closed: !prev[day]?.closed,
      },
    }))
    setHasChanges(true)
  }

  const updateSettings = <K extends keyof TestDriveSettings>(key: K, value: TestDriveSettings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }))
    setHasChanges(true)
  }

  const updateNestedSettings = <K extends 'licenseCapture' | 'indemnity' | 'preDriveSurvey'>(
    parent: K,
    key: keyof TestDriveSettings[K],
    value: boolean | string
  ) => {
    setSettings((prev) => ({
      ...prev,
      [parent]: {
        ...prev[parent],
        [key]: value,
      },
    }))
    setHasChanges(true)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" size="sm">
            <Settings className="h-4 w-4 mr-2" />
            Settings
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="h-4 w-4" />
            Test Drive Settings
            {branch && <span className="text-muted-foreground font-normal text-sm">- {branch.name}</span>}
          </DialogTitle>
          <DialogDescription>
            Configure availability and booking rules for test drives at this branch.
          </DialogDescription>
        </DialogHeader>

        {isLoadingBranch ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 overflow-hidden flex flex-col">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="hours" className="gap-1.5">
                <Clock className="h-4 w-4" />
                <span className="hidden sm:inline">Hours</span>
              </TabsTrigger>
              <TabsTrigger value="rules" className="gap-1.5">
                <Settings className="h-4 w-4" />
                <span className="hidden sm:inline">Rules</span>
              </TabsTrigger>
              <TabsTrigger value="compliance" className="gap-1.5">
                <FileText className="h-4 w-4" />
                <span className="hidden sm:inline">Compliance</span>
              </TabsTrigger>
              <TabsTrigger value="notifications" className="gap-1.5">
                <Bell className="h-4 w-4" />
                <span className="hidden sm:inline">Notifications</span>
              </TabsTrigger>
            </TabsList>

            <div className="flex-1 overflow-y-auto mt-4">
              {/* Business Hours Tab */}
              <TabsContent value="hours" className="mt-0 space-y-4">
                <p className="text-sm text-muted-foreground">
                  Set the operating hours when test drives can be booked at this branch.
                </p>
                <div className="space-y-3">
                  {DAYS_OF_WEEK.map((day) => {
                    const hours = businessHours[day]
                    const isClosed = hours?.closed ?? false

                    return (
                      <div key={day} className="flex items-center gap-3">
                        <div className="w-24">
                          <Button
                            variant={isClosed ? 'outline' : 'default'}
                            size="sm"
                            className="w-full"
                            onClick={() => toggleDayClosed(day)}
                          >
                            {DAY_LABELS[day].slice(0, 3)}
                          </Button>
                        </div>

                        {isClosed ? (
                          <div className="flex-1 flex items-center px-3 py-2 bg-muted/30 rounded-md border border-dashed">
                            <span className="text-sm text-muted-foreground">Closed</span>
                          </div>
                        ) : (
                          <div className="flex-1 flex items-center gap-2">
                            <Select
                              value={hours?.open || '08:00'}
                              onValueChange={(value) => updateBusinessHours(day, 'open', value)}
                            >
                              <SelectTrigger className="w-24">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {TIME_OPTIONS.map((opt) => (
                                  <SelectItem key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <span className="text-muted-foreground">to</span>
                            <Select
                              value={hours?.close || '17:00'}
                              onValueChange={(value) => updateBusinessHours(day, 'close', value)}
                            >
                              <SelectTrigger className="w-24">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {TIME_OPTIONS.map((opt) => (
                                  <SelectItem key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </TabsContent>

              {/* Booking Rules Tab */}
              <TabsContent value="rules" className="mt-0 space-y-6">
                <div className="space-y-4">
                  <div className="space-y-1">
                    <Label className="text-sm">Default Test Drive Duration</Label>
                    <Select
                      value={settings.defaultDuration.toString()}
                      onValueChange={(value) => updateSettings('defaultDuration', parseInt(value))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="15">15 minutes</SelectItem>
                        <SelectItem value="30">30 minutes</SelectItem>
                        <SelectItem value="45">45 minutes</SelectItem>
                        <SelectItem value="60">1 hour</SelectItem>
                        <SelectItem value="90">1.5 hours</SelectItem>
                        <SelectItem value="120">2 hours</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-sm">Buffer Between Test Drives</Label>
                    <p className="text-xs text-muted-foreground">Time needed between test drives for preparation</p>
                    <Select
                      value={settings.bufferBetween.toString()}
                      onValueChange={(value) => updateSettings('bufferBetween', parseInt(value))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">No buffer</SelectItem>
                        <SelectItem value="5">5 minutes</SelectItem>
                        <SelectItem value="10">10 minutes</SelectItem>
                        <SelectItem value="15">15 minutes</SelectItem>
                        <SelectItem value="30">30 minutes</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <Separator />

                  <div className="space-y-1">
                    <Label className="text-sm">Minimum Notice</Label>
                    <p className="text-xs text-muted-foreground">How far in advance customers must book</p>
                    <Select
                      value={settings.minNotice.toString()}
                      onValueChange={(value) => updateSettings('minNotice', parseInt(value))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">No minimum</SelectItem>
                        <SelectItem value="1">1 hour</SelectItem>
                        <SelectItem value="2">2 hours</SelectItem>
                        <SelectItem value="4">4 hours</SelectItem>
                        <SelectItem value="24">1 day</SelectItem>
                        <SelectItem value="48">2 days</SelectItem>
                        <SelectItem value="72">3 days</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-sm">Maximum Advance Booking</Label>
                    <p className="text-xs text-muted-foreground">How far in the future customers can book</p>
                    <Select
                      value={settings.maxAdvance.toString()}
                      onValueChange={(value) => updateSettings('maxAdvance', parseInt(value))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="7">1 week</SelectItem>
                        <SelectItem value="14">2 weeks</SelectItem>
                        <SelectItem value="30">1 month</SelectItem>
                        <SelectItem value="60">2 months</SelectItem>
                        <SelectItem value="90">3 months</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <Separator />

                  <div className="space-y-1">
                    <Label className="text-sm">Sales Rep Assignment Strategy</Label>
                    <p className="text-xs text-muted-foreground">How to auto-assign test drives to sales reps</p>
                    <Select
                      value={settings.autoAssignStrategy}
                      onValueChange={(value) =>
                        updateSettings('autoAssignStrategy', value as TestDriveSettings['autoAssignStrategy'])
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="round_robin">Round Robin</SelectItem>
                        <SelectItem value="load_balanced">Load Balanced</SelectItem>
                        <SelectItem value="weighted">Weighted (by performance)</SelectItem>
                        <SelectItem value="manual">Manual Assignment Only</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </TabsContent>

              {/* Compliance Tab */}
              <TabsContent value="compliance" className="mt-0 space-y-6">
                {/* License Capture */}
                <div className="space-y-3">
                  <div>
                    <p className="text-sm font-medium">Driver's License Requirements</p>
                    <p className="text-xs text-muted-foreground">SA legal requirements for test drives</p>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="requireLicenseNumber" className="text-sm font-normal">
                        Require license number
                      </Label>
                      <Switch
                        id="requireLicenseNumber"
                        checked={settings.licenseCapture.requireLicenseNumber}
                        onCheckedChange={(checked) =>
                          updateNestedSettings('licenseCapture', 'requireLicenseNumber', checked)
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="requireLicenseCode" className="text-sm font-normal">
                        Require license code (A, B, C, etc.)
                      </Label>
                      <Switch
                        id="requireLicenseCode"
                        checked={settings.licenseCapture.requireLicenseCode}
                        onCheckedChange={(checked) =>
                          updateNestedSettings('licenseCapture', 'requireLicenseCode', checked)
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="requireExpiryDate" className="text-sm font-normal">
                        Require expiry date
                      </Label>
                      <Switch
                        id="requireExpiryDate"
                        checked={settings.licenseCapture.requireExpiryDate}
                        onCheckedChange={(checked) =>
                          updateNestedSettings('licenseCapture', 'requireExpiryDate', checked)
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="requireLicenseUpload" className="text-sm font-normal">
                        Require license photo upload
                      </Label>
                      <Switch
                        id="requireLicenseUpload"
                        checked={settings.licenseCapture.requireLicenseUpload}
                        onCheckedChange={(checked) =>
                          updateNestedSettings('licenseCapture', 'requireLicenseUpload', checked)
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="blockExpiredLicense" className="text-sm font-normal">
                        Block bookings with expired license
                      </Label>
                      <Switch
                        id="blockExpiredLicense"
                        checked={settings.licenseCapture.blockExpiredLicense}
                        onCheckedChange={(checked) =>
                          updateNestedSettings('licenseCapture', 'blockExpiredLicense', checked)
                        }
                      />
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Indemnity */}
                <div className="space-y-3">
                  <div>
                    <p className="text-sm font-medium">Indemnity Form</p>
                    <p className="text-xs text-muted-foreground">Legal protection for the dealership</p>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="requireIndemnity" className="text-sm font-normal">
                        Require indemnity acceptance
                      </Label>
                      <Switch
                        id="requireIndemnity"
                        checked={settings.indemnity.requireAcceptance}
                        onCheckedChange={(checked) => updateNestedSettings('indemnity', 'requireAcceptance', checked)}
                      />
                    </div>
                    {settings.indemnity.requireAcceptance && (
                      <>
                        <div className="space-y-1">
                          <Label htmlFor="termsUrl" className="text-sm">
                            Terms & Conditions URL
                          </Label>
                          <Input
                            id="termsUrl"
                            placeholder="https://yourdealership.com/terms"
                            value={settings.indemnity.termsUrl || ''}
                            onChange={(e) => updateNestedSettings('indemnity', 'termsUrl', e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="termsVersion" className="text-sm">
                            Terms Version
                          </Label>
                          <Input
                            id="termsVersion"
                            placeholder="1.0"
                            value={settings.indemnity.termsVersion}
                            onChange={(e) => updateNestedSettings('indemnity', 'termsVersion', e.target.value)}
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <Separator />

                {/* Pre-drive Survey */}
                <div className="space-y-3">
                  <div>
                    <p className="text-sm font-medium">Pre-Drive Survey</p>
                    <p className="text-xs text-muted-foreground">Lead qualification questions shown during booking</p>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="showPurchaseTimeline" className="text-sm font-normal">
                        Ask purchase timeline
                      </Label>
                      <Switch
                        id="showPurchaseTimeline"
                        checked={settings.preDriveSurvey.showPurchaseTimeline}
                        onCheckedChange={(checked) =>
                          updateNestedSettings('preDriveSurvey', 'showPurchaseTimeline', checked)
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="showFinancingPreference" className="text-sm font-normal">
                        Ask financing preference
                      </Label>
                      <Switch
                        id="showFinancingPreference"
                        checked={settings.preDriveSurvey.showFinancingPreference}
                        onCheckedChange={(checked) =>
                          updateNestedSettings('preDriveSurvey', 'showFinancingPreference', checked)
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="showTradeInQuestion" className="text-sm font-normal">
                        Ask about trade-in
                      </Label>
                      <Switch
                        id="showTradeInQuestion"
                        checked={settings.preDriveSurvey.showTradeInQuestion}
                        onCheckedChange={(checked) =>
                          updateNestedSettings('preDriveSurvey', 'showTradeInQuestion', checked)
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="showMarketingAttribution" className="text-sm font-normal">
                        Ask "How did you hear about us?"
                      </Label>
                      <Switch
                        id="showMarketingAttribution"
                        checked={settings.preDriveSurvey.showMarketingAttribution}
                        onCheckedChange={(checked) =>
                          updateNestedSettings('preDriveSurvey', 'showMarketingAttribution', checked)
                        }
                      />
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* Notifications Tab */}
              <TabsContent value="notifications" className="mt-0 space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="sendConfirmationEmail" className="text-sm">
                        Confirmation Email
                      </Label>
                      <p className="text-xs text-muted-foreground">Send email when test drive is booked</p>
                    </div>
                    <Switch
                      id="sendConfirmationEmail"
                      checked={settings.sendConfirmationEmail}
                      onCheckedChange={(checked) => updateSettings('sendConfirmationEmail', checked)}
                    />
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="sendReminderSms" className="text-sm">
                        SMS Reminder
                      </Label>
                      <p className="text-xs text-muted-foreground">Send SMS reminder before test drive</p>
                    </div>
                    <Switch
                      id="sendReminderSms"
                      checked={settings.sendReminderSms}
                      onCheckedChange={(checked) => updateSettings('sendReminderSms', checked)}
                    />
                  </div>

                  {settings.sendReminderSms && (
                    <div className="space-y-1 pl-4 border-l-2">
                      <Label className="text-sm">Reminder Time</Label>
                      <Select
                        value={settings.reminderHoursBefore.toString()}
                        onValueChange={(value) => updateSettings('reminderHoursBefore', parseInt(value))}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">1 hour before</SelectItem>
                          <SelectItem value="2">2 hours before</SelectItem>
                          <SelectItem value="4">4 hours before</SelectItem>
                          <SelectItem value="24">1 day before</SelectItem>
                          <SelectItem value="48">2 days before</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              </TabsContent>
            </div>

            {/* Footer with Save button */}
            <div className="flex justify-end gap-2 pt-4 border-t mt-4">
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={updateBranch.isPending || !hasChanges}>
                {updateBranch.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Settings
              </Button>
            </div>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  )
}
