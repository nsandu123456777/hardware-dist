import { Target, Heart, Car } from 'lucide-react'
import { cn } from '@/utils/cn'

interface CertificationIconsProps {
  firearmCompetent: boolean
  firstAidCertified: boolean
  defensiveDriving: boolean
  size?: 'sm' | 'md'
  className?: string
}

interface CertIconProps {
  icon: typeof Target
  certified: boolean
  label: string
  activeClass: string
  size: 'sm' | 'md'
}

function CertIcon({ icon: Icon, certified, label, activeClass, size }: CertIconProps) {
  const iconSize = size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5'
  return (
    <span
      title={`${label}: ${certified ? 'certified' : 'not certified'}`}
      aria-label={`${label}: ${certified ? 'certified' : 'not certified'}`}
      className={cn(
        'inline-flex h-6 w-6 items-center justify-center rounded-md border',
        size === 'md' && 'h-7 w-7',
        certified
          ? cn('border-transparent', activeClass)
          : 'border-dashed border-muted-foreground/30 text-muted-foreground/40'
      )}
    >
      <Icon className={iconSize} aria-hidden />
    </span>
  )
}

export function CertificationIcons({
  firearmCompetent,
  firstAidCertified,
  defensiveDriving,
  size = 'sm',
  className,
}: CertificationIconsProps) {
  return (
    <div className={cn('inline-flex items-center gap-1', className)}>
      <CertIcon
        icon={Target}
        certified={firearmCompetent}
        label="Firearm competent"
        activeClass="bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
        size={size}
      />
      <CertIcon
        icon={Heart}
        certified={firstAidCertified}
        label="First aid"
        activeClass="bg-rose-600 text-white"
        size={size}
      />
      <CertIcon
        icon={Car}
        certified={defensiveDriving}
        label="Defensive driving"
        activeClass="bg-emerald-700 text-white"
        size={size}
      />
    </div>
  )
}
