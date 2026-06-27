/**
 * Public F&I Claim Submission Page
 *
 * This page is accessible without authentication via a unique claim link.
 * Customers can update their claim details and upload supporting documents.
 *
 * Route: /claim/:tenantSlug/:claimToken
 *
 * Features:
 * - Multi-step wizard: Details -> Documents -> Review -> Confirmation
 * - Document uploads by category
 * - Mobile-responsive design
 * - Draft auto-save
 * - Forced light mode with red accent theme
 */

import { useState, useMemo, useCallback, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { useDropzone } from 'react-dropzone'
import {
  Car,
  Check,
  AlertCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Upload,
  Mail,
  Phone,
  Image,
  File,
  FileText,
  Trash2,
  CheckCircle2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { DatePicker } from '@/components/ui/date-picker'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  usePublicFIClaim,
  usePublicBranches,
  useUpdatePublicFIClaim,
  useSubmitPublicFIClaim,
  usePublicFIClaimDocuments,
  useGetPublicFIClaimUploadUrl,
  useConfirmPublicFIClaimUpload,
  useDeletePublicFIClaimDocument,
} from '@/hooks/api/usePublicFIClaim'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { FIClaimType, FIClaimDocumentCategory, FIClaimV2Document, DocumentRequirement } from '@/types/fi'
import {
  FI_CLAIM_TYPE_CONFIG,
  FI_CLAIM_V2_STATUS_CONFIG,
  FI_CLAIM_DOCUMENT_CATEGORY_CONFIG,
  CLAIM_TYPE_DOCUMENT_REQUIREMENTS,
} from '@/types/fi'
import { cn } from '@/utils/cn'
import { formatCurrency, formatDate, formatBytes } from '@/utils/format'
import { toast } from 'sonner'
import { getClaimTypeOptions } from '@/components/fi/claim-utils'

// =============================================================================
// Types
// =============================================================================

type ClaimStep = 'details' | 'documents' | 'review' | 'confirmation'

interface FormData {
  branchId: string
  claimType: FIClaimType
  claimDate: string
  description: string
  estimatedAmount: string
  customerFirstName: string
  customerLastName: string
  customerEmail: string
  customerPhone: string
}

const claimTypes = getClaimTypeOptions()

// =============================================================================
// Document Upload Card Component
// =============================================================================

interface DocumentUploadCardProps {
  requirement: DocumentRequirement
  documents: FIClaimV2Document[]
  isUploading: boolean
  hasUpload: boolean
  onUpload: (files: File[]) => void
  onDelete: (doc: FIClaimV2Document) => void
}

function DocumentUploadCard({
  requirement,
  documents,
  isUploading,
  hasUpload,
  onUpload,
  onDelete,
}: DocumentUploadCardProps) {
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: onUpload,
    accept: {
      'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.webp'],
      'application/pdf': ['.pdf'],
    },
    maxSize: 10 * 1024 * 1024,
  })

  return (
    <div
      className={cn(
        'rounded-lg border-2 p-4 transition-colors',
        hasUpload
          ? 'border-green-200 bg-green-50'
          : requirement.required
            ? 'border-red-200 bg-red-50/30'
            : 'border-gray-200 bg-white'
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              'mt-0.5 rounded-full p-1.5',
              hasUpload ? 'bg-green-100' : requirement.required ? 'bg-red-100' : 'bg-gray-100'
            )}
          >
            {hasUpload ? (
              <CheckCircle2 className="h-4 w-4 text-green-600" />
            ) : (
              <Upload className="h-4 w-4 text-gray-500" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-medium text-gray-900">{requirement.label}</span>
              {requirement.required ? (
                <Badge variant="outline" className="text-xs border-red-300 text-red-700 bg-red-50">
                  Required
                </Badge>
              ) : (
                <Badge variant="outline" className="text-xs border-gray-300 text-gray-600">
                  Optional
                </Badge>
              )}
            </div>
            <p className="text-sm text-gray-500 mt-0.5">{requirement.description}</p>
          </div>
        </div>
      </div>

      {/* Uploaded Documents */}
      {documents.length > 0 && (
        <div className="mb-3 space-y-2">
          {documents.map((doc) => (
            <div key={doc.id} className="flex items-center gap-2 rounded-md bg-white border border-gray-200 p-2">
              {doc.mimeType.startsWith('image/') ? (
                <Image className="h-5 w-5 text-gray-400" />
              ) : (
                <File className="h-5 w-5 text-gray-400" />
              )}
              <span className="flex-1 truncate text-sm text-gray-700">{doc.filename}</span>
              <span className="text-xs text-gray-400">{formatBytes(doc.size)}</span>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0 text-gray-400 hover:text-red-600"
                onClick={() => onDelete(doc)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* Upload Zone */}
      <div
        {...getRootProps()}
        className={cn(
          'border border-dashed rounded-md p-3 text-center cursor-pointer transition-colors',
          isDragActive ? 'border-red-400 bg-red-50' : 'border-gray-300 hover:border-red-300 hover:bg-gray-50'
        )}
      >
        <input {...getInputProps()} />
        {isUploading ? (
          <div className="flex items-center justify-center gap-2 text-sm text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Uploading...</span>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-2 text-sm text-gray-500">
            <Upload className="h-4 w-4" />
            <span>{isDragActive ? 'Drop files here' : hasUpload ? 'Add more files' : 'Click or drag to upload'}</span>
          </div>
        )}
      </div>
    </div>
  )
}

// =============================================================================
// Main Component
// =============================================================================

export default function PublicFIClaimPage() {
  const { tenantSlug, claimToken } = useParams<{ tenantSlug: string; claimToken: string }>()

  const [currentStep, setCurrentStep] = useState<ClaimStep>('details')
  const [uploadingFiles, setUploadingFiles] = useState<
    Map<string, { progress: number; error?: string; category: FIClaimDocumentCategory }>
  >(new Map())
  const [claimTypePageIndex, setClaimTypePageIndex] = useState(0)
  // Conditional document requirements state
  const [isNewVehicle, setIsNewVehicle] = useState(false)
  const [hasThirdParty, setHasThirdParty] = useState(false)

  // Force light mode for public page - remove dark class from html element
  useEffect(() => {
    const html = document.documentElement
    html.classList.remove('dark')
    html.classList.add('light')
    // Cleanup on unmount - restore previous state
    return () => {
      html.classList.remove('light')
    }
  }, [])

  // API hooks
  const { data: claim, isLoading, error } = usePublicFIClaim(tenantSlug, claimToken)
  const { data: branches = [] } = usePublicBranches(tenantSlug)
  const { data: documents = [] } = usePublicFIClaimDocuments(claimToken)
  const updateClaim = useUpdatePublicFIClaim()
  const submitClaim = useSubmitPublicFIClaim()
  const getUploadUrl = useGetPublicFIClaimUploadUrl()
  const confirmUpload = useConfirmPublicFIClaimUpload()
  const deleteDocument = useDeletePublicFIClaimDocument()

  // Form state
  const [formData, setFormData] = useState<FormData>({
    branchId: '',
    claimType: 'ACCIDENT',
    claimDate: new Date().toISOString().split('T')[0],
    description: '',
    estimatedAmount: '',
    customerFirstName: '',
    customerLastName: '',
    customerEmail: '',
    customerPhone: '',
  })

  // Update form when claim loads
  useMemo(() => {
    if (claim) {
      setFormData({
        branchId: claim.branchId || '',
        claimType: claim.claimType,
        claimDate: claim.claimDate.split('T')[0],
        description: claim.description || '',
        estimatedAmount: claim.estimatedAmount?.toString() || '',
        customerFirstName: claim.customerFirstName || '',
        customerLastName: claim.customerLastName || '',
        customerEmail: claim.customerEmail || '',
        customerPhone: claim.customerPhone || '',
      })
    }
  }, [claim])

  // File upload handler
  const uploadFile = useCallback(
    async (file: File, category: FIClaimDocumentCategory) => {
      if (!claimToken) return

      const uploadId = `${Date.now()}-${file.name}`
      setUploadingFiles((prev) => new Map(prev).set(uploadId, { progress: 0, category }))

      try {
        // Get upload URL
        const { uploadUrl, key } = await getUploadUrl.mutateAsync({
          claimToken,
          data: {
            filename: file.name,
            contentType: file.type,
            category,
          },
        })

        setUploadingFiles((prev) => new Map(prev).set(uploadId, { progress: 50, category }))

        // Upload to storage
        const uploadResponse = await fetch(uploadUrl, {
          method: 'PUT',
          body: file,
          headers: { 'Content-Type': file.type },
        })

        if (!uploadResponse.ok) throw new Error('Upload failed')

        // Get image dimensions if applicable
        let width: number | undefined
        let height: number | undefined
        if (file.type.startsWith('image/')) {
          const dims = await getImageDimensions(file)
          width = dims.width
          height = dims.height
        }

        // Confirm upload
        await confirmUpload.mutateAsync({
          claimToken,
          data: {
            key,
            filename: file.name,
            contentType: file.type,
            size: file.size,
            category,
            width,
            height,
          },
        })

        setUploadingFiles((prev) => {
          const next = new Map(prev)
          next.delete(uploadId)
          return next
        })

        toast.success(`Uploaded ${file.name}`)
      } catch (_error) {
        setUploadingFiles((prev) => new Map(prev).set(uploadId, { progress: 0, error: 'Upload failed', category }))
        toast.error(`Failed to upload ${file.name}`)
      }
    },
    [claimToken, getUploadUrl, confirmUpload]
  )

  // Get document requirements based on claim type and conditions
  const documentRequirements = useMemo(() => {
    const requirements = CLAIM_TYPE_DOCUMENT_REQUIREMENTS[formData.claimType] || []
    return requirements.filter((req) => {
      // Filter based on conditions
      if (req.condition === 'new_vehicle' && !isNewVehicle) return false
      if (req.condition === 'third_party_involved' && !hasThirdParty) return false
      return true
    })
  }, [formData.claimType, isNewVehicle, hasThirdParty])

  // Get documents for a specific category
  const getDocumentsForCategory = useCallback(
    (category: FIClaimDocumentCategory) => {
      return documents.filter((doc) => doc.category === category)
    },
    [documents]
  )

  // Check if category has uploads
  const categoryHasUploads = useCallback(
    (category: FIClaimDocumentCategory) => {
      return documents.some((doc) => doc.category === category)
    },
    [documents]
  )

  // Count uploaded required documents
  const uploadProgress = useMemo(() => {
    const required = documentRequirements.filter((req) => req.required)
    const uploaded = required.filter((req) => categoryHasUploads(req.category))
    return { uploaded: uploaded.length, total: required.length }
  }, [documentRequirements, categoryHasUploads])

  const handleDeleteDocument = async (doc: FIClaimV2Document) => {
    if (!claimToken) return
    if (!confirm('Delete this document?')) return

    try {
      await deleteDocument.mutateAsync({ claimToken, documentId: doc.id })
      toast.success('Document deleted')
    } catch {
      toast.error('Failed to delete document')
    }
  }

  const handleSaveDetails = async () => {
    if (!claimToken) return

    // Validate branch selection
    if (!formData.branchId) {
      toast.error('Please select a branch')
      return
    }

    try {
      await updateClaim.mutateAsync({
        claimToken,
        data: {
          branchId: formData.branchId,
          claimType: formData.claimType,
          claimDate: formData.claimDate,
          description: formData.description || null,
          estimatedAmount: formData.estimatedAmount ? parseFloat(formData.estimatedAmount) : null,
          customerFirstName: formData.customerFirstName || null,
          customerLastName: formData.customerLastName || null,
          customerEmail: formData.customerEmail || null,
          customerPhone: formData.customerPhone || null,
        },
      })
      toast.success('Details saved')
      setCurrentStep('documents')
    } catch {
      toast.error('Failed to save details')
    }
  }

  const handleSubmit = async () => {
    if (!claimToken) return

    try {
      await submitClaim.mutateAsync(claimToken)
      setCurrentStep('confirmation')
    } catch {
      toast.error('Failed to submit claim')
    }
  }

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="h-8 w-8 animate-spin text-red-600" />
      </div>
    )
  }

  // Error state
  if (error || !claim) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Card className="w-full max-w-md mx-4 bg-white border-gray-200 shadow-sm">
          <CardContent className="flex flex-col items-center py-12">
            <AlertCircle className="h-12 w-12 text-red-500 mb-4" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Claim Not Found</h2>
            <p className="text-gray-500 text-center">
              This claim link may be invalid or expired. Please contact the dealership for assistance.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Already submitted
  if (claim.status !== 'DRAFT') {
    const statusConfig = FI_CLAIM_V2_STATUS_CONFIG[claim.status]
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <Card className="w-full max-w-lg bg-white border-gray-200 shadow-sm">
          <CardContent className="flex flex-col items-center py-12">
            <CheckCircle2 className="h-12 w-12 text-green-500 mb-4" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Claim Submitted</h2>
            <Badge variant="outline" className={cn(statusConfig.bgColor, statusConfig.color)}>
              {statusConfig.label}
            </Badge>
            <p className="text-gray-500 text-center mt-4">
              The claim has been received. Group1 Auto will be in touch shortly.
            </p>
            {claim.claimNumber && <p className="mt-4 font-medium text-gray-900">Reference: {claim.claimNumber}</p>}
          </CardContent>
        </Card>
      </div>
    )
  }

  // Get branding from claim response - these fields are included in the public API response
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Public API includes branding/tenant not in FIClaim type
  const logoUrl = (claim as any).branding?.logo
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Public API includes branding/tenant not in FIClaim type
  const tenantName = (claim as any).tenant?.name

  const steps = [
    { id: 'details', label: 'Details', icon: FileText },
    { id: 'documents', label: 'Documents', icon: Upload },
    { id: 'review', label: 'Review', icon: Check },
  ] as const

  const currentStepIndex = steps.findIndex((s) => s.id === currentStep)

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header - Light background with red accent */}
      <header className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <div className="flex items-center gap-3">
            {/* Company logo or fallback */}
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={tenantName || 'Company logo'}
                className="h-10 w-auto max-w-[120px] object-contain"
              />
            ) : (
              <div className="rounded-full p-2 bg-red-100">
                <Car className="h-5 w-5 text-red-600" />
              </div>
            )}
            <div>
              <h1 className="font-semibold text-gray-900">Insurance Claim</h1>
              <p className="text-sm text-gray-500">{claim.branch?.name}</p>
            </div>
          </div>
        </div>
      </header>

      {/* Progress Steps - Red accent theme */}
      {currentStep !== 'confirmation' && (
        <div className="bg-white border-b border-gray-200">
          <div className="max-w-3xl mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              {steps.map((step, index) => {
                const StepIcon = step.icon
                const isActive = step.id === currentStep
                const isComplete = index < currentStepIndex

                return (
                  <div key={step.id} className="flex items-center">
                    <div
                      className={cn(
                        'flex items-center gap-2 px-3 py-1.5 rounded-full text-sm',
                        isActive && 'bg-red-600 text-white',
                        isComplete && 'bg-green-100 text-green-700',
                        !isActive && !isComplete && 'text-gray-400'
                      )}
                    >
                      {isComplete ? <Check className="h-4 w-4" /> : <StepIcon className="h-4 w-4" />}
                      <span className="hidden sm:inline">{step.label}</span>
                    </div>
                    {index < steps.length - 1 && <div className="w-8 h-0.5 mx-2 bg-gray-200" />}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      <main className="max-w-3xl mx-auto px-4 py-8">
        {/* Step 1: Details */}
        {currentStep === 'details' && (
          <Card className="bg-white border-gray-200 shadow-sm">
            <CardHeader>
              <CardTitle className="text-gray-900">Claim Details</CardTitle>
              <CardDescription className="text-gray-500">Provide information about the claim</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Branch Selection */}
              <div className="space-y-2">
                <Label className="text-gray-700">
                  Branch <span className="text-red-500">*</span>
                </Label>
                <Select value={formData.branchId} onValueChange={(v) => setFormData((d) => ({ ...d, branchId: v }))}>
                  <SelectTrigger className="border-gray-300">
                    <SelectValue placeholder="Select a branch..." />
                  </SelectTrigger>
                  <SelectContent>
                    {branches.map((branch) => (
                      <SelectItem key={branch.id} value={branch.id}>
                        {branch.name}
                        {branch.city && <span className="text-gray-500 ml-1">({branch.city})</span>}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-sm text-gray-500">Select the dealership branch for this claim</p>
              </div>

              {/* Claim Type Carousel */}
              <div className="space-y-3">
                <Label className="text-gray-700">Claim Type</Label>
                <div className="relative">
                  {/* Left Arrow */}
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className={cn(
                      'absolute -left-3 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-white shadow-md border-gray-200',
                      claimTypePageIndex === 0 && 'invisible'
                    )}
                    onClick={() => setClaimTypePageIndex((i) => Math.max(0, i - 1))}
                  >
                    <ChevronLeft className="h-4 w-4 text-gray-600" />
                  </Button>

                  <RadioGroup
                    value={formData.claimType}
                    onValueChange={(v) => setFormData((d) => ({ ...d, claimType: v as FIClaimType }))}
                    className="grid grid-cols-2 gap-3 sm:grid-cols-4 px-2"
                  >
                    {(() => {
                      // Show 4 on desktop, 2 on mobile - we use 4 for calculation
                      const itemsPerPage = 4
                      const startIndex = claimTypePageIndex * itemsPerPage
                      const visibleTypes = claimTypes.slice(startIndex, startIndex + itemsPerPage)

                      return visibleTypes.map((type) => {
                        const Icon = type.icon
                        return (
                          <Label
                            key={type.value}
                            htmlFor={type.value}
                            className={cn(
                              'flex flex-col items-center gap-2 rounded-lg border-2 p-3 cursor-pointer transition-colors',
                              formData.claimType === type.value
                                ? 'border-red-600 bg-red-50'
                                : 'border-gray-200 hover:border-gray-300'
                            )}
                          >
                            <RadioGroupItem value={type.value} id={type.value} className="sr-only" />
                            <div
                              className={cn(
                                'rounded-full p-2',
                                formData.claimType === type.value ? 'bg-red-100' : 'bg-gray-100'
                              )}
                            >
                              <Icon
                                className={cn(
                                  'h-5 w-5',
                                  formData.claimType === type.value ? 'text-red-600' : 'text-gray-500'
                                )}
                              />
                            </div>
                            <span className="text-xs font-medium text-gray-700">{type.label}</span>
                          </Label>
                        )
                      })
                    })()}
                  </RadioGroup>

                  {/* Right Arrow */}
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className={cn(
                      'absolute -right-3 top-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full bg-white shadow-md border-gray-200',
                      (claimTypePageIndex + 1) * 4 >= claimTypes.length && 'invisible'
                    )}
                    onClick={() => setClaimTypePageIndex((i) => Math.min(Math.ceil(claimTypes.length / 4) - 1, i + 1))}
                  >
                    <ChevronRight className="h-4 w-4 text-gray-600" />
                  </Button>
                </div>

                {/* Page Indicator Dots */}
                <div className="flex justify-center gap-1.5 pt-1">
                  {Array.from({ length: Math.ceil(claimTypes.length / 4) }).map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setClaimTypePageIndex(i)}
                      className={cn(
                        'h-1.5 rounded-full transition-all',
                        i === claimTypePageIndex ? 'w-4 bg-red-600' : 'w-1.5 bg-gray-300 hover:bg-gray-400'
                      )}
                    />
                  ))}
                </div>
              </div>

              {/* Date of Incident */}
              <div className="space-y-2">
                <Label htmlFor="claimDate">Date of Incident</Label>
                <DatePicker
                  id="claimDate"
                  value={formData.claimDate}
                  onChange={(date) => setFormData((d) => ({ ...d, claimDate: date || '' }))}
                  placeholder="Select date"
                />
              </div>

              {/* Description */}
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData((d) => ({ ...d, description: e.target.value }))}
                  placeholder="Describe what happened..."
                  rows={4}
                />
              </div>

              {/* Estimated Amount */}
              <div className="space-y-2">
                <Label htmlFor="estimatedAmount">Estimated Claim Amount (optional)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-medium">
                    R
                  </span>
                  <Input
                    id="estimatedAmount"
                    type="number"
                    step="0.01"
                    value={formData.estimatedAmount}
                    onChange={(e) => setFormData((d) => ({ ...d, estimatedAmount: e.target.value }))}
                    placeholder="0.00"
                    className="pl-9"
                  />
                </div>
              </div>

              {/* Customer Info */}
              <div className="space-y-4 pt-4 border-t">
                <Label className="text-base">Driver Information</Label>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="firstName">First Name</Label>
                    <Input
                      id="firstName"
                      value={formData.customerFirstName}
                      onChange={(e) => setFormData((d) => ({ ...d, customerFirstName: e.target.value }))}
                      placeholder="First name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="lastName">Last Name</Label>
                    <Input
                      id="lastName"
                      value={formData.customerLastName}
                      onChange={(e) => setFormData((d) => ({ ...d, customerLastName: e.target.value }))}
                      placeholder="Last name"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      value={formData.customerEmail}
                      onChange={(e) => setFormData((d) => ({ ...d, customerEmail: e.target.value }))}
                      placeholder="email@example.com"
                      className="pl-9"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="phone"
                      value={formData.customerPhone}
                      onChange={(e) => setFormData((d) => ({ ...d, customerPhone: e.target.value }))}
                      placeholder="+27 12 345 6789"
                      className="pl-9"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-4">
                <Button
                  onClick={handleSaveDetails}
                  disabled={updateClaim.isPending}
                  className="bg-red-600 hover:bg-red-700 text-white"
                >
                  {updateClaim.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save & Continue
                  <ChevronRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 2: Documents */}
        {currentStep === 'documents' && (
          <Card className="bg-white border-gray-200 shadow-sm">
            <CardHeader>
              <CardTitle className="text-gray-900">Supporting Documents</CardTitle>
              <CardDescription className="text-gray-500">
                Upload the required documents for this {FI_CLAIM_TYPE_CONFIG[formData.claimType]?.label.toLowerCase()}{' '}
                claim.
                {uploadProgress.total > 0 && (
                  <span className="ml-2 font-medium">
                    ({uploadProgress.uploaded}/{uploadProgress.total} required uploaded)
                  </span>
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Conditional Options for Accident Claims */}
              {formData.claimType === 'ACCIDENT' && (
                <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 space-y-3">
                  <Label className="text-gray-700 font-medium">Additional Information</Label>
                  <div className="flex flex-col sm:flex-row gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasThirdParty}
                        onChange={(e) => setHasThirdParty(e.target.checked)}
                        className="h-4 w-4 rounded border-gray-300 text-red-600 focus:ring-red-500"
                      />
                      <span className="text-sm text-gray-700">Another vehicle/party was involved</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isNewVehicle}
                        onChange={(e) => setIsNewVehicle(e.target.checked)}
                        className="h-4 w-4 rounded border-gray-300 text-red-600 focus:ring-red-500"
                      />
                      <span className="text-sm text-gray-700">Vehicle is new/recently purchased</span>
                    </label>
                  </div>
                </div>
              )}

              {/* Document Requirements Checklist */}
              <div className="space-y-4">
                {documentRequirements.map((requirement) => {
                  const categoryDocs = getDocumentsForCategory(requirement.category)
                  const hasUpload = categoryDocs.length > 0
                  const isUploading = Array.from(uploadingFiles.values()).some(
                    (f) => f.category === requirement.category
                  )

                  return (
                    <DocumentUploadCard
                      key={requirement.category}
                      requirement={requirement}
                      documents={categoryDocs}
                      isUploading={isUploading}
                      hasUpload={hasUpload}
                      onUpload={(files) => {
                        files.forEach((file) => uploadFile(file, requirement.category))
                      }}
                      onDelete={(doc) => handleDeleteDocument(doc)}
                    />
                  )
                })}
              </div>

              {/* Add Other Documents */}
              <div className="pt-4 border-t border-gray-200">
                <DocumentUploadCard
                  requirement={{
                    category: 'OTHER',
                    required: false,
                    label: 'Other Supporting Documents',
                    description: 'Any other documents that may support this claim',
                  }}
                  documents={getDocumentsForCategory('OTHER')}
                  isUploading={Array.from(uploadingFiles.values()).some((f) => f.category === 'OTHER')}
                  hasUpload={categoryHasUploads('OTHER')}
                  onUpload={(files) => {
                    files.forEach((file) => uploadFile(file, 'OTHER'))
                  }}
                  onDelete={(doc) => handleDeleteDocument(doc)}
                />
              </div>

              <div className="flex justify-between pt-4">
                <Button
                  variant="outline"
                  onClick={() => setCurrentStep('details')}
                  className="border-gray-300 text-gray-700 hover:bg-gray-50"
                >
                  <ChevronLeft className="mr-2 h-4 w-4" />
                  Back
                </Button>
                <Button onClick={() => setCurrentStep('review')} className="bg-red-600 hover:bg-red-700 text-white">
                  Continue to Review
                  <ChevronRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 3: Review */}
        {currentStep === 'review' && (
          <Card className="bg-white border-gray-200 shadow-sm">
            <CardHeader>
              <CardTitle className="text-gray-900">Review Claim</CardTitle>
              <CardDescription className="text-gray-500">
                Please review the information before submitting
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Claim Details */}
              <div className="space-y-3">
                <h3 className="font-medium text-gray-900">Claim Details</h3>
                <div className="grid gap-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Branch</span>
                    <span className="font-medium text-gray-900">{claim.branch?.name || 'Not selected'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Type</span>
                    <span className="font-medium text-gray-900">{FI_CLAIM_TYPE_CONFIG[claim.claimType].label}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Date of Incident</span>
                    <span className="font-medium">{formatDate(claim.claimDate)}</span>
                  </div>
                  {claim.estimatedAmount && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Estimated Amount</span>
                      <span className="font-medium">{formatCurrency(claim.estimatedAmount, claim.currency)}</span>
                    </div>
                  )}
                  {claim.description && (
                    <div className="pt-2">
                      <span className="text-muted-foreground">Description</span>
                      <p className="mt-1">{claim.description}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Customer Info */}
              <div className="space-y-3 pt-4 border-t">
                <h3 className="font-medium">Driver Information</h3>
                <div className="grid gap-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Name</span>
                    <span className="font-medium">{claim.customerName || 'Not provided'}</span>
                  </div>
                  {claim.customerEmail && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Email</span>
                      <span className="font-medium">{claim.customerEmail}</span>
                    </div>
                  )}
                  {claim.customerPhone && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Phone</span>
                      <span className="font-medium">{claim.customerPhone}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Documents */}
              <div className="space-y-3 pt-4 border-t">
                <h3 className="font-medium">Documents ({documents.length})</h3>
                {documents.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No documents uploaded</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {documents.map((doc) => (
                      <Badge key={doc.id} variant="secondary">
                        {FI_CLAIM_DOCUMENT_CATEGORY_CONFIG[doc.category as FIClaimDocumentCategory]?.label}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-between pt-4">
                <Button
                  variant="outline"
                  onClick={() => setCurrentStep('documents')}
                  className="border-gray-300 text-gray-700 hover:bg-gray-50"
                >
                  <ChevronLeft className="mr-2 h-4 w-4" />
                  Back
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={submitClaim.isPending}
                  className="bg-red-600 hover:bg-red-700 text-white"
                >
                  {submitClaim.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Submit Claim
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 4: Confirmation */}
        {currentStep === 'confirmation' && (
          <Card className="bg-white border-gray-200 shadow-sm">
            <CardContent className="flex flex-col items-center py-12">
              <CheckCircle2 className="h-16 w-16 text-green-500 mb-6" />
              <h2 className="text-2xl font-semibold text-gray-900 mb-2">Claim Submitted!</h2>
              <p className="text-gray-500 text-center mb-6">
                Thank you for submitting the claim. The dealership will review it and be in touch shortly.
              </p>
              {claim.claimNumber && (
                <div className="text-center">
                  <p className="text-sm text-gray-500">Reference number</p>
                  <p className="text-xl font-bold text-gray-900 mt-1">{claim.claimNumber}</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  )
}

// Helper to get image dimensions
function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new window.Image()
    img.onload = () => {
      resolve({ width: img.width, height: img.height })
      URL.revokeObjectURL(img.src)
    }
    img.onerror = () => resolve({ width: 0, height: 0 })
    img.src = URL.createObjectURL(file)
  })
}
