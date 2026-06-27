import type { Dispatch, SetStateAction } from 'react'
import { useState, useCallback, useEffect } from 'react'
import type { QuoteTemplate } from '@/hooks/api'
import type { LineItemState } from './useQuoteLineItems'

/**
 * Return type for useQuoteTemplate hook
 */
export interface UseQuoteTemplateReturn {
  // State
  selectedTemplateId: string
  templateSelectorOpen: boolean
  setTemplateSelectorOpen: Dispatch<SetStateAction<boolean>>

  // Computed
  selectedTemplate: QuoteTemplate | undefined

  // Handlers
  applyTemplate: (template: QuoteTemplate) => void
  clearTemplate: () => void
}

interface UseQuoteTemplateOptions {
  /** Available templates */
  templates: QuoteTemplate[]
  /** Whether templates are still loading */
  templatesLoading: boolean
  /** Whether we're editing an existing quote */
  isEditing: boolean
  /** Whether we're duplicating a quote */
  isDuplicating: boolean

  // Form setters
  setTerms: Dispatch<SetStateAction<string>>
  setNotes: Dispatch<SetStateAction<string>>
  setValidUntil: Dispatch<SetStateAction<string>>
  setDefaultTaxRate: Dispatch<SetStateAction<number>>
  setLineItems: Dispatch<SetStateAction<LineItemState[]>>
}

/**
 * Hook for managing quote template selection and application.
 *
 * Handles:
 * - Template selection state
 * - Applying template defaults to form
 * - Auto-applying default template for new quotes
 *
 * @param options - Configuration including templates and form setters
 * @returns Template state and handlers
 *
 * @example
 * ```tsx
 * const {
 *   selectedTemplate,
 *   applyTemplate,
 *   templateSelectorOpen,
 *   setTemplateSelectorOpen,
 * } = useQuoteTemplate({
 *   templates,
 *   templatesLoading,
 *   isEditing,
 *   isDuplicating: Boolean(duplicateFrom),
 *   setTerms,
 *   setNotes,
 *   setValidUntil,
 *   setDefaultTaxRate,
 *   setLineItems,
 * })
 * ```
 */
export function useQuoteTemplate({
  templates,
  templatesLoading,
  isEditing,
  isDuplicating,
  setTerms,
  setNotes,
  setValidUntil,
  setDefaultTaxRate,
  setLineItems,
}: UseQuoteTemplateOptions): UseQuoteTemplateReturn {
  // State
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('')
  const [templateSelectorOpen, setTemplateSelectorOpen] = useState(false)

  // Computed
  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId)
  const defaultTemplate = templates.find((t) => t.isDefault)

  // Apply template defaults to the form
  const applyTemplate = useCallback(
    (template: QuoteTemplate) => {
      // Apply default values from template
      if (template.defaultTerms) {
        setTerms(template.defaultTerms)
      }
      if (template.defaultNotes) {
        setNotes(template.defaultNotes)
      }
      if (template.defaultValidityDays) {
        const validDate = new Date(Date.now() + template.defaultValidityDays * 24 * 60 * 60 * 1000)
        setValidUntil(validDate.toISOString().split('T')[0])
      }
      if (template.defaultTaxRate !== undefined) {
        setDefaultTaxRate(template.defaultTaxRate)
      }

      // Apply default line items (only for new quotes, not when editing)
      if (!isEditing && template.defaultLineItems.length > 0) {
        const templateLineItems: LineItemState[] = template.defaultLineItems.map((item, index) => ({
          id: `template-${index}-${Date.now()}`,
          productId: item.productId || undefined,
          productName: item.description,
          description: item.description,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discount: item.discount,
          taxRate: item.taxRate,
        }))
        setLineItems(templateLineItems)
      }

      setSelectedTemplateId(template.id)
      setTemplateSelectorOpen(false)
    },
    [isEditing, setTerms, setNotes, setValidUntil, setDefaultTaxRate, setLineItems]
  )

  // Clear template selection
  const clearTemplate = useCallback(() => {
    setSelectedTemplateId('')
  }, [])

  // Auto-apply default template for new quotes (not editing or duplicating)
  useEffect(() => {
    if (!isEditing && !isDuplicating && defaultTemplate && !selectedTemplateId && !templatesLoading) {
      applyTemplate(defaultTemplate)
    }
  }, [isEditing, isDuplicating, defaultTemplate, selectedTemplateId, templatesLoading, applyTemplate])

  return {
    // State
    selectedTemplateId,
    templateSelectorOpen,
    setTemplateSelectorOpen,

    // Computed
    selectedTemplate,

    // Handlers
    applyTemplate,
    clearTemplate,
  }
}
