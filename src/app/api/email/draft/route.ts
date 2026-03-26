import { NextRequest, NextResponse } from 'next/server'
import { queryOne } from '@/lib/db'

const STYLE_KEY = 'email_style_samples'
const MODEL = 'google/gemini-2.5-flash'

interface EmailSample {
  subject: string
  body: string
  sentAt: string
  leadName: string
}

interface LeadContext {
  name: string
  email: string
  budget?: string
  location?: string
  neighborhoods?: string[]
  facts?: string[]
  specific_needs?: string[]
  strategy_tip?: string
  property_interest?: string
  isStale?: boolean
  viewingProperty?: string
}

async function callOpenRouter(prompt: string): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY
  if (!apiKey) throw new Error('OPENROUTER_API_KEY not configured')

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        {
          role: 'system',
          content: `You are a real estate agent writing professional, personalized emails to leads in Springfield, Missouri. 
Write concise, warm, and helpful emails. Match the agent's writing style from past examples when provided.
Always return ONLY a valid JSON object with "subject" and "body" fields. No markdown fences.`,
        },
        { role: 'user', content: prompt },
      ],
      temperature: 0.75,
    }),
  })

  if (!response.ok) {
    const err = await response.json().catch(() => ({}))
    throw new Error(`OpenRouter error: ${response.status} ${JSON.stringify(err)}`)
  }

  const data = await response.json()
  const content = data.choices?.[0]?.message?.content
  if (!content) throw new Error('Empty response from AI')
  return content
}

function buildFallback(lead: LeadContext): { subject: string; body: string } {
  const firstName = lead.name.split(' ')[0]
  if (lead.isStale) {
    return {
      subject: `Checking in — New Listings for You`,
      body: `Hi ${firstName},\n\nI wanted to reach out because we have some new listings that might be a great fit for you${lead.budget ? ` within your budget of ${lead.budget}` : ''}${lead.neighborhoods?.[0] ? ` in ${lead.neighborhoods[0]}` : lead.location ? ` in ${lead.location}` : ''}.\n\nI'd love to reconnect and show you what's available. Do you have 15 minutes this week for a quick call?\n\nBest,\n[Your Name]`,
    }
  }
  return {
    subject: `Intelligence Brief — ${lead.name}`,
    body: `Hi ${firstName},\n\nI have an exclusive off-market opportunity that aligns closely with what you're looking for${lead.budget ? ` within your budget of ${lead.budget}` : ''}${lead.viewingProperty ? `, specifically near ${lead.viewingProperty}` : ''}.\n\nWould love to connect this week to walk you through the details.\n\nBest,\n[Your Name]`,
  }
}

export async function POST(req: NextRequest) {
  try {
    const lead: LeadContext = await req.json()

    // Fetch writing style samples
    let styleSamples: EmailSample[] = []
    try {
      const row = await queryOne<{ value: string }>(
        `SELECT value FROM settings WHERE key = $1`,
        [STYLE_KEY]
      )
      if (row?.value) styleSamples = JSON.parse(row.value)
    } catch {}

    const apiKey = process.env.OPENROUTER_API_KEY
    if (!apiKey) {
      return NextResponse.json(buildFallback(lead))
    }

    // Build style examples block
    const styleBlock = styleSamples.length > 0
      ? `PAST EMAILS YOU'VE SENT (learn and match this writing style — greeting, signature, tone, length):
${styleSamples.slice(0, 5).map((s, i) =>
  `--- Email ${i + 1} (to ${s.leadName}) ---\nSubject: ${s.subject}\n${s.body}`
).join('\n\n')}`
      : 'No past emails yet — write in a warm, professional real estate agent tone.'

    const contextLines = [
      `Lead Name: ${lead.name}`,
      lead.budget && `Budget: ${lead.budget}`,
      lead.location && `Location/Area: ${lead.location}`,
      lead.neighborhoods?.length && `Interested Neighborhoods: ${lead.neighborhoods.join(', ')}`,
      lead.facts?.length && `Key Facts: ${lead.facts.slice(0, 4).join('; ')}`,
      lead.specific_needs?.length && `Property Must-Haves: ${lead.specific_needs.join(', ')}`,
      lead.strategy_tip && `Current Strategy Tip: ${lead.strategy_tip}`,
      lead.property_interest && `Property Interest: ${lead.property_interest}`,
      lead.viewingProperty && `Viewing Property: ${lead.viewingProperty}`,
      lead.isStale && `NOTE: This lead needs re-engagement — they haven't been contacted in a while.`,
    ].filter(Boolean).join('\n')

    const prompt = `${styleBlock}

LEAD CONTEXT:
${contextLines}

Write a personalized email for this lead that:
- Matches the greeting and signature style from the past emails above (if provided)
- References 1-2 specific details from their context to show it's personal
- Is warm but concise (3-5 sentences in the body)
- Has a clear call to action

Return ONLY a valid JSON object (no markdown, no code fences):
{"subject": "...", "body": "..."}`

    try {
      const raw = await callOpenRouter(prompt)
      const cleaned = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim()
      const parsed = JSON.parse(cleaned)

      if (!parsed.subject || !parsed.body) throw new Error('Missing fields in AI response')

      return NextResponse.json({ subject: parsed.subject, body: parsed.body })
    } catch (aiErr) {
      console.error('[EmailDraft] AI failed, using fallback:', aiErr)
      return NextResponse.json(buildFallback(lead))
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
