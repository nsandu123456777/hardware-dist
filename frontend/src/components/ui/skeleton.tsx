import { cn } from '@/utils/cn'

// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- Semantic type for HTML attribute extension
interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {}

function Skeleton({ className, ...props }: SkeletonProps) {
  return <div className={cn('animate-pulse rounded-lg bg-muted/70', className)} {...props} />
}

export { Skeleton }
