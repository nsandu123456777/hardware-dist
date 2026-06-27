import { useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Button } from '@/components/ui/button'
import { WorkflowList } from '@/components/marketing-workflows'

export default function Workflows() {
  const navigate = useNavigate()

  return (
    <PageContainer className="space-y-6">
      <PageTitle
        title="Marketing Workflows"
        description="Create and manage automated marketing campaigns and sequences"
        actions={
          <Button onClick={() => navigate('/marketing/workflows/new')}>
            <Plus className="mr-2 h-4 w-4" />
            Create Workflow
          </Button>
        }
      />
      <WorkflowList />
    </PageContainer>
  )
}
