import { useState, useCallback } from 'react'
import {
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
} from '@dnd-kit/core'

export interface UseKanbanDndOptions<TColumn, TItem> {
  /** Server data columns - used as source of truth */
  serverColumns: TColumn[]
  /** Get column ID */
  getColumnId: (column: TColumn) => string
  /** Get items array from a column */
  getColumnItems: (column: TColumn) => TItem[]
  /** Create updated column with new items array */
  setColumnItems: (column: TColumn, items: TItem[], totalValue: number) => TColumn
  /** Extract ID from an item */
  getItemId: (item: TItem) => string
  /** Extract value from an item for totalValue recalculation */
  getItemValue: (item: TItem) => number
  /** Called when an item is moved - receives itemId, targetColumnId, and index */
  onMoveItem: (itemId: string, targetColumnId: string, index: number) => Promise<void>
  /** Optional validation function - return false to block the move */
  validateMove?: (fromColumnId: string, toColumnId: string) => boolean
  /** Optional callback when validation fails */
  onInvalidMove?: (fromColumnId: string, toColumnId: string) => void
}

export interface UseKanbanDndReturn<TColumn, TItem> {
  /** DnD sensors for DndContext */
  sensors: ReturnType<typeof useSensors>
  /** Currently dragged item (for DragOverlay) */
  activeItem: TItem | null
  /** Columns to render - uses localColumns during drag for optimistic updates */
  columns: TColumn[]
  /** Handler for DndContext onDragStart */
  handleDragStart: (event: DragStartEvent) => void
  /** Handler for DndContext onDragOver */
  handleDragOver: (event: DragOverEvent) => void
  /** Handler for DndContext onDragEnd */
  handleDragEnd: (event: DragEndEvent) => void
}

/**
 * Shared hook for Kanban drag-and-drop functionality.
 * Extracted from Deals.tsx to be reused by TradeIns and other Kanban boards.
 *
 * Features:
 * - Optimistic UI updates during drag
 * - Cross-column moves with exact drop position
 * - Same-column reordering
 * - Optional move validation
 * - Keyboard accessibility
 */
export function useKanbanDnd<TColumn, TItem>({
  serverColumns,
  getColumnId,
  getColumnItems,
  setColumnItems,
  getItemId,
  getItemValue,
  onMoveItem,
  validateMove,
  onInvalidMove,
}: UseKanbanDndOptions<TColumn, TItem>): UseKanbanDndReturn<TColumn, TItem> {
  // Currently dragged item for DragOverlay
  const [activeItem, setActiveItem] = useState<TItem | null>(null)
  // Local state for optimistic drag updates
  const [localColumns, setLocalColumns] = useState<TColumn[] | null>(null)

  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor)
  )

  // Helper to find which column contains an item
  const findColumnByItemId = useCallback(
    (itemId: string, columns: TColumn[]) =>
      columns.find((col) => getColumnItems(col).some((item) => getItemId(item) === itemId)),
    [getColumnItems, getItemId]
  )

  // Helper to check if an ID is a column ID
  const isColumnId = useCallback(
    (id: string, columns: TColumn[]) => columns.some((col) => getColumnId(col) === id),
    [getColumnId]
  )

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      const itemId = event.active.id as string
      // Find the item in server columns
      for (const col of serverColumns) {
        const items = getColumnItems(col)
        const item = items.find((i) => getItemId(i) === itemId)
        if (item) {
          setActiveItem(item)
          // Initialize local columns from server data for optimistic updates
          setLocalColumns(serverColumns)
          break
        }
      }
    },
    [serverColumns, getColumnItems, getItemId]
  )

  const handleDragOver = useCallback(
    (event: DragOverEvent) => {
      const { active, over } = event
      if (!over || !localColumns) return

      const activeId = active.id as string
      const overId = over.id as string

      // Find source column
      const sourceColumn = findColumnByItemId(activeId, localColumns)
      if (!sourceColumn) return

      const sourceColumnId = getColumnId(sourceColumn)

      // Determine target column
      const targetColumn = isColumnId(overId, localColumns)
        ? localColumns.find((col) => getColumnId(col) === overId)
        : findColumnByItemId(overId, localColumns)

      if (!targetColumn) return

      const targetColumnId = getColumnId(targetColumn)

      // Only handle cross-column moves here
      // Same-column reordering is handled by @dnd-kit's sortable transforms
      if (sourceColumnId === targetColumnId) return

      // Validate the move if validator provided
      if (validateMove && !validateMove(sourceColumnId, targetColumnId)) {
        return // Don't allow invalid moves during drag
      }

      // Find the item being dragged
      const sourceItems = getColumnItems(sourceColumn)
      const item = sourceItems.find((i) => getItemId(i) === activeId)
      if (!item) return

      // Optimistically move item between columns
      setLocalColumns((prev) => {
        if (!prev) return prev
        return prev.map((col) => {
          const colId = getColumnId(col)
          if (colId === sourceColumnId) {
            // Remove from source
            const newItems = getColumnItems(col).filter((i) => getItemId(i) !== activeId)
            const newValue = newItems.reduce((sum, i) => sum + getItemValue(i), 0)
            return setColumnItems(col, newItems, newValue)
          }
          if (colId === targetColumnId) {
            // Add to target at end (position determined by @dnd-kit transforms)
            const newItems = [...getColumnItems(col), item]
            const newValue = newItems.reduce((sum, i) => sum + getItemValue(i), 0)
            return setColumnItems(col, newItems, newValue)
          }
          return col
        })
      })
    },
    [
      localColumns,
      findColumnByItemId,
      isColumnId,
      getColumnId,
      getColumnItems,
      setColumnItems,
      getItemId,
      getItemValue,
      validateMove,
    ]
  )

  const handleDragEnd = useCallback(
    async (event: DragEndEvent) => {
      const { active, over } = event
      setActiveItem(null)

      // Clear local columns - mutation's optimistic update will handle UI
      setLocalColumns(null)

      if (!over) return

      const itemId = active.id as string

      // Use server data to find ORIGINAL position (before drag started)
      let originalColumnId: string | undefined
      let originalIndex: number = -1
      for (const col of serverColumns) {
        const items = getColumnItems(col)
        const idx = items.findIndex((i) => getItemId(i) === itemId)
        if (idx >= 0) {
          originalColumnId = getColumnId(col)
          originalIndex = idx
          break
        }
      }

      if (!originalColumnId || originalIndex === -1) return

      // Determine TARGET column and index using @dnd-kit's sortable data
      let targetColumnId: string
      let targetIndex: number

      // Check if 'over' is a sortable item (has sortable data) or a droppable container
      const overSortableData = over.data.current?.sortable as { containerId: string; index: number } | undefined

      if (overSortableData) {
        // Dropped on a sortable item - use its container and index
        targetColumnId = overSortableData.containerId
        const overIndex = overSortableData.index

        if (targetColumnId === originalColumnId) {
          // Same column reordering
          if (originalIndex === overIndex) {
            return // No change
          }
          // Use overIndex directly - arrayMove handles the shift
          targetIndex = overIndex
        } else {
          // Cross-column: insert at the over item's position
          targetIndex = overIndex
        }
      } else {
        // Dropped on a droppable container (column), not on a specific item
        targetColumnId = over.id as string

        if (targetColumnId === originalColumnId) {
          // Same column, dropped on empty area - no change
          return
        }

        // Cross-column to empty area - append to end
        const targetCol = serverColumns.find((col) => getColumnId(col) === targetColumnId)
        targetIndex = targetCol ? getColumnItems(targetCol).length : 0
      }

      // Validate the move if validator provided
      if (validateMove && !validateMove(originalColumnId, targetColumnId)) {
        onInvalidMove?.(originalColumnId, targetColumnId)
        return
      }

      // Persist to backend
      await onMoveItem(itemId, targetColumnId, targetIndex)
    },
    [serverColumns, getColumnId, getColumnItems, getItemId, onMoveItem, validateMove, onInvalidMove]
  )

  // Use local columns during drag for optimistic updates, otherwise use server data
  const columns = localColumns || serverColumns

  return {
    sensors,
    activeItem,
    columns,
    handleDragStart,
    handleDragOver,
    handleDragEnd,
  }
}
