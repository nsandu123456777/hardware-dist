/**
 * OverviewTab - Trade-In Workflow Form
 *
 * Comprehensive workflow form showing all stages with:
 * - Sticky progress indicator
 * - Single scrollable view with all stages
 * - Auto-save on field blur (300ms debounce)
 * - Stage-aware field locking
 * - Required field indicators
 * - Inline photo uploads in Appraisal stage
 */

import { useCallback } from 'react'
import { useAutoSave } from '@/hooks/useAutoSave'
import { useTradeInWorkflow } from '@/hooks/useTradeInWorkflow'
import { usePhotoSlots } from '@/hooks/usePhotoSlots'
import { useDocumentSlots } from '@/hooks/useDocumentSlots'
import {
  WorkflowProgress,
  IntakeStage,
  AppraisalStage,
  ApprovalStage,
  FinanceStage,
  CompletionStage,
} from '../workflow'
import type { TradeIn } from '@/types/trade-in'
import type { UpdateTradeInInput } from '@/types/trade-in'

interface OverviewTabProps {
  tradeIn: TradeIn
}

/**
 * OverviewTab
 *
 * The main workflow form for managing trade-in progression through stages.
 * Shows all stages in a single scrollable view with sticky progress header.
 */
export function OverviewTab({ tradeIn }: OverviewTabProps) {
  // Workflow state and validation
  const { currentStageNumber, progressPercent, stages, isFieldLocked, isFieldRequired, getStage, settings } =
    useTradeInWorkflow(tradeIn)

  // Auto-save functionality
  const { queueSave, status: saveStatus } = useAutoSave(tradeIn.id)

  // Photo slots for inline upload
  const { mediaItems, uploadPhoto, deletePhoto } = usePhotoSlots({
    tradeInId: tradeIn.id,
    hasDamage: tradeIn.hasDamage,
    minDamagePhotos: settings.requireDamagePhotos ? 3 : 0,
  })

  // Document slots for finance stage
  const {
    mediaItems: documentMediaItems,
    uploadDocument,
    deleteDocument,
  } = useDocumentSlots({
    tradeInId: tradeIn.id,
  })

  // Field change handler - queues auto-save
  const handleFieldChange = useCallback(
    (field: string, value: unknown) => {
      queueSave(field as keyof UpdateTradeInInput, value)
    },
    [queueSave]
  )

  // Get stage info for each stage
  const intakeStage = getStage('intake')!
  const appraisalStage = getStage('appraisal')!
  const approvalStage = getStage('approval')!
  const financeStage = getStage('finance')!
  const completionStage = getStage('completion')!

  return (
    <div className="flex flex-col h-full">
      {/* Sticky Progress Header */}
      <WorkflowProgress
        stages={stages}
        currentStageNumber={currentStageNumber}
        progressPercent={progressPercent}
        saveStatus={saveStatus}
      />

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-4 space-y-4 max-w-4xl mx-auto">
          {/* Stage 1: Intake */}
          <IntakeStage
            tradeIn={tradeIn}
            stage={intakeStage}
            isFieldLocked={isFieldLocked}
            isFieldRequired={isFieldRequired}
            onFieldChange={handleFieldChange}
          />

          {/* Stage 2: Appraisal */}
          <AppraisalStage
            tradeIn={tradeIn}
            stage={appraisalStage}
            settings={settings}
            mediaItems={mediaItems}
            isFieldLocked={isFieldLocked}
            onFieldChange={handleFieldChange}
            onPhotoUpload={uploadPhoto}
            onPhotoDelete={deletePhoto}
          />

          {/* Stage 3: Approval */}
          <ApprovalStage
            tradeIn={tradeIn}
            stage={approvalStage}
            settings={settings}
            onFieldChange={handleFieldChange}
          />

          {/* Stage 4: Finance */}
          <FinanceStage
            tradeIn={tradeIn}
            stage={financeStage}
            settings={settings}
            onFieldChange={handleFieldChange}
            mediaItems={documentMediaItems}
            onDocumentUpload={uploadDocument}
            onDocumentDelete={deleteDocument}
          />

          {/* Stage 5: Completion */}
          <CompletionStage tradeIn={tradeIn} stage={completionStage} settings={settings} />

          {/* Bottom Padding */}
          <div className="h-8" />
        </div>
      </div>
    </div>
  )
}
