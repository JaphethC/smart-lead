import { GoogleGenerativeAI } from '@google/generative-ai'

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Add it in Secrets.')
  }
  return new GoogleGenerativeAI(apiKey)
}

export interface ExtractedMemory {
  budget: string | null
  neighborhoods: string[]
  specific_needs: string[]
  facts: string[]
  suggested_tips: string[]
  sentiment_label: 'High Intent' | 'Just Browsing' | 'Frustrated' | null
  strategy_tip: string | null
}

const MODEL = 'gemini-2.5-flash'

const SYSTEM_PROMPT = `You are a high-end Real Estate Strategy Agent operating in Springfield, MO. Analyze the provided text (Email or Call Transcript) and return a JSON object to update the Lead's intelligence profile.

SPRINGFIELD, MO CONTEXT:
- Neighborhoods to detect: Rountree, Galloway Village, Phelps Grove, Grant Beach, Midtown, Brentwood, Meador Park, C-Street Corridor, Republic Road Corridor, South Campbell, East Battlefield, OTC area, MSU campus area, Sunshine/National
- School Districts: Springfield Public Schools (SPS), Willard, Republic, Nixa, Ozark, Kickapoo, Glendale, Hillcrest, Central
- Major Employers: CoxHealth, Mercy Hospital, Missouri State University (MSU), Ozarks Technical Community College (OTC), Bass Pro / Big Cedar, O'Reilly Auto Parts HQ, Great Southern Bancorp
- Regional parks: Sequiota Park, Nathanael Greene Park, Doling Park, Fantastic Caverns corridor

EXTRACTION RULES:
- Financials: Any budget range, pre-approval amount, or down payment mention
- Geography: Springfield-specific neighborhoods, zip codes (65804, 65807, etc.), or landmarks
- Features: Must-haves like fenced yard, walk-out basement, shop/barn, 3-car garage, main-floor master, finished basement
- Personal Context: Names of pets (critical for yard/park suggestions), children's ages (critical for school district), employers (critical for commute analysis)
- Sentiment: Classify as exactly one of: "High Intent", "Just Browsing", or "Frustrated"
- Strategy Tip: ONE highly specific, hyper-local action for the agent to take RIGHT NOW`

const OUTPUT_SCHEMA = `{
  "budget": "dollar range or pre-approval amount or null",
  "neighborhoods": ["Springfield MO neighborhoods/areas mentioned"],
  "specific_needs": ["must-have property features"],
  "facts": ["key facts: family size, pets with names, employer, timeline, motivation"],
  "suggested_tips": ["2-3 specific talking points for the agent based on detected needs"],
  "sentiment_label": "High Intent | Just Browsing | Frustrated",
  "strategy_tip": "ONE hyper-specific next action, e.g.: 'They have a golden retriever named Max — text the new listing at 432 E Rountree Dr with the fenced half-acre and mention it's 2 blocks from Sequiota Park'"
}`

function parseGeminiJson(raw: string): ExtractedMemory {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim()
  const parsed = JSON.parse(cleaned)
  return {
    budget: parsed.budget ?? null,
    neighborhoods: Array.isArray(parsed.neighborhoods) ? parsed.neighborhoods : [],
    specific_needs: Array.isArray(parsed.specific_needs) ? parsed.specific_needs : [],
    facts: Array.isArray(parsed.facts) ? parsed.facts : [],
    suggested_tips: Array.isArray(parsed.suggested_tips) ? parsed.suggested_tips : [],
    sentiment_label: parsed.sentiment_label ?? null,
    strategy_tip: parsed.strategy_tip ?? null,
  }
}

export async function extractMemoryFromEmail(
  emailBody: string,
  leadName: string
): Promise<ExtractedMemory> {
  const client = getClient()
  const model = client.getGenerativeModel({
    model: MODEL,
    systemInstruction: SYSTEM_PROMPT,
  })

  const prompt = `Analyze this inbound EMAIL from lead "${leadName}" and extract structured intelligence.

EMAIL CONTENT:
${emailBody}

Return ONLY a valid JSON object matching this schema (no markdown fences):
${OUTPUT_SCHEMA}

Return empty arrays for fields where nothing is found. Never return null for array fields.`

  const result = await model.generateContent(prompt)
  return parseGeminiJson(result.response.text().trim())
}

export async function extractMemoryFromTranscript(
  transcript: string,
  leadName: string,
  existingMemory: Partial<ExtractedMemory>
): Promise<ExtractedMemory> {
  const client = getClient()
  const model = client.getGenerativeModel({
    model: MODEL,
    systemInstruction: SYSTEM_PROMPT,
  })

  const prompt = `Analyze this CALL TRANSCRIPT SEGMENT with lead "${leadName}".

ALREADY KNOWN (do not repeat):
${JSON.stringify(
    {
      budget: existingMemory.budget,
      neighborhoods: existingMemory.neighborhoods,
      facts: existingMemory.facts,
      specific_needs: existingMemory.specific_needs,
    },
    null,
    2
  )}

NEW TRANSCRIPT SEGMENT:
${transcript}

Extract only NEW information not already captured. If the transcript contains no new intelligence, return empty arrays and null fields.

Return ONLY a valid JSON object matching this schema (no markdown fences):
${OUTPUT_SCHEMA}`

  const result = await model.generateContent(prompt)
  return parseGeminiJson(result.response.text().trim())
}
