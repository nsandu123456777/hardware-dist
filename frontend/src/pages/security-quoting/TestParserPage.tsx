import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { TestParserPanel } from '@/components/security-quoting/TestParserPanel'

export default function TestParserPage() {
  return (
    <PageContainer className="max-w-3xl space-y-4">
      <Button variant="ghost" size="sm" asChild className="w-fit">
        <Link to="/security/quote-requests">
          <ArrowLeft className="mr-1 h-4 w-4" /> Back to quote requests
        </Link>
      </Button>

      <PageTitle
        title="Test parser"
        description="Paste any inbound text and see how the AI structures it. Useful for sales conversations and demo dry-runs."
      />

      <TestParserPanel />
    </PageContainer>
  )
}
