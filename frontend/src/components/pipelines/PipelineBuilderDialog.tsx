import { useEffect } from 'react'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Loader2, Plus, Trash2, GripVertical, Trophy, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { cn } from '@/utils/cn'
import type { Pipeline } from '@/types/api'

// Stage colors for visual distinction
const STAGE_COLORS = [
  { name: 'Gray', value: '#6b7280' },
  { name: 'Blue', value: '#3b82f6' },
  { name: 'Cyan', value: '#06b6d4' },
  { name: 'Green', value: '#22c55e' },
  { name: 'Yellow', value: '#eab308' },
  { name: 'Orange', value: '#f97316' },
  { name: 'Red', value: '#ef4444' },
  { name: 'Purple', value: '#a855f7' },
  { name: 'Pink', value: '#ec4899' },
]

// Schema for a single stage
const stageSchema = z.object({
  id: z.string().optional(), // For existing stages
  name: z.string().min(1, 'Stage name is required'),
  probability: z.coerce.number().min(0).max(100).default(0),
  color: z.string().default('#6b7280'),
  isWon: z.boolean().default(false),
  isLost: z.boolean().default(false),
})

// Schema for the entire pipeline form
const pipelineSchema = z.object({
  name: z.string().min(1, 'Pipeline name is required'),
  description: z.string().optional(),
  isDefault: z.boolean().default(false),
  stages: z.array(stageSchema).min(1, 'At least one stage is required'),
})

export type PipelineFormData = z.infer<typeof pipelineSchema>

interface PipelineBuilderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (data: PipelineFormData) => Promise<void>
  isSubmitting: boolean
  pipeline?: Pipeline | null // For edit mode
  mode?: 'create' | 'edit'
}

// Default stages for new pipeline
const getDefaultStages = () => [
  { name: 'Lead', probability: 10, color: '#6b7280', isWon: false, isLost: false },
  { name: 'Qualified', probability: 25, color: '#3b82f6', isWon: false, isLost: false },
  { name: 'Proposal', probability: 50, color: '#06b6d4', isWon: false, isLost: false },
  { name: 'Negotiation', probability: 75, color: '#eab308', isWon: false, isLost: false },
  { name: 'Won', probability: 100, color: '#22c55e', isWon: true, isLost: false },
  { name: 'Lost', probability: 0, color: '#ef4444', isWon: false, isLost: true },
]

// Sortable Stage Item Component
interface SortableStageItemProps {
  id: string
  index: number
  register: ReturnType<typeof useForm<PipelineFormData>>['register']
  watchedStage: PipelineFormData['stages'][number] | undefined
  error?: string
  onColorChange: (color: string) => void
  onWonToggle: () => void
  onLostToggle: () => void
  onRemove: () => void
  canRemove: boolean
}

function SortableStageItem({
  id,
  index,
  register,
  watchedStage,
  error,
  onColorChange,
  onWonToggle,
  onLostToggle,
  onRemove,
  canRemove,
}: SortableStageItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 1000 : 'auto',
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'flex items-start gap-2 p-3 border rounded-lg bg-card',
        isDragging && 'shadow-lg ring-2 ring-primary'
      )}
    >
      {/* Drag Handle */}
      <button
        type="button"
        className="mt-2 cursor-grab active:cursor-grabbing touch-none"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-5 w-5 text-muted-foreground" />
      </button>

      {/* Color Picker */}
      <div className="flex flex-col gap-1">
        <div
          className="w-8 h-8 rounded-md border cursor-pointer mt-1"
          style={{ backgroundColor: watchedStage?.color || '#6b7280' }}
          onClick={() => {
            // Cycle through colors
            const currentIndex = STAGE_COLORS.findIndex((c) => c.value === watchedStage?.color)
            const nextIndex = (currentIndex + 1) % STAGE_COLORS.length
            onColorChange(STAGE_COLORS[nextIndex].value)
          }}
          title="Click to change color"
        />
      </div>

      {/* Stage Name */}
      <div className="flex-1 space-y-1">
        <Input {...register(`stages.${index}.name`)} placeholder="Stage name" className="h-8" />
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>

      {/* Probability */}
      <div className="w-20">
        <div className="relative">
          <Input
            type="number"
            {...register(`stages.${index}.probability`)}
            min={0}
            max={100}
            className="h-8 pr-6"
            disabled={watchedStage?.isWon || watchedStage?.isLost}
          />
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
        </div>
      </div>

      {/* Won/Lost Toggles */}
      <div className="flex items-center gap-1 mt-1">
        <button
          type="button"
          onClick={onWonToggle}
          className={cn(
            'p-1.5 rounded-md transition-colors',
            watchedStage?.isWon
              ? 'bg-green-100 text-green-600 dark:bg-green-900 dark:text-green-400'
              : 'text-muted-foreground hover:bg-accent'
          )}
          title="Mark as Won stage"
        >
          <Trophy className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onLostToggle}
          className={cn(
            'p-1.5 rounded-md transition-colors',
            watchedStage?.isLost
              ? 'bg-red-100 text-red-600 dark:bg-red-900 dark:text-red-400'
              : 'text-muted-foreground hover:bg-accent'
          )}
          title="Mark as Lost stage"
        >
          <XCircle className="h-4 w-4" />
        </button>
      </div>

      {/* Delete Button */}
      <button
        type="button"
        onClick={onRemove}
        disabled={!canRemove}
        className={cn(
          'p-1.5 rounded-md transition-colors mt-1',
          canRemove
            ? 'text-muted-foreground hover:bg-destructive hover:text-destructive-foreground'
            : 'text-muted-foreground/30 cursor-not-allowed'
        )}
        title={canRemove ? 'Remove stage' : 'Cannot remove last stage'}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  )
}

export function PipelineBuilderDialog({
  open,
  onOpenChange,
  onSubmit,
  isSubmitting,
  pipeline,
  mode = 'create',
}: PipelineBuilderDialogProps) {
  const isEdit = mode === 'edit' && pipeline

  // DnD sensors for drag-and-drop reordering
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    control,
    formState: { errors },
  } = useForm<PipelineFormData>({
    resolver: zodResolver(pipelineSchema),
    defaultValues: {
      name: '',
      description: '',
      isDefault: false,
      stages: getDefaultStages(),
    },
  })

  const { fields, append, remove, move } = useFieldArray({
    control,
    name: 'stages',
  })

  // Reset form when opening/closing or when pipeline changes
  useEffect(() => {
    if (open) {
      if (isEdit && pipeline) {
        // Populate with existing pipeline data
        reset({
          name: pipeline.name,
          description: pipeline.description || '',
          isDefault: pipeline.isDefault,
          stages:
            pipeline.stages?.map((s) => ({
              id: s.id,
              name: s.name,
              probability: s.probability,
              color: s.color,
              isWon: s.isWon,
              isLost: s.isLost,
            })) || getDefaultStages(),
        })
      } else {
        // Reset to defaults for create mode
        reset({
          name: '',
          description: '',
          isDefault: false,
          stages: getDefaultStages(),
        })
      }
    }
  }, [open, isEdit, pipeline, reset])

  const handleFormSubmit = async (data: PipelineFormData) => {
    // Add order to stages based on their position
    const dataWithOrder = {
      ...data,
      stages: data.stages.map((stage, index) => ({
        ...stage,
        order: index + 1,
      })),
    }
    await onSubmit(dataWithOrder)
  }

  const handleClose = () => {
    onOpenChange(false)
  }

  const addStage = () => {
    append({
      name: '',
      probability: 0,
      color: '#6b7280',
      isWon: false,
      isLost: false,
    })
  }

  const handleWonToggle = (index: number, checked: boolean) => {
    if (checked) {
      // If marking as won, unmark lost and set probability to 100
      setValue(`stages.${index}.isWon`, true)
      setValue(`stages.${index}.isLost`, false)
      setValue(`stages.${index}.probability`, 100)
    } else {
      setValue(`stages.${index}.isWon`, false)
    }
  }

  const handleLostToggle = (index: number, checked: boolean) => {
    if (checked) {
      // If marking as lost, unmark won and set probability to 0
      setValue(`stages.${index}.isLost`, true)
      setValue(`stages.${index}.isWon`, false)
      setValue(`stages.${index}.probability`, 0)
    } else {
      setValue(`stages.${index}.isLost`, false)
    }
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event

    if (over && active.id !== over.id) {
      const oldIndex = fields.findIndex((f) => f.id === active.id)
      const newIndex = fields.findIndex((f) => f.id === over.id)

      if (oldIndex !== -1 && newIndex !== -1) {
        move(oldIndex, newIndex)
      }
    }
  }

  const watchedStages = watch('stages')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Pipeline' : 'Create Pipeline'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Update your sales pipeline and stages.'
              : 'Create a new sales pipeline with customizable stages.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
          {/* Pipeline Info */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Pipeline Name *</Label>
              <Input id="name" {...register('name')} placeholder="e.g., Sales Pipeline, Enterprise Deals" />
              {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                {...register('description')}
                placeholder="Describe the purpose of this pipeline..."
                rows={2}
              />
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="isDefault"
                checked={watch('isDefault')}
                onCheckedChange={(checked) => setValue('isDefault', !!checked)}
              />
              <Label htmlFor="isDefault" className="text-sm font-normal cursor-pointer">
                Set as default pipeline
              </Label>
            </div>
          </div>

          {/* Stages Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label className="text-base font-medium">Stages</Label>
              <Button type="button" variant="outline" size="sm" onClick={addStage}>
                <Plus className="h-4 w-4 mr-1" />
                Add Stage
              </Button>
            </div>

            {errors.stages?.message && <p className="text-sm text-destructive">{errors.stages.message}</p>}

            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={fields.map((f) => f.id)} strategy={verticalListSortingStrategy}>
                <div className="space-y-2">
                  {fields.map((field, index) => (
                    <SortableStageItem
                      key={field.id}
                      id={field.id}
                      index={index}
                      register={register}
                      watchedStage={watchedStages[index]}
                      error={errors.stages?.[index]?.name?.message}
                      onColorChange={(color) => setValue(`stages.${index}.color`, color)}
                      onWonToggle={() => handleWonToggle(index, !watchedStages[index]?.isWon)}
                      onLostToggle={() => handleLostToggle(index, !watchedStages[index]?.isLost)}
                      onRemove={() => remove(index)}
                      canRemove={fields.length > 1}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>

            {/* Stage legend */}
            <div className="flex items-center gap-4 text-xs text-muted-foreground pt-2">
              <div className="flex items-center gap-1">
                <Trophy className="h-3 w-3 text-green-500" />
                <span>Won stage</span>
              </div>
              <div className="flex items-center gap-1">
                <XCircle className="h-3 w-3 text-red-500" />
                <span>Lost stage</span>
              </div>
              <div className="flex items-center gap-1">
                <span>%</span>
                <span>Win probability</span>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEdit ? 'Save Changes' : 'Create Pipeline'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
