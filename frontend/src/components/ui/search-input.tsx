import * as React from 'react'
import { Search } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Input } from './input'

export interface SearchInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  /** Container className for positioning */
  containerClassName?: string
}

/**
 * Search input with icon - consistent styling across all list pages.
 * Follows the Products page pattern with icon at left-3 and input padding pl-9.
 */
const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  ({ className, containerClassName, placeholder = 'Search...', ...props }, ref) => {
    return (
      <div className={cn('relative flex items-center', containerClassName)}>
        <Search className="absolute left-2.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
        <Input ref={ref} type="text" placeholder={placeholder} className={cn('pl-8', className)} {...props} />
      </div>
    )
  }
)
SearchInput.displayName = 'SearchInput'

export { SearchInput }
