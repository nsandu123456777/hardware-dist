/**
 * Avatar Crop Dialog
 *
 * Modal for selecting, cropping, and uploading a profile avatar.
 * Uses react-image-crop for image cropping with circular preview.
 */

import { useState, useRef, useCallback } from 'react'
import ReactCrop, { type Crop, centerCrop, makeAspectCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import { Loader2, Upload, Trash2, ZoomIn, ZoomOut } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Slider } from '@/components/ui/slider'
import { useAvatarUpload } from '@/hooks/useAvatarUpload'

interface AvatarCropDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentAvatar?: string | null
}

// Calculate initial center crop for aspect ratio 1:1
function centerAspectCrop(mediaWidth: number, mediaHeight: number, aspect: number): Crop {
  return centerCrop(
    makeAspectCrop(
      {
        unit: '%',
        width: 90,
      },
      aspect,
      mediaWidth,
      mediaHeight
    ),
    mediaWidth,
    mediaHeight
  )
}

export function AvatarCropDialog({ open, onOpenChange, currentAvatar }: AvatarCropDialogProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [crop, setCrop] = useState<Crop>()
  const [zoom, setZoom] = useState(1)
  const imgRef = useRef<HTMLImageElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { uploadAvatar, deleteAvatar, isUploading, isDeleting, progress } = useAvatarUpload()

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validate file type
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      return
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      return
    }

    setSelectedFile(file)
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    setZoom(1)
  }

  const onImageLoad = useCallback((e: React.SyntheticEvent<HTMLImageElement>) => {
    const { width, height } = e.currentTarget
    setCrop(centerAspectCrop(width, height, 1))
  }, [])

  const getCroppedImg = async (): Promise<Blob | null> => {
    const image = imgRef.current
    if (!image || !crop) return null

    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    // Get pixel crop values
    const scaleX = image.naturalWidth / image.width
    const scaleY = image.naturalHeight / image.height

    // Calculate actual crop dimensions in pixels
    const pixelCrop = {
      x: ((crop.x || 0) / 100) * image.width * scaleX,
      y: ((crop.y || 0) / 100) * image.height * scaleY,
      width: ((crop.width || 0) / 100) * image.width * scaleX,
      height: ((crop.height || 0) / 100) * image.height * scaleY,
    }

    // Set output size (256x256 is good for avatars)
    const outputSize = 256
    canvas.width = outputSize
    canvas.height = outputSize

    // Apply zoom
    const zoomedWidth = pixelCrop.width / zoom
    const zoomedHeight = pixelCrop.height / zoom
    const zoomedX = pixelCrop.x + (pixelCrop.width - zoomedWidth) / 2
    const zoomedY = pixelCrop.y + (pixelCrop.height - zoomedHeight) / 2

    ctx.drawImage(image, zoomedX, zoomedY, zoomedWidth, zoomedHeight, 0, 0, outputSize, outputSize)

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.9)
    })
  }

  const handleUpload = async () => {
    const blob = await getCroppedImg()
    if (!blob) return

    await uploadAvatar(blob, selectedFile?.name)

    // Clean up and close
    resetState()
    onOpenChange(false)
  }

  const handleDelete = async () => {
    await deleteAvatar()
    onOpenChange(false)
  }

  const resetState = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
    }
    setSelectedFile(null)
    setPreviewUrl(null)
    setCrop(undefined)
    setZoom(1)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      resetState()
    }
    onOpenChange(newOpen)
  }

  const handleChooseFile = () => {
    fileInputRef.current?.click()
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Update Avatar</DialogTitle>
          <DialogDescription>Upload and crop your profile picture</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handleFileSelect}
            className="hidden"
          />

          {previewUrl ? (
            <>
              {/* Crop area */}
              <div className="relative flex justify-center rounded-lg border bg-muted/50 p-2">
                <ReactCrop
                  crop={crop}
                  onChange={(_, percentCrop) => setCrop(percentCrop)}
                  aspect={1}
                  circularCrop
                  className="max-h-[300px]"
                >
                  <img
                    ref={imgRef}
                    src={previewUrl}
                    alt="Preview"
                    onLoad={onImageLoad}
                    style={{
                      maxHeight: '300px',
                      transform: `scale(${zoom})`,
                      transformOrigin: 'center',
                    }}
                  />
                </ReactCrop>
              </div>

              {/* Zoom slider */}
              <div className="flex items-center gap-3">
                <ZoomOut className="h-4 w-4 text-muted-foreground" />
                <Slider
                  value={[zoom]}
                  onValueChange={([value]) => setZoom(value)}
                  min={1}
                  max={3}
                  step={0.1}
                  className="flex-1"
                />
                <ZoomIn className="h-4 w-4 text-muted-foreground" />
              </div>

              {/* Progress bar */}
              {isUploading && progress > 0 && (
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
                </div>
              )}

              {/* Change/Upload buttons */}
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleChooseFile}
                  className="flex-1"
                  disabled={isUploading}
                >
                  Change Image
                </Button>
                <Button type="button" onClick={handleUpload} className="flex-1" disabled={isUploading}>
                  {isUploading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="mr-2 h-4 w-4" />
                      Upload
                    </>
                  )}
                </Button>
              </div>
            </>
          ) : (
            /* Initial state - choose file */
            <div className="flex flex-col items-center gap-4 rounded-lg border-2 border-dashed p-8">
              <div className="rounded-full bg-muted p-4">
                <Upload className="h-8 w-8 text-muted-foreground" />
              </div>
              <div className="text-center">
                <p className="font-medium">Choose an image</p>
                <p className="text-sm text-muted-foreground">JPEG, PNG, WebP or GIF. Max 5MB.</p>
              </div>
              <Button type="button" onClick={handleChooseFile}>
                Select Image
              </Button>
            </div>
          )}
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-row">
          {currentAvatar && (
            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
              disabled={isDeleting || isUploading}
              className="sm:mr-auto"
            >
              {isDeleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
              Remove Avatar
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={isUploading || isDeleting}
          >
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
