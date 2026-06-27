/**
 * ContactGroupDialog.tsx - Modal Form for Creating and Editing Contact Groups
 *
 * This component provides a form dialog for managing contact groups.
 * It supports two types of groups:
 *
 * 1. Static Groups: Members are manually added and removed
 * 2. Smart Groups: Members are automatically determined by filter criteria
 *
 * Key features:
 * - Group type selection (only when creating - cannot change after creation)
 * - Color picker with predefined palette
 * - Filter builder for smart groups (dynamic rule-based membership)
 * - Validation for required fields and smart group conditions
 *
 * Usage patterns:
 * - Create mode: Pass no `group` prop
 * - Edit mode: Pass existing `group` prop
 *
 * @module ContactGroupDialog
 */

import { useState, useEffect } from 'react'
import { Loader2, Users, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { useCreateContactGroup, useUpdateContactGroup } from '@/hooks/api'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-errors'
import { FilterBuilder } from './FilterBuilder'
import type { ContactGroup, ContactGroupType, SmartGroupFilterCriteria } from '@/types/api'

/**
 * Predefined color options for group identification
 * These colors provide good contrast and are visually distinct
 * Used in both the color picker and group display throughout the app
 */
const COLOR_OPTIONS = [
  '#6b7280', // Gray
  '#ef4444', // Red
  '#f97316', // Orange
  '#f59e0b', // Amber
  '#84cc16', // Lime
  '#22c55e', // Green
  '#14b8a6', // Teal
  '#06b6d4', // Cyan
  '#3b82f6', // Blue
  '#6366f1', // Indigo
  '#8b5cf6', // Violet
  '#d946ef', // Fuchsia
  '#ec4899', // Pink
]

/**
 * Default filter criteria for new smart groups
 * Starts with a single condition filtering by lifecycle stage
 * Users can add/modify conditions in the FilterBuilder
 */
const DEFAULT_FILTER_CRITERIA: SmartGroupFilterCriteria = {
  logic: 'AND',
  conditions: [{ field: 'lifecycleStage', operator: 'equals', value: 'lead' }],
}

/**
 * Props for the ContactGroupDialog component
 *
 * @property open - Whether the dialog is visible
 * @property onOpenChange - Callback when dialog visibility changes
 * @property group - The group to edit (if undefined, creates new group)
 */
interface ContactGroupDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  group?: ContactGroup | null // If provided, edit mode
}

/**
 * ContactGroupDialog - Modal form for creating and editing contact groups
 *
 * This component handles both static and smart groups with appropriate
 * UI changes based on the group type.
 *
 * Form flow:
 * 1. (Create only) Select group type (static/smart)
 * 2. Enter group name and optional description
 * 3. (Smart only) Configure filter criteria
 * 4. Select group color
 * 5. Submit
 */
export function ContactGroupDialog({ open, onOpenChange, group }: ContactGroupDialogProps) {
  // Determine if we're editing an existing group or creating new
  const isEditMode = !!group

  // Mutation hooks for create and update operations
  const createGroup = useCreateContactGroup()
  const updateGroup = useUpdateContactGroup()

  // Form state
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState('#6b7280')
  const [groupType, setGroupType] = useState<ContactGroupType>('static')
  const [filterCriteria, setFilterCriteria] = useState<SmartGroupFilterCriteria>(DEFAULT_FILTER_CRITERIA)
  const [error, setError] = useState('')

  /**
   * Effect: Reset form when dialog opens/closes or group changes
   *
   * In edit mode: Populate form with existing group data
   * In create mode: Reset to defaults
   */
  useEffect(() => {
    if (open) {
      if (group) {
        // Edit mode: populate with existing data
        setName(group.name)
        setDescription(group.description ?? '')
        setColor(group.color)
        setGroupType(group.type || 'static')
        setFilterCriteria(group.filterCriteria ?? DEFAULT_FILTER_CRITERIA)
      } else {
        // Create mode: reset to defaults
        setName('')
        setDescription('')
        setColor('#6b7280')
        setGroupType('static')
        setFilterCriteria(DEFAULT_FILTER_CRITERIA)
      }
      setError('')
    }
  }, [open, group])

  /**
   * Handle form submission
   * Validates inputs and calls appropriate mutation (create or update)
   */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Validation: name is required
    if (!name.trim()) {
      setError('Name is required')
      return
    }

    // Validation: smart groups must have at least one condition
    if (groupType === 'smart' && filterCriteria.conditions.length === 0) {
      setError('Smart groups require at least one condition')
      return
    }

    try {
      if (isEditMode && group) {
        // Update existing group
        // Note: Cannot change group type after creation
        await updateGroup.mutateAsync({
          id: group.id,
          data: {
            name: name.trim(),
            description: description.trim() || null,
            color,
            // Only send filterCriteria for smart groups
            ...(group.type === 'smart' && { filterCriteria }),
          },
        })
        toast.success('Group updated')
      } else {
        // Create new group
        await createGroup.mutateAsync({
          name: name.trim(),
          description: description.trim() || null,
          color,
          type: groupType,
          // Only include filterCriteria for smart groups
          filterCriteria: groupType === 'smart' ? filterCriteria : null,
        })
        toast.success('Group created')
      }
      onOpenChange(false)
    } catch (error) {
      const fallback = isEditMode ? 'Failed to update group' : 'Failed to create group'
      toast.error(getApiErrorMessage(error, fallback))
    }
  }

  // Track pending state for both mutations
  const isPending = createGroup.isPending || updateGroup.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Dialog width expands for smart groups to accommodate FilterBuilder */}
      <DialogContent className={groupType === 'smart' ? 'sm:max-w-2xl' : 'sm:max-w-md'}>
        <DialogHeader>
          <DialogTitle>{isEditMode ? 'Edit Group' : 'Create Group'}</DialogTitle>
          {/* Description only shown when creating - explains group type difference */}
          {!isEditMode && (
            <DialogDescription>
              Choose a group type. Static groups require manual membership management. Smart groups automatically
              include contacts matching your criteria.
            </DialogDescription>
          )}
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Group Type Selector */}
          {/* Only shown when creating - cannot change type after creation */}
          {!isEditMode && (
            <div className="space-y-2">
              <Label>Group Type</Label>
              <div className="grid grid-cols-2 gap-3">
                {/* Static group option */}
                <button
                  type="button"
                  onClick={() => setGroupType('static')}
                  className={`flex items-center gap-3 p-4 border rounded-lg text-left transition-colors ${
                    groupType === 'static'
                      ? 'border-primary bg-primary/5 ring-1 ring-primary'
                      : 'border-border hover:border-muted-foreground'
                  }`}
                >
                  <Users className="h-5 w-5 shrink-0" />
                  <div>
                    <div className="font-medium">Static</div>
                    <div className="text-sm text-muted-foreground">Manually add contacts</div>
                  </div>
                </button>
                {/* Smart group option */}
                <button
                  type="button"
                  onClick={() => setGroupType('smart')}
                  className={`flex items-center gap-3 p-4 border rounded-lg text-left transition-colors ${
                    groupType === 'smart'
                      ? 'border-primary bg-primary/5 ring-1 ring-primary'
                      : 'border-border hover:border-muted-foreground'
                  }`}
                >
                  <Sparkles className="h-5 w-5 shrink-0" />
                  <div>
                    <div className="font-medium">Smart</div>
                    <div className="text-sm text-muted-foreground">Auto-populate by rules</div>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Smart Group Badge - shown when editing a smart group */}
          {isEditMode && group?.type === 'smart' && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Sparkles className="h-4 w-4" />
              <span>Smart Group - membership is determined by filter criteria</span>
            </div>
          )}

          {/* Group Name Input */}
          <div className="space-y-2">
            <Label htmlFor="group-name">Name</Label>
            <Input
              id="group-name"
              placeholder={
                groupType === 'smart' ? 'e.g. High-Value Leads, Tech Companies' : 'e.g. Vendors, Conference 2024'
              }
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setError('') // Clear error when user types
              }}
            />
            {/* Validation error display */}
            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>

          {/* Optional Description */}
          <div className="space-y-2">
            <Label htmlFor="group-description">Description (optional)</Label>
            <Textarea
              id="group-description"
              placeholder="What is this group for?"
              className="resize-none"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {/* Filter Builder - Smart Groups Only */}
          {/* Shows when creating smart group OR editing existing smart group */}
          {(groupType === 'smart' || (isEditMode && group?.type === 'smart')) && (
            <div className="space-y-2">
              <Label>Filter Criteria</Label>
              <FilterBuilder value={filterCriteria} onChange={setFilterCriteria} />
            </div>
          )}

          {/* Color Picker */}
          {/* Visual grid of predefined color options */}
          <div className="space-y-2">
            <Label>Color</Label>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`h-8 w-8 rounded-full transition-all ${
                    color === c ? 'ring-2 ring-offset-2 ring-primary' : 'hover:scale-110'
                  }`}
                  style={{ backgroundColor: c }}
                  onClick={() => setColor(c)}
                />
              ))}
            </div>
          </div>

          {/* Form Actions */}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEditMode ? 'Save Changes' : 'Create Group'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
