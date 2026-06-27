/**
 * SADeploymentMapLive — real interactive map (mapcn / MapLibre, dark Carto
 * tiles, no token) centered on South Africa, with a glowing marker per
 * deployment site. Locations are geocoded from the real job/branch strings the
 * platform collects (see geocodeSA). A footer strip lists each site's
 * coordinates plus the people + jobs deployed there.
 */
import { useMemo } from 'react'
import { Map, MapMarker, MarkerContent, MarkerLabel, MapControls } from '@/components/ui/map'
import { geocodeSA, type DeploymentInput } from './SADeploymentMap'

const HQ = { name: 'Johannesburg HQ', lon: 28.05, lat: -26.2 }
// Frames the whole country at the dashboard panel size.
const SA_CENTER: [number, number] = [25, -29]
const SA_ZOOM = 4.3

interface Site {
  name: string
  lon: number
  lat: number
  people: number
  jobs: number
  _contractors: Set<string>
  _jobs: Set<string>
}

export function SADeploymentMapLive({ deployments }: { deployments: DeploymentInput[] }) {
  const sites = useMemo<Site[]>(() => {
    // globalThis.Map — the `Map` identifier is the mapcn component in this file.
    const by = new globalThis.Map<string, Site>()
    for (const d of deployments) {
      const c = geocodeSA(d.location) ?? HQ
      let s = by.get(c.name)
      if (!s) {
        s = { name: c.name, lon: c.lon, lat: c.lat, people: 0, jobs: 0, _contractors: new Set(), _jobs: new Set() }
        by.set(c.name, s)
      }
      if (d.contractorId) s._contractors.add(d.contractorId)
      else s.people += d.count ?? 1
      if (d.dealId) s._jobs.add(d.dealId)
    }
    return [...by.values()]
      .map((s) => ({ ...s, people: s._contractors.size || s.people, jobs: s._jobs.size }))
      .sort((a, b) => b.people - a.people)
  }, [deployments])

  const max = Math.max(1, ...sites.map((s) => s.people))

  return (
    <div className="relative h-full w-full">
      <Map center={SA_CENTER} zoom={SA_ZOOM} className="h-full w-full">
        <MapControls position="top-right" />
        {sites.map((s) => {
          const size = 12 + (s.people / max) * 12
          return (
            <MapMarker key={s.name} longitude={s.lon} latitude={s.lat}>
              <MarkerContent>
                <span className="relative flex items-center justify-center">
                  <span className="absolute rounded-full bg-primary/25" style={{ width: size * 2.1, height: size * 2.1 }} />
                  <span className="rounded-full bg-primary ring-2 ring-background" style={{ width: size, height: size }} />
                </span>
              </MarkerContent>
              <MarkerLabel position="top">
                <span className="whitespace-nowrap rounded-md border bg-background/85 px-1.5 py-0.5 text-[11px] font-medium tabular-nums backdrop-blur">
                  {s.name}
                  <span className="ml-1 text-muted-foreground">{s.people}</span>
                </span>
              </MarkerLabel>
            </MapMarker>
          )
        })}
      </Map>

      {/* Footer strip — coordinates + people/jobs per deployment site */}
      {sites.length > 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex gap-2 overflow-x-auto bg-gradient-to-t from-background/90 via-background/60 to-transparent p-2">
          {sites.map((s) => (
            <div
              key={s.name}
              className="pointer-events-auto shrink-0 rounded-lg border bg-background/85 px-2.5 py-1.5 text-[11px] backdrop-blur"
            >
              <div className="flex items-center gap-1.5 font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                {s.name}
              </div>
              <div className="mt-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
                {s.lat.toFixed(3)}, {s.lon.toFixed(3)}
              </div>
              <div className="mt-0.5 tabular-nums">
                <span className="font-semibold">{s.people}</span> deployed ·{' '}
                <span className="font-semibold">{s.jobs}</span> {s.jobs === 1 ? 'job' : 'jobs'}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
