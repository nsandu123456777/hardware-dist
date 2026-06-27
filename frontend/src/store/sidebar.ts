import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/**
 * Sidebar State Management
 *
 * The sidebar has two modes:
 * 1. Pinned - Always expanded, content is pushed right
 * 2. Unpinned - Collapsed by default, expands on hover (overlay mode)
 *
 * State model:
 * - isPinned: User preference, persisted to localStorage
 * - isHovered: Runtime state, true when mouse is over sidebar
 *
 * Visual state derived from:
 * - isExpanded = isPinned || isHovered
 * - shouldPushContent = isPinned (only pinned mode pushes content)
 */

interface SidebarState {
  // Persisted state
  isPinned: boolean

  // Runtime state (not persisted)
  isHovered: boolean

  // Actions
  setPinned: (pinned: boolean) => void
  togglePinned: () => void
  setHovered: (hovered: boolean) => void
}

// Selectors for derived state
export const selectIsExpanded = (state: SidebarState): boolean => state.isPinned || state.isHovered

export const selectShouldPushContent = (state: SidebarState): boolean => state.isPinned

// Type for persisted state (subset that gets saved)
interface PersistedSidebarState {
  isPinned: boolean
}

// Type for legacy state (for migration)
interface LegacySidebarState {
  isCollapsed?: boolean
}

export const useSidebarStore = create<SidebarState>()(
  persist(
    (set) => ({
      // Default: pinned (expanded) for new users
      isPinned: true,

      // Runtime state - not persisted
      isHovered: false,

      // Actions
      setPinned: (pinned) => set({ isPinned: pinned }),
      togglePinned: () => set((state) => ({ isPinned: !state.isPinned })),
      setHovered: (hovered) => set({ isHovered: hovered }),
    }),
    {
      name: 'zorah-sidebar',
      version: 1,

      // Migration from v0 (isCollapsed) to v1 (isPinned)
      migrate: (persistedState, version) => {
        if (version === 0) {
          const legacy = persistedState as LegacySidebarState
          // isCollapsed: true meant user wanted it closed
          // So isPinned should be the opposite
          const isPinned = legacy.isCollapsed === undefined ? true : !legacy.isCollapsed
          return {
            isPinned,
            isHovered: false,
          } as SidebarState
        }
        return persistedState as SidebarState
      },

      // Only persist isPinned, not isHovered
      partialize: (state): PersistedSidebarState => ({
        isPinned: state.isPinned,
      }),

      // Merge persisted state with initial state (ensures isHovered is initialized)
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...(persistedState as PersistedSidebarState),
        // Always reset isHovered to false on load
        isHovered: false,
      }),
    }
  )
)

/**
 * Hook to get computed sidebar state
 * Use this instead of accessing store directly for derived values
 */
export function useSidebarState() {
  const isPinned = useSidebarStore((state) => state.isPinned)
  const isHovered = useSidebarStore((state) => state.isHovered)

  return {
    isPinned,
    isHovered,
    isExpanded: isPinned || isHovered,
    shouldPushContent: isPinned,
  }
}
