/**
 * Template Applied Banner
 *
 * Visual indicator showing which template is currently applied to the document.
 * Displays template name with color indicator and quick actions to change or clear.
 *
 * @module components/documents/builder/TemplateAppliedBanner
 */

import { LayoutTemplate, X, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { TemplateAppliedBannerProps } from '../types'

export function TemplateAppliedBanner({ template, onChangeTemplate, onClearTemplate }: TemplateAppliedBannerProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 min-w-0">
        {/* Color indicator */}
        {template.primaryColor && (
          <div
            className="h-3 w-3 shrink-0 rounded-full border border-black/10"
            style={{ backgroundColor: template.primaryColor }}
            aria-hidden="true"
          />
        )}

        {/* Template icon and name */}
        <LayoutTemplate className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="text-sm">
          <span className="text-muted-foreground">Using template:</span>{' '}
          <span className="font-medium text-foreground">{template.name}</span>
        </span>

        {/* Description (if available and space permits) */}
        {template.description && (
          <span className="hidden text-sm text-muted-foreground md:inline">— {template.description}</span>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1 shrink-0">
        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={onChangeTemplate}>
          <RefreshCw className="mr-1 h-3 w-3" />
          Change
        </Button>
        <Button variant="ghost" size="sm" className="h-7 text-xs text-muted-foreground" onClick={onClearTemplate}>
          <X className="mr-1 h-3 w-3" />
          Clear
        </Button>
      </div>
    </div>
  )
}

export default TemplateAppliedBanner
