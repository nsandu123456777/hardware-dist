import { forwardRef } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/utils/cn'

/**
 * Animation variants for sidebar icons.
 * Each variant maps to a specific keyframe animation in tailwind.config.js
 */
export type IconAnimationVariant =
  | 'pulse' // Subtle scale pulse - good for dashboard, default
  | 'wiggle' // Rotation wiggle - inbox envelope, messages
  | 'bounce' // Vertical bounce - packages, notifications
  | 'shake' // Horizontal shake - handshake, deals
  | 'ring' // Phone ring vibration
  | 'drive' // Car driving motion
  | 'bars' // Chart bars growing - reports
  | 'spin' // Gear rotation - settings
  | 'flip' // Page flip - documents, knowledge
  | 'zap' // Electric pulse - automations
  | 'slide-up' // Slide up - receipts, mail
  | 'nod' // Subtle nod - users, contacts
  | 'swing' // Pendulum swing - tags
  | 'data-pulse' // Data pulse - database
  | 'none' // No animation

const animationClasses: Record<IconAnimationVariant, string> = {
  pulse: 'group-hover:animate-icon-pulse',
  wiggle: 'group-hover:animate-icon-wiggle',
  bounce: 'group-hover:animate-icon-bounce',
  shake: 'group-hover:animate-icon-shake',
  ring: 'group-hover:animate-icon-ring',
  drive: 'group-hover:animate-icon-drive',
  bars: 'group-hover:animate-icon-bars origin-bottom',
  spin: 'group-hover:animate-icon-spin',
  flip: 'group-hover:animate-icon-flip',
  zap: 'group-hover:animate-icon-zap',
  'slide-up': 'group-hover:animate-icon-slide-up',
  nod: 'group-hover:animate-icon-nod',
  swing: 'group-hover:animate-icon-swing',
  'data-pulse': 'group-hover:animate-icon-data-pulse',
  none: '',
}

export interface AnimatedIconProps {
  /** The Lucide icon component to render */
  icon: LucideIcon
  /** Animation variant to apply on hover */
  animation?: IconAnimationVariant
  /** Additional CSS classes */
  className?: string
  /** Size class override (default: h-4 w-4) */
  size?: string
}

/**
 * AnimatedIcon - A wrapper for Lucide icons that adds hover animations.
 *
 * Requires the parent element to have the `group` class for hover detection.
 * Respects `prefers-reduced-motion` via Tailwind's motion-reduce utilities.
 *
 * @example
 * ```tsx
 * <NavLink className="group">
 *   <AnimatedIcon icon={Car} animation="drive" />
 *   <span>Vehicles</span>
 * </NavLink>
 * ```
 */
export const AnimatedIcon = forwardRef<SVGSVGElement, AnimatedIconProps>(
  ({ icon: Icon, animation = 'pulse', className, size = 'h-4 w-4' }, ref) => {
    return (
      <Icon
        ref={ref}
        className={cn(
          size,
          'shrink-0 transition-transform duration-150 ease-out',
          animation !== 'none' && [
            animationClasses[animation],
            'motion-reduce:animate-none motion-reduce:transition-none',
          ],
          className
        )}
      />
    )
  }
)

AnimatedIcon.displayName = 'AnimatedIcon'
