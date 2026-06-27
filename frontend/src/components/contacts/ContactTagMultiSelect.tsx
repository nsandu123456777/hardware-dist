/**
 * ContactTagMultiSelect.tsx - Multi-select for contact tags with autocomplete
 *
 * This component wraps TagInput with contact-specific tag suggestions
 * fetched from the API. Useful for campaign targeting where users need
 * to select from existing tags in the system.
 *
 * @module ContactTagMultiSelect
 */

import { TagInput } from './TagInput'
import { useContactTags } from '@/hooks/api/useContacts'

interface ContactTagMultiSelectProps {
  value: string[]
  onChange: (tags: string[]) => void
  placeholder?: string
  disabled?: boolean
  className?: string
}

/**
 * ContactTagMultiSelect - Tag input with autocomplete from existing contact tags
 *
 * Fetches all unique tags used across contacts and provides them as
 * autocomplete suggestions. This helps users select tags that actually
 * exist in the system, reducing typos and improving campaign targeting.
 *
 * @example
 * <ContactTagMultiSelect
 *   value={['vip', 'newsletter']}
 *   onChange={(tags) => setSegmentation({ tags })}
 *   placeholder="Select or add tags..."
 * />
 */
export function ContactTagMultiSelect({
  value = [],
  onChange,
  placeholder = 'Select or type tags...',
  disabled = false,
  className,
}: ContactTagMultiSelectProps) {
  const { data: suggestions = [], isLoading } = useContactTags()

  return (
    <TagInput
      value={value}
      onChange={onChange}
      suggestions={suggestions}
      placeholder={isLoading ? 'Loading tags...' : placeholder}
      disabled={disabled || isLoading}
      className={className}
    />
  )
}
