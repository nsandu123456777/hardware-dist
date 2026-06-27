/**
 * TagInput.tsx - Interactive Tag Input Component
 *
 * This component provides a complete tag management interface that allows
 * users to add, remove, and view tags on contacts and other entities.
 *
 * Features:
 * - Add tags by typing and pressing Enter
 * - Remove tags by clicking the X button or pressing Backspace
 * - Autocomplete suggestions from existing tags
 * - Consistent color coding based on tag name (same tag = same color)
 * - Support for dark mode with dual-tone color classes
 *
 * Color assignment:
 * Tags are assigned colors deterministically using a hash of the tag name.
 * This ensures the same tag always has the same color across the app,
 * making it easier for users to visually identify recurring tags.
 *
 * @module TagInput
 */

import { useState, useRef, type KeyboardEvent } from 'react'
import { X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { cn } from '@/utils/cn'

/**
 * Predefined color palette for tags
 *
 * Each color set includes:
 * - bg: Background color (with dark mode variant)
 * - text: Text color (with dark mode variant)
 * - border: Border color (with dark mode variant)
 *
 * Colors are chosen to be visually distinct and accessible.
 */
const TAG_COLORS = [
  {
    bg: 'bg-blue-100 dark:bg-blue-900/30',
    text: 'text-blue-700 dark:text-blue-400',
    border: 'border-blue-200 dark:border-blue-800',
  },
  {
    bg: 'bg-green-100 dark:bg-green-900/30',
    text: 'text-green-700 dark:text-green-400',
    border: 'border-green-200 dark:border-green-800',
  },
  {
    bg: 'bg-purple-100 dark:bg-purple-900/30',
    text: 'text-purple-700 dark:text-purple-400',
    border: 'border-purple-200 dark:border-purple-800',
  },
  {
    bg: 'bg-amber-100 dark:bg-amber-900/30',
    text: 'text-amber-700 dark:text-amber-400',
    border: 'border-amber-200 dark:border-amber-800',
  },
  {
    bg: 'bg-pink-100 dark:bg-pink-900/30',
    text: 'text-pink-700 dark:text-pink-400',
    border: 'border-pink-200 dark:border-pink-800',
  },
  {
    bg: 'bg-teal-100 dark:bg-teal-900/30',
    text: 'text-teal-700 dark:text-teal-400',
    border: 'border-teal-200 dark:border-teal-800',
  },
  {
    bg: 'bg-indigo-100 dark:bg-indigo-900/30',
    text: 'text-indigo-700 dark:text-indigo-400',
    border: 'border-indigo-200 dark:border-indigo-800',
  },
  {
    bg: 'bg-rose-100 dark:bg-rose-900/30',
    text: 'text-rose-700 dark:text-rose-400',
    border: 'border-rose-200 dark:border-rose-800',
  },
]

/**
 * Get consistent color based on tag string
 *
 * Uses a simple hash function to map tag names to colors.
 * The same tag name will always produce the same color.
 *
 * @param tag - The tag string to get a color for
 * @returns A color configuration object from TAG_COLORS
 */
function getTagColor(tag: string) {
  let hash = 0
  // Simple hash: multiply and add character codes
  for (let i = 0; i < tag.length; i++) {
    hash = (hash << 5) - hash + tag.charCodeAt(i)
    hash = hash & hash // Convert to 32-bit integer
  }
  // Map to color index using modulo
  return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length]
}

/**
 * Props for the TagInput component
 *
 * @property value - Current array of tags
 * @property onChange - Callback when tags change (add or remove)
 * @property suggestions - Optional array of tag suggestions for autocomplete
 * @property placeholder - Placeholder text for the input (default: "Add tag...")
 * @property disabled - Disable adding/removing tags
 * @property className - Additional CSS classes
 */
interface TagInputProps {
  value: string[]
  onChange: (tags: string[]) => void
  suggestions?: string[]
  placeholder?: string
  disabled?: boolean
  className?: string
}

/**
 * TagInput - Interactive component for managing tags
 *
 * This component renders both the current tags and an input for adding new ones.
 * Tags are displayed as colored pills with remove buttons.
 *
 * Keyboard shortcuts:
 * - Enter: Add the current input as a tag
 * - Backspace (when input is empty): Remove the last tag
 * - Escape: Hide suggestions
 *
 * @example
 * <TagInput
 *   value={['vip', 'newsletter']}
 *   onChange={setTags}
 *   suggestions={['vip', 'newsletter', 'partner', 'prospect']}
 * />
 */
export function TagInput({
  value,
  onChange,
  suggestions = [],
  placeholder = 'Add tag...',
  disabled = false,
  className,
}: TagInputProps) {
  // Local input state
  const [inputValue, setInputValue] = useState('')
  const [showSuggestions, setShowSuggestions] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  /**
   * Filter suggestions based on input and exclude already-added tags
   */
  const filteredSuggestions = suggestions.filter(
    (s) => s.toLowerCase().includes(inputValue.toLowerCase()) && !value.includes(s)
  )

  /**
   * Add a tag to the list
   * Normalizes to lowercase and prevents duplicates
   */
  const addTag = (tag: string) => {
    const normalizedTag = tag.trim().toLowerCase()
    // Only add if not empty and not already present
    if (normalizedTag && !value.includes(normalizedTag)) {
      onChange([...value, normalizedTag])
    }
    // Reset input state
    setInputValue('')
    setShowSuggestions(false)
    // Keep focus on input for easy multi-tag entry
    inputRef.current?.focus()
  }

  /**
   * Remove a tag from the list
   */
  const removeTag = (tagToRemove: string) => {
    onChange(value.filter((tag) => tag !== tagToRemove))
  }

  /**
   * Handle keyboard events in the input
   * Supports Enter (add), Backspace (remove last), and Escape (hide suggestions)
   */
  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && inputValue) {
      e.preventDefault() // Prevent form submission
      addTag(inputValue)
    } else if (e.key === 'Backspace' && !inputValue && value.length > 0) {
      // Remove last tag when backspace is pressed with empty input
      removeTag(value[value.length - 1])
    } else if (e.key === 'Escape') {
      setShowSuggestions(false)
    }
  }

  return (
    <div className={cn('space-y-2', className)}>
      {/* Current Tags Display */}
      {/* Only rendered when there are tags */}
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((tag) => {
            const color = getTagColor(tag)
            return (
              <span
                key={tag}
                className={cn(
                  // Pill-shaped badge with colors from the tag's assigned palette
                  'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium border',
                  color.bg,
                  color.text,
                  color.border
                )}
              >
                {tag}
                {/* Remove button - only shown when not disabled */}
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => removeTag(tag)}
                    className="ml-0.5 rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
                    aria-label={`Remove ${tag} tag`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </span>
            )
          })}
        </div>
      )}

      {/* Input with Suggestions Dropdown */}
      {/* Only shown when not disabled */}
      {!disabled && (
        <div className="relative">
          <Input
            ref={inputRef}
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value)
              setShowSuggestions(true)
            }}
            onKeyDown={handleKeyDown}
            onFocus={() => setShowSuggestions(true)}
            // Delayed blur to allow clicking suggestions
            onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
            placeholder={placeholder}
            className="w-full"
          />

          {/* Suggestions Dropdown */}
          {/* Shows when typing, has input, and there are matching suggestions */}
          {showSuggestions && inputValue && filteredSuggestions.length > 0 && (
            <div className="absolute z-50 mt-1 w-full rounded-md border bg-popover p-1 shadow-md">
              {/* Limit to 5 suggestions for clean UI */}
              {filteredSuggestions.slice(0, 5).map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => addTag(suggestion)}
                  className="w-full rounded px-2 py-1.5 text-left text-sm hover:bg-accent"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
