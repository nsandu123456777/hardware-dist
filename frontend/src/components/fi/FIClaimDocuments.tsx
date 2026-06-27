/**
 * F&I Claim Documents Component
 *
 * Upload and manage documents for insurance claims.
 * Supports categorized uploads: driver's license, police reports, photos, etc.
 * Features:
 * - Lightbox gallery for images with zoom and navigation
 * - Full-screen PDF viewer
 * - Download support for all document types
 */

import { useState, useCallback, useMemo } from 'react'
import { useDropzone } from 'react-dropzone'
import {
  Upload,
  FileText,
  Image,
  File,
  Trash2,
  Download,
  Eye,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
} from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Lightbox } from '@/components/ui/lightbox'
import {
  useFIClaimV2Documents,
  useGetFIClaimV2UploadUrl,
  useConfirmFIClaimV2Upload,
  useDeleteFIClaimV2Document,
} from '@/hooks/api'
import type { FIClaimDocumentCategory, FIClaimV2Document } from '@/types/fi'
import { FI_CLAIM_DOCUMENT_CATEGORY_CONFIG } from '@/types/fi'
import { toast } from 'sonner'
import { formatBytes } from '@/utils/format'
import { getDocumentCategoryOptions } from './claim-utils'

interface FIClaimDocumentsProps {
  claimId: string
  readOnly?: boolean
}

const categoryOptions = getDocumentCategoryOptions()

interface UploadingFile {
  id: string
  file: File
  category: FIClaimDocumentCategory
  progress: number
  status: 'uploading' | 'confirming' | 'complete' | 'error'
  error?: string
}

export default function FIClaimDocuments({ claimId, readOnly = false }: FIClaimDocumentsProps) {
  const [selectedCategory, setSelectedCategory] = useState<FIClaimDocumentCategory>('ACCIDENT_PHOTOS')
  const [uploadingFiles, setUploadingFiles] = useState<UploadingFile[]>([])
  const [previewDoc, setPreviewDoc] = useState<FIClaimV2Document | null>(null)
  const [filterCategory, setFilterCategory] = useState<FIClaimDocumentCategory | 'all'>('all')

  // Lightbox state for images
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(0)

  const { data: documents = [], isLoading } = useFIClaimV2Documents(claimId)

  // Filter and prepare image documents for lightbox
  const filteredDocuments = useMemo(
    () => (filterCategory === 'all' ? documents : documents.filter((d) => d.category === filterCategory)),
    [documents, filterCategory]
  )

  const imageDocuments = useMemo(
    () => filteredDocuments.filter((d) => d.mimeType.startsWith('image/')),
    [filteredDocuments]
  )

  const lightboxImages = useMemo(
    () =>
      imageDocuments.map((doc) => ({
        url: doc.url,
        alt: doc.filename,
        caption: `${FI_CLAIM_DOCUMENT_CATEGORY_CONFIG[doc.category as FIClaimDocumentCategory]?.label || doc.category} - ${doc.filename}`,
      })),
    [imageDocuments]
  )
  const getUploadUrl = useGetFIClaimV2UploadUrl()
  const confirmUpload = useConfirmFIClaimV2Upload()
  const deleteDocument = useDeleteFIClaimV2Document()

  const uploadFile = useCallback(
    async (file: File, category: FIClaimDocumentCategory) => {
      const uploadId = `${Date.now()}-${file.name}`

      setUploadingFiles((prev) => [
        ...prev,
        {
          id: uploadId,
          file,
          category,
          progress: 0,
          status: 'uploading',
        },
      ])

      try {
        // Step 1: Get signed URL
        const { uploadUrl, key } = await getUploadUrl.mutateAsync({
          claimId,
          data: {
            filename: file.name,
            contentType: file.type,
            category,
          },
        })

        setUploadingFiles((prev) => prev.map((f) => (f.id === uploadId ? { ...f, progress: 30 } : f)))

        // Step 2: Upload to storage
        const uploadResponse = await fetch(uploadUrl, {
          method: 'PUT',
          body: file,
          headers: {
            'Content-Type': file.type,
          },
        })

        if (!uploadResponse.ok) {
          throw new Error('Failed to upload file')
        }

        setUploadingFiles((prev) =>
          prev.map((f) => (f.id === uploadId ? { ...f, progress: 70, status: 'confirming' } : f))
        )

        // Step 3: Get image dimensions if applicable
        let width: number | undefined
        let height: number | undefined

        if (file.type.startsWith('image/')) {
          const dimensions = await getImageDimensions(file)
          width = dimensions.width
          height = dimensions.height
        }

        // Step 4: Confirm upload
        await confirmUpload.mutateAsync({
          claimId,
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

        setUploadingFiles((prev) =>
          prev.map((f) => (f.id === uploadId ? { ...f, progress: 100, status: 'complete' } : f))
        )

        // Remove from uploading list after a delay
        setTimeout(() => {
          setUploadingFiles((prev) => prev.filter((f) => f.id !== uploadId))
        }, 2000)

        toast.success(`Uploaded ${file.name}`)
      } catch (error) {
        console.error('Upload error:', error)
        setUploadingFiles((prev) =>
          prev.map((f) =>
            f.id === uploadId
              ? {
                  ...f,
                  status: 'error',
                  error: error instanceof Error ? error.message : 'Upload failed',
                }
              : f
          )
        )
        toast.error(`Failed to upload ${file.name}`)
      }
    },
    [claimId, getUploadUrl, confirmUpload]
  )

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      acceptedFiles.forEach((file) => {
        uploadFile(file, selectedCategory)
      })
    },
    [selectedCategory, uploadFile]
  )

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.webp'],
      'application/pdf': ['.pdf'],
      'application/msword': ['.doc'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
    },
    maxSize: 10 * 1024 * 1024, // 10MB
    disabled: readOnly,
  })

  const handleDelete = async (doc: FIClaimV2Document) => {
    if (!confirm('Are you sure you want to delete this document?')) return

    try {
      await deleteDocument.mutateAsync({ claimId, documentId: doc.id })
      toast.success('Document deleted')
    } catch (_error) {
      toast.error('Failed to delete document')
    }
  }

  // Handle document click - open lightbox for images, dialog for PDFs/other
  const handleDocumentClick = (doc: FIClaimV2Document) => {
    if (doc.mimeType.startsWith('image/')) {
      // Find index in imageDocuments array and open lightbox
      const index = imageDocuments.findIndex((d) => d.id === doc.id)
      if (index !== -1) {
        setLightboxIndex(index)
        setLightboxOpen(true)
      }
    } else {
      // Open dialog for PDFs and other documents
      setPreviewDoc(doc)
    }
  }

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith('image/')) return Image
    if (mimeType === 'application/pdf') return FileText
    return File
  }

  return (
    <div className="space-y-6">
      {/* Upload Section */}
      {!readOnly && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Upload Documents
            </CardTitle>
            <CardDescription className="text-xs">
              Upload supporting documents for this claim. Select a category first.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <Select value={selectedCategory} onValueChange={(v) => setSelectedCategory(v as FIClaimDocumentCategory)}>
                <SelectTrigger className="w-[180px] h-8 text-xs">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categoryOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span className="text-xs text-muted-foreground">
                {FI_CLAIM_DOCUMENT_CATEGORY_CONFIG[selectedCategory]?.description}
              </span>
            </div>

            <div
              {...getRootProps()}
              className={cn(
                'border-2 border-dashed rounded-lg p-6 text-center transition-colors cursor-pointer',
                isDragActive ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-primary/50'
              )}
            >
              <input {...getInputProps()} />
              <Upload className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-2 text-xs text-muted-foreground">
                {isDragActive ? 'Drop files here...' : 'Drag & drop files here, or click to browse'}
              </p>
              <p className="mt-1 text-[10px] text-muted-foreground">Images, PDFs, and documents up to 10MB</p>
            </div>

            {/* Uploading Files */}
            {uploadingFiles.length > 0 && (
              <div className="space-y-2">
                {uploadingFiles.map((upload) => (
                  <div key={upload.id} className="flex items-center gap-2 rounded-lg border p-2">
                    {upload.status === 'complete' ? (
                      <CheckCircle2 className="h-4 w-4 text-green-500" />
                    ) : upload.status === 'error' ? (
                      <AlertCircle className="h-4 w-4 text-red-500" />
                    ) : (
                      <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-xs font-medium">{upload.file.name}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {FI_CLAIM_DOCUMENT_CATEGORY_CONFIG[upload.category]?.label}
                      </p>
                    </div>
                    {upload.status === 'uploading' || upload.status === 'confirming' ? (
                      <div className="w-16">
                        <div className="h-1 rounded-full bg-muted overflow-hidden">
                          <div className="h-full bg-primary transition-all" style={{ width: `${upload.progress}%` }} />
                        </div>
                      </div>
                    ) : upload.status === 'error' ? (
                      <span className="text-[10px] text-red-500">{upload.error}</span>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Documents List */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Documents
              </CardTitle>
              <CardDescription className="text-xs">{documents.length} document(s) attached</CardDescription>
            </div>
            <Select
              value={filterCategory}
              onValueChange={(v) => setFilterCategory(v as FIClaimDocumentCategory | 'all')}
            >
              <SelectTrigger className="w-[160px] h-8 text-xs">
                <SelectValue placeholder="Filter by category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categoryOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : filteredDocuments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-6 text-muted-foreground">
              <FileText className="h-6 w-6 mb-2" />
              <p className="text-xs">No documents uploaded yet</p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredDocuments.map((doc) => {
                const FileIcon = getFileIcon(doc.mimeType)
                const isImage = doc.mimeType.startsWith('image/')

                return (
                  <div
                    key={doc.id}
                    className="group relative rounded-lg border overflow-hidden hover:border-primary/50 transition-colors"
                  >
                    {/* Preview */}
                    <div
                      className="aspect-video bg-muted flex items-center justify-center cursor-pointer"
                      onClick={() => handleDocumentClick(doc)}
                    >
                      {isImage && doc.thumbnailUrl ? (
                        <img src={doc.thumbnailUrl} alt={doc.filename} className="w-full h-full object-cover" />
                      ) : isImage ? (
                        <img src={doc.url} alt={doc.filename} className="w-full h-full object-cover" />
                      ) : (
                        <FileIcon className="h-10 w-10 text-muted-foreground" />
                      )}

                      {/* Hover overlay */}
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Eye className="h-5 w-5 text-white" />
                      </div>
                    </div>

                    {/* Info */}
                    <div className="p-2">
                      <p className="truncate text-xs font-medium">{doc.filename}</p>
                      <div className="mt-1 flex items-center justify-between">
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                          {FI_CLAIM_DOCUMENT_CATEGORY_CONFIG[doc.category as FIClaimDocumentCategory]?.label ||
                            doc.category}
                        </Badge>
                        <span className="text-[10px] text-muted-foreground">{formatBytes(doc.size)}</span>
                      </div>
                    </div>

                    {/* Actions */}
                    {!readOnly && (
                      <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                          variant="secondary"
                          size="icon"
                          className="h-7 w-7"
                          onClick={(e) => {
                            e.stopPropagation()
                            window.open(doc.url, '_blank')
                          }}
                        >
                          <Download className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="destructive"
                          size="icon"
                          className="h-7 w-7"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDelete(doc)
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* PDF/Document Preview Dialog */}
      <Dialog open={!!previewDoc} onOpenChange={() => setPreviewDoc(null)}>
        <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col">
          <DialogHeader className="flex-shrink-0">
            <div className="flex items-center justify-between pr-8">
              <div>
                <DialogTitle className="text-sm font-medium">{previewDoc?.filename}</DialogTitle>
                {previewDoc && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {FI_CLAIM_DOCUMENT_CATEGORY_CONFIG[previewDoc.category as FIClaimDocumentCategory]?.label ||
                      previewDoc.category}
                    {' • '}
                    {formatBytes(previewDoc.size)}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => window.open(previewDoc?.url, '_blank')}
                  title="Open in new tab"
                >
                  <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                  Open
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => {
                    if (previewDoc) {
                      const link = document.createElement('a')
                      link.href = previewDoc.url
                      link.download = previewDoc.filename
                      link.click()
                    }
                  }}
                  title="Download"
                >
                  <Download className="h-3.5 w-3.5 mr-1.5" />
                  Download
                </Button>
              </div>
            </div>
          </DialogHeader>
          {previewDoc && (
            <div className="flex-1 min-h-0 mt-4">
              {previewDoc.mimeType === 'application/pdf' ? (
                <iframe
                  src={`${previewDoc.url}#toolbar=1&navpanes=0`}
                  className="w-full h-[70vh] rounded-lg border"
                  title={previewDoc.filename}
                />
              ) : previewDoc.mimeType.includes('word') || previewDoc.mimeType.includes('document') ? (
                <div className="flex flex-col items-center justify-center py-10 bg-muted rounded-lg">
                  <FileText className="h-12 w-12 text-muted-foreground" />
                  <p className="mt-3 text-sm font-medium">{previewDoc.filename}</p>
                  <p className="mt-1.5 text-xs text-muted-foreground text-center max-w-md">
                    Word documents cannot be previewed directly in the browser. Click the buttons above to open or
                    download the file.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-10 bg-muted rounded-lg">
                  <File className="h-12 w-12 text-muted-foreground" />
                  <p className="mt-3 text-sm font-medium">{previewDoc.filename}</p>
                  <p className="mt-1.5 text-xs text-muted-foreground">Preview not available for this file type</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Lightbox for Images */}
      <Lightbox
        images={lightboxImages}
        initialIndex={lightboxIndex}
        open={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
      />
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
    img.onerror = () => {
      resolve({ width: 0, height: 0 })
    }
    img.src = URL.createObjectURL(file)
  })
}
