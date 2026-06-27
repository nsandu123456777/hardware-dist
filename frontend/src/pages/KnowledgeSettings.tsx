import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Sliders, Shield, HardDrive, Link, Save } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { PageTitle } from '@/components/ui/page-title'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Slider } from '@/components/ui/slider'

export default function KnowledgeSettings() {
  const navigate = useNavigate()

  const [chunkSize, setChunkSize] = useState([1000])
  const [chunkOverlap, setChunkOverlap] = useState([200])
  const [defaultAccess, setDefaultAccess] = useState('all')
  const [uploadPermission, setUploadPermission] = useState('all')

  // Storage stats
  const storageByType = [
    { type: 'PDF', size: 1.2, color: 'bg-red-500' },
    { type: 'Word', size: 0.6, color: 'bg-blue-500' },
    { type: 'Spreadsheet', size: 0.4, color: 'bg-green-500' },
    { type: 'Text', size: 0.1, color: 'bg-gray-500' },
    { type: 'Other', size: 0.1, color: 'bg-purple-500' },
  ]
  const totalStorage = storageByType.reduce((sum, t) => sum + t.size, 0)
  const storageLimit = 10 // GB

  return (
    <PageContainer className="space-y-6">
      {/* Back Link */}
      <Button variant="ghost" size="sm" className="gap-2" onClick={() => navigate('/knowledge')}>
        <ArrowLeft className="h-4 w-4" />
        Back to Knowledge Base
      </Button>

      {/* Header */}
      <PageTitle title="Knowledge Base Settings" description="Configure how documents are processed and accessed" />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Processing Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sliders className="h-5 w-5" />
              Processing Settings
            </CardTitle>
            <CardDescription>Configure how documents are chunked and processed</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label>Chunk Size</Label>
                <span className="text-sm text-muted-foreground">{chunkSize[0]} characters</span>
              </div>
              <Slider value={chunkSize} onValueChange={setChunkSize} min={500} max={2000} step={100} />
              <p className="text-xs text-muted-foreground">
                Larger chunks provide more context but may reduce precision. Recommended: 1000
              </p>
            </div>

            <Separator />

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label>Chunk Overlap</Label>
                <span className="text-sm text-muted-foreground">{chunkOverlap[0]} characters</span>
              </div>
              <Slider value={chunkOverlap} onValueChange={setChunkOverlap} min={0} max={500} step={50} />
              <p className="text-xs text-muted-foreground">
                Overlap helps maintain context between chunks. Recommended: 200
              </p>
            </div>

            <Separator />

            <div className="space-y-2">
              <Label>Embedding Model</Label>
              <div className="rounded-lg border bg-muted/50 p-3">
                <p className="font-medium">text-embedding-3-small</p>
                <p className="text-sm text-muted-foreground">OpenAI • 1536 dimensions</p>
              </div>
              <p className="text-xs text-muted-foreground">Contact support to use a different embedding model</p>
            </div>

            <Button>
              <Save className="mr-2 h-4 w-4" />
              Save Processing Settings
            </Button>
          </CardContent>
        </Card>

        {/* Access Control */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Access Control
            </CardTitle>
            <CardDescription>Configure who can access and upload documents</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label>Default Agent Access</Label>
              <Select value={defaultAccess} onValueChange={setDefaultAccess}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All agents</SelectItem>
                  <SelectItem value="none">No agents (manual assignment)</SelectItem>
                  <SelectItem value="select">Select specific agents</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Choose which agents can access newly uploaded documents by default
              </p>
            </div>

            <Separator />

            <div className="space-y-2">
              <Label>Upload Permission</Label>
              <Select value={uploadPermission} onValueChange={setUploadPermission}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All users</SelectItem>
                  <SelectItem value="admins">Admins only</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Control who can upload new documents to the knowledge base
              </p>
            </div>

            <Button>
              <Save className="mr-2 h-4 w-4" />
              Save Access Settings
            </Button>
          </CardContent>
        </Card>

        {/* Storage */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <HardDrive className="h-5 w-5" />
              Storage
            </CardTitle>
            <CardDescription>View storage usage breakdown</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Total Usage</span>
                <span className="text-sm text-muted-foreground">
                  {totalStorage.toFixed(1)} GB / {storageLimit} GB
                </span>
              </div>
              <div className="h-4 w-full rounded-full bg-muted overflow-hidden flex">
                {storageByType.map((type) => (
                  <div
                    key={type.type}
                    className={type.color}
                    style={{ width: `${(type.size / storageLimit) * 100}%` }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2">
              {storageByType.map((type) => (
                <div key={type.type} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`h-3 w-3 rounded-full ${type.color}`} />
                    <span className="text-sm">{type.type}</span>
                  </div>
                  <span className="text-sm text-muted-foreground">{type.size.toFixed(1)} GB</span>
                </div>
              ))}
            </div>

            <Separator />

            <div className="rounded-lg bg-muted/50 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Need more storage?</p>
                  <p className="text-sm text-muted-foreground">Upgrade your plan for additional storage</p>
                </div>
                <Button variant="outline">Upgrade</Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Integrations */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Link className="h-5 w-5" />
              Integrations
            </CardTitle>
            <CardDescription>Connect external document sources</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              { name: 'Google Drive', icon: '📁', description: 'Sync folders from Google Drive', connected: false },
              { name: 'SharePoint', icon: '📂', description: 'Connect Microsoft SharePoint', connected: false },
              { name: 'Notion', icon: '📝', description: 'Import pages from Notion', connected: false },
              { name: 'Confluence', icon: '📚', description: 'Sync Confluence spaces', connected: false },
            ].map((integration) => (
              <div key={integration.name} className="flex items-center justify-between rounded-lg border p-4">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{integration.icon}</span>
                  <div>
                    <p className="font-medium">{integration.name}</p>
                    <p className="text-sm text-muted-foreground">{integration.description}</p>
                  </div>
                </div>
                <Button variant="outline" size="sm">
                  {integration.connected ? 'Manage' : 'Connect'}
                </Button>
              </div>
            ))}
            <p className="text-xs text-muted-foreground text-center pt-2">More integrations coming soon</p>
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  )
}
