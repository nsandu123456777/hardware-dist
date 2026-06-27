import type { ComponentType } from 'react'

interface PayfastLogoProps {
  className?: string
}

/**
 * PayFast logo component
 * Official PayFast brand colors: #00457C (blue)
 */
export const PayfastLogo: ComponentType<PayfastLogoProps> = ({ className = 'h-5 w-5' }) => {
  return (
    <svg viewBox="0 0 200 200" fill="currentColor" className={className} xmlns="http://www.w3.org/2000/svg">
      {/* Simplified PayFast logo representation */}
      <g>
        {/* "P" lettermark with fast lines */}
        <path
          d="M40 60 L40 140 M40 60 L80 60 Q100 60 100 80 Q100 100 80 100 L40 100"
          stroke="currentColor"
          strokeWidth="12"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Speed lines representing "fast" */}
        <line x1="120" y1="70" x2="170" y2="70" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
        <line x1="120" y1="95" x2="180" y2="95" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
        <line x1="120" y1="120" x2="175" y2="120" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
      </g>
    </svg>
  )
}
