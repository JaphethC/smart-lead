/**
 * Persona Engine
 * ─────────────
 * Uses Gemini AI to classify inbound real-estate emails and extract structured
 * intelligence that feeds directly into each lead's Cognitive Core.
 *
 * Two email types:
 *   • "new_lead"              – structured website / IDX form submission
 *   • "ongoing_conversation"  – natural-language reply from a known contact
 */

import { GoogleGenerativeAI } from '@google/generative-ai'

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

// ─── Gemini client ────────────────────────────────────────────────────────────

function getGemini() {
  const key = process.env.GEMINI_API_KEY
  if (!key) throw new Error('GEMINI_API_KEY is not configured')
  return new GoogleGenerativeAI(key).getGenerativeModel({
    model: 'gemini-2.5-flash',
    systemInstruction: SYSTEM_PROMPT,
  })
}

// ─── System Prompt ────────────────────────────────────────────────────────────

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

// ─── Output Schema ────────────────────────────────────────────────────────────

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
  const model = getGemini()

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

  const result = await model.generateContent(prompt)
  return parseJson(result.response.text().trim())
}

// ─── Memory Merger ────────────────────────────────────────────────────────────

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
    return [...new Set([...base, ...next])].slice(0, 20)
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
  }
}

// ─── Note Analysis ────────────────────────────────────────────────────────────

/**
 * Analyzes an agent-added note and generates relevant AI tips to merge into context memory
 */
export async function analyzeAgentNote(
  noteText: string,
  leadName?: string,
  existingMemory?: Record<string, unknown>
): Promise<{ suggested_tips: string[] }> {
  try {
    const model = getGemini()
    
    const existingContext = existingMemory
      ? `\n\nExisting lead context:\n${JSON.stringify(
          {
            facts: existingMemory.facts,
            neighborhoods: existingMemory.neighborhoods,
            specific_needs: existingMemory.specific_needs,
            memory_nuggets: existingMemory.memory_nuggets,
          },
          null,
          2
        )}`
      : ''

    const prompt = `You are a Real Estate CRM Intelligence Engine. An agent has just added a note about a lead.
Analyze this note and generate 2-3 specific, actionable tips the agent should consider for next steps.
Tips should be concrete talking points, property suggestions, or follow-up strategies.

LEAD: ${leadName || 'Unknown'}
AGENT NOTE:
${noteText}
${existingContext}

Return ONLY a valid JSON object with this exact structure (no markdown):
{
  "suggested_tips": ["tip 1", "tip 2", "tip 3"]
}`

    const result = await model.generateContent(prompt)
    const text = result.response.text().trim()
    try {
      const response = JSON.parse(text)
      return {
        suggested_tips: Array.isArray(response.suggested_tips) ? response.suggested_tips : [],
      }
    } catch {
      console.warn('[PersonaEngine] Failed to parse note analysis response')
      return { suggested_tips: [] }
    }
  } catch (err) {
    console.warn('[PersonaEngine] Failed to analyze note:', err instanceof Error ? err.message : 'unknown error')
    return { suggested_tips: [] }
  }
}
