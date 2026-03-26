/**
 * Persona Engine
 * ─────────────
 * Uses OpenRouter (proxying Gemini 2.5 Flash) to classify inbound real-estate emails
 * and extract structured intelligence that feeds directly into each lead's Cognitive Core.
 *
 * Two email types:
 *   • "new_lead"              – structured website / IDX form submission
 *   • "ongoing_conversation"  – natural-language reply from a known contact
 */

// ─── Types ───────────────────────────────────────────────────────────────────

export type EmailType = 'new_lead' | 'ongoing_conversation'
export type Intent = 'buying' | 'selling' | 'renting' | 'investing' | null
export type FinancingStatus = 'pre-approved' | 'seeking-financing' | 'cash' | null
export type SentimentLabel = 'High Intent' | 'Just Browsing' | 'Frustrated' | null

export interface PersonaExtraction {
  email_type: EmailType
  lead_name: string | null
  lead_phone: string | null
  property_interest: string | null
  intent: Intent
  budget: string | null
  urgency: string | null
  financing_status: FinancingStatus
  neighborhoods: string[]
  specific_needs: string[]
  facts: string[]
  suggested_tips: string[]
  sentiment_label: SentimentLabel
  strategy_tip: string | null
  memory_nuggets: string[]
}

export interface EmailContext {
  from: string
  subject: string
  body: string
  existingMemory?: Partial<PersonaExtraction>
  existingLeadName?: string
}

// ─── OpenRouter client ──────────────────────────────────────────────────────

function getApiKey() {
  const key = process.env.OPENROUTER_API_KEY
  if (!key) throw new Error('OPENROUTER_API_KEY is not configured')
  return key
}

async function callOpenRouter(systemPrompt: string, userPrompt: string): Promise<string> {
  const apiKey = getApiKey()
  
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'google/gemini-2.5-flash',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.7,
    }),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new Error(`OpenRouter API error: ${response.status} ${JSON.stringify(error)}`)
  }

  const data = await response.json()
  const content = data.choices?.[0]?.message?.content
  if (!content) {
    throw new Error('No content in OpenRouter response')
  }
  return content
}

// ─── System Prompt ────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are a Real Estate CRM Intelligence Engine specializing in the Springfield, MO market.
You analyze inbound emails sent to a real estate agent and return structured JSON profiles.

SPRINGFIELD, MO MARKET CONTEXT:
- Key neighborhoods: Rountree, Galloway Village, Phelps Grove, Grant Beach, Midtown, Brentwood,
  Meador Park, C-Street Corridor, Republic Road Corridor, South Campbell, East Battlefield,
  OTC area, MSU campus area, Sunshine/National
- School districts: Springfield Public Schools (SPS), Willard, Republic, Nixa, Ozark,
  Kickapoo, Glendale, Hillcrest, Central
- Major employers: CoxHealth, Mercy Hospital, Missouri State University (MSU),
  Ozarks Technical Community College (OTC), Bass Pro / Big Cedar, O'Reilly Auto Parts HQ, Great Southern Bancorp
- Desirable features: fenced yard, walk-out basement, shop/barn, 3-car garage,
  main-floor master, finished basement, storm shelter

CLASSIFICATION RULES:
- "new_lead": Email looks like a contact form or IDX inquiry (has Name/Phone/Email fields,
  subject says "New Lead" / "Inquiry" / "Contact Request", body is highly structured)
- "ongoing_conversation": Natural-language email from someone already in conversation with the agent

OUTPUT: Return ONLY a valid JSON object — no markdown, no explanation.`

// ─── Output Schema ────────────────────────────────────────────────────────

const OUTPUT_SCHEMA = `{
  "email_type": "new_lead | ongoing_conversation",
  "lead_name": "full name extracted from email or null",
  "lead_phone": "phone number with country code or null",
  "property_interest": "specific address or area of interest or null",
  "intent": "buying | selling | renting | investing | null",
  "budget": "price range or maximum budget or null",
  "urgency": "timeline phrase e.g. 'needs to move by August' or null",
  "financing_status": "pre-approved | seeking-financing | cash | null",
  "neighborhoods": ["Springfield MO neighborhood names mentioned"],
  "specific_needs": ["must-have property features"],
  "facts": ["key facts: family size, pets, employer, kids ages, motivations"],
  "memory_nuggets": ["personal details to build rapport: kids names, pets, employer, hobbies, life events — e.g. 'Has 2 kids: Emma and Jake', 'Dog named Biscuit', 'Works at CoxHealth'"],
  "suggested_tips": ["2-3 specific talking points for the agent"],
  "sentiment_label": "High Intent | Just Browsing | Frustrated | null",
  "strategy_tip": "ONE hyper-specific next action for the agent right now or null"
}`

// ─── Parser ───────────────────────────────────────────────────────────────────

function parseJson(raw: string): PersonaExtraction {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim()

  const p = JSON.parse(cleaned)

  return {
    email_type: p.email_type === 'new_lead' ? 'new_lead' : 'ongoing_conversation',
    lead_name: p.lead_name ?? null,
    lead_phone: p.lead_phone ?? null,
    property_interest: p.property_interest ?? null,
    intent: p.intent ?? null,
    budget: p.budget ?? null,
    urgency: p.urgency ?? null,
    financing_status: p.financing_status ?? null,
    neighborhoods: Array.isArray(p.neighborhoods) ? p.neighborhoods : [],
    specific_needs: Array.isArray(p.specific_needs) ? p.specific_needs : [],
    facts: Array.isArray(p.facts) ? p.facts : [],
    memory_nuggets: Array.isArray(p.memory_nuggets) ? p.memory_nuggets : [],
    suggested_tips: Array.isArray(p.suggested_tips) ? p.suggested_tips : [],
    sentiment_label: p.sentiment_label ?? null,
    strategy_tip: p.strategy_tip ?? null,
  }
}

// ─── Main Extraction Function ─────────────────────────────────────────────────

/**
 * Classifies an email and extracts structured real estate intelligence.
 * For ongoing conversations, pass `existingMemory` so the AI only adds new info.
 */
export async function analyzeEmail(ctx: EmailContext): Promise<PersonaExtraction> {
  const existingContext = ctx.existingMemory
    ? `\nALREADY KNOWN ABOUT THIS LEAD (do not repeat, only add NEW info):
${JSON.stringify(
  {
    budget: ctx.existingMemory.budget,
    neighborhoods: ctx.existingMemory.neighborhoods,
    specific_needs: ctx.existingMemory.specific_needs,
    facts: ctx.existingMemory.facts,
    financing_status: ctx.existingMemory.financing_status,
  },
  null,
  2
)}`
    : ''

  const prompt = `Analyze this real estate email and extract structured intelligence.

FROM: ${ctx.from}
SUBJECT: ${ctx.subject}
BODY:
${ctx.body.slice(0, 4000)}
${existingContext}

Return ONLY a valid JSON object matching this exact schema:
${OUTPUT_SCHEMA}`

  const result = await callOpenRouter(SYSTEM_PROMPT, prompt)
  return parseJson(result.trim())
}

// ─── Memory Merger ────────────────────────────────────────────────────────

/**
 * Merges a new PersonaExtraction into an existing context_memory JSONB object.
 * Existing values are preserved; new info is appended or overwritten only when richer.
 */
export function mergeIntoMemory(
  existing: Record<string, unknown>,
  extracted: PersonaExtraction
): Record<string, unknown> {
  function mergeArr(a: unknown, b: unknown): string[] {
    const base = Array.isArray(a) ? (a as string[]) : []
    const next = Array.isArray(b) ? (b as string[]) : []
    const combined = Array.from(new Set([...base, ...next]))
    return combined.slice(0, 20)
  }

  return {
    facts: mergeArr(existing.facts, extracted.facts),
    budget: extracted.budget || existing.budget || null,
    neighborhoods: mergeArr(existing.neighborhoods, extracted.neighborhoods),
    specific_needs: mergeArr(existing.specific_needs, extracted.specific_needs),
    memory_nuggets: mergeArr(existing.memory_nuggets, extracted.memory_nuggets),
    suggested_tips: extracted.suggested_tips.length
      ? extracted.suggested_tips
      : (existing.suggested_tips || []),
    transcript_highlights: existing.transcript_highlights || [],
    sentiment_label: extracted.sentiment_label || existing.sentiment_label || null,
    strategy_tip: extracted.strategy_tip || existing.strategy_tip || null,
    // Real-estate-specific extras stored for UI consumption
    property_interest: extracted.property_interest || existing.property_interest || null,
    intent: extracted.intent || existing.intent || null,
    urgency: extracted.urgency || existing.urgency || null,
    financing_status: extracted.financing_status || existing.financing_status || null,
    // Preserve local intelligence enrichment data (set by localIntelEngine, not persona engine)
    stale_facts: existing.stale_facts || [],
    local_intel: existing.local_intel || [],
    intel_enriched_at: existing.intel_enriched_at || null,
  }
}

// ─── Note Analysis ────────────────────────────────────────────────────────

const NOTE_SCHEMA = `{
  "property_interest": "specific address or area mentioned in the note, or null",
  "intent": "buying | selling | renting | investing | null",
  "budget": "price range or budget mentioned in note, or null",
  "urgency": "timeline or urgency phrase mentioned, or null",
  "financing_status": "pre-approved | seeking-financing | cash | null",
  "neighborhoods": ["any Springfield MO neighborhood names mentioned"],
  "specific_needs": ["property features or must-haves mentioned"],
  "facts": ["key facts learned: family size, pets, employer, motivations, concerns"],
  "memory_nuggets": ["personal details for rapport: kids names, pets, hobbies, life events"],
  "suggested_tips": ["2-3 specific, actionable next steps based on this note"],
  "strategy_tip": "ONE hyper-specific immediate next action the agent should take, or null"
}`

/**
 * Analyzes an agent-added note and extracts full lead intelligence to merge into context memory.
 * Returns a full PersonaExtraction-compatible object so mergeIntoMemory can be used directly.
 */
export async function analyzeAgentNote(
  noteText: string,
  leadName?: string,
  existingMemory?: Record<string, unknown>
): Promise<Partial<PersonaExtraction>> {
  const empty: Partial<PersonaExtraction> = {
    suggested_tips: [],
    facts: [],
    neighborhoods: [],
    specific_needs: [],
    memory_nuggets: [],
    strategy_tip: null,
    property_interest: null,
    intent: null,
    budget: null,
    urgency: null,
    financing_status: null,
  }

  try {
    const existingContext = existingMemory
      ? `\n\nALREADY KNOWN (do not repeat, only extract NEW info from the note):\n${JSON.stringify(
          {
            budget: existingMemory.budget,
            intent: existingMemory.intent,
            urgency: existingMemory.urgency,
            property_interest: existingMemory.property_interest,
            neighborhoods: existingMemory.neighborhoods,
            facts: existingMemory.facts,
            specific_needs: existingMemory.specific_needs,
            memory_nuggets: existingMemory.memory_nuggets,
          },
          null,
          2
        )}`
      : ''

    const prompt = `You are a Real Estate CRM Intelligence Engine for the Springfield, MO market.
An agent has added a handwritten note about a lead. Extract ALL intelligence from this note.

LEAD NAME: ${leadName || 'Unknown'}
AGENT NOTE:
${noteText}
${existingContext}

Return ONLY a valid JSON object matching this exact schema (no markdown, no explanation):
${NOTE_SCHEMA}`

    const result = await callOpenRouter(SYSTEM_PROMPT, prompt)
    const text = result.trim()
    const cleaned = text
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim()

    const p = JSON.parse(cleaned)
    return {
      property_interest: p.property_interest ?? null,
      intent: p.intent ?? null,
      budget: p.budget ?? null,
      urgency: p.urgency ?? null,
      financing_status: p.financing_status ?? null,
      neighborhoods: Array.isArray(p.neighborhoods) ? p.neighborhoods : [],
      specific_needs: Array.isArray(p.specific_needs) ? p.specific_needs : [],
      facts: Array.isArray(p.facts) ? p.facts : [],
      memory_nuggets: Array.isArray(p.memory_nuggets) ? p.memory_nuggets : [],
      suggested_tips: Array.isArray(p.suggested_tips) ? p.suggested_tips : [],
      strategy_tip: p.strategy_tip ?? null,
    }
  } catch (err) {
    console.warn('[PersonaEngine] Failed to analyze note:', err instanceof Error ? err.message : 'unknown error')
    return empty
  }
}

// ─── Call Transcript Analysis ─────────────────────────────────────────────────

const CALL_SYSTEM_PROMPT = `You are a Real Estate CRM Intelligence Engine specializing in the Springfield, MO market.
You analyze call transcripts between a Real Estate Agent and a Lead to extract actionable intelligence.

CRITICAL: Detect both EXPLICIT statements AND IMPLICIT signals:
- Price Sensitivity: Hesitation after price is mentioned, "let me think about it", long pauses, qualifiers like "that might be a stretch"
- Urgency Signals: Lease endings, job changes, life events, family changes, school enrollment deadlines
- Motivation Cues: Why they're moving, emotional triggers, lifestyle drivers
- Objections: Concerns raised (location, price, size, commute, school district)
- Enthusiasm: What excited them — specific features, neighborhoods, price points they reacted positively to

The transcript may have explicit speaker labels (Agent: / Lead:) or be flat unlabeled text.
If unlabeled, use context to infer who is speaking.

OUTPUT: Return ONLY valid JSON — no markdown, no explanation.`

const CALL_SCHEMA = `{
  "intent": "buying | selling | renting | investing | null",
  "budget": "price range or maximum price discussed or null",
  "urgency": "timeline phrase or urgency signal detected or null",
  "financing_status": "pre-approved | seeking-financing | cash | null",
  "neighborhoods": ["Springfield MO neighborhoods mentioned or discussed"],
  "specific_needs": ["must-have property features mentioned on the call"],
  "facts": ["key facts: family size, pets, employer, life events, move motivation"],
  "memory_nuggets": ["personal details for rapport: names, hobbies, job, life stage"],
  "suggested_tips": ["2-3 specific follow-up actions based on what was discussed"],
  "sentiment_label": "High Intent | Just Browsing | Frustrated | null",
  "strategy_tip": "ONE hyper-specific immediate next action the agent should take now",
  "implicit_signals": ["detected implicit cues: e.g. 'Price Sensitivity: hesitated when $450k was mentioned', 'Urgency: lease ends in 60 days', 'Excitement: lit up discussing Rountree area']"
}`

export interface CallTranscriptExtraction extends Partial<PersonaExtraction> {
  implicit_signals: string[]
}

/**
 * Analyzes a call transcript (with or without speaker diarization) and extracts
 * full lead intelligence including implicit behavioral signals.
 */
export async function analyzeCallTranscript(
  transcript: string,
  leadName: string,
  existingMemory?: Record<string, unknown>
): Promise<CallTranscriptExtraction> {
  const empty: CallTranscriptExtraction = {
    facts: [],
    neighborhoods: [],
    specific_needs: [],
    memory_nuggets: [],
    suggested_tips: [],
    strategy_tip: null,
    intent: null,
    budget: null,
    urgency: null,
    financing_status: null,
    sentiment_label: null,
    implicit_signals: [],
  }

  try {
    const existingContext = existingMemory
      ? `\n\nALREADY KNOWN ABOUT THIS LEAD (do not repeat, only extract NEW info from the call):\n${JSON.stringify(
          {
            budget: existingMemory.budget,
            intent: existingMemory.intent,
            urgency: existingMemory.urgency,
            neighborhoods: existingMemory.neighborhoods,
            facts: existingMemory.facts,
            specific_needs: existingMemory.specific_needs,
          },
          null,
          2
        )}`
      : ''

    const prompt = `Analyze this call transcript between a Real Estate Agent and the Lead named "${leadName}".

Extract ALL intelligence — pay special attention to IMPLICIT signals like price sensitivity, hesitation, urgency, and enthusiasm.

TRANSCRIPT:
${transcript.slice(0, 6000)}
${existingContext}

Return ONLY a valid JSON object matching this schema (no markdown, no explanation):
${CALL_SCHEMA}`

    const result = await callOpenRouter(CALL_SYSTEM_PROMPT, prompt)
    const cleaned = result
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim()

    const p = JSON.parse(cleaned)
    return {
      intent: p.intent ?? null,
      budget: p.budget ?? null,
      urgency: p.urgency ?? null,
      financing_status: p.financing_status ?? null,
      neighborhoods: Array.isArray(p.neighborhoods) ? p.neighborhoods : [],
      specific_needs: Array.isArray(p.specific_needs) ? p.specific_needs : [],
      facts: Array.isArray(p.facts) ? p.facts : [],
      memory_nuggets: Array.isArray(p.memory_nuggets) ? p.memory_nuggets : [],
      suggested_tips: Array.isArray(p.suggested_tips) ? p.suggested_tips : [],
      sentiment_label: p.sentiment_label ?? null,
      strategy_tip: p.strategy_tip ?? null,
      implicit_signals: Array.isArray(p.implicit_signals) ? p.implicit_signals : [],
    }
  } catch (err) {
    console.warn(
      '[PersonaEngine] Failed to analyze call transcript:',
      err instanceof Error ? err.message : 'unknown error'
    )
    return empty
  }
}
