import { Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import { cn } from '@/utils/cn'
import type { Contractor } from '@/types/contractor'
import { ContractorAvatar } from './ContractorAvatar'
import { PsiraGradeBadge } from './PsiraGradeBadge'
import { CertificationIcons } from './CertificationIcons'
import { ContractorStatusBadge } from './ContractorStatusBadge'

interface ContractorCardProps {
  contractor: Contractor
}

export function ContractorCard({ contractor }: ContractorCardProps) {
  return (
    <Link
      to={`/security/contractors/${contractor.id}`}
      className={cn(
        'group flex flex-col gap-3 rounded-lg border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-accent/30',
        !contractor.active && 'opacity-60'
      )}
    >
      <div className="flex items-start gap-3">
        <ContractorAvatar firstName={contractor.firstName} lastName={contractor.lastName} active={contractor.active} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-semibold text-foreground">
              {contractor.firstName} {contractor.lastName}
            </p>
            {/* Phase 8.5 — computed-status pill replaces the bare "Off roster" tag.
                The badge covers off_roster, available, booked, and on_duty, so
                operators can scan the roster for availability at a glance. */}
            <ContractorStatusBadge status={contractor.status.status} />
          </div>
          {contractor.psiraNumber && (
            <p className="mt-0.5 truncate text-xs text-muted-foreground">PSIRA #{contractor.psiraNumber}</p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <PsiraGradeBadge grade={contractor.psiraGrade} />
        <CertificationIcons
          firearmCompetent={contractor.firearmCompetent}
          firstAidCertified={contractor.firstAidCertified}
          defensiveDriving={contractor.defensiveDriving}
        />
      </div>

      {contractor.primaryBranch && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3 w-3" aria-hidden />
          <span className="truncate">{contractor.primaryBranch.name}</span>
        </div>
      )}
    </Link>
  )
}
