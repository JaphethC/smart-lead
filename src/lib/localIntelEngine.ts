/**
 * Local Intelligence Engine
 * ─────────────────────────
 * Uses Gemini (via OpenRouter) to:
 *  1. Detect time-sensitive / potentially stale facts in a lead's memory
 *  2. Generate hyper-local Springfield, MO intelligence based on the lead's
 *     detected interests (pets, children, commute, outdoor activities, etc.)
 *
 * Results are stored in context_memory.local_intel and context_memory.stale_facts
 * and surfaced in the UI with visual warnings.
 */

const MODEL = 'google/gemini-2.5-flash'

export interface StaleFact {
  fact: string
  reason: string
  confidence: 'likely-stale' | 'possibly-stale'
}

export interface LocalIntelEntry {
  category: 'dog_parks' | 'schools' | 'commute' | 'neighborhoods' | 'outdoor' | 'lifestyle' | 'market'
  title: string
  icon: string
  items: string[]
  source: string
}

export interface LocalIntelResult {
  stale_facts: StaleFact[]
  local_intel: LocalIntelEntry[]
  enriched_at: string
}

function getApiKey() {
  const key = process.env.OPENROUTER_API_KEY
  if (!key) throw new Error('OPENROUTER_API_KEY not configured')
  return key
}

async function callGemini(system: string, user: string): Promise<string> {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getApiKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature: 0.4,
    }),
  })
  if (!response.ok) throw new Error(`OpenRouter error: ${response.status}`)
  const data = await response.json()
  return data.choices?.[0]?.message?.content ?? ''
}

const SPRINGFIELD_SYSTEM = `You are a hyperlocal Real Estate Intelligence Engine for Springfield, Missouri.
Your job: analyze a lead's profile and generate VERIFIED, ACCURATE, HYPER-LOCAL intelligence.

SPRINGFIELD, MO VERIFIED LOCAL DATA:

DOG PARKS & PET-FRIENDLY AREAS:
- Sequiota Dog Park (off-leash, Galloway Village area, 65804) — large enclosed area, stream access, one of the best in SGF
- Doling Family Center & Dog Park (N Grant Ave, 65803) — off-leash, family park setting
- Cooper Park Dog Park (W Chestnut Expy, 65802) — fenced off-leash area
- Rutledge-Wilson Farm Community Park (3825 W Farm Rd 146) — spacious dog-friendly area, great for large breeds
- Fellows Lake area — leash-required trails, excellent for hiking with dogs
- Ozark Greenways Trail System — 75+ miles, leash-required, dog-friendly throughout

SCHOOL DISTRICTS & ZONES:
- Springfield Public Schools (SPS): Covers most of the city core
  • Rountree Elementary — highly rated, Spanish immersion option (Phelps Grove/Rountree area)
  • Delaware Elem / Weaver Elem — Galloway Village/Southeast area, good ratings
  • Boyd Middle School (Galloway zone), Pipkin Middle (SW side)
  • Kickapoo HS — Southeast, consistently strong academics and arts
  • Glendale HS — South-central area, strong athletics
  • Central HS — Core/historic neighborhoods
- Willard R-II: Suburb NW of city, small-town feel, highly rated, 15 min from Midtown
- Republic R-III: SW suburb, strong district, very popular with families, 20 min from downtown
- Nixa R-II: SE suburb, excellent schools, 20-25 min from core SGF, popular with CoxHealth employees
- Ozark R-VI: South on US-65, excellent, 25 min from downtown

MAJOR EMPLOYERS & COMMUTE TIMES:
- CoxHealth (S National Ave, 65807): 5 min from Rountree/Phelps Grove, 8 min from Battlefield corridor, 18 min from Nixa
- Mercy Hospital (N Kansas Expy, 65802): 10 min from Grant Beach/Midtown, 20 min from Galloway, 25 min from South SGF
- Missouri State University (MSU, Grand St, 65897): Walkable from Phelps Grove, 5 min Rountree, 10 min Midtown
- OTC (N Benton Ave & other locations): 10 min from most core neighborhoods
- O'Reilly Auto Parts HQ (233 S Patterson, 65802): 5 min from Midtown, 10 min from Galloway
- Bass Pro Shops HQ (2500 E Kearney, 65803): 10 min from Grant Beach, 15 min from core
- Great Southern Bancorp (1451 E Battlefield, 65804): 5 min from SE Battlefield corridor

PARKS & OUTDOOR:
- Sequiota Park: Best walking trail in Galloway, limestone cave, stream, pavilion — 65804
- Nathanael Greene/Close Memorial Park: 113-acre botanical garden, Rountree area — 65804
- Phelps Grove Park: 40-acre urban park near MSU, families, disc golf — 65806
- Fellows Lake: Fishing, hiking, kayaking, dog trails — North side 65803
- Wilson's Creek National Battlefield: History + 5-mile trail system, SW of city
- Lake Springfield: Boating, fishing, SW side
- Ozark Greenways: Best connected trail network — ties to Galloway, downtown, MSU corridor

NEIGHBORHOODS:
- Rountree / Phelps Grove: Historic bungalows, walkable, $180-350K, MSU proximity, coffee culture, Nathanael Greene access
- Galloway Village: Trendy, walkable shops/restaurants, $250-450K, excellent resale, Sequiota Park access
- Grant Beach: Historic, arts district, affordable revival, $130-220K, urban feel
- Midtown / C-Street Corridor: Eclectic, diverse, $150-280K, arts/food scene, urban living
- South Battlefield Corridor: New builds, $300-550K, family-focused, top suburban feel, CoxHealth access
- Brentwood / Southeast: Established, quiet, good lots, $200-380K, Kickapoo HS zone
- Republic / Nixa / Willard / Ozark: Suburb life, newer builds, $220-480K, highly-rated schools, 15-25 min drive`

function buildUserPrompt(
  leadName: string,
  facts: string[],
  needs: string[],
  nuggets: string[],
  neighborhoods: string[],
  propertyInterest: string | null,
  urgency: string | null,
  today: string
): string {
  return `TODAY'S DATE: ${today}
LEAD: ${leadName}

KNOWN FACTS:
${facts.length ? facts.map(f => `• ${f}`).join('\n') : '(none)'}

SPECIFIC NEEDS / MUST-HAVES:
${needs.length ? needs.map(n => `• ${n}`).join('\n') : '(none)'}

PERSONAL DETAILS (memory nuggets):
${nuggets.length ? nuggets.map(n => `• ${n}`).join('\n') : '(none)'}

TARGET NEIGHBORHOODS: ${neighborhoods.length ? neighborhoods.join(', ') : 'Not specified'}
PROPERTY INTEREST: ${propertyInterest || 'Not specified'}
URGENCY / TIMELINE: ${urgency || 'Not specified'}

━━━ TASK 1: STALE FACT DETECTION ━━━
Review KNOWN FACTS for any time-sensitive claims. Flag facts that:
- Reference auction deadlines, bidding windows, "X days left", "closes on [date]"
- State a property is "available", "on the market", or reference specific future dates that have now passed
- Contain countdown language like "only N hours", "deadline is", "expires"
Compare against TODAY'S DATE when evaluating. Be accurate — only flag genuinely temporal claims.

━━━ TASK 2: HYPER-LOCAL INTELLIGENCE ━━━
Based on this lead's interests, generate Springfield-specific intelligence.
ONLY generate categories that are clearly relevant to THIS lead's detected signals:
  • Pets / dog / cat mentioned → "dog_parks" category
  • Kids / children / school / school district mentioned → "schools" category
  • Employer / commute / work / drive time mentioned → "commute" category
  • Specific Springfield neighborhoods mentioned → "neighborhoods" category
  • Outdoor / hiking / trail / nature / active mentioned → "outdoor" category
  • General lifestyle fit for Springfield → "lifestyle" (only if strong signals)

Skip categories with no relevant signal from the lead.
Items must be SPECIFIC and ACTIONABLE — include distances, addresses, real names.

Return ONLY valid JSON (absolutely no markdown fences):
{
  "stale_facts": [
    { "fact": "exact text of the potentially stale fact from the facts list", "reason": "specific reason it may be outdated", "confidence": "likely-stale | possibly-stale" }
  ],
  "local_intel": [
    {
      "category": "dog_parks | schools | commute | neighborhoods | outdoor | lifestyle",
      "title": "concise section title (e.g. 'Dog Parks Near Target Area')",
      "icon": "pets | school | directions_car | location_city | park | favorite",
      "items": ["specific, actionable item with address or distance when possible"],
      "source": "Springfield, MO verified data"
    }
  ]
}`
}

export interface EnrichmentInput {
  facts?: string[]
  specific_needs?: string[]
  memory_nuggets?: string[]
  neighborhoods?: string[]
  property_interest?: string | null
  urgency?: string | null
}

export async function enrichLead(
  leadName: string,
  memory: EnrichmentInput
): Promise<LocalIntelResult> {
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  const raw = await callGemini(
    SPRINGFIELD_SYSTEM,
    buildUserPrompt(
      leadName,
      memory.facts || [],
      memory.specific_needs || [],
      memory.memory_nuggets || [],
      memory.neighborhoods || [],
      memory.property_interest ?? null,
      memory.urgency ?? null,
      today
    )
  )

  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim()

  try {
    const parsed = JSON.parse(cleaned)
    return {
      stale_facts: Array.isArray(parsed.stale_facts) ? parsed.stale_facts : [],
      local_intel: Array.isArray(parsed.local_intel) ? parsed.local_intel : [],
      enriched_at: new Date().toISOString(),
    }
  } catch {
    console.error('[LocalIntel] Failed to parse Gemini response:', cleaned.slice(0, 200))
    return { stale_facts: [], local_intel: [], enriched_at: new Date().toISOString() }
  }
}

/**
 * Checks if enrichment is due (older than `ageHours` hours).
 * Returns true if should re-run.
 */
export function needsEnrichment(enrichedAt: string | undefined, ageHours = 12): boolean {
  if (!enrichedAt) return true
  const ms = Date.now() - new Date(enrichedAt).getTime()
  return ms > ageHours * 60 * 60 * 1000
}
