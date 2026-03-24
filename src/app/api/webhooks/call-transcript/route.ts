import { NextRequest, NextResponse } from 'next/server'
import { queryOne, query } from '@/lib/db'
import { extractMemoryFromTranscript } from '@/lib/gemini'

// Twilio sends POST to this webhook with transcript chunks
export async function POST(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const leadId = searchParams.get('leadId') || ''

    const contentType = req.headers.get('content-type') || ''
    let transcriptText = ''
    let confidence = '1.0'

    if (contentType.includes('application/json')) {
      const json = await req.json()
      transcriptText = json.TranscriptionText || json.transcription || json.text || ''
      confidence = String(json.Confidence || json.confidence || '1.0')
    } else {
      const formData = await req.formData()
      transcriptText = String(formData.get('TranscriptionText') || formData.get('transcription') || '')
      confidence = String(formData.get('Confidence') || '1.0')
    }

    if (!transcriptText || !leadId) {
      return NextResponse.json({ received: true, skipped: 'no transcript or leadId' })
    }

    const conf = parseFloat(confidence)
    if (conf < 0.5) {
      return NextResponse.json({ received: true, skipped: 'low confidence' })
    }

    const lead = await queryOne<{
      id: string
      name: string
      context_memory: Record<string, unknown>
    }>(
      `SELECT id, name, context_memory FROM leads WHERE id = $1`,
      [leadId]
    )

    if (!lead) {
      return NextResponse.json({ received: true, matched: false })
    }

    const existingMemory = (lead.context_memory as Record<string, unknown>) || {}

    const extracted = await extractMemoryFromTranscript(
      transcriptText,
      lead.name,
      existingMemory as Parameters<typeof extractMemoryFromTranscript>[2]
    )

    const hasNewInfo =
      extracted.facts.length > 0 ||
      extracted.specific_needs.length > 0 ||
      extracted.neighborhoods.length > 0 ||
      extracted.suggested_tips.length > 0 ||
      extracted.budget

    if (!hasNewInfo) {
      return NextResponse.json({ received: true, no_new_info: true })
    }

    const merged = {
      facts: mergeArrays(existingMemory.facts, extracted.facts),
      budget: extracted.budget || existingMemory.budget || null,
      neighborhoods: mergeArrays(existingMemory.neighborhoods, extracted.neighborhoods),
      specific_needs: mergeArrays(existingMemory.specific_needs, extracted.specific_needs),
      suggested_tips: extracted.suggested_tips.length
        ? extracted.suggested_tips
        : (existingMemory.suggested_tips || []),
      transcript_highlights: mergeArrays(existingMemory.transcript_highlights, [
        transcriptText.slice(0, 200),
      ]),
    }

    await query(
      `UPDATE leads SET context_memory = $1::jsonb, updated_at = NOW() WHERE id = $2`,
      [JSON.stringify(merged), lead.id]
    )

    return NextResponse.json({
      success: true,
      lead_id: lead.id,
      extracted,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    console.error('Transcript webhook error:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

function mergeArrays(existing: unknown, incoming: unknown): string[] {
  const base = Array.isArray(existing) ? (existing as string[]) : []
  const next = Array.isArray(incoming) ? (incoming as string[]) : []
  return [...new Set([...base, ...next])].slice(0, 20)
}
