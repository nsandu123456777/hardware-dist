/**
 * Document Preview Panel
 *
 * Right-side panel containing preview tabs and content for the document builder.
 * Supports PDF and Web page preview modes with expand and download actions.
 *
 * @module components/documents/preview/DocumentPreviewPanel
 */

import { useState } from 'react'
import { PanelRightClose } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { PreviewTabs } from './PreviewTabs'
import { DocumentPDFPreview } from './DocumentPDFPreview'
import { DocumentWebPreview } from './DocumentWebPreview'
import type { DocumentPreviewPanelProps, PreviewTab } from '../types'

export function DocumentPreviewPanel({
  documentType,
  previewData,
  layout = 'standard',
  branding,
  tenant,
  activeTab: controlledActiveTab,
  onTabChange,
  onHidePreview,
}: DocumentPreviewPanelProps) {
  // Internal tab state (used when not controlled)
  const [internalActiveTab, setInternalActiveTab] = useState<PreviewTab>('pdf')

  // Use controlled or internal state
  const activeTab = controlledActiveTab ?? internalActiveTab
  const handleTabChange = onTabChange ?? setInternalActiveTab

  // Hide preview button to pass to tabs
  const hideAction = onHidePreview ? (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onHidePreview}>
            <PanelRightClose className="h-3.5 w-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>Hide preview</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  ) : null

  return (
    <div className="flex h-full flex-col">
      {/* Preview Tabs with Hide Action */}
      <PreviewTabs
        activeTab={activeTab}
        onTabChange={handleTabChange}
        documentType={documentType}
        actions={hideAction}
      />

      {/* Preview Content */}
      <div
        className="mt-4 flex-1 overflow-auto px-2"
        role="tabpanel"
        id={`preview-panel-${activeTab}`}
        aria-labelledby={`preview-tab-${activeTab}`}
      >
        {activeTab === 'pdf' ? (
          <DocumentPDFPreview
            type={documentType}
            layout={layout}
            data={previewData}
            branding={branding}
            tenant={tenant}
          />
        ) : (
          <div className="flex justify-center">
            <DocumentWebPreview type={documentType} data={previewData} branding={branding} tenant={tenant} />
          </div>
        )}
      </div>
    </div>
  )
}

export default DocumentPreviewPanel
