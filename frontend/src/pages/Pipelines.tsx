import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Plus, MoreHorizontal, Loader2, Trash2, Pencil, Copy, Star, Workflow, Handshake, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageTitle } from '@/components/ui/page-title'
import { Badge } from '@/components/ui/badge'
import { PageContainer } from '@/components/layout'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { usePipelines, useCreatePipeline, useUpdatePipeline, useDeletePipeline } from '@/hooks/api'
import { PipelineBuilderDialog, type PipelineFormData } from '@/components/pipelines'
import { formatCurrency } from '@/utils/format'
import type { Pipeline } from '@/types/api'

export default function Pipelines() {
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [editPipeline, setEditPipeline] = useState<Pipeline | null>(null)
  const [deletePipelineId, setDeletePipelineId] = useState<string | null>(null)

  // API hooks
  const { data: pipelines, isLoading, error } = usePipelines()
  const createPipeline = useCreatePipeline()
  const updatePipeline = useUpdatePipeline()
  const deletePipeline = useDeletePipeline()

  const handleCreate = async (data: PipelineFormData) => {
    try {
      await createPipeline.mutateAsync({
        name: data.name,
        description: data.description || undefined,
        isDefault: data.isDefault,
        stages: data.stages.map((stage, index) => ({
          name: stage.name,
          order: index + 1,
          probability: stage.probability,
          color: stage.color,
          isWon: stage.isWon,
          isLost: stage.isLost,
        })),
      })
      toast.success('Pipeline created successfully')
      setIsCreateOpen(false)
    } catch {
      toast.error('Failed to create pipeline')
    }
  }

  const handleUpdate = async (data: PipelineFormData) => {
    if (!editPipeline) return
    try {
      await updatePipeline.mutateAsync({
        id: editPipeline.id,
        data: {
          name: data.name,
          description: data.description || undefined,
          isDefault: data.isDefault,
        },
      })
      toast.success('Pipeline updated successfully')
      setEditPipeline(null)
    } catch {
      toast.error('Failed to update pipeline')
    }
  }

  const handleDelete = async () => {
    if (!deletePipelineId) return
    try {
      await deletePipeline.mutateAsync(deletePipelineId)
      toast.success('Pipeline deleted')
      setDeletePipelineId(null)
    } catch {
      toast.error('Failed to delete pipeline')
    }
  }

  const handleSetDefault = async (pipelineId: string) => {
    try {
      await updatePipeline.mutateAsync({
        id: pipelineId,
        data: { isDefault: true },
      })
      toast.success('Default pipeline updated')
    } catch {
      toast.error('Failed to update default pipeline')
    }
  }

  const handleDuplicate = async (pipeline: Pipeline) => {
    try {
      await createPipeline.mutateAsync({
        name: `${pipeline.name} (Copy)`,
        description: pipeline.description || undefined,
        isDefault: false,
        stages:
          pipeline.stages?.map((stage, index) => ({
            name: stage.name,
            order: index + 1,
            probability: stage.probability,
            color: stage.color,
            isWon: stage.isWon,
            isLost: stage.isLost,
          })) || [],
      })
      toast.success('Pipeline duplicated')
    } catch {
      toast.error('Failed to duplicate pipeline')
    }
  }

  // Error state
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Workflow className="h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="text-lg font-medium">Error loading pipelines</h3>
        <p className="text-muted-foreground mb-4">{(error as Error)?.message || 'Please try again later'}</p>
      </div>
    )
  }

  return (
    <PageContainer className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link to="/deals">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <PageTitle
          title="Pipelines"
          description="Manage your sales pipelines and stages"
          className="flex-1"
          actions={
            <>
              <Button variant="outline" asChild>
                <Link to="/deals">
                  <Handshake className="h-4 w-4 mr-2" />
                  Deals
                </Link>
              </Button>
              <Button className="gap-2" onClick={() => setIsCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                New Pipeline
              </Button>
            </>
          }
        />
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      )}

      {/* Empty State */}
      {!isLoading && (!pipelines || pipelines.length === 0) && (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Workflow className="h-12 w-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium">No pipelines yet</h3>
          <p className="text-muted-foreground mb-4">Create your first pipeline to start managing deals</p>
          <Button onClick={() => setIsCreateOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Create Pipeline
          </Button>
        </div>
      )}

      {/* Pipeline Cards Grid */}
      {!isLoading && pipelines && pipelines.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {pipelines.map((pipeline) => (
            <Card key={pipeline.id} className="relative">
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-lg">{pipeline.name}</CardTitle>
                      {pipeline.isDefault && (
                        <Badge variant="secondary" className="text-xs">
                          <Star className="h-3 w-3 mr-1 fill-current" />
                          Default
                        </Badge>
                      )}
                    </div>
                    {pipeline.description && <CardDescription className="mt-1">{pipeline.description}</CardDescription>}
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setEditPipeline(pipeline)}>
                        <Pencil className="h-4 w-4 mr-2" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleDuplicate(pipeline)}>
                        <Copy className="h-4 w-4 mr-2" />
                        Duplicate
                      </DropdownMenuItem>
                      {!pipeline.isDefault && (
                        <DropdownMenuItem onClick={() => handleSetDefault(pipeline.id)}>
                          <Star className="h-4 w-4 mr-2" />
                          Set as Default
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-destructive" onClick={() => setDeletePipelineId(pipeline.id)}>
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardHeader>
              <CardContent>
                {/* Pipeline Stats */}
                <div className="flex gap-4 text-sm text-muted-foreground mb-4">
                  <div>
                    <span className="font-medium text-foreground">{pipeline.dealsCount ?? 0}</span> deals
                  </div>
                  <div>
                    <span className="font-medium text-foreground">{formatCurrency(pipeline.totalValue ?? 0)}</span>{' '}
                    value
                  </div>
                </div>

                {/* Stages Preview */}
                <div className="space-y-1">
                  <div className="text-xs font-medium text-muted-foreground mb-2">
                    Stages ({pipeline.stages?.length ?? 0})
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {pipeline.stages?.slice(0, 6).map((stage) => (
                      <div key={stage.id} className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-muted">
                        <div className="h-2 w-2 rounded-full" style={{ backgroundColor: stage.color }} />
                        <span>{stage.name}</span>
                      </div>
                    ))}
                    {pipeline.stages && pipeline.stages.length > 6 && (
                      <div className="px-2 py-0.5 rounded-full text-xs bg-muted text-muted-foreground">
                        +{pipeline.stages.length - 6} more
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Pipeline Dialog */}
      <PipelineBuilderDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onSubmit={handleCreate}
        isSubmitting={createPipeline.isPending}
        mode="create"
      />

      {/* Edit Pipeline Dialog */}
      <PipelineBuilderDialog
        open={!!editPipeline}
        onOpenChange={(open) => !open && setEditPipeline(null)}
        onSubmit={handleUpdate}
        isSubmitting={updatePipeline.isPending}
        pipeline={editPipeline}
        mode="edit"
      />

      {/* Delete Confirmation */}
      <Dialog open={!!deletePipelineId} onOpenChange={(open) => !open && setDeletePipelineId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Pipeline</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to delete this pipeline? All deals in this pipeline will need to be moved to another
            pipeline. This action cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletePipelineId(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              {deletePipeline.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  )
}
