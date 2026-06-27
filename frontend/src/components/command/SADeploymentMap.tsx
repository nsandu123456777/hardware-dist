/**
 * SADeploymentMap — stylised South Africa silhouette with live deployment
 * markers. Pure inline SVG (no map dependency, keeps the bundle light).
 *
 * It geocodes the free-text / branch location strings the platform actually
 * collects against a lookup of known SA cities, aggregates by city, and plots
 * glowing markers sized by deployment count. Unknown locations fall back to the
 * operating HQ (Johannesburg) so nothing is silently dropped.
 */
import * as React from 'react'
import { cn } from '@/utils/cn'

/* --- Projection ----------------------------------------------------------- */
// Equirectangular projection over South Africa's bounding box. Good enough for
// a stylised national map at this size.
const LON_MIN = 15.8
const LON_MAX = 33.2
const LAT_MIN = -35.2
const LAT_MAX = -21.8
const W = 720
const H = Math.round((W * (LAT_MAX - LAT_MIN)) / (LON_MAX - LON_MIN)) // ~554

function projX(lon: number): number {
  return ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * W
}
function projY(lat: number): number {
  return ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * H
}

// Simplified clockwise outline of South Africa (lon, lat). Stylised, not survey-grade.
const SA_OUTLINE: [number, number][] = [
  [16.45, -28.58],
  [18.25, -32.0],
  [18.37, -34.35],
  [20.0, -34.83],
  [22.0, -34.05],
  [25.6, -34.0],
  [27.91, -33.03],
  [30.0, -31.0],
  [31.05, -29.87],
  [32.4, -28.5],
  [32.9, -26.85],
  [31.97, -25.96],
  [31.3, -25.75],
  [31.95, -24.0],
  [31.3, -22.4],
  [29.3, -22.18],
  [27.5, -22.9],
  [26.0, -24.65],
  [25.0, -25.7],
  [22.6, -25.98],
  [20.0, -24.78],
  [19.98, -28.4],
  [18.0, -28.6],
  [16.45, -28.58],
]

const OUTLINE_PATH =
  SA_OUTLINE.map(([lon, lat], i) => `${i === 0 ? 'M' : 'L'}${projX(lon).toFixed(1)},${projY(lat).toFixed(1)}`).join(
    ' '
  ) + ' Z'

/* --- Geocoding ------------------------------------------------------------ */
// Known SA places → coords. Keys are matched as substrings (lowercased).
const CITIES: Record<string, { name: string; lon: number; lat: number }> = {
  sandton: { name: 'Sandton', lon: 28.05, lat: -26.1 },
  midrand: { name: 'Midrand', lon: 28.13, lat: -25.99 },
  soweto: { name: 'Soweto', lon: 27.86, lat: -26.27 },
  centurion: { name: 'Centurion', lon: 28.19, lat: -25.86 },
  johannesburg: { name: 'Johannesburg', lon: 28.05, lat: -26.2 },
  joburg: { name: 'Johannesburg', lon: 28.05, lat: -26.2 },
  jhb: { name: 'Johannesburg', lon: 28.05, lat: -26.2 },
  pretoria: { name: 'Pretoria', lon: 28.19, lat: -25.75 },
  tshwane: { name: 'Pretoria', lon: 28.19, lat: -25.75 },
  rustenburg: { name: 'Rustenburg', lon: 27.24, lat: -25.67 },
  'cape town': { name: 'Cape Town', lon: 18.42, lat: -33.93 },
  capetown: { name: 'Cape Town', lon: 18.42, lat: -33.93 },
  durban: { name: 'Durban', lon: 31.02, lat: -29.86 },
  ethekwini: { name: 'Durban', lon: 31.02, lat: -29.86 },
  'gqeberha': { name: 'Gqeberha', lon: 25.6, lat: -33.96 },
  'port elizabeth': { name: 'Gqeberha', lon: 25.6, lat: -33.96 },
  'east london': { name: 'East London', lon: 27.91, lat: -33.02 },
  bloemfontein: { name: 'Bloemfontein', lon: 26.16, lat: -29.12 },
  polokwane: { name: 'Polokwane', lon: 29.45, lat: -23.9 },
  nelspruit: { name: 'Mbombela', lon: 30.98, lat: -25.47 },
  mbombela: { name: 'Mbombela', lon: 30.98, lat: -25.47 },
  kimberley: { name: 'Kimberley', lon: 24.76, lat: -28.74 },
  george: { name: 'George', lon: 22.46, lat: -33.96 },
  stellenbosch: { name: 'Stellenbosch', lon: 18.86, lat: -33.93 },
}

const HQ = { name: 'Johannesburg HQ', lon: 28.05, lat: -26.2 }

export function geocodeSA(text: string | null | undefined): { name: string; lon: number; lat: number } | null {
  if (!text) return null
  const t = text.toLowerCase()
  for (const key of Object.keys(CITIES)) {
    if (t.includes(key)) return CITIES[key]
  }
  return null
}

export interface DeploymentInput {
  /** Best available location string (job location, branch name, etc.) */
  location: string | null | undefined
  /** How many people / units at this deployment. */
  count?: number
  /** Distinct-person counting for the live map (people vs jobs per site). */
  contractorId?: string | null
  /** Distinct-job counting for the live map. */
  dealId?: string | null
}

interface Marker {
  name: string
  lon: number
  lat: number
  count: number
}

/* --- Component ------------------------------------------------------------ */
export interface SADeploymentMapProps {
  deployments: DeploymentInput[]
  className?: string
}

export function SADeploymentMap({ deployments, className }: SADeploymentMapProps) {
  const markers = React.useMemo<Marker[]>(() => {
    const byCity = new Map<string, Marker>()
    for (const d of deployments) {
      const city = geocodeSA(d.location) ?? HQ
      const existing = byCity.get(city.name)
      const add = d.count ?? 1
      if (existing) existing.count += add
      else byCity.set(city.name, { name: city.name, lon: city.lon, lat: city.lat, count: add })
    }
    return [...byCity.values()].sort((a, b) => b.count - a.count)
  }, [deployments])

  const maxCount = Math.max(1, ...markers.map((m) => m.count))
  const total = markers.reduce((s, m) => s + m.count, 0)
  const gid = React.useId()

  return (
    <div className={cn('relative h-full w-full overflow-hidden rounded-lg', className)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" preserveAspectRatio="xMidYMid meet">
        <defs>
          <radialGradient id={`glow-${gid}`} cx="50%" cy="42%" r="70%">
            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.10" />
            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`land-${gid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.16" />
            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        {/* ambient glow */}
        <rect x="0" y="0" width={W} height={H} fill={`url(#glow-${gid})`} />

        {/* faint lat/long graticule for the "ops" feel */}
        <g stroke="hsl(var(--border))" strokeWidth="0.5" opacity="0.4">
          {[18, 22, 26, 30].map((lon) => (
            <line key={`v${lon}`} x1={projX(lon)} y1={0} x2={projX(lon)} y2={H} />
          ))}
          {[-24, -28, -32].map((lat) => (
            <line key={`h${lat}`} x1={0} y1={projY(lat)} x2={W} y2={projY(lat)} />
          ))}
        </g>

        {/* country silhouette */}
        <path
          d={OUTLINE_PATH}
          fill={`url(#land-${gid})`}
          stroke="hsl(var(--primary))"
          strokeOpacity="0.55"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* deployment markers */}
        {markers.map((m) => {
          const x = projX(m.lon)
          const y = projY(m.lat)
          const r = 4 + (m.count / maxCount) * 7
          return (
            <g key={m.name}>
              <title>{`${m.name}: ${m.count} deployed`}</title>
              {/* flat halo sized by deployment count */}
              <circle cx={x} cy={y} r={r} fill="hsl(var(--primary))" opacity="0.16" />
              {/* core */}
              <circle cx={x} cy={y} r={4} fill="hsl(var(--primary))" />
              <circle cx={x} cy={y} r={1.5} fill="hsl(var(--background))" />
              <text
                x={x + r + 4}
                y={y + 3}
                className="fill-foreground"
                fontSize="11"
                fontWeight="600"
                style={{ paintOrder: 'stroke' }}
              >
                {m.name}
                <tspan className="fill-muted-foreground" dx="4">
                  {m.count}
                </tspan>
              </text>
            </g>
          )
        })}
      </svg>

      {/* corner legend */}
      <div className="pointer-events-none absolute bottom-2 left-3 flex items-center gap-2 text-[11px] text-muted-foreground">
        <span className="flex h-2 w-2 items-center justify-center rounded-full bg-primary" />
        <span className="tabular-nums">
          {total} deployed · {markers.length} {markers.length === 1 ? 'site' : 'sites'}
        </span>
      </div>
    </div>
  )
}
