import { useState } from 'react'
import { Plus, MoreHorizontal, Pencil, Trash2, Loader2, GripVertical, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useCrmCustomFields, useDeleteCustomField, type CustomFieldDefinition, type CrmEntityType } from '@/hooks/api'
import { CUSTOM_FIELD_ENTITY_TYPES, CUSTOM_FIELD_TYPES } from '@/lib/constants'
import { CustomFieldFormDialog } from '@/components/custom-fields/CustomFieldFormDialog'

export function CustomFieldsSettings() {
  const [activeEntityType, setActiveEntityType] = useState<CrmEntityType>('contact')
  const [formDialogOpen, setFormDialogOpen] = useState(false)
  const [editingField, setEditingField] = useState<CustomFieldDefinition | null>(null)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [deletingField, setDeletingField] = useState<CustomFieldDefinition | null>(null)

  // Fetch custom fields for the active entity type (include inactive)
  const { data: fields, isLoading, error } = useCrmCustomFields(activeEntityType, true)
  const deleteMutation = useDeleteCustomField()

  // Handle edit
  const handleEdit = (field: CustomFieldDefinition) => {
    setEditingField(field)
    setFormDialogOpen(true)
  }

  // Handle add new
  const handleAddNew = () => {
    setEditingField(null)
    setFormDialogOpen(true)
  }

  // Handle delete confirmation
  const handleDeleteClick = (field: CustomFieldDefinition) => {
    setDeletingField(field)
    setDeleteConfirmOpen(true)
  }

  // Handle delete
  const handleDelete = async () => {
    if (!deletingField) return

    try {
      await deleteMutation.mutateAsync({
        id: deletingField.id,
        entityType: deletingField.entityType,
      })
      toast.success('Custom field deleted')
      setDeleteConfirmOpen(false)
      setDeletingField(null)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete custom field'
      toast.error(message)
    }
  }

  // Get field type label
  const getFieldTypeLabel = (fieldType: string) => {
    return CUSTOM_FIELD_TYPES.find((t) => t.value === fieldType)?.label || fieldType
  }

  return (
    <div className="rounded-lg border p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-semibold">Custom Fields</h2>
          <p className="text-sm text-muted-foreground">Define custom fields for contacts, deals, and companies</p>
        </div>
        <Button onClick={handleAddNew} className="gap-2">
          <Plus className="h-4 w-4" />
          Add Field
        </Button>
      </div>

      {/* Entity Type Tabs */}
      <div className="flex gap-2 mb-6">
        {CUSTOM_FIELD_ENTITY_TYPES.map((entityType) => (
          <Button
            key={entityType.value}
            variant={activeEntityType === entityType.value ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveEntityType(entityType.value as CrmEntityType)}
          >
            {entityType.label}
          </Button>
        ))}
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="flex items-center justify-center py-12 text-destructive">
          <AlertCircle className="h-5 w-5 mr-2" />
          Failed to load custom fields
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !error && (!fields || fields.length === 0) && (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <p className="text-muted-foreground mb-4">No custom fields defined for {activeEntityType}s yet</p>
          <Button variant="outline" onClick={handleAddNew}>
            <Plus className="h-4 w-4 mr-2" />
            Add your first custom field
          </Button>
        </div>
      )}

      {/* Fields List */}
      {!isLoading && !error && fields && fields.length > 0 && (
        <div className="space-y-2">
          {fields.map((field) => (
            <div
              key={field.id}
              className={cn(
                'flex items-center justify-between rounded-lg border p-4 transition-colors',
                !field.isActive && 'opacity-50 bg-muted/50'
              )}
            >
              <div className="flex items-center gap-4">
                <GripVertical className="h-5 w-5 text-muted-foreground cursor-grab" />
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-medium">{field.name}</p>
                    {field.isRequired && (
                      <Badge variant="outline" className="text-xs">
                        Required
                      </Badge>
                    )}
                    {!field.isActive && (
                      <Badge variant="secondary" className="text-xs">
                        Inactive
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {getFieldTypeLabel(field.fieldType)}
                    {field.options && field.options.length > 0 && (
                      <span className="ml-2">
                        ({field.options.length} option{field.options.length !== 1 && 's'})
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <code className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded">{field.fieldKey}</code>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => handleEdit(field)}>
                      <Pencil className="mr-2 h-4 w-4" />
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem className="text-destructive" onClick={() => handleDeleteClick(field)}>
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Form Dialog */}
      <CustomFieldFormDialog
        open={formDialogOpen}
        onOpenChange={setFormDialogOpen}
        entityType={activeEntityType}
        field={editingField}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Custom Field</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete the "{deletingField?.name}" field? This action cannot be undone. Existing
              data stored in this field will not be deleted from records.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
