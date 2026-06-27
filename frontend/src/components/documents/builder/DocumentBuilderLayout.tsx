/**
 * Document Builder Layout
 *
 * Main layout wrapper for quote and invoice builders featuring a split-screen
 * design with form on the left and live preview on the right.
 *
 * Features:
 * - Responsive split-screen layout (55%/45% on desktop)
 * - Collapsible preview panel with state persistence
 * - Template applied banner
 * - Sticky header with actions
 *
 * @module components/documents/builder/DocumentBuilderLayout
 */

import { useEffect, useState } from 'react'
import { ArrowLeft, PanelRightClose, PanelRight } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import type { DocumentBuilderLayoutProps } from '../types'

const STORAGE_KEY_PREFIX = 'zorah:document-builder:show-preview'

export function DocumentBuilderLayout({
  documentType,
  title,
  description,
  onBack,
  actions,
  templateSelector,
  previewContent,
  showPreview: controlledShowPreview,
  onTogglePreview,
  children,
  isSaving,
}: DocumentBuilderLayoutProps) {
  // Internal state for preview visibility (used when not controlled)
  const [internalShowPreview, setInternalShowPreview] = useState(() => {
    if (typeof window === 'undefined') return true
    const stored = localStorage.getItem(`${STORAGE_KEY_PREFIX}:${documentType}`)
    return stored !== null ? stored === 'true' : true
  })

  // Use controlled or internal state
  const showPreview = controlledShowPreview ?? internalShowPreview
  const handleTogglePreview = onTogglePreview ?? (() => setInternalShowPreview((prev) => !prev))

  // Persist preference to localStorage
  useEffect(() => {
    if (controlledShowPreview === undefined) {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}:${documentType}`, String(internalShowPreview))
    }
  }, [internalShowPreview, documentType, controlledShowPreview])

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <header className="sticky top-0 z-10 flex items-center justify-between border-b bg-background px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={onBack}
            disabled={isSaving}
            aria-label="Go back"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold text-foreground">{title}</h1>
            {description && <p className="truncate text-sm text-muted-foreground">{description}</p>}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Template Selector */}
          {templateSelector && <div className="hidden sm:block">{templateSelector}</div>}

          {/* Actions */}
          {actions}
        </div>
      </header>

      {/* Mobile template selector */}
      {templateSelector && <div className="border-b bg-muted/30 px-4 py-2 sm:hidden">{templateSelector}</div>}

      {/* Main Content Area - Single scrollbar */}
      <div className="flex-1 overflow-y-auto">
        <div className="flex items-end">
          {/* Form Panel */}
          <main className={cn('flex-1 self-stretch', showPreview ? 'lg:w-[55%] lg:flex-none' : 'w-full')}>
            <div className="px-4 py-6 sm:px-6">{children}</div>
          </main>

          {/* Preview Panel - Desktop, sticky bottom behavior */}
          {showPreview && (
            <aside id="preview-panel" className="hidden lg:block lg:w-[45%] lg:flex-none sticky bottom-0">
              <div className="p-4">{previewContent}</div>
            </aside>
          )}

          {/* Show Preview Button - Desktop, when preview is hidden */}
          {!showPreview && (
            <div className="hidden lg:block sticky bottom-0 self-start p-4">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      onClick={handleTogglePreview}
                      aria-label="Show preview"
                    >
                      <PanelRight className="h-4 w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="left">
                    <p>Show preview</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Preview Button - Fixed at bottom */}
      <div className="fixed bottom-4 right-4 lg:hidden">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size="lg"
                className="h-12 w-12 rounded-full shadow-lg"
                onClick={handleTogglePreview}
                aria-label={showPreview ? 'Hide preview' : 'Show preview'}
              >
                {showPreview ? <PanelRightClose className="h-5 w-5" /> : <PanelRight className="h-5 w-5" />}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="left">
              <p>{showPreview ? 'Hide preview' : 'Show preview'}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </div>
  )
}

export default DocumentBuilderLayout
