import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Building2, MapPin } from 'lucide-react'
import { PageContainer } from '@/components/layout'
import { PageTitle } from '@/components/ui/page-title'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { formatCurrency } from '@/lib/currency'

interface AccountRow {
  id: string; firstName: string; lastName: string; tradingName?: string | null; email?: string | null
  jobTitle?: string | null; territory?: string | null; creditTermsDays?: number | null; creditLimit?: number | null
}

export default function AccountsList() {
  const { data, isLoading } = useQuery({
    queryKey: ['accounts-list'],
    queryFn: async () => (await api.get('/contacts', { params: { limit: 100 } })).data.data as AccountRow[],
  })

  return (
    <PageContainer>
      <PageTitle title="Accounts" description="ISP, FNO, Telco & enterprise customers" />
      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-32" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {(data ?? []).map((a) => (
            <Link key={a.id} to={`/accounts/${a.id}`}>
              <Card className="h-full transition-colors hover:border-primary/50">
                <CardContent className="pt-5">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Building2 className="h-4 w-4" /></span>
                      <div>
                        <div className="font-semibold leading-tight">{a.tradingName ?? `${a.firstName} ${a.lastName}`}</div>
                        <div className="text-xs text-muted-foreground">{a.firstName} {a.lastName}{a.jobTitle ? ` · ${a.jobTitle}` : ''}</div>
                      </div>
                    </div>
                    {a.territory && (
                      <Badge variant="secondary" className="text-[10px]"><MapPin className="mr-1 h-3 w-3" />{a.territory === 'AFRICA_IOI' ? 'Africa & IOI' : 'SA'}</Badge>
                    )}
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                    <span>{a.creditTermsDays ? `${a.creditTermsDays}-day terms` : 'No terms set'}</span>
                    {a.creditLimit ? <span className="tabular-nums">Limit {formatCurrency(a.creditLimit)}</span> : null}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </PageContainer>
  )
}
