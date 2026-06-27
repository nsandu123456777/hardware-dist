import { Copy, Download, BarChart3 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'

interface ActionToolbarProps {
  selectedCount: number
  onCopy: () => void
  onExport: () => void
  onAnalyse?: () => void
  columnMenu: React.ReactNode
  className?: string
}

/**
 * ActionToolbar - Stripe-style action buttons for contacts list
 *
 * Features:
 * - Copy (copies selected contact emails)
 * - Export (CSV download)
 * - Analyse (shows segment stats - optional)
 * - Column visibility menu
 *
 * Note: Buttons use title attribute for native tooltips to avoid TooltipProvider issues
 */
export function ActionToolbar({
  selectedCount,
  onCopy,
  onExport,
  onAnalyse,
  columnMenu,
  className,
}: ActionToolbarProps) {
  return (
    <div className={cn('flex items-center gap-1', className)}>
      {/* Copy button */}
      <Button
        variant="outline"
        size="sm"
        onClick={onCopy}
        disabled={selectedCount === 0}
        title={
          selectedCount > 0 ? `Copy ${selectedCount} email${selectedCount > 1 ? 's' : ''}` : 'Select contacts to copy'
        }
      >
        <Copy className="mr-1.5 h-3.5 w-3.5" />
        Copy
      </Button>

      {/* Export button */}
      <Button variant="outline" size="sm" onClick={onExport} title="Export contacts to CSV">
        <Download className="mr-1.5 h-3.5 w-3.5" />
        Export
      </Button>

      {/* Analyse button (optional) */}
      {onAnalyse && (
        <Button variant="outline" size="sm" onClick={onAnalyse} title="View segment analytics">
          <BarChart3 className="mr-1.5 h-3.5 w-3.5" />
          Analyse
        </Button>
      )}

      <Separator orientation="vertical" className="mx-1 h-6" />

      {/* Column visibility menu */}
      {columnMenu}
    </div>
  )
}
