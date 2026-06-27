import { useState, useEffect } from 'react'

/**
 * useDebouncedValue - Debounces any value with configurable delay
 *
 * Returns the debounced value that only updates after the specified delay
 * has passed without the input value changing. Useful for search inputs,
 * filters, and other values that trigger expensive operations.
 *
 * @param value - The value to debounce
 * @param delay - Delay in milliseconds (default: 300ms)
 * @returns The debounced value
 *
 * @example
 * ```tsx
 * const [search, setSearch] = useState('')
 * const debouncedSearch = useDebouncedValue(search, 300)
 *
 * // debouncedSearch only updates 300ms after user stops typing
 * const { data } = useContacts({ search: debouncedSearch })
 * ```
 */
export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value)

  useEffect(() => {
    // Set up the timeout to update the debounced value
    const timer = setTimeout(() => {
      setDebouncedValue(value)
    }, delay)

    // Clean up timeout if value changes before delay completes
    return () => {
      clearTimeout(timer)
    }
  }, [value, delay])

  return debouncedValue
}
