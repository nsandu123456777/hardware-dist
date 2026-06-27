// Phase R.8 — auto-suggest group formation banner.
//
// Banner appears when ≥6 candidates are in awaiting_assessment; hidden
// otherwise. Dismiss writes a session flag so the banner stays gone for
// the rest of the tab session. Tests cover all three branches plus the
// rangeName fallback when no range is suggested.

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '../../utils/render'
import userEvent from '@testing-library/user-event'
import { AutoFormBanner } from '@/components/recruitment/AutoFormBanner'

let suggestionState: {
  eligible: boolean
  awaitingCount: number
  groupSize: number
  candidateIds: string[]
  nextGroupNumber: number
  suggestedRange: { id: string; name: string } | null
} | undefined = undefined

vi.mock('@/hooks/api/useAssessmentGroups', () => ({
  useAutoFormSuggestion: () => ({ data: suggestionState }),
  useFormGroup: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

describe('AutoFormBanner', () => {
  beforeEach(() => {
    sessionStorage.clear()
    suggestionState = undefined
  })

  it('hides when no suggestion data has loaded yet', () => {
    suggestionState = undefined
    const { container } = render(<AutoFormBanner />)
    expect(container).toBeEmptyDOMElement()
  })

  it('hides when fewer than 6 candidates are awaiting assessment', () => {
    suggestionState = {
      eligible: false,
      awaitingCount: 3,
      groupSize: 6,
      candidateIds: [],
      nextGroupNumber: 1,
      suggestedRange: null,
    }
    const { container } = render(<AutoFormBanner />)
    expect(container).toBeEmptyDOMElement()
  })

  it('renders the form CTA when eligible and shows the suggested range', () => {
    suggestionState = {
      eligible: true,
      awaitingCount: 6,
      groupSize: 6,
      candidateIds: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'],
      nextGroupNumber: 4,
      suggestedRange: { id: 'r1', name: 'Brakpan Shooting Range' },
    }
    render(<AutoFormBanner />)
    expect(screen.getByText(/6 candidates ready for assessment/i)).toBeInTheDocument()
    expect(screen.getByText(/group #4/i)).toBeInTheDocument()
    expect(screen.getByText(/Brakpan Shooting Range/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /form group/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /dismiss/i })).toBeInTheDocument()
  })

  it('falls back to a generic copy when no range is suggested yet', () => {
    suggestionState = {
      eligible: true,
      awaitingCount: 7,
      groupSize: 6,
      candidateIds: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'],
      nextGroupNumber: 2,
      suggestedRange: null,
    }
    render(<AutoFormBanner />)
    expect(screen.getByText(/next round-robin range/i)).toBeInTheDocument()
  })

  it('hides after Dismiss is pressed (sessionStorage flag)', async () => {
    suggestionState = {
      eligible: true,
      awaitingCount: 6,
      groupSize: 6,
      candidateIds: ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'],
      nextGroupNumber: 4,
      suggestedRange: { id: 'r1', name: 'Brakpan' },
    }
    const user = userEvent.setup()
    const { container } = render(<AutoFormBanner />)
    await user.click(screen.getByRole('button', { name: /dismiss/i }))
    await waitFor(() => expect(container).toBeEmptyDOMElement())
    expect(sessionStorage.getItem('recruitment.autoFormBanner.dismissed')).toBe('1')
  })
})
