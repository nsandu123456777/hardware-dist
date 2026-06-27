/**
 * Preview Tabs
 *
 * Tab switcher for toggling between PDF and Web page preview modes.
 *
 * @module components/documents/preview/PreviewTabs
 */

import type { ReactNode } from 'react'
import { FileText, Globe } from 'lucide-react'
import { cn } from '@/utils/cn'
import type { PreviewTabsProps } from '../types'

interface ExtendedPreviewTabsProps extends PreviewTabsProps {
  /** Optional actions to render on the right side of the tabs */
  actions?: ReactNode
}

export function PreviewTabs({ activeTab, onTabChange, actions }: ExtendedPreviewTabsProps) {
  const tabs = [
    {
      id: 'pdf' as const,
      label: 'PDF',
      icon: FileText,
    },
    {
      id: 'web' as const,
      label: 'Web',
      icon: Globe,
    },
  ]

  return (
    <div className="flex items-center justify-between border-b">
      <div className="flex" role="tablist" aria-label="Preview type">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id

          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              aria-controls={`preview-panel-${tab.id}`}
              id={`preview-tab-${tab.id}`}
              className={cn(
                'flex items-center gap-1 border-b-2 px-2 py-1.5 text-xs font-medium transition-colors',
                isActive
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:border-muted-foreground/30 hover:text-foreground'
              )}
              onClick={() => onTabChange(tab.id)}
            >
              <Icon className="h-3 w-3" />
              {tab.label}
            </button>
          )
        })}
      </div>
      {actions && <div className="flex items-center gap-1 pr-1">{actions}</div>}
    </div>
  )
}

export default PreviewTabs
