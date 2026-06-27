import { useCallback, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, X, Loader2, AlertCircle } from 'lucide-react'
import { Progress } from '@/components/ui/progress'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useUploadVehicleMedia } from '@/hooks/api/useVehicleMedia'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-errors'

const ACCEPTED_TYPES = {
  'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.gif'],
  'video/*': ['.mp4', '.webm', '.mov'],
  'application/pdf': ['.pdf'],
}

const MAX_SIZE = 50 * 1024 * 1024 // 50MB

interface UploadingFile {
  file: File
  progress: number
  error?: string
}

interface MediaUploadZoneProps {
  vehicleId: string
  onUploadComplete?: () => void
}

export function MediaUploadZone({ vehicleId, onUploadComplete }: MediaUploadZoneProps) {
  const [uploading, setUploading] = useState<UploadingFile[]>([])
  const uploadMutation = useUploadVehicleMedia()

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      if (acceptedFiles.length === 0) return

      // Add files to uploading state
      const newUploading = acceptedFiles.map((file) => ({
        file,
        progress: 0,
      }))
      setUploading((prev) => [...prev, ...newUploading])

      // Upload each file
      for (let i = 0; i < acceptedFiles.length; i++) {
        const file = acceptedFiles[i]
        try {
          // Simulate progress (actual progress would need axios onUploadProgress)
          setUploading((prev) => prev.map((u) => (u.file === file ? { ...u, progress: 30 } : u)))

          await uploadMutation.mutateAsync({ vehicleId, file })

          setUploading((prev) => prev.map((u) => (u.file === file ? { ...u, progress: 100 } : u)))

          // Remove from uploading after short delay
          setTimeout(() => {
            setUploading((prev) => prev.filter((u) => u.file !== file))
          }, 500)
        } catch (error: unknown) {
          const errorMessage = getApiErrorMessage(error, 'Upload failed')
          setUploading((prev) => prev.map((u) => (u.file === file ? { ...u, error: errorMessage } : u)))
          toast.error(`Failed to upload ${file.name}`)
        }
      }

      onUploadComplete?.()
    },
    [vehicleId, uploadMutation, onUploadComplete]
  )

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept: ACCEPTED_TYPES,
    maxSize: MAX_SIZE,
    multiple: true,
  })

  const removeFromUploading = (file: File) => {
    setUploading((prev) => prev.filter((u) => u.file !== file))
  }

  return (
    <div className="space-y-4">
      {/* Dropzone */}
      <div
        {...getRootProps()}
        className={cn(
          'border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors',
          isDragActive && !isDragReject && 'border-primary bg-primary/5',
          isDragReject && 'border-destructive bg-destructive/5',
          !isDragActive && 'border-muted-foreground/25 hover:border-muted-foreground/50'
        )}
      >
        <input {...getInputProps()} />
        <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-4" />
        {isDragActive ? (
          isDragReject ? (
            <p className="text-destructive">Some files are not supported</p>
          ) : (
            <p className="text-primary">Drop files here...</p>
          )
        ) : (
          <>
            <p className="text-muted-foreground">Drag & drop files here, or click to select</p>
            <p className="text-sm text-muted-foreground mt-1">Supports images, videos, and PDFs (max 50MB)</p>
          </>
        )}
      </div>

      {/* Upload Progress */}
      {uploading.length > 0 && (
        <div className="space-y-2">
          {uploading.map((item, index) => (
            <div key={`${item.file.name}-${index}`} className="flex items-center gap-3 p-3 bg-muted rounded-lg">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{item.file.name}</p>
                {item.error ? (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />
                    {item.error}
                  </p>
                ) : (
                  <Progress value={item.progress} className="h-1 mt-1" />
                )}
              </div>
              {item.error ? (
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => removeFromUploading(item.file)}>
                  <X className="h-4 w-4" />
                </Button>
              ) : item.progress < 100 ? (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
