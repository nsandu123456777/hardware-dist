/**
 * Template Selector
 *
 * Dropdown component for selecting and applying quote templates.
 * Shows template name, description, color swatch, and default indicator.
 *
 * @module components/documents/builder/TemplateSelector
 */

import { useState } from 'react'
import { LayoutTemplate, Check, Loader2, ChevronDown } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { TemplateSelectorProps } from '../types'

export function TemplateSelector({
  templates,
  selectedTemplateId,
  isLoading,
  onSelectTemplate,
  onClearTemplate,
  variant = 'dropdown',
  disabled,
}: TemplateSelectorProps) {
  const [dialogOpen, setDialogOpen] = useState(false)

  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId)
  const hasSelection = !!selectedTemplateId

  // Button variant - opens dialog
  if (variant === 'button') {
    return (
      <>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setDialogOpen(true)}
          disabled={disabled || isLoading}
          className="gap-2"
        >
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LayoutTemplate className="h-4 w-4" />}
          {selectedTemplate ? selectedTemplate.name : 'Select Template'}
          <ChevronDown className="h-3 w-3 opacity-50" />
        </Button>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Select Quote Template</DialogTitle>
              <DialogDescription>Choose a template to pre-fill your document with default values</DialogDescription>
            </DialogHeader>
            <div className="max-h-[400px] space-y-2 overflow-y-auto py-4">
              {templates.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">No templates available</p>
              ) : (
                templates.map((template) => (
                  <TemplateOption
                    key={template.id}
                    template={template}
                    isSelected={selectedTemplateId === template.id}
                    onSelect={() => {
                      onSelectTemplate(template)
                      setDialogOpen(false)
                    }}
                  />
                ))
              )}
            </div>
            {hasSelection && (
              <div className="border-t pt-4">
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full text-muted-foreground"
                  onClick={() => {
                    onClearTemplate()
                    setDialogOpen(false)
                  }}
                >
                  Clear template selection
                </Button>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </>
    )
  }

  // Dropdown variant (default)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={disabled || isLoading} className="gap-2">
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              {selectedTemplate?.branding?.primaryColor && (
                <div
                  className="h-3 w-3 rounded-full border border-black/10"
                  style={{ backgroundColor: selectedTemplate.branding.primaryColor }}
                />
              )}
              <LayoutTemplate className="h-4 w-4" />
            </>
          )}
          <span className="hidden sm:inline">{selectedTemplate ? selectedTemplate.name : 'Template'}</span>
          <ChevronDown className="h-3 w-3 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel>Select Template</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {templates.length === 0 ? (
          <div className="py-4 text-center text-sm text-muted-foreground">No templates available</div>
        ) : (
          templates.map((template) => (
            <DropdownMenuItem
              key={template.id}
              className={cn(
                'flex cursor-pointer items-start gap-3 p-3',
                selectedTemplateId === template.id && 'bg-accent'
              )}
              onClick={() => onSelectTemplate(template)}
            >
              {/* Color swatch */}
              {template.branding?.primaryColor ? (
                <div
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border border-black/10"
                  style={{ backgroundColor: template.branding.primaryColor }}
                />
              ) : (
                <div className="mt-0.5 h-4 w-4 shrink-0 rounded border border-dashed border-muted-foreground/30" />
              )}

              {/* Template info */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate font-medium">{template.name}</span>
                  {template.isDefault && (
                    <Badge variant="secondary" className="h-4 text-[10px]">
                      Default
                    </Badge>
                  )}
                  {selectedTemplateId === template.id && <Check className="ml-auto h-4 w-4 text-primary" />}
                </div>
                {template.description && (
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">{template.description}</p>
                )}
              </div>
            </DropdownMenuItem>
          ))
        )}
        {hasSelection && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="justify-center text-muted-foreground" onClick={onClearTemplate}>
              Clear selection
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * Template option card for dialog variant
 */
function TemplateOption({
  template,
  isSelected,
  onSelect,
}: {
  template: TemplateSelectorProps['templates'][number]
  isSelected: boolean
  onSelect: () => void
}) {
  return (
    <div
      className={cn(
        'flex cursor-pointer items-center justify-between rounded-lg border p-3 transition-colors',
        isSelected ? 'border-primary bg-primary/5' : 'hover:bg-muted/50'
      )}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect()
        }
      }}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {/* Color swatch */}
        {template.branding?.primaryColor ? (
          <div
            className="mt-0.5 h-5 w-5 shrink-0 rounded border border-black/10"
            style={{ backgroundColor: template.branding.primaryColor }}
          />
        ) : (
          <div className="mt-0.5 h-5 w-5 shrink-0 rounded border border-dashed border-muted-foreground/30" />
        )}

        {/* Template info */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate font-medium">{template.name}</span>
            {template.isDefault && (
              <Badge variant="secondary" className="text-xs">
                Default
              </Badge>
            )}
          </div>
          {template.description && (
            <p className="mt-0.5 truncate text-sm text-muted-foreground">{template.description}</p>
          )}
          <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="capitalize">{template.pdfLayout} layout</span>
            {template.defaultLineItems && template.defaultLineItems.length > 0 && (
              <span>{template.defaultLineItems.length} default items</span>
            )}
          </div>
        </div>
      </div>

      {/* Selected indicator */}
      {isSelected && <Check className="ml-3 h-5 w-5 shrink-0 text-primary" />}
    </div>
  )
}

export default TemplateSelector
