import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { SettingsPageWrapper } from '@/components/settings'
import { ApiKeysSection } from '@/components/settings/ApiKeysSection'
import { WebhooksSection } from '@/components/settings/WebhooksSection'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

/**
 * API & Webhooks settings page.
 *
 * Fully functional with:
 * - API Keys CRUD (create, list, revoke, delete)
 * - Webhooks CRUD (create, edit, test, deliveries, rotate secret, delete)
 * - Documentation section
 */
export default function ApiWebhooksPage() {
  const [activeTab, setActiveTab] = useState('api-keys')

  return (
    <SettingsPageWrapper
      title="API & Webhooks"
      description="Manage API access and webhook endpoints"
      breadcrumbs={[{ label: 'API & Webhooks' }]}
    >
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-6">
          <TabsTrigger value="api-keys">API Keys</TabsTrigger>
          <TabsTrigger value="webhooks">Webhooks</TabsTrigger>
          <TabsTrigger value="docs">Documentation</TabsTrigger>
        </TabsList>

        <TabsContent value="api-keys" className="mt-0">
          <ApiKeysSection />
        </TabsContent>

        <TabsContent value="webhooks" className="mt-0">
          <WebhooksSection />
        </TabsContent>

        <TabsContent value="docs" className="mt-0">
          <DocumentationSection />
        </TabsContent>
      </Tabs>
    </SettingsPageWrapper>
  )
}

/**
 * Documentation section
 */
function DocumentationSection() {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>API Documentation</CardTitle>
          <CardDescription>Learn how to integrate with the Zorah CRM API</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-3">
            <Button variant="outline" disabled>
              <ExternalLink className="mr-2 h-4 w-4" />
              View API Reference
            </Button>
            <Button variant="outline" disabled>
              Download OpenAPI Spec
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Quick Start</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="bg-muted rounded-md p-4 font-mono text-sm overflow-x-auto">
            <pre>{`# List all contacts
curl https://api.zorah.io/v1/contacts \\
  -H "Authorization: Bearer YOUR_API_KEY"

# Create a new contact
curl https://api.zorah.io/v1/contacts \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"firstName": "John", "lastName": "Doe", "email": "john@example.com"}'`}</pre>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Rate Limits</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-2">API requests are rate limited to ensure fair usage:</p>
          <ul className="text-sm space-y-1 text-muted-foreground">
            <li>
              • <strong>Free:</strong> 100 requests/minute
            </li>
            <li>
              • <strong>Starter:</strong> 500 requests/minute
            </li>
            <li>
              • <strong>Professional:</strong> 1,000 requests/minute
            </li>
            <li>
              • <strong>Enterprise:</strong> Custom limits
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}
