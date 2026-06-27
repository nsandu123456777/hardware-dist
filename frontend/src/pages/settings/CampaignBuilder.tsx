import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Calendar,
  Send,
  Users,
  Eye,
  FlaskConical,
  Plus,
  Trash2,
  Mail,
  FileText,
  Clock,
  User,
  Sparkles,
  Image,
  X,
} from 'lucide-react'
import { SiFacebook, SiInstagram } from 'react-icons/si'
import { toast } from 'sonner'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { DatePicker, DateTimePicker } from '@/components/ui/date-picker'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmailPreview } from '@/components/email-templates'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { useEmailTemplates } from '@/hooks/api/useEmailTemplates'
import {
  useCampaign,
  useCreateCampaign,
  useUpdateCampaign,
  useExecuteCampaign,
  usePreviewRecipients,
  type CampaignType,
  type CampaignChannel,
  type CampaignSegmentation,
} from '@/hooks/api/useCampaigns'
import { useSocialAccounts } from '@/hooks/api/useSocialMedia'
import { BrandAssetPicker } from '@/components/brand-hub'
import type { BrandAsset } from '@/types/brand'
import { useCreateABTest } from '@/hooks/api/useABTests'
import { useGenerateSubjectLines } from '@/hooks/api/useAIGeneration'
import type { ABTestType, WinnerCriteria } from '@/types/ab-test'
import { cn } from '@/lib/utils'
import { LIFECYCLE_STAGES } from '@/lib/constants'
import { VehicleMakeMultiSelect, VehicleModelMultiSelect } from '@/components/vehicles/VehicleMakeModelMultiSelect'
import { ContactTagMultiSelect } from '@/components/contacts/ContactTagMultiSelect'

const CAMPAIGN_CHANNELS: { value: CampaignChannel; label: string; description: string; icon: React.ElementType }[] = [
  {
    value: 'email',
    label: 'Email',
    description: 'Send to contact email addresses',
    icon: Mail,
  },
  {
    value: 'facebook',
    label: 'Facebook',
    description: 'Post to your Facebook Page',
    icon: SiFacebook,
  },
  {
    value: 'instagram',
    label: 'Instagram',
    description: 'Post to your Instagram account',
    icon: SiInstagram,
  },
]

const CAMPAIGN_TYPES: { value: CampaignType; label: string; description: string }[] = [
  {
    value: 'service_reminder',
    label: 'Service Reminder',
    description: 'Remind customers about upcoming service appointments',
  },
  {
    value: 'inventory_alert',
    label: 'Inventory Alert',
    description: 'Notify customers about new inventory arrivals',
  },
  {
    value: 'promotional',
    label: 'Promotional',
    description: 'Send promotional offers and deals',
  },
  {
    value: 'lease_maturity',
    label: 'Lease Maturity',
    description: 'Alert customers about expiring leases',
  },
  {
    value: 'deal_followup',
    label: 'Deal Follow-up',
    description: 'Follow up on ongoing deals',
  },
  {
    value: 'recall_notification',
    label: 'Recall Notification',
    description: 'Notify customers about vehicle recalls',
  },
  {
    value: 'seasonal',
    label: 'Seasonal',
    description: 'Send seasonal greetings and offers',
  },
]

// A/B Test configuration
const AB_TEST_TYPES: { value: ABTestType; label: string; description: string; icon: React.ElementType }[] = [
  {
    value: 'subject_line',
    label: 'Subject Line',
    description: 'Test different subject lines to improve open rates',
    icon: Mail,
  },
  {
    value: 'content',
    label: 'Email Content',
    description: 'Test different email body content',
    icon: FileText,
  },
  {
    value: 'send_time',
    label: 'Send Time',
    description: 'Test different sending times',
    icon: Clock,
  },
  {
    value: 'sender_name',
    label: 'Sender Name',
    description: 'Test different from names',
    icon: User,
  },
]

const WINNER_CRITERIA: { value: WinnerCriteria; label: string }[] = [
  { value: 'open_rate', label: 'Open Rate' },
  { value: 'click_rate', label: 'Click Rate' },
  { value: 'conversion_rate', label: 'Conversion Rate' },
]

interface ABVariant {
  name: string
  percentage: number
  subjectLine: string
  previewText: string
  senderName: string
  content: string
}

export default function CampaignBuilder() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const isEditMode = !!id

  const [currentStep, setCurrentStep] = useState<'info' | 'audience' | 'abtest' | 'schedule' | 'review'>('info')

  // Form state
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [type, setType] = useState<CampaignType>('promotional')
  const [channels, setChannels] = useState<CampaignChannel[]>(['email'])
  const [templateId, setTemplateId] = useState('')
  const [segmentation, setSegmentation] = useState<CampaignSegmentation>({})
  const [scheduledFor, setScheduledFor] = useState<Date | undefined>(undefined)

  // Social content state
  const [socialCaption, setSocialCaption] = useState('')
  const [socialImageUrl, setSocialImageUrl] = useState('')
  const [socialLinkUrl, setSocialLinkUrl] = useState('')
  const [selectedSocialAccountId, setSelectedSocialAccountId] = useState('')
  const [isAssetPickerOpen, setIsAssetPickerOpen] = useState(false)
  const [selectedAsset, setSelectedAsset] = useState<BrandAsset | null>(null)

  // A/B Test state
  const [enableABTest, setEnableABTest] = useState(false)
  const [abTestType, setABTestType] = useState<ABTestType>('subject_line')
  const [abWinnerCriteria, setABWinnerCriteria] = useState<WinnerCriteria>('open_rate')
  const [abConfidenceLevel, setABConfidenceLevel] = useState(95)
  const [abMinSampleSize, setABMinSampleSize] = useState(100)
  const [abTestDuration, setABTestDuration] = useState(24)
  const [abVariants, setABVariants] = useState<ABVariant[]>([
    { name: 'Variant A', percentage: 50, subjectLine: '', previewText: '', senderName: '', content: '' },
    { name: 'Variant B', percentage: 50, subjectLine: '', previewText: '', senderName: '', content: '' },
  ])

  // API hooks
  const { data: templates = [] } = useEmailTemplates()
  const activeTemplates = templates.filter((t) => t.isActive)
  const { data: existingCampaign, isLoading: isLoadingCampaign } = useCampaign(id || '')
  const { data: socialAccounts = [] } = useSocialAccounts()
  const hasSocialChannels = channels.includes('facebook') || channels.includes('instagram')
  const hasEmailChannel = channels.includes('email')
  const createCampaign = useCreateCampaign()
  const updateCampaign = useUpdateCampaign()
  const executeCampaign = useExecuteCampaign()
  const createABTest = useCreateABTest()
  const generateSubjectLines = useGenerateSubjectLines()

  // Populate form with existing campaign data
  useEffect(() => {
    if (existingCampaign && isEditMode) {
      setName(existingCampaign.name)
      setDescription(existingCampaign.description || '')
      setType(existingCampaign.type as CampaignType)
      setTemplateId(existingCampaign.templateId || '')
      setSegmentation((existingCampaign.segmentation as CampaignSegmentation) || {})
      if (existingCampaign.scheduledFor) {
        setScheduledFor(new Date(existingCampaign.scheduledFor))
      }
    }
  }, [existingCampaign, isEditMode])

  // Preview recipient count - only fetch when on audience or review step
  const hasSegmentation = Object.keys(segmentation).some(
    (key) => segmentation[key as keyof CampaignSegmentation] !== undefined
  )
  const { data: previewData, isLoading: isLoadingPreview } = usePreviewRecipients(
    { segmentation: hasSegmentation ? segmentation : undefined },
    { enabled: currentStep === 'audience' || currentStep === 'review' }
  )

  const handleSegmentationChange = (field: keyof CampaignSegmentation, value: unknown) => {
    setSegmentation((prev) => ({ ...prev, [field]: value }))
  }

  const handleChannelToggle = (channel: CampaignChannel) => {
    setChannels((prev) => {
      if (prev.includes(channel)) {
        // Don't allow removing all channels
        if (prev.length === 1) return prev
        return prev.filter((c) => c !== channel)
      }
      return [...prev, channel]
    })
  }

  const handleAssetSelect = (asset: BrandAsset) => {
    setSelectedAsset(asset)
    setSocialImageUrl(asset.fileUrl)
  }

  // A/B Test helpers
  const handleAddVariant = () => {
    if (abVariants.length >= 4) {
      toast.error('Maximum 4 variants allowed')
      return
    }
    const newPercentage = Math.floor(100 / (abVariants.length + 1))
    const updatedVariants = abVariants.map((v) => ({
      ...v,
      percentage: newPercentage,
    }))
    const remainder = 100 - newPercentage * (abVariants.length + 1)
    updatedVariants[0].percentage += remainder

    setABVariants([
      ...updatedVariants,
      {
        name: `Variant ${String.fromCharCode(65 + abVariants.length)}`,
        percentage: newPercentage,
        subjectLine: '',
        previewText: '',
        senderName: '',
        content: '',
      },
    ])
  }

  const handleRemoveVariant = (index: number) => {
    if (abVariants.length <= 2) {
      toast.error('Minimum 2 variants required')
      return
    }
    const newVariants = abVariants.filter((_, i) => i !== index)
    const redistributed = Math.floor(100 / newVariants.length)
    const updatedVariants = newVariants.map((v, i) => ({
      ...v,
      percentage: i === 0 ? redistributed + (100 - redistributed * newVariants.length) : redistributed,
    }))
    setABVariants(updatedVariants)
  }

  const handleVariantChange = (index: number, field: keyof ABVariant, value: string | number) => {
    const newVariants = [...abVariants]
    newVariants[index] = { ...newVariants[index], [field]: value }
    setABVariants(newVariants)
  }

  const handlePercentageChange = (index: number, newPercentage: number) => {
    const diff = newPercentage - abVariants[index].percentage
    const newVariants = abVariants.map((v, i) => {
      if (i === index) return { ...v, percentage: newPercentage }
      const share = diff / (abVariants.length - 1)
      return { ...v, percentage: Math.max(0, Math.round(v.percentage - share)) }
    })

    const total = newVariants.reduce((sum, v) => sum + v.percentage, 0)
    if (total !== 100) {
      const lastOtherIndex = newVariants.findIndex((_, i) => i !== index)
      newVariants[lastOtherIndex].percentage += 100 - total
    }

    setABVariants(newVariants)
  }

  const handleGenerateSubjectLines = async () => {
    try {
      const result = await generateSubjectLines.mutateAsync({
        context: `A/B test subject lines for email campaign: ${name}. Generate ${abVariants.length} distinctly different subject lines.`,
        count: abVariants.length,
      })

      const newVariants = abVariants.map((v, i) => ({
        ...v,
        subjectLine: result.subjectLines[i] || v.subjectLine,
      }))
      setABVariants(newVariants)
      toast.success('Subject lines generated')
    } catch {
      toast.error('Failed to generate subject lines')
    }
  }

  const getABVariantFields = () => {
    switch (abTestType) {
      case 'subject_line':
        return ['subjectLine', 'previewText']
      case 'sender_name':
        return ['senderName']
      case 'content':
        return ['content']
      default:
        return []
    }
  }

  const validateABTest = () => {
    if (!enableABTest) return true

    const hasEmptyVariant = abVariants.some((v) => {
      if (abTestType === 'subject_line' && !v.subjectLine.trim()) return true
      if (abTestType === 'sender_name' && !v.senderName.trim()) return true
      if (abTestType === 'content' && !v.content.trim()) return true
      return false
    })

    if (hasEmptyVariant) {
      toast.error(`Please fill in ${abTestType.replace('_', ' ')} for all variants`)
      return false
    }
    return true
  }

  const handleNext = () => {
    if (currentStep === 'info') {
      if (!name) {
        toast.error('Please enter a campaign name')
        return
      }
      if (hasEmailChannel && !templateId) {
        toast.error('Please select an email template')
        return
      }
      if (hasSocialChannels) {
        if (!socialCaption.trim()) {
          toast.error('Please enter a caption for your social post')
          return
        }
        if (!selectedSocialAccountId) {
          toast.error('Please select a social media account')
          return
        }
      }
      // Skip audience step if only social channels (no email)
      if (!hasEmailChannel) {
        setCurrentStep('schedule')
      } else {
        setCurrentStep('audience')
      }
    } else if (currentStep === 'audience') {
      // Skip A/B test if only social
      if (!hasEmailChannel) {
        setCurrentStep('schedule')
      } else {
        setCurrentStep('abtest')
      }
    } else if (currentStep === 'abtest') {
      if (!validateABTest()) return
      setCurrentStep('schedule')
    } else if (currentStep === 'schedule') {
      setCurrentStep('review')
    }
  }

  const handleBack = () => {
    if (currentStep === 'audience') setCurrentStep('info')
    else if (currentStep === 'abtest') setCurrentStep('audience')
    else if (currentStep === 'schedule') {
      // Go back appropriately based on channels
      if (!hasEmailChannel) {
        setCurrentStep('info')
      } else {
        setCurrentStep('abtest')
      }
    } else if (currentStep === 'review') setCurrentStep('schedule')
  }

  const handleCreateAndSend = async () => {
    try {
      let campaignId: string

      // Build social content if applicable
      const socialContent = hasSocialChannels
        ? {
            ...(channels.includes('facebook') && {
              facebook: {
                caption: socialCaption,
                imageUrl: socialImageUrl || undefined,
                linkUrl: socialLinkUrl || undefined,
                accountId: selectedSocialAccountId,
              },
            }),
            ...(channels.includes('instagram') && {
              instagram: {
                caption: socialCaption,
                imageUrl: socialImageUrl || undefined,
                linkUrl: socialLinkUrl || undefined,
                accountId: selectedSocialAccountId,
              },
            }),
          }
        : undefined

      if (isEditMode && id) {
        // Update existing campaign
        await updateCampaign.mutateAsync({
          id,
          data: {
            name,
            description,
            templateId: hasEmailChannel ? templateId : undefined,
            segmentation: hasEmailChannel ? segmentation : undefined,
            scheduledFor,
          },
        })
        campaignId = id
      } else {
        // Create new campaign
        const campaign = await createCampaign.mutateAsync({
          name,
          description,
          type,
          channels,
          templateId: hasEmailChannel ? templateId : undefined,
          segmentation: hasEmailChannel ? segmentation : undefined,
          scheduledFor,
          socialContent,
        })
        campaignId = campaign.id
      }

      // Create A/B test if enabled
      if (enableABTest) {
        await createABTest.mutateAsync({
          campaignId,
          name: `${name} - A/B Test`,
          testType: abTestType,
          winnerCriteria: abWinnerCriteria,
          confidenceLevel: abConfidenceLevel,
          minimumSampleSize: abMinSampleSize,
          testDurationHours: abTestDuration,
          variants: abVariants.map((v) => ({
            name: v.name,
            percentage: v.percentage,
            subjectLine: v.subjectLine || undefined,
            previewText: v.previewText || undefined,
            senderName: v.senderName || undefined,
            content: v.content || undefined,
          })),
        })
      }

      // If no schedule, execute immediately
      if (!scheduledFor) {
        await executeCampaign.mutateAsync(campaignId)
        toast.success(isEditMode ? 'Campaign updated and sent!' : 'Campaign created and sent!')
      } else {
        toast.success(isEditMode ? 'Campaign updated and scheduled!' : 'Campaign created and scheduled!')
      }

      navigate('/campaigns')
    } catch (error) {
      toast.error(isEditMode ? 'Failed to update campaign' : 'Failed to create campaign')
      console.error('Campaign save error:', error)
    }
  }

  const handleSaveDraft = async () => {
    try {
      // Build social content if applicable
      const socialContent = hasSocialChannels
        ? {
            ...(channels.includes('facebook') && {
              facebook: {
                caption: socialCaption,
                imageUrl: socialImageUrl || undefined,
                linkUrl: socialLinkUrl || undefined,
                accountId: selectedSocialAccountId,
              },
            }),
            ...(channels.includes('instagram') && {
              instagram: {
                caption: socialCaption,
                imageUrl: socialImageUrl || undefined,
                linkUrl: socialLinkUrl || undefined,
                accountId: selectedSocialAccountId,
              },
            }),
          }
        : undefined

      if (isEditMode && id) {
        // Update existing campaign as draft
        await updateCampaign.mutateAsync({
          id,
          data: {
            name,
            description,
            templateId: hasEmailChannel ? templateId : undefined,
            segmentation: hasEmailChannel ? segmentation : undefined,
          },
        })
        toast.success('Campaign updated')
      } else {
        // Create new draft
        await createCampaign.mutateAsync({
          name,
          description,
          type,
          channels,
          templateId: hasEmailChannel ? templateId : undefined,
          segmentation: hasEmailChannel ? segmentation : undefined,
          socialContent,
        })
        toast.success('Campaign saved as draft')
      }
      navigate('/campaigns')
    } catch (error) {
      toast.error('Failed to save campaign')
      console.error('Save draft error:', error)
    }
  }

  const selectedTemplate = templates.find((t) => t.id === templateId)
  const estimatedRecipients = previewData?.count ?? 0

  const isSaving = createCampaign.isPending || updateCampaign.isPending || executeCampaign.isPending

  // Show loading state when fetching existing campaign
  if (isEditMode && isLoadingCampaign) {
    return (
      <PageContainer className="space-y-6">
        <PageTitle title="Edit Campaign" description="Loading campaign..." />
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </PageContainer>
    )
  }

  return (
    <PageContainer className="space-y-6">
      <PageTitle
        title={isEditMode ? 'Edit Campaign' : 'Create Campaign'}
        description={isEditMode ? 'Update your marketing campaign' : 'Set up a new multi-channel marketing campaign'}
      />
      <div className="space-y-6">
        {/* Progress Steps */}
        <div className="flex items-center justify-between">
          <Button variant="outline" onClick={() => navigate('/campaigns')}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Cancel
          </Button>
          <div className="flex items-center gap-2">
            {['info', 'audience', 'abtest', 'schedule', 'review'].map((step, index) => {
              const stepIndex = ['info', 'audience', 'abtest', 'schedule', 'review'].indexOf(currentStep)
              const isActive = step === currentStep
              const isCompleted = index < stepIndex
              return (
                <div key={step} className="flex items-center">
                  <div
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                      isCompleted
                        ? 'bg-primary text-primary-foreground'
                        : isActive
                          ? 'bg-primary/20 text-primary'
                          : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {isCompleted ? <Check className="h-3 w-3" /> : index + 1}
                  </div>
                  {index < 4 && <div className={`h-0.5 w-12 ${isCompleted ? 'bg-primary' : 'bg-muted'}`} />}
                </div>
              )
            })}
          </div>
        </div>

        {/* Step Content */}
        <Card>
          <CardContent className="pt-6">
            {currentStep === 'info' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold mb-1">Basic Information</h3>
                  <p className="text-sm text-muted-foreground">Set up the campaign details and channels</p>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">
                      Campaign Name <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Spring Service Reminder 2024"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="description">Description (optional)</Label>
                    <Textarea
                      id="description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Brief description of this campaign"
                      rows={3}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="type">
                      Campaign Type <span className="text-destructive">*</span>
                    </Label>
                    <Select value={type} onValueChange={(v) => setType(v as CampaignType)}>
                      <SelectTrigger id="type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CAMPAIGN_TYPES.map((ct) => (
                          <SelectItem key={ct.value} value={ct.value}>
                            <div>
                              <div className="font-medium">{ct.label}</div>
                              <div className="text-xs text-muted-foreground">{ct.description}</div>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Channel Selection */}
                  <div className="space-y-3">
                    <Label>
                      Channels <span className="text-destructive">*</span>
                    </Label>
                    <p className="text-xs text-muted-foreground -mt-1">Select where to publish this campaign</p>
                    <div className="grid grid-cols-3 gap-3">
                      {CAMPAIGN_CHANNELS.map((channel) => {
                        const Icon = channel.icon
                        const isSelected = channels.includes(channel.value)
                        return (
                          <button
                            key={channel.value}
                            type="button"
                            onClick={() => handleChannelToggle(channel.value)}
                            className={cn(
                              'relative p-4 rounded-lg border text-left transition-all',
                              isSelected
                                ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                : 'border-muted hover:border-muted-foreground/30'
                            )}
                          >
                            {isSelected && (
                              <div className="absolute top-2 right-2 h-4 w-4 rounded-full bg-primary flex items-center justify-center">
                                <Check className="h-2.5 w-2.5 text-primary-foreground" />
                              </div>
                            )}
                            <Icon
                              className={cn('h-5 w-5 mb-2', isSelected ? 'text-primary' : 'text-muted-foreground')}
                            />
                            <div className="text-sm font-medium">{channel.label}</div>
                            <p className="text-xs text-muted-foreground mt-0.5">{channel.description}</p>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Email Template - only show when email channel is selected */}
                  {hasEmailChannel && (
                    <div className="space-y-2">
                      <Label htmlFor="template">
                        Email Template <span className="text-destructive">*</span>
                      </Label>
                      <Select value={templateId} onValueChange={setTemplateId}>
                        <SelectTrigger id="template">
                          <SelectValue placeholder="Select a template" />
                        </SelectTrigger>
                        <SelectContent>
                          {activeTemplates.length === 0 ? (
                            <div className="p-2 text-sm text-muted-foreground">
                              No active templates. Create one first.
                            </div>
                          ) : (
                            activeTemplates.map((template) => (
                              <SelectItem key={template.id} value={template.id}>
                                <div>
                                  <div className="font-medium">{template.name}</div>
                                  <div className="text-xs text-muted-foreground">{template.subject}</div>
                                </div>
                              </SelectItem>
                            ))
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {/* Social Content - only show when social channels are selected */}
                  {hasSocialChannels && (
                    <Card className="border-dashed">
                      <CardHeader className="pb-3">
                        <div className="flex items-center gap-2">
                          {channels.includes('facebook') && <SiFacebook className="h-4 w-4 text-[#1877F2]" />}
                          {channels.includes('instagram') && <SiInstagram className="h-4 w-4 text-[#E4405F]" />}
                          <CardTitle>Social Post Content</CardTitle>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {/* Social Account Selector */}
                        <div className="space-y-2">
                          <Label htmlFor="socialAccount">
                            Social Account <span className="text-destructive">*</span>
                          </Label>
                          <Select value={selectedSocialAccountId} onValueChange={setSelectedSocialAccountId}>
                            <SelectTrigger id="socialAccount">
                              <SelectValue placeholder="Select account to post from" />
                            </SelectTrigger>
                            <SelectContent>
                              {socialAccounts.length === 0 ? (
                                <div className="p-2 text-sm text-muted-foreground">
                                  No connected accounts. Connect one in Settings &gt; Integrations.
                                </div>
                              ) : (
                                socialAccounts
                                  .filter((acc) => channels.includes(acc.platform as CampaignChannel))
                                  .map((account) => (
                                    <SelectItem key={account.id} value={account.id}>
                                      <div className="flex items-center gap-2">
                                        {account.platform === 'facebook' ? (
                                          <SiFacebook className="h-3.5 w-3.5 text-[#1877F2]" />
                                        ) : (
                                          <SiInstagram className="h-3.5 w-3.5 text-[#E4405F]" />
                                        )}
                                        <span>{account.platformName || account.platformId}</span>
                                      </div>
                                    </SelectItem>
                                  ))
                              )}
                            </SelectContent>
                          </Select>
                        </div>

                        {/* Caption */}
                        <div className="space-y-2">
                          <Label htmlFor="socialCaption">
                            Caption <span className="text-destructive">*</span>
                          </Label>
                          <Textarea
                            id="socialCaption"
                            value={socialCaption}
                            onChange={(e) => setSocialCaption(e.target.value)}
                            placeholder="Write your post caption..."
                            rows={4}
                          />
                          <p className="text-xs text-muted-foreground">{socialCaption.length} / 2,200 characters</p>
                        </div>

                        {/* Image from Brand Assets */}
                        <div className="space-y-2">
                          <Label>Image (optional)</Label>
                          {selectedAsset ? (
                            <div className="relative rounded-lg border bg-muted/50 p-3">
                              <div className="flex items-center gap-3">
                                <div className="h-16 w-16 rounded bg-background flex items-center justify-center overflow-hidden">
                                  <img
                                    src={selectedAsset.thumbnailUrl || selectedAsset.fileUrl}
                                    alt={selectedAsset.name}
                                    className="max-h-full max-w-full object-contain"
                                  />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium truncate">{selectedAsset.name}</p>
                                  <p className="text-xs text-muted-foreground">From Brand Assets</p>
                                </div>
                                <div className="flex items-center gap-1">
                                  <Button variant="outline" size="sm" onClick={() => setIsAssetPickerOpen(true)}>
                                    Change
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8"
                                    onClick={() => {
                                      setSelectedAsset(null)
                                      setSocialImageUrl('')
                                    }}
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <Button
                              variant="outline"
                              className="w-full justify-start h-auto py-3"
                              onClick={() => setIsAssetPickerOpen(true)}
                            >
                              <Image className="h-4 w-4 mr-2" />
                              Select from Brand Assets
                            </Button>
                          )}
                        </div>

                        {/* Link URL */}
                        <div className="space-y-2">
                          <Label htmlFor="socialLinkUrl">Link URL (optional)</Label>
                          <Input
                            id="socialLinkUrl"
                            value={socialLinkUrl}
                            onChange={(e) => setSocialLinkUrl(e.target.value)}
                            placeholder="https://..."
                          />
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>

                {/* Email Template Preview - shown when template is selected */}
                {hasEmailChannel && selectedTemplate && (
                  <Card>
                    <CardHeader className="pb-3">
                      <div className="flex items-center gap-2">
                        <Eye className="h-4 w-4 text-muted-foreground" />
                        <CardTitle>Template Preview</CardTitle>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div
                        className="rounded-lg overflow-hidden border"
                        style={{ maxHeight: '400px', overflowY: 'auto' }}
                      >
                        <EmailPreview
                          html={selectedTemplate.html}
                          subject={selectedTemplate.subject}
                          branding={selectedTemplate.branding || undefined}
                          showSubjectHeader
                        />
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Brand Asset Picker Modal */}
                <BrandAssetPicker
                  open={isAssetPickerOpen}
                  onOpenChange={setIsAssetPickerOpen}
                  onSelect={handleAssetSelect}
                  selectedAssetId={selectedAsset?.id}
                  filterTypes={['image', 'logo']}
                />
              </div>
            )}

            {currentStep === 'audience' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold mb-1">Target Audience</h3>
                  <p className="text-sm text-muted-foreground">Define who should receive this campaign</p>
                </div>

                <Tabs defaultValue="vehicle" className="w-full">
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="vehicle">Vehicle</TabsTrigger>
                    <TabsTrigger value="contact">Contact</TabsTrigger>
                    <TabsTrigger value="date">Date Filters</TabsTrigger>
                  </TabsList>

                  <TabsContent value="vehicle" className="space-y-4 mt-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label>Vehicle Make</Label>
                        <VehicleMakeMultiSelect
                          value={segmentation.vehicleMake || []}
                          onChange={(makes) => {
                            handleSegmentationChange('vehicleMake', makes.length > 0 ? makes : undefined)
                            // Clear models when makes change
                            if (makes.length === 0) {
                              handleSegmentationChange('vehicleModel', undefined)
                            }
                          }}
                          placeholder="Select makes from inventory..."
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Vehicle Model</Label>
                        <VehicleModelMultiSelect
                          makes={segmentation.vehicleMake || []}
                          value={segmentation.vehicleModel || []}
                          onChange={(models) =>
                            handleSegmentationChange('vehicleModel', models.length > 0 ? models : undefined)
                          }
                          placeholder="Select models..."
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="vehicleYearMin">Min Year</Label>
                        <Input
                          id="vehicleYearMin"
                          type="number"
                          placeholder="2020"
                          onChange={(e) =>
                            handleSegmentationChange(
                              'vehicleYearMin',
                              e.target.value ? parseInt(e.target.value) : undefined
                            )
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="vehicleYearMax">Max Year</Label>
                        <Input
                          id="vehicleYearMax"
                          type="number"
                          placeholder="2024"
                          onChange={(e) =>
                            handleSegmentationChange(
                              'vehicleYearMax',
                              e.target.value ? parseInt(e.target.value) : undefined
                            )
                          }
                        />
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="contact" className="space-y-4 mt-4">
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="lifecycleStage">Lifecycle Stage</Label>
                        <Select onValueChange={(v) => handleSegmentationChange('lifecycleStage', v ? [v] : undefined)}>
                          <SelectTrigger id="lifecycleStage">
                            <SelectValue placeholder="Select stage" />
                          </SelectTrigger>
                          <SelectContent>
                            {LIFECYCLE_STAGES.map((stage) => (
                              <SelectItem key={stage.value} value={stage.value}>
                                {stage.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Tags</Label>
                        <ContactTagMultiSelect
                          value={segmentation.tags || []}
                          onChange={(tags) => handleSegmentationChange('tags', tags.length > 0 ? tags : undefined)}
                          placeholder="Select or type tags..."
                        />
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="date" className="space-y-4 mt-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="purchaseDateAfter">Purchase After</Label>
                        <DatePicker
                          id="purchaseDateAfter"
                          onChange={(date) => handleSegmentationChange('purchaseDateAfter', date || '')}
                          placeholder="Select date"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="purchaseDateBefore">Purchase Before</Label>
                        <DatePicker
                          id="purchaseDateBefore"
                          onChange={(date) => handleSegmentationChange('purchaseDateBefore', date || '')}
                          placeholder="Select date"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="lastServiceDaysAgo" className="text-muted-foreground">
                          Last Service (days ago)
                          <span className="ml-2 text-xs text-muted-foreground">(Coming soon)</span>
                        </Label>
                        <Input id="lastServiceDaysAgo" type="number" placeholder="90" disabled className="opacity-50" />
                      </div>
                    </div>
                  </TabsContent>
                </Tabs>

                <div className="rounded-lg border bg-muted/50 p-4">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">
                      Estimated Recipients:{' '}
                      {isLoadingPreview ? (
                        <Loader2 className="inline h-3 w-3 animate-spin" />
                      ) : (
                        estimatedRecipients.toLocaleString()
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {estimatedRecipients === 0 && !isLoadingPreview
                      ? 'No matching contacts found. Adjust your segmentation filters.'
                      : 'Based on current segmentation filters. Final count calculated at send time.'}
                  </p>
                </div>
              </div>
            )}

            {currentStep === 'abtest' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold mb-1">A/B Testing</h3>
                  <p className="text-sm text-muted-foreground">
                    Optionally test different variations to optimize campaign performance
                  </p>
                </div>

                {/* Enable Toggle */}
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <FlaskConical className="h-4 w-4" />
                      <Label htmlFor="enable-ab" className="font-medium">
                        Enable A/B Testing
                      </Label>
                    </div>
                    <p className="text-xs text-muted-foreground">Split your audience to test different variations</p>
                  </div>
                  <Switch id="enable-ab" checked={enableABTest} onCheckedChange={setEnableABTest} />
                </div>

                {enableABTest && (
                  <div className="space-y-6">
                    {/* Test Type */}
                    <div className="space-y-3">
                      <Label>What do you want to test?</Label>
                      <div className="grid grid-cols-2 gap-2">
                        {AB_TEST_TYPES.map((type) => {
                          const Icon = type.icon
                          return (
                            <button
                              key={type.value}
                              type="button"
                              onClick={() => setABTestType(type.value)}
                              className={cn(
                                'p-3 rounded-lg border text-left transition-colors',
                                abTestType === type.value
                                  ? 'border-primary bg-primary/5'
                                  : 'border-muted hover:border-muted-foreground/30'
                              )}
                            >
                              <div className="flex items-center gap-2">
                                <Icon className="h-4 w-4" />
                                <span className="text-sm font-medium">{type.label}</span>
                              </div>
                              <p className="text-xs text-muted-foreground mt-1">{type.description}</p>
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Variants */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <Label>Variants</Label>
                        <div className="flex items-center gap-2">
                          {abTestType === 'subject_line' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleGenerateSubjectLines}
                              disabled={generateSubjectLines.isPending}
                            >
                              {generateSubjectLines.isPending ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Sparkles className="h-3 w-3" />
                              )}
                              AI Generate
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={handleAddVariant}
                            disabled={abVariants.length >= 4}
                          >
                            <Plus className="h-3 w-3" />
                            Add Variant
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-3">
                        {abVariants.map((variant, index) => (
                          <Card key={index}>
                            <CardHeader className="pb-2">
                              <div className="flex items-center justify-between">
                                <CardTitle>{variant.name}</CardTitle>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs text-muted-foreground">{variant.percentage}% traffic</span>
                                  {abVariants.length > 2 && (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-6 w-6"
                                      onClick={() => handleRemoveVariant(index)}
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </Button>
                                  )}
                                </div>
                              </div>
                            </CardHeader>
                            <CardContent className="space-y-3">
                              {/* Traffic Allocation */}
                              <div className="space-y-2">
                                <Label className="text-xs">Traffic Allocation</Label>
                                <Slider
                                  value={[variant.percentage]}
                                  onValueChange={([value]) => handlePercentageChange(index, value)}
                                  max={100}
                                  min={10}
                                  step={5}
                                />
                              </div>

                              {/* Subject Line */}
                              {getABVariantFields().includes('subjectLine') && (
                                <div className="space-y-2">
                                  <Label className="text-xs">Subject Line</Label>
                                  <Input
                                    value={variant.subjectLine}
                                    onChange={(e) => handleVariantChange(index, 'subjectLine', e.target.value)}
                                    placeholder="Enter subject line"
                                  />
                                </div>
                              )}

                              {/* Preview Text */}
                              {getABVariantFields().includes('previewText') && (
                                <div className="space-y-2">
                                  <Label className="text-xs">Preview Text (optional)</Label>
                                  <Input
                                    value={variant.previewText}
                                    onChange={(e) => handleVariantChange(index, 'previewText', e.target.value)}
                                    placeholder="Enter preview text"
                                  />
                                </div>
                              )}

                              {/* Sender Name */}
                              {getABVariantFields().includes('senderName') && (
                                <div className="space-y-2">
                                  <Label className="text-xs">Sender Name</Label>
                                  <Input
                                    value={variant.senderName}
                                    onChange={(e) => handleVariantChange(index, 'senderName', e.target.value)}
                                    placeholder="e.g., John from Acme Motors"
                                  />
                                </div>
                              )}

                              {/* Content */}
                              {getABVariantFields().includes('content') && (
                                <div className="space-y-2">
                                  <Label className="text-xs">Email Content</Label>
                                  <Textarea
                                    value={variant.content}
                                    onChange={(e) => handleVariantChange(index, 'content', e.target.value)}
                                    placeholder="Enter email content"
                                    rows={4}
                                  />
                                </div>
                              )}
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    </div>

                    {/* Winner Settings */}
                    <div className="space-y-4">
                      <Label>Winner Selection</Label>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label className="text-xs">Winner Criteria</Label>
                          <Select
                            value={abWinnerCriteria}
                            onValueChange={(v) => setABWinnerCriteria(v as WinnerCriteria)}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {WINNER_CRITERIA.map((criteria) => (
                                <SelectItem key={criteria.value} value={criteria.value}>
                                  {criteria.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs">Confidence Level</Label>
                          <Select
                            value={String(abConfidenceLevel)}
                            onValueChange={(v) => setABConfidenceLevel(Number(v))}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="90">90%</SelectItem>
                              <SelectItem value="95">95%</SelectItem>
                              <SelectItem value="99">99%</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs">Min. Sample Size (per variant)</Label>
                          <Input
                            type="number"
                            value={abMinSampleSize}
                            onChange={(e) => setABMinSampleSize(Number(e.target.value))}
                            min={50}
                            max={10000}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs">Test Duration (hours)</Label>
                          <Input
                            type="number"
                            value={abTestDuration}
                            onChange={(e) => setABTestDuration(Number(e.target.value))}
                            min={1}
                            max={168}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {currentStep === 'schedule' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold mb-1">Schedule Campaign</h3>
                  <p className="text-sm text-muted-foreground">Choose when to send this campaign</p>
                </div>

                <div className="space-y-4">
                  <div className="space-y-4">
                    <Button
                      variant={!scheduledFor ? 'default' : 'outline'}
                      className="w-full justify-start"
                      onClick={() => setScheduledFor(undefined)}
                    >
                      <Send className="h-4 w-4" />
                      Send Immediately
                      {!scheduledFor && <Check className="ml-auto h-4 w-4" />}
                    </Button>

                    <Button
                      variant={scheduledFor ? 'default' : 'outline'}
                      className="w-full justify-start"
                      onClick={() => setScheduledFor(new Date())}
                    >
                      <Calendar className="h-4 w-4" />
                      Schedule for Later
                      {scheduledFor && <Check className="ml-auto h-4 w-4" />}
                    </Button>
                  </div>

                  {scheduledFor !== undefined && (
                    <div className="space-y-2">
                      <Label htmlFor="scheduledDate">Scheduled Date & Time</Label>
                      <DateTimePicker
                        id="scheduledDate"
                        value={scheduledFor ? scheduledFor.toISOString() : ''}
                        onChange={(datetime) => setScheduledFor(datetime ? new Date(datetime) : new Date())}
                        placeholder="Select date and time"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {currentStep === 'review' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold mb-1">Review & Send</h3>
                  <p className="text-sm text-muted-foreground">Review your campaign before sending</p>
                </div>

                <div className="space-y-4">
                  <div className="rounded-lg border p-4 space-y-3">
                    <div>
                      <div className="text-xs text-muted-foreground">Campaign Name</div>
                      <div className="font-medium">{name}</div>
                    </div>
                    {description && (
                      <div>
                        <div className="text-xs text-muted-foreground">Description</div>
                        <div className="text-sm">{description}</div>
                      </div>
                    )}
                    <div>
                      <div className="text-xs text-muted-foreground">Type</div>
                      <Badge variant="outline">{CAMPAIGN_TYPES.find((ct) => ct.value === type)?.label}</Badge>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Channels</div>
                      <div className="flex items-center gap-2 mt-1">
                        {channels.map((channel) => {
                          const channelInfo = CAMPAIGN_CHANNELS.find((c) => c.value === channel)
                          const Icon = channelInfo?.icon || Mail
                          return (
                            <Badge key={channel} variant="secondary" className="gap-1">
                              <Icon className="h-3 w-3" />
                              {channelInfo?.label}
                            </Badge>
                          )
                        })}
                      </div>
                    </div>
                    {hasEmailChannel && selectedTemplate && (
                      <div>
                        <div className="text-xs text-muted-foreground">Email Template</div>
                        <div className="font-medium">{selectedTemplate.name}</div>
                        <div className="text-sm text-muted-foreground">{selectedTemplate.subject}</div>
                      </div>
                    )}
                    <div>
                      <div className="text-xs text-muted-foreground">Schedule</div>
                      <div className="font-medium">
                        {scheduledFor ? `Scheduled for ${scheduledFor.toLocaleString()}` : 'Send Immediately'}
                      </div>
                    </div>
                    {enableABTest && (
                      <div>
                        <div className="text-xs text-muted-foreground">A/B Test</div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="gap-1">
                            <FlaskConical className="h-3 w-3" />
                            {AB_TEST_TYPES.find((t) => t.value === abTestType)?.label}
                          </Badge>
                          <span className="text-sm text-muted-foreground">{abVariants.length} variants</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Social Post Preview */}
                  {hasSocialChannels && (
                    <div className="rounded-lg border overflow-hidden">
                      <div className="px-4 py-3 bg-muted/50 border-b flex items-center gap-2">
                        {channels.includes('facebook') && <SiFacebook className="h-4 w-4 text-[#1877F2]" />}
                        {channels.includes('instagram') && <SiInstagram className="h-4 w-4 text-[#E4405F]" />}
                        <span className="text-sm font-medium">Social Post Preview</span>
                      </div>
                      <div className="p-4 space-y-3">
                        {selectedAsset && (
                          <div className="rounded-lg overflow-hidden border bg-muted/50 aspect-video flex items-center justify-center">
                            <img
                              src={selectedAsset.thumbnailUrl || selectedAsset.fileUrl}
                              alt={selectedAsset.name}
                              className="max-h-full max-w-full object-contain"
                            />
                          </div>
                        )}
                        <div className="text-sm whitespace-pre-wrap">{socialCaption}</div>
                        {socialLinkUrl && (
                          <a
                            href={socialLinkUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary hover:underline block truncate"
                          >
                            {socialLinkUrl}
                          </a>
                        )}
                        <div className="text-xs text-muted-foreground">
                          Posting to:{' '}
                          {socialAccounts.find((a) => a.id === selectedSocialAccountId)?.platformName ||
                            'Selected account'}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* A/B Test Variants Preview in Review */}
                  {enableABTest && (
                    <div className="rounded-lg border p-4 space-y-2">
                      <div className="flex items-center gap-2">
                        <FlaskConical className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium">A/B Test Variants</span>
                      </div>
                      <div className="space-y-2">
                        {abVariants.map((variant, index) => (
                          <div key={index} className="text-sm flex items-center justify-between">
                            <span className="font-medium">{variant.name}</span>
                            <div className="flex items-center gap-4">
                              {abTestType === 'subject_line' && (
                                <span className="text-muted-foreground truncate max-w-[200px]">
                                  {variant.subjectLine || '(no subject)'}
                                </span>
                              )}
                              {abTestType === 'sender_name' && (
                                <span className="text-muted-foreground">{variant.senderName || '(no sender)'}</span>
                              )}
                              <Badge variant="secondary">{variant.percentage}%</Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Template Preview in Review */}
                  {selectedTemplate && (
                    <div className="rounded-lg border overflow-hidden">
                      <div className="px-4 py-3 bg-muted/50 border-b flex items-center gap-2">
                        <Eye className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium">Email Preview</span>
                      </div>
                      <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                        <EmailPreview
                          html={selectedTemplate.html}
                          subject={selectedTemplate.subject}
                          branding={selectedTemplate.branding || undefined}
                          showSubjectHeader
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex items-center justify-between">
          <div>
            {currentStep !== 'info' && (
              <Button variant="outline" onClick={handleBack}>
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {currentStep === 'review' && (
              <Button variant="outline" onClick={handleSaveDraft} disabled={isSaving}>
                {isEditMode ? 'Save Changes' : 'Save as Draft'}
              </Button>
            )}
            {currentStep === 'review' ? (
              <Button onClick={handleCreateAndSend} disabled={isSaving}>
                {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                {scheduledFor
                  ? isEditMode
                    ? 'Update & Schedule'
                    : 'Schedule Campaign'
                  : isEditMode
                    ? 'Update & Send'
                    : 'Send Campaign'}
              </Button>
            ) : (
              <Button onClick={handleNext}>
                Next
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </PageContainer>
  )
}
