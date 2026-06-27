import { Settings2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { ColumnConfig } from '@/hooks/useColumnVisibility'

interface ColumnVisibilityMenuProps {
  columns: ColumnConfig[]
  isColumnVisible: (columnId: string) => boolean
  toggleColumn: (columnId: string) => void
  resetToDefaults: () => void
}

/**
 * ColumnVisibilityMenu - Dropdown menu to toggle table column visibility
 *
 * @example
 * ```tsx
 * const { isColumnVisible, toggleColumn, resetToDefaults } = useColumnVisibility('contacts', columns)
 *
 * <ColumnVisibilityMenu
 *   columns={columns}
 *   isColumnVisible={isColumnVisible}
 *   toggleColumn={toggleColumn}
 *   resetToDefaults={resetToDefaults}
 * />
 * ```
 */
export function ColumnVisibilityMenu({
  columns,
  isColumnVisible,
  toggleColumn,
  resetToDefaults,
}: ColumnVisibilityMenuProps) {
  // Filter to only show toggleable columns (not alwaysVisible)
  const toggleableColumns = columns.filter((col) => !col.alwaysVisible)

  if (toggleableColumns.length === 0) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Settings2 className="h-3.5 w-3.5" />
          Columns
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>Toggle Columns</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {toggleableColumns.map((column) => (
          <DropdownMenuCheckboxItem
            key={column.id}
            checked={isColumnVisible(column.id)}
            onCheckedChange={() => toggleColumn(column.id)}
          >
            {column.label}
          </DropdownMenuCheckboxItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem checked={false} onCheckedChange={resetToDefaults} className="text-muted-foreground">
          Reset to defaults
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
