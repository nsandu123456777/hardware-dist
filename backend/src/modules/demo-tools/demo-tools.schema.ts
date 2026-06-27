import { z } from 'zod'

// Demo Tools — Phase R.10.
// NSA-only endpoints for mid-demo data injection. All schemas here validate
// the HTTP body; the tenant gate is enforced by demo-tools.routes.ts so even
// well-formed requests from non-NSA tenants get a 403.

export const addApplicationsSchema = z.object({
  count: z.coerce.number().int().min(1).max(20).optional().default(5),
})
export type AddApplicationsInput = z.infer<typeof addApplicationsSchema>

// R.16: same shape as addApplicationsSchema; separate symbol so the two
// endpoints can diverge later without breaking the other.
export const addQuoteRequestsSchema = z.object({
  count: z.coerce.number().int().min(1).max(20).optional().default(3),
})
export type AddQuoteRequestsInput = z.infer<typeof addQuoteRequestsSchema>

// Reset is intentionally guarded by a typed confirm string so an accidental
// fetch from devtools (or a misclick on a destructive button without the
// frontend modal) cannot wipe demo data.
export const resetSchema = z.object({
  confirm: z.literal('RESET RECRUITMENT'),
})
export type ResetInput = z.infer<typeof resetSchema>

// The other 5 actions take no body; we keep an empty schema for consistency.
export const emptyBodySchema = z.object({}).strict().or(z.undefined())
