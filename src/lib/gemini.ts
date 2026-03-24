import { GoogleGenerativeAI } from '@google/generative-ai'

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured.')
  }
  return new GoogleGenerativeAI(apiKey)
}

export interface ExtractedMemory {
  budget: string | null
  neighborhoods: string[]
  specific_needs: string[]
  facts: string[]
  suggested_tips: string[]
}

const MODEL = 'gemini-2.0-flash'

export async function extractMemoryFromEmail(
  emailBody: string,
  leadName: string
): Promise<ExtractedMemory> {
  const client = getClient()
  const model = client.getGenerativeModel({ model: MODEL })

  const prompt = `You are an AI assistant for a luxury real estate agent. Analyze this email from a lead named "${leadName}" and extract structured intelligence.

EMAIL:
${emailBody}

Extract the following information as JSON (return ONLY valid JSON, no markdown):
{
  "budget": "extracted budget range or null",
  "neighborhoods": ["array of mentioned neighborhoods/areas"],
  "specific_needs": ["specific requirements like 'fenced yard for dog', 'home office', 'pool', 'school district'"],
  "facts": ["key facts about the lead: family size, moving timeline, occupation, lifestyle"],
  "suggested_tips": ["actionable tips for the agent based on extracted needs, e.g., 'Mention nearby dog parks (Sequiota/Galloway)' if they have a dog"]
}

Rules:
- suggested_tips should be VERY specific and actionable for a real estate agent
- If they mention pets, suggest nearby parks/pet-friendly features
- If they mention schools, note the school district quality
- If they mention commute, note proximity to transit
- Return empty arrays if nothing is found, never null for arrays`

  const result = await model.generateContent(prompt)
  const text = result.response.text().trim()

  const jsonText = text.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim()
  return JSON.parse(jsonText) as ExtractedMemory
}

export async function extractMemoryFromTranscript(
  transcript: string,
  leadName: string,
  existingMemory: ExtractedMemory
): Promise<ExtractedMemory> {
  const client = getClient()
  const model = client.getGenerativeModel({ model: MODEL })

  const prompt = `You are an AI assistant for a luxury real estate agent. Analyze this call transcript snippet with lead "${leadName}" and extract NEW intelligence not already captured.

EXISTING KNOWN FACTS:
${JSON.stringify(existingMemory, null, 2)}

NEW TRANSCRIPT SNIPPET:
${transcript}

Extract NEW information only. Return as JSON (ONLY valid JSON, no markdown):
{
  "budget": "updated budget or null if unchanged",
  "neighborhoods": ["NEW neighborhoods mentioned"],
  "specific_needs": ["NEW specific needs or preferences detected"],
  "facts": ["NEW facts about the lead"],
  "suggested_tips": ["NEW actionable tips for agent based on what was just said"]
}

Examples of good suggested_tips:
- "They mentioned a dog — highlight fenced yards and nearby Sequiota/Galloway dog parks"
- "Closing deadline is September 15th — prioritize motivated sellers"
- "Partner needs natural light — emphasize south-facing windows"
- "Security is top priority — highlight smart home systems and gated communities"

Return empty arrays for unchanged fields. suggested_tips should always reflect the latest conversation.`

  const result = await model.generateContent(prompt)
  const text = result.response.text().trim()
  const jsonText = text.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim()
  return JSON.parse(jsonText) as ExtractedMemory
}

export async function generateSuggestedAction(
  leadName: string,
  memory: ExtractedMemory
): Promise<string> {
  const client = getClient()
  const model = client.getGenerativeModel({ model: MODEL })

  const prompt = `Based on this lead's profile, generate ONE concise suggested next action (max 15 words) for a luxury real estate agent:

Lead: ${leadName}
Known facts: ${memory.facts.join('; ')}
Specific needs: ${memory.specific_needs.join('; ')}
Budget: ${memory.budget || 'unknown'}

Return ONLY the action text, no quotes, no explanation.`

  const result = await model.generateContent(prompt)
  return result.response.text().trim()
}
