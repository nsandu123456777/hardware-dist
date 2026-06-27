/**
 * TokenList Component
 *
 * Dropdown list for selecting personalization tokens.
 * Groups tokens by category for easy navigation.
 *
 * @module components/email-templates/TokenList
 */

import { useMemo } from 'react'
import { User, Car, Building2, MoreHorizontal } from 'lucide-react'
import { cn } from '@/utils/cn'
import { PERSONALIZATION_TOKENS, type TemplatePersonalizationToken } from '@/types/email-template'

export interface TokenListProps {
  /** Callback when a token is selected */
  onSelect: (token: TemplatePersonalizationToken) => void
  /** Additional CSS classes */
  className?: string
}

interface CategoryConfig {
  key: TemplatePersonalizationToken['category']
  label: string
  icon: React.ComponentType<{ className?: string }>
}

const CATEGORIES: CategoryConfig[] = [
  { key: 'contact', label: 'Contact', icon: User },
  { key: 'vehicle', label: 'Vehicle', icon: Car },
  { key: 'branch', label: 'Branch', icon: Building2 },
  { key: 'other', label: 'Other', icon: MoreHorizontal },
]

/**
 * TokenList displays available personalization tokens grouped by category.
 */
export function TokenList({ onSelect, className }: TokenListProps) {
  // Group tokens by category
  const tokensByCategory = useMemo(() => {
    const grouped = new Map<string, TemplatePersonalizationToken[]>()

    PERSONALIZATION_TOKENS.forEach((token) => {
      const existing = grouped.get(token.category) || []
      grouped.set(token.category, [...existing, token])
    })

    return grouped
  }, [])

  return (
    <div className={cn('py-1', className)}>
      {CATEGORIES.map((category) => {
        const tokens = tokensByCategory.get(category.key)
        if (!tokens || tokens.length === 0) return null

        const Icon = category.icon

        return (
          <div key={category.key}>
            {/* Category header */}
            <div className="flex items-center gap-2 px-3 py-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              <Icon className="h-3 w-3" />
              {category.label}
            </div>

            {/* Token items */}
            {tokens.map((token) => (
              <button
                key={token.token}
                type="button"
                onClick={() => onSelect(token)}
                className={cn(
                  'flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm',
                  'hover:bg-accent hover:text-accent-foreground',
                  'focus:bg-accent focus:text-accent-foreground focus:outline-none'
                )}
              >
                <span className="inline-flex items-center rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary">
                  {token.label}
                </span>
                {token.description && <span className="text-xs text-muted-foreground">{token.description}</span>}
              </button>
            ))}
          </div>
        )
      })}
    </div>
  )
}

export default TokenList
