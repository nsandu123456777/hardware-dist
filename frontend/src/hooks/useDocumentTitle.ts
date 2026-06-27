// Phase 8.6 — set the browser tab title for the active page. Restores the
// previous title on unmount so SPA navigation between pages doesn't leak
// stale labels.

import { useEffect } from 'react'

const SUFFIX = 'Hardware Distribution'

export function useDocumentTitle(label: string | null | undefined): void {
  useEffect(() => {
    if (!label) return
    const previous = document.title
    document.title = `${label} · ${SUFFIX}`
    return () => {
      document.title = previous
    }
  }, [label])
}
