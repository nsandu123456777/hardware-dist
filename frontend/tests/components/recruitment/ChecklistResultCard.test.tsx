import { describe, it, expect } from 'vitest'
import { render, screen } from '../../utils/render'
import { ChecklistResultCard } from '@/components/recruitment/ChecklistResultCard'
import type { ChecklistCriterionResult } from '@/types/recruitment'

const PASSED: ChecklistCriterionResult = {
  key: 'psira_grade_minimum_c',
  label: 'PSIRA grade C+',
  pass: true,
  reason: 'Grade B',
  value: 'B',
}

const FAILED: ChecklistCriterionResult = {
  key: 'training_facility_approved',
  label: 'Approved training facility',
  pass: false,
  reason: "'Pretoria East Security Academy' is not on the NSA approved list",
  value: 'Pretoria East Security Academy',
}

describe('ChecklistResultCard', () => {
  it('renders the label, reason, and value for a passing criterion', () => {
    render(<ChecklistResultCard result={PASSED} />)
    expect(screen.getByText(/PSIRA grade C\+/i)).toBeInTheDocument()
    expect(screen.getByText('Grade B')).toBeInTheDocument()
    expect(screen.getByText('B')).toBeInTheDocument()
    expect(screen.getByLabelText('Passed')).toBeInTheDocument()
  })

  it('uses green tones for a pass', () => {
    render(<ChecklistResultCard result={PASSED} />)
    const card = screen.getByTestId('checklist-card-psira_grade_minimum_c')
    expect(card.dataset.pass).toBe('true')
    // Tailwind classnames serialize verbatim — exact match keeps the assertion
    // honest if a future change repaints the verdict tones.
    expect(card.className).toMatch(/border-green/)
    expect(card.className).toMatch(/bg-green-50/)
  })

  it('renders failing state with red tones and the reason copy', () => {
    render(<ChecklistResultCard result={FAILED} />)
    const card = screen.getByTestId('checklist-card-training_facility_approved')
    expect(card.dataset.pass).toBe('false')
    expect(screen.getByLabelText('Failed')).toBeInTheDocument()
    expect(screen.getByText(/not on the NSA approved list/i)).toBeInTheDocument()
    expect(card.className).toMatch(/border-red/)
  })

  it('serialises non-scalar value payloads to JSON', () => {
    const objectValue: ChecklistCriterionResult = {
      key: 'contact_details_present',
      label: 'Contact details',
      pass: false,
      reason: 'Missing phone',
      value: { email: 'a@b.com', phone: null },
    }
    render(<ChecklistResultCard result={objectValue} />)
    expect(screen.getByText(/"email":"a@b.com"/)).toBeInTheDocument()
  })

  it('hides the raw value line when the value is null or undefined', () => {
    const nullValue: ChecklistCriterionResult = {
      key: 'documents_minimum_2',
      label: 'Documents',
      pass: false,
      reason: 'No documents on file',
      value: null,
    }
    const { container } = render(<ChecklistResultCard result={nullValue} />)
    // Reason is shown; no value paragraph below.
    expect(screen.getByText(/No documents on file/i)).toBeInTheDocument()
    expect(container.querySelectorAll('p').length).toBe(1)
  })
})
