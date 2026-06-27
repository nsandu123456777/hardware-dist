import { useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { UnderlineTabs } from '@/components/ui/tabs'
import { BillingOverview } from './BillingOverview'
import { QuotesContent } from './QuotesContent'
import { InvoicesContent } from './InvoicesContent'
import { TemplatesContent } from './TemplatesContent'

type BillingTab = 'overview' | 'quotes' | 'invoices' | 'templates'

const BILLING_TABS: { value: BillingTab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'quotes', label: 'Quotes' },
  { value: 'invoices', label: 'Invoices' },
  { value: 'templates', label: 'Templates' },
]

export default function Billing() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  // Read tab from URL, default to 'overview'
  const urlTab = searchParams.get('tab') as BillingTab | null
  const [activeTab, setActiveTab] = useState<BillingTab>(
    urlTab && BILLING_TABS.some((t) => t.value === urlTab) ? urlTab : 'overview'
  )

  const handleTabChange = (value: string) => {
    const newTab = value as BillingTab
    setActiveTab(newTab)
    setSearchParams((prev) => {
      const newParams = new URLSearchParams(prev)
      if (newTab === 'overview') {
        newParams.delete('tab')
      } else {
        newParams.set('tab', newTab)
      }
      return newParams
    })
  }

  // Dynamic action button based on active tab
  const getActions = () => {
    switch (activeTab) {
      case 'quotes':
        return (
          <Button onClick={() => navigate('/billing/quotes/new')}>
            <Plus className="mr-2 h-4 w-4" />
            Create Quote
          </Button>
        )
      case 'invoices':
        return (
          <Button onClick={() => navigate('/billing/invoices/new')}>
            <Plus className="mr-2 h-4 w-4" />
            Create Invoice
          </Button>
        )
      case 'templates':
        return (
          <Button onClick={() => navigate('/billing/templates/new')}>
            <Plus className="mr-2 h-4 w-4" />
            Create Template
          </Button>
        )
      default:
        return null
    }
  }

  return (
    <PageContainer>
      <PageTitle title="Billing" description="Manage quotes, invoices, and templates" actions={getActions()} />

      {/* Tabs */}
      <div className="mt-4">
        <UnderlineTabs tabs={BILLING_TABS} value={activeTab} onValueChange={handleTabChange} />
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === 'overview' && <BillingOverview />}
        {activeTab === 'quotes' && <QuotesContent />}
        {activeTab === 'invoices' && <InvoicesContent />}
        {activeTab === 'templates' && <TemplatesContent />}
      </div>
    </PageContainer>
  )
}
