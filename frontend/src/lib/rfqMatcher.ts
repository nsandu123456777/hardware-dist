/**
 * Deterministic RFQ → catalog matcher (Hardware Distribution demo).
 *
 * Reads a free-text RFQ email, extracts requirement lines (quantity + spec),
 * and matches each to a catalog SKU by token overlap plus a compatibility
 * boost when a host platform named anywhere in the email matches the SKU's
 * compatibleModels. No LLM — purely the product "spreadsheet".
 */

export interface CatalogPart {
  id: string
  partNumber: string
  partName: string
  partType: string
  brand: string
  compatibleModels: string[]
  retailPrice: number
  tradePrice: number | null
  quantityOnHand: number
  leadTimeDays: number | null
}

export interface MatchedLine {
  requirement: string // raw requirement text
  quantity: number
  part: CatalogPart
  unitPrice: number
  lineTotal: number
  availability: string // "In stock" | "12 in stock · 7-day lead" | "7-day lead"
  inStock: boolean
}

export interface RfqMatchResult {
  lines: MatchedLine[]
  unmatched: { quantity: number; requirement: string }[]
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'our', 'your', 'need', 'please', 'also', 'plus', 'coded', 'compatible',
  'a', 'an', 'of', 'to', 'in', 'on', 'we', 'us', 'per', 'pcs', 'units', 'unit', 'each', 'new', 'single',
  'mode', 'leads', 'lead', 'switches', 'switch', 'points', 'point', 'access', 'cables', 'cable', 'optics',
  'optic', 'bakkies', 'spine', 'rollout', 'refresh', 'metro', 'pop', 'build', 'order', 'stock', 'monthly',
])

/**
 * Lowercased tokens. Emits both the whole hyphenated compound (e.g. "lc-lc",
 * "s5130s-28s") AND its alphanumeric sub-tokens ("lc", "s5130s", "28s"), so a
 * spec like "LC-LC" disambiguates from "LC-SC" while still matching broadly.
 */
function tokenize(text: string): string[] {
  const out = new Set<string>()
  for (const word of text.toLowerCase().split(/\s+/)) {
    const compound = word.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '') // trim edge punctuation, keep internal - / +
    if (compound.length >= 2) out.add(compound)
    for (const sub of word.split(/[^a-z0-9]+/)) {
      if (sub.length >= 2) out.add(sub)
    }
  }
  return [...out]
}

/** Tokens that carry signal — drop pure stopwords. Numbers/units kept (10g, 3m, 100g). */
function signalTokens(text: string): string[] {
  return tokenize(text).filter((t) => !STOPWORDS.has(t))
}

/**
 * Pull requirement segments out of an RFQ body. Handles both bulleted lists
 * ("- 50x 10G SFP+ SR") and inline prose ("8x 100G QSFP28 LR4 ... Also 6x ...").
 */
export function parseRequirements(body: string): { quantity: number; requirement: string }[] {
  // Normalise joiners so each "<n>x <item>" becomes its own segment.
  const normalised = body
    .replace(/\r/g, '')
    .replace(/\b(also|plus)\b/gi, '\n')
    .replace(/\band\s+(?=\d+\s*[x×])/gi, '\n') // "... and 50x ..." -> split
    .replace(/[•·]/g, '\n')

  const out: { quantity: number; requirement: string }[] = []
  const re = /(\d{1,5})\s*[x×]\s+([^\n,;]+)/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(normalised)) !== null) {
    const quantity = parseInt(m[1], 10)
    // Trim trailing noise after "for"/"to our" (e.g. "... for a metro POP refresh").
    let requirement = m[2].trim().replace(/\s+(for|to our|to your)\s+.*$/i, '').trim()
    requirement = requirement.replace(/[.\s]+$/, '')
    if (quantity > 0 && requirement.length >= 2) {
      out.push({ quantity, requirement })
    }
  }
  return out
}

/** Host platforms (compatibleModels values) named anywhere in the RFQ body. */
function hostHints(body: string, parts: CatalogPart[]): Set<string> {
  const bodyLower = body.toLowerCase()
  const hints = new Set<string>()
  for (const p of parts) {
    for (const model of p.compatibleModels) {
      const ml = model.toLowerCase()
      if (ml === 'universal' || ml === 'generic') continue
      if (bodyLower.includes(ml)) hints.add(ml)
    }
  }
  return hints
}

function scorePart(reqTokens: string[], part: CatalogPart, hints: Set<string>): number {
  const haystack = new Set(
    tokenize(`${part.partName} ${part.partType} ${part.partNumber} ${part.brand} ${part.compatibleModels.join(' ')}`)
  )
  let score = 0
  for (const t of reqTokens) {
    if (haystack.has(t)) score += 1
  }
  // Compatibility boost: SKU coded for a host platform the customer named.
  for (const model of part.compatibleModels) {
    const ml = model.toLowerCase()
    if (hints.has(ml)) score += 3
  }
  return score
}

function availabilityLabel(part: CatalogPart, quantity: number): { label: string; inStock: boolean } {
  const lead = part.leadTimeDays ?? 0
  if (part.quantityOnHand >= quantity) return { label: 'In stock', inStock: true }
  if (part.quantityOnHand > 0) {
    return { label: `${part.quantityOnHand} in stock · ${lead}-day lead for rest`, inStock: false }
  }
  return { label: lead > 0 ? `${lead}-day lead time` : 'On order', inStock: false }
}

export function matchRfqToCatalog(body: string, parts: CatalogPart[]): RfqMatchResult {
  const requirements = parseRequirements(body)
  const hints = hostHints(body, parts)
  const lines: MatchedLine[] = []
  const unmatched: { quantity: number; requirement: string }[] = []

  for (const req of requirements) {
    const reqTokens = signalTokens(req.requirement)
    let best: CatalogPart | null = null
    let bestScore = 0
    for (const part of parts) {
      const s = scorePart(reqTokens, part, hints)
      if (s > bestScore) {
        bestScore = s
        best = part
      }
    }
    // Require at least two overlapping signal tokens to accept a match.
    if (best && bestScore >= 2) {
      const unitPrice = best.tradePrice ?? best.retailPrice
      const { label, inStock } = availabilityLabel(best, req.quantity)
      lines.push({
        requirement: req.requirement,
        quantity: req.quantity,
        part: best,
        unitPrice,
        lineTotal: unitPrice * req.quantity,
        availability: label,
        inStock,
      })
    } else {
      unmatched.push(req)
    }
  }

  return { lines, unmatched }
}
