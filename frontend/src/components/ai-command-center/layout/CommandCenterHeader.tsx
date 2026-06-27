import { Sparkles, RotateCcw, Square, Info } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useBrandIdentities } from '@/hooks/api/useBrands'

interface CommandCenterHeaderProps {
  selectedBrandId: string | null
  onBrandChange: (brandId: string | null) => void
  onClear: () => void
  onToggleSidebar?: () => void
  isStreaming?: boolean
  onCancelStream?: () => void
  hasMessages?: boolean
  className?: string
}

export function CommandCenterHeader({
  selectedBrandId,
  onBrandChange,
  onClear,
  onToggleSidebar,
  isStreaming = false,
  onCancelStream,
  hasMessages = false,
  className,
}: CommandCenterHeaderProps) {
  const { data: brandsData, isLoading: brandsLoading } = useBrandIdentities()
  const brands = brandsData?.brands || []

  return (
    <header className={cn('flex items-center gap-2', className)}>
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-primary" />
        <h1 className="text-sm font-semibold">AI Marketing Assistant</h1>
      </div>

      <div className="flex items-center gap-2">
        {/* Brand Selector */}
        <Select
          value={selectedBrandId || 'none'}
          onValueChange={(v) => onBrandChange(v === 'none' ? null : v)}
          disabled={brandsLoading}
        >
          <SelectTrigger className="w-[180px] h-8 text-xs">
            <SelectValue placeholder="Select brand..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No brand</SelectItem>
            {brands.map((brand) => (
              <SelectItem key={brand.id} value={brand.id}>
                {brand.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Brand sidebar toggle */}
        {selectedBrandId && onToggleSidebar && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleSidebar}
            className="h-8 w-8"
            title="View brand guidelines"
          >
            <Info className="h-4 w-4" />
          </Button>
        )}

        {/* Stop streaming */}
        {isStreaming && onCancelStream && (
          <Button variant="ghost" size="sm" onClick={onCancelStream} className="h-8 text-muted-foreground">
            <Square className="h-3 w-3 mr-1.5 fill-current" />
            Stop
          </Button>
        )}

        {/* Clear conversation */}
        <Button
          variant="ghost"
          size="sm"
          onClick={onClear}
          disabled={!hasMessages}
          className="h-8 text-muted-foreground"
        >
          <RotateCcw className="h-3 w-3 mr-1.5" />
          Clear
        </Button>
      </div>
    </header>
  )
}
