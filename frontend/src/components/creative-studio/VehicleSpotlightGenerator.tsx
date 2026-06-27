/**
 * Vehicle Spotlight Generator Component
 * Generate comprehensive marketing assets for vehicles
 */

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useGenerateVehicleSpotlight, type SpotlightAsset } from '@/hooks/api/useAIGeneration'
import { useBrandIdentities } from '@/hooks/api/useBrands'
import type { BrandIdentity } from '@/types/brand'
import {
  Loader2,
  Car,
  ImageIcon,
  FileText,
  Share2,
  Mail,
  ListChecks,
  Copy,
  Download,
  CheckCircle2,
  Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

interface VehicleSpotlightGeneratorProps {
  vehicleId?: string
  vehicleData?: {
    make: string
    model: string
    year: number
    trim?: string
    color?: string
    price?: number
    mileage?: number
    features?: string[]
    images?: string[]
  }
  onComplete?: (assets: SpotlightAsset[]) => void
  className?: string
}

const OUTPUT_TYPES = [
  { id: 'hero_image', label: 'Hero Image', icon: ImageIcon, description: 'Professional vehicle photo' },
  {
    id: 'listing_description',
    label: 'Listing Description',
    icon: FileText,
    description: 'Marketing copy for listings',
  },
  { id: 'social_post', label: 'Social Post', icon: Share2, description: 'Engaging social media content' },
  { id: 'email_banner', label: 'Email Banner', icon: Mail, description: 'Email marketing banner' },
  { id: 'feature_callout', label: 'Feature Callouts', icon: ListChecks, description: 'Highlight key features' },
] as const

type OutputType = (typeof OUTPUT_TYPES)[number]['id']

export function VehicleSpotlightGenerator({
  vehicleId,
  vehicleData: initialVehicleData,
  onComplete,
  className,
}: VehicleSpotlightGeneratorProps) {
  const [brandId, setBrandId] = useState('')
  const [selectedOutputs, setSelectedOutputs] = useState<OutputType[]>(['hero_image', 'listing_description'])
  const [backgroundStyle, setBackgroundStyle] = useState('showroom')
  const [toneStyle, setToneStyle] = useState('')
  const [generatedAssets, setGeneratedAssets] = useState<SpotlightAsset[]>([])
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)

  // Vehicle data form state
  const [vehicleData, setVehicleData] = useState({
    make: initialVehicleData?.make || '',
    model: initialVehicleData?.model || '',
    year: initialVehicleData?.year || new Date().getFullYear(),
    trim: initialVehicleData?.trim || '',
    color: initialVehicleData?.color || '',
    price: initialVehicleData?.price || 0,
    mileage: initialVehicleData?.mileage || 0,
    features: initialVehicleData?.features || [],
    images: initialVehicleData?.images || [],
  })

  const [featuresText, setFeaturesText] = useState(vehicleData.features.join(', '))

  const { data: brandsData } = useBrandIdentities({ limit: 100 })
  const brands: BrandIdentity[] = brandsData?.brands || []

  const generateMutation = useGenerateVehicleSpotlight()

  const toggleOutput = (outputId: OutputType) => {
    setSelectedOutputs((prev) => (prev.includes(outputId) ? prev.filter((id) => id !== outputId) : [...prev, outputId]))
  }

  const handleGenerate = async () => {
    if (!brandId) {
      toast.error('Please select a brand')
      return
    }

    if (!vehicleData.make || !vehicleData.model || !vehicleData.year) {
      toast.error('Please enter vehicle details')
      return
    }

    if (selectedOutputs.length === 0) {
      toast.error('Please select at least one output type')
      return
    }

    // Parse features
    const features = featuresText
      .split(',')
      .map((f) => f.trim())
      .filter(Boolean)

    try {
      const result = await generateMutation.mutateAsync({
        vehicleId: vehicleId || crypto.randomUUID(),
        brandId,
        requestedOutputs: selectedOutputs,
        backgroundStyle,
        toneStyle: toneStyle || undefined,
        vehicleData: {
          ...vehicleData,
          features,
        },
      })

      setGeneratedAssets(result.assets)
      onComplete?.(result.assets)

      toast.success('Spotlight generated', {
        description: `Generated ${result.assets.length} asset(s). Total cost: $${result.totalCost.toFixed(4)}. Brand score: ${result.brandScore}%`,
      })
    } catch (error) {
      toast.error('Generation failed', {
        description: error instanceof Error ? error.message : 'An error occurred',
      })
    }
  }

  const handleCopy = async (content: string, index: number) => {
    try {
      await navigator.clipboard.writeText(content)
      setCopiedIndex(index)
      setTimeout(() => setCopiedIndex(null), 2000)
      toast.success('Copied to clipboard')
    } catch {
      toast.error('Failed to copy')
    }
  }

  const handleDownload = async (url: string, type: string) => {
    try {
      const link = document.createElement('a')
      link.href = url
      link.download = `vehicle-${type}.png`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } catch {
      toast.error('Download failed')
    }
  }

  return (
    <div className={cn('space-y-4', className)}>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Car className="h-4 w-4" />
            Vehicle Spotlight Generator
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Vehicle Details */}
          <div className="grid grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Make *</Label>
              <Input
                value={vehicleData.make}
                onChange={(e) => setVehicleData((v) => ({ ...v, make: e.target.value }))}
                placeholder="Toyota"
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Model *</Label>
              <Input
                value={vehicleData.model}
                onChange={(e) => setVehicleData((v) => ({ ...v, model: e.target.value }))}
                placeholder="Camry"
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Year *</Label>
              <Input
                type="number"
                value={vehicleData.year}
                onChange={(e) => setVehicleData((v) => ({ ...v, year: parseInt(e.target.value) || 0 }))}
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Trim</Label>
              <Input
                value={vehicleData.trim}
                onChange={(e) => setVehicleData((v) => ({ ...v, trim: e.target.value }))}
                placeholder="XLE"
                className="h-8 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Color</Label>
              <Input
                value={vehicleData.color}
                onChange={(e) => setVehicleData((v) => ({ ...v, color: e.target.value }))}
                placeholder="Silver"
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Price</Label>
              <Input
                type="number"
                value={vehicleData.price || ''}
                onChange={(e) => setVehicleData((v) => ({ ...v, price: parseFloat(e.target.value) || 0 }))}
                placeholder="35000"
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Mileage</Label>
              <Input
                type="number"
                value={vehicleData.mileage || ''}
                onChange={(e) => setVehicleData((v) => ({ ...v, mileage: parseInt(e.target.value) || 0 }))}
                placeholder="25000"
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Brand *</Label>
              <Select value={brandId} onValueChange={setBrandId}>
                <SelectTrigger className="h-8">
                  <SelectValue placeholder="Select brand" />
                </SelectTrigger>
                <SelectContent>
                  {brands.map((brand) => (
                    <SelectItem key={brand.id} value={brand.id}>
                      {brand.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Features (comma-separated)</Label>
            <Input
              value={featuresText}
              onChange={(e) => setFeaturesText(e.target.value)}
              placeholder="Leather seats, Sunroof, Navigation, Backup camera"
              className="h-8 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Background Style</Label>
              <Select value={backgroundStyle} onValueChange={setBackgroundStyle}>
                <SelectTrigger className="h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="showroom">Showroom</SelectItem>
                  <SelectItem value="outdoor">Outdoor</SelectItem>
                  <SelectItem value="studio">Studio</SelectItem>
                  <SelectItem value="urban">Urban</SelectItem>
                  <SelectItem value="nature">Nature</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Tone Style</Label>
              <Select value={toneStyle || 'default'} onValueChange={(v) => setToneStyle(v === 'default' ? '' : v)}>
                <SelectTrigger className="h-8">
                  <SelectValue placeholder="Default" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="default">Default</SelectItem>
                  <SelectItem value="luxury">Luxury</SelectItem>
                  <SelectItem value="value">Value-focused</SelectItem>
                  <SelectItem value="sporty">Sporty</SelectItem>
                  <SelectItem value="family">Family-friendly</SelectItem>
                  <SelectItem value="professional">Professional</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Output Types */}
          <div className="space-y-2">
            <Label className="text-xs">Output Types *</Label>
            <div className="grid grid-cols-5 gap-2">
              {OUTPUT_TYPES.map((output) => {
                const Icon = output.icon
                const isSelected = selectedOutputs.includes(output.id)
                return (
                  <button
                    key={output.id}
                    type="button"
                    onClick={() => toggleOutput(output.id)}
                    className={cn(
                      'p-2 rounded-lg border text-center transition-colors',
                      isSelected ? 'border-primary bg-primary/10' : 'border-muted hover:border-primary/50'
                    )}
                  >
                    <Icon className={cn('h-4 w-4 mx-auto mb-1', isSelected && 'text-primary')} />
                    <p className="text-xs font-medium">{output.label}</p>
                  </button>
                )
              })}
            </div>
          </div>

          <Button
            onClick={handleGenerate}
            disabled={generateMutation.isPending || !brandId || selectedOutputs.length === 0}
            className="w-full h-8"
          >
            {generateMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                Generating Spotlight...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-3 w-3" />
                Generate Vehicle Spotlight
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Generated Assets */}
      {generatedAssets.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Generated Assets</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {generatedAssets.map((asset, index) => (
              <div key={index} className="border rounded-lg p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium capitalize">{asset.type.replace(/_/g, ' ')}</span>
                    {asset.brandScore && (
                      <Badge variant="secondary" className="text-xs">
                        Score: {asset.brandScore}%
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Image Asset */}
                {asset.imageUrl && (
                  <div className="relative group">
                    <img src={asset.imageUrl} alt={asset.type} className="w-full rounded-lg border" />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleDownload(asset.imageUrl!, asset.type)}
                        className="h-7"
                      >
                        <Download className="h-3 w-3 mr-1" />
                        Download
                      </Button>
                    </div>
                  </div>
                )}

                {/* Text Asset */}
                {asset.content && (
                  <div className="space-y-2">
                    <div className="text-xs whitespace-pre-wrap bg-muted/50 rounded p-3">{asset.content}</div>
                    <Button variant="ghost" size="sm" onClick={() => handleCopy(asset.content!, index)} className="h-7">
                      {copiedIndex === index ? (
                        <>
                          <CheckCircle2 className="h-3 w-3 mr-1 text-green-500" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3 mr-1" />
                          Copy
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
