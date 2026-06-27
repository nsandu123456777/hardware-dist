import { cn } from '@/utils/cn'

// Initials-only avatar (no contractor photos per spec). Background is
// deterministic from a name hash so repeated renders are stable across
// reloads — and so unrelated contractors don't all look identical.
const PALETTE = [
  'bg-slate-700',
  'bg-stone-700',
  'bg-zinc-700',
  'bg-neutral-700',
  'bg-blue-800',
  'bg-indigo-800',
  'bg-teal-800',
  'bg-emerald-800',
  'bg-amber-800',
  'bg-rose-800',
]

function hashName(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0
  }
  return Math.abs(h)
}

function initials(firstName: string, lastName: string): string {
  const f = firstName?.trim()?.[0] ?? ''
  const l = lastName?.trim()?.[0] ?? ''
  return (f + l).toUpperCase() || '??'
}

interface ContractorAvatarProps {
  firstName: string
  lastName: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
  /** When false, render a muted slate avatar (used for inactive contractors). */
  active?: boolean
}

export function ContractorAvatar({
  firstName,
  lastName,
  size = 'md',
  className,
  active = true,
}: ContractorAvatarProps) {
  const seed = `${firstName}|${lastName}`
  const bg = active ? PALETTE[hashName(seed) % PALETTE.length] : 'bg-muted-foreground/40'

  return (
    <div
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-medium text-white ring-1 ring-black/5',
        size === 'sm' && 'h-8 w-8 text-xs',
        size === 'md' && 'h-10 w-10 text-sm',
        size === 'lg' && 'h-14 w-14 text-base',
        bg,
        className
      )}
      aria-hidden
    >
      {initials(firstName, lastName)}
    </div>
  )
}
