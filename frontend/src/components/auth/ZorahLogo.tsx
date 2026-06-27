import { useState } from 'react'
// NSA fork: brand mark replaces the upstream Zorah "Z" image. Component name
// preserved so the existing AuthLayout import still works without churn.
import nsaLogo from '@/assets/nsa-logo.png'

interface ZorahLogoProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const sizeMap = {
  sm: { container: 'w-14 h-14', logo: 'w-11 h-11' },
  md: { container: 'w-20 h-20', logo: 'w-16 h-16' },
  lg: { container: 'w-24 h-24', logo: 'w-20 h-20' },
}

export function ZorahLogo({ size = 'md', className = '' }: ZorahLogoProps) {
  const sizes = sizeMap[size]
  const [isHovered, setIsHovered] = useState(false)

  return (
    <div
      className={`
        relative inline-flex items-center justify-center
        ${sizes.container}
        ${className}
        transition-all duration-300 ease-out
        cursor-pointer
      `}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Main key surface - clean and flat */}
      <div
        className="relative w-full h-full rounded-[20px] flex items-center justify-center"
        style={{
          background: 'linear-gradient(135deg, #ffffff 0%, #f4f4f6 100%)',
          boxShadow: isHovered
            ? `
              0 4px 12px rgba(74, 222, 128, 0.15),
              0 1px 3px rgba(0, 0, 0, 0.05),
              0 0 20px rgba(74, 222, 128, 0.25)
            `
            : `
              0 4px 12px rgba(0, 0, 0, 0.08),
              0 1px 3px rgba(0, 0, 0, 0.05)
            `,
          transition: 'box-shadow 0.3s ease-out',
        }}
      >
        {/* SVG filter for debossed/inset shadow effect */}
        <svg width="0" height="0" aria-hidden="true" className="absolute">
          <defs>
            <filter id="deboss" x="-50%" y="-50%" width="200%" height="200%">
              {/* First, colorize the source to the groove color (gray) */}
              <feColorMatrix
                in="SourceAlpha"
                type="matrix"
                values="0 0 0 0 0.72
                      0 0 0 0 0.72
                      0 0 0 0 0.72
                      0 0 0 1 0"
                result="coloredSource"
              />

              {/* Dark shadow - top left (inside the groove) */}
              <feOffset in="SourceAlpha" dx="-1.5" dy="-1.5" result="shadowOffset" />
              <feGaussianBlur in="shadowOffset" stdDeviation="1" result="shadowBlur" />
              <feColorMatrix
                in="shadowBlur"
                type="matrix"
                values="0 0 0 0 0.55
                      0 0 0 0 0.55
                      0 0 0 0 0.58
                      0 0 0 0.5 0"
                result="darkShadow"
              />

              {/* Light highlight - bottom right (edge catching light) */}
              <feOffset in="SourceAlpha" dx="1.5" dy="1.5" result="highlightOffset" />
              <feGaussianBlur in="highlightOffset" stdDeviation="1" result="highlightBlur" />
              <feColorMatrix
                in="highlightBlur"
                type="matrix"
                values="0 0 0 0 1
                      0 0 0 0 1
                      0 0 0 0 1
                      0 0 0 0.8 0"
                result="lightHighlight"
              />

              {/* Stack: highlight (bottom) -> colored logo -> shadow (top) */}
              <feMerge>
                <feMergeNode in="lightHighlight" />
                <feMergeNode in="coloredSource" />
                <feMergeNode in="darkShadow" />
              </feMerge>
            </filter>

            {/* Glowing version of the filter for hover state - simplified */}
            <filter id="deboss-glow" x="-50%" y="-50%" width="200%" height="200%">
              {/* Colorize to bright white with slight green tint */}
              <feColorMatrix
                in="SourceAlpha"
                type="matrix"
                values="0 0 0 0 0.92
                      0 0 0 0 0.98
                      0 0 0 0 0.94
                      0 0 0 1 0"
                result="coloredSource"
              />

              {/* Outer glow - green tinted */}
              <feGaussianBlur in="SourceAlpha" stdDeviation="3" result="glow" />
              <feColorMatrix
                in="glow"
                type="matrix"
                values="0 0 0 0 0.29
                      0 0 0 0 0.87
                      0 0 0 0 0.5
                      0 0 0 0.5 0"
                result="greenGlow"
              />

              {/* Stack: glow behind, then sharp logo on top */}
              <feMerge>
                <feMergeNode in="greenGlow" />
                <feMergeNode in="coloredSource" />
              </feMerge>
            </filter>
          </defs>
        </svg>

        {/* Logo with deboss filter, glows on hover. NSA fork: deboss filter
            colourises by alpha, which would flatten the brand colours of the
            globe image. Render plain (no filter) so the blue + red palette
            survives, plus a subtle drop-shadow on hover for the same lift. */}
        <img
          src={nsaLogo}
          alt="NSA"
          className={`${sizes.logo} object-contain transition-all duration-300`}
          style={{
            filter: isHovered
              ? 'drop-shadow(0 2px 8px rgba(74, 222, 128, 0.35))'
              : 'drop-shadow(0 1px 3px rgba(0, 0, 0, 0.15))',
          }}
        />
      </div>
    </div>
  )
}
