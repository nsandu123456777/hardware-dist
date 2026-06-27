import * as React from 'react'

export interface UseKeyboardShortcutsOptions {
  onFocusComposer?: () => void
  onNewConversation?: () => void
  onCancel?: () => void
  onToggleSidebar?: () => void
  enabled?: boolean
}

/**
 * Keyboard shortcuts for the AI Command Center
 *
 * Shortcuts:
 * - Cmd/Ctrl + K: Focus composer input
 * - Cmd/Ctrl + N: New conversation
 * - Cmd/Ctrl + B: Toggle brand sidebar
 * - Escape: Cancel streaming / blur input
 */
export function useKeyboardShortcuts({
  onFocusComposer,
  onNewConversation,
  onCancel,
  onToggleSidebar,
  enabled = true,
}: UseKeyboardShortcutsOptions): void {
  React.useEffect(() => {
    if (!enabled) return

    function handleKeyDown(e: KeyboardEvent) {
      const isModKey = e.metaKey || e.ctrlKey
      const target = e.target as HTMLElement
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA'

      // Cmd/Ctrl + K: Focus composer
      if (isModKey && e.key === 'k') {
        e.preventDefault()
        onFocusComposer?.()
        return
      }

      // Cmd/Ctrl + N: New conversation (only if not in input)
      if (isModKey && e.key === 'n' && !isInput) {
        e.preventDefault()
        onNewConversation?.()
        return
      }

      // Cmd/Ctrl + B: Toggle sidebar
      if (isModKey && e.key === 'b') {
        e.preventDefault()
        onToggleSidebar?.()
        return
      }

      // Escape: Cancel/blur
      if (e.key === 'Escape') {
        onCancel?.()
        // Also blur any focused input
        if (isInput) {
          target.blur()
        }
        return
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [enabled, onFocusComposer, onNewConversation, onCancel, onToggleSidebar])
}
