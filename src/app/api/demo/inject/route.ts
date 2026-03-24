/**
 * Demo endpoint — lets judges inject simulated email / call transcript text
 * into a lead's Cognitive Core without needing real Twilio or SendGrid.
 *
 * POST /api/demo/inject
 * { leadId, type: "email"|"call", content }
 */
import { NextRequest, NextResponse } from 'next/server'
import { queryOne, query } from '@/lib/db'
import {
  extractMemoryFromEmail,
  extractMemoryFromTranscript,
  type ExtractedMemory,
} from '@/lib/gemini'

function mergeArrays(a: unknown, b: unknown): string[] {
  const base = Array.isArray(a) ? (a as string[]) : []
  const next = Array.isArray(b) ? (b as string[]) : []
  return [...new Set([...base, ...next])].slice(0, 20)
}

export async function POST(req: NextRequest) {
  try {
    const { leadId, type, content } = await req.json()

    if (!leadId || !type || !content) {
      return NextResponse.json(
        { error: 'leadId, type (email|call), and content are required' },
        { status: 400 }
      )
    }

    const lead = await queryOne<{
      id: string
      name: string
      context_memory: Record<string, unknown>
    }>(`SELECT id, name, context_memory FROM leads WHERE id = $1`, [leadId])

    if (!lead) {
      return NextResponse.json({ error: `Lead ${leadId} not found` }, { status: 404 })
    }

    const existing = (lead.context_memory as Partial<ExtractedMemory>) || {}
    let extracted: ExtractedMemory

    if (type === 'call') {
      extracted = await extractMemoryFromTranscript(content, lead.name, existing)
    } else {
      extracted = await extractMemoryFromEmail(content, lead.name)
    }

    const merged = {
      facts: mergeArrays(existing.facts, extracted.facts),
      budget: extracted.budget || existing.budget || null,
      neighborhoods: mergeArrays(existing.neighborhoods, extracted.neighborhoods),
      specific_needs: mergeArrays(existing.specific_needs, extracted.specific_needs),
      suggested_tips: extracted.suggested_tips.length
        ? extracted.suggested_tips
        : (existing.suggested_tips || []),
      transcript_highlights: type === 'call'
        ? mergeArrays(existing.transcript_highlights, [content.slice(0, 250)])
        : (existing.transcript_highlights || []),
      sentiment_label: extracted.sentiment_label || existing.sentiment_label || null,
      strategy_tip: extracted.strategy_tip || existing.strategy_tip || null,
    }

    await query(
      `UPDATE leads SET context_memory = $1::jsonb, updated_at = NOW() WHERE id = $2`,
      [JSON.stringify(merged), lead.id]
    )

    return NextResponse.json({
      success: true,
      lead: { id: lead.id, name: lead.name },
      type,
      extracted,
      merged_memory: merged,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    console.error('[demo inject]', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
