/**
 * Creative Studio Panel
 * Main panel for AI content generation
 */

import { useState } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ImageGenerator } from './ImageGenerator'
import { CopyGenerator } from './CopyGenerator'
import { SubjectLineGenerator } from './SubjectLineGenerator'
import { useAIUsageStats, useGenerationHistory } from '@/hooks/api/useAIGeneration'
import { Image, FileText, Mail, History, BarChart3 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface CreativeStudioPanelProps {
  defaultBrandId?: string
  className?: string
}

export function CreativeStudioPanel({ defaultBrandId, className }: CreativeStudioPanelProps) {
  const [activeTab, setActiveTab] = useState('images')

  const { data: usageStats } = useAIUsageStats()
  const { data: historyData } = useGenerationHistory({ limit: 5 })

  return (
    <div className={cn('space-y-4', className)}>
      {/* Usage Stats */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Image className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-2xl font-semibold">{usageStats?.currentPeriod.imageGenerations || 0}</p>
                <p className="text-xs text-muted-foreground">Images this month</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-2xl font-semibold">{usageStats?.currentPeriod.copyGenerations || 0}</p>
                <p className="text-xs text-muted-foreground">Copy this month</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-2xl font-semibold">{usageStats?.allTime.totalGenerations || 0}</p>
                <p className="text-xs text-muted-foreground">Total generations</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <span className="text-lg">$</span>
              <div>
                <p className="text-2xl font-semibold">{(usageStats?.currentPeriod.totalCost || 0).toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">Cost this month</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-3 gap-4">
        {/* Generator Tabs */}
        <div className="col-span-2">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid grid-cols-3 w-full">
              <TabsTrigger value="images" className="gap-2">
                <Image className="h-3.5 w-3.5" />
                Images
              </TabsTrigger>
              <TabsTrigger value="copy" className="gap-2">
                <FileText className="h-3.5 w-3.5" />
                Copy
              </TabsTrigger>
              <TabsTrigger value="subjects" className="gap-2">
                <Mail className="h-3.5 w-3.5" />
                Subject Lines
              </TabsTrigger>
            </TabsList>

            <TabsContent value="images" className="mt-4">
              <ImageGenerator initialBrandId={defaultBrandId} />
            </TabsContent>

            <TabsContent value="copy" className="mt-4">
              <CopyGenerator initialBrandId={defaultBrandId} />
            </TabsContent>

            <TabsContent value="subjects" className="mt-4">
              <SubjectLineGenerator initialBrandId={defaultBrandId} />
            </TabsContent>
          </Tabs>
        </div>

        {/* Recent History */}
        <div>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <History className="h-4 w-4" />
                Recent Generations
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {historyData?.generations && historyData.generations.length > 0 ? (
                historyData.generations.map((gen) => (
                  <div key={gen.id} className="p-2 border rounded text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium capitalize">{gen.type}</span>
                      <span
                        className={cn(
                          'px-1.5 py-0.5 rounded',
                          gen.status === 'completed'
                            ? 'bg-green-100 text-green-700'
                            : gen.status === 'failed'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-yellow-100 text-yellow-700'
                        )}
                      >
                        {gen.status}
                      </span>
                    </div>
                    <p className="text-muted-foreground line-clamp-2">{gen.prompt}</p>
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span>{gen.provider}</span>
                      {gen.brandScore && <span>Score: {gen.brandScore}%</span>}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs text-muted-foreground text-center py-4">No recent generations</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
