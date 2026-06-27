import { Navigate, useParams } from 'react-router-dom'

// Quote redirects
export function QuoteRedirect() {
  const { id } = useParams()
  return <Navigate to={`/billing/quotes/${id}`} replace />
}

export function QuoteEditRedirect() {
  const { id } = useParams()
  return <Navigate to={`/billing/quotes/${id}/edit`} replace />
}

// Invoice redirects
export function InvoiceRedirect() {
  const { id } = useParams()
  return <Navigate to={`/billing/invoices/${id}`} replace />
}

export function InvoiceEditRedirect() {
  const { id } = useParams()
  return <Navigate to={`/billing/invoices/${id}/edit`} replace />
}

// Template redirects
export function TemplateRedirect() {
  const { id } = useParams()
  return <Navigate to={`/billing/templates/${id}`} replace />
}
