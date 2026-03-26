/**
 * /api/webhooks/live-transcript
 * ─────────────────────────────
 * Receives real-time streaming transcription events from Twilio Voice Intelligence.
 * Triggered by the <Start><Transcription> TwiML verb in bridge-lead.
 *
 * Twilio sends form-encoded POST requests with:
 *   TranscriptionEvent: "transcription-started" | "transcription-content" | "transcription-stopped"
 *   TranscriptionData:  JSON string with { transcript: string, ... } (content events only)
 *   CallSid:            The call SID
 *
 * On content events: append chunk to live_transcript, detect keywords, run Gemini if triggered.
 * On stopped events: archive transcript, clear live fields, run final Gemini pass.
 */

import { NextRequest, NextResponse } from 'next/server'
import { queryOne, query } from '@/lib/db'
import { analyzeCallTranscript } from '@/lib/personaEngine'

export const dynamic = 'force-dynamic'

// ── Keyword patterns that trigger a mid-call Gemini memory update ────────────

const ADDRESS_PATTERNS = [
  /\b\d{1,5}\s+\w+\s+(street|st|avenue|ave|drive|dr|blvd|boulevard|road|rd|lane|ln|place|pl|court|ct|way|circle|cir)\b/i,
  /\b(live at|address is|located at|property at|house at|home at|listing at|listed at)\b/i,
]

const PRICE_PATTERNS = [
  /\$[\d,]+/,
  /\b\d+\s*(k|thousand|hundred thousand|million)\b/i,
  /\b(asking price|my budget|our budget|offer|list price|purchase price|market value|price range|price point)\b/i,
]

function detectKeywords(text: string): { address: boolean; price: boolean } {
  const address = ADDRESS_PATTERNS.some((p) => p.test(text))
  const price = PRICE_PATTERNS.some((p) => p.test(text))
  return { address, price }
}

// ── Gemini memory enrichment (fire-and-forget from content handler) ──────────

async function runGeminiUpdate(leadId: string, transcriptText: string, isFinal = false) {
  try {
    const lead = await queryOne<{ id: string; context_memory: Record<string, unknown>; name: string }>(
      `SELECT id, context_memory, name FROM leads WHERE id = $1`,
      [leadId]
    )
    if (!lead) return

    const existingMemory = (lead.context_memory || {}) as Record<string, unknown>
    const extracted = await analyzeCallTranscript(transcriptText, lead.name, existingMemory)

    const hasNewInfo =
      (extracted.facts?.length ?? 0) > 0 ||
      (extracted.specific_needs?.length ?? 0) > 0 ||
      (extracted.neighborhoods?.length ?? 0) > 0 ||
      (extracted.budget && extracted.budget !== existingMemory.budget) ||
      (extracted.intent && extracted.intent !== existingMemory.intent) ||
      extracted.sentiment_label

    if (!hasNewInfo && !isFinal) return

    function mergeArr(a: unknown, b: unknown): string[] {
      const base = Array.isArray(a) ? (a as string[]) : []
      const next = Array.isArray(b) ? (b as string[]) : []
      return Array.from(new Set([...base, ...next])).slice(0, 20)
    }

    const merged = {
      ...existingMemory,
      facts: mergeArr(existingMemory.facts, extracted.facts),
      budget: extracted.budget || existingMemory.budget || null,
      intent: extracted.intent || existingMemory.intent || null,
      urgency: extracted.urgency || existingMemory.urgency || null,
      financing_status: extracted.financing_status || existingMemory.financing_status || null,
      neighborhoods: mergeArr(existingMemory.neighborhoods, extracted.neighborhoods),
      specific_needs: mergeArr(existingMemory.specific_needs, extracted.specific_needs),
      memory_nuggets: mergeArr(existingMemory.memory_nuggets, extracted.memory_nuggets),
      suggested_tips: extracted.suggested_tips?.length
        ? extracted.suggested_tips
        : existingMemory.suggested_tips || [],
      sentiment_label: extracted.sentiment_label || existingMemory.sentiment_label || null,
      strategy_tip: extracted.strategy_tip || existingMemory.strategy_tip || null,
      implicit_signals: mergeArr(existingMemory.implicit_signals, extracted.implicit_signals),
    }

    // Merge back without touching live_transcript / call_active fields
    await query(
      `UPDATE leads
       SET context_memory = context_memory || $1::jsonb,
           updated_at = NOW()
       WHERE id = $2`,
      [JSON.stringify(merged), lead.id]
    )

    console.log(`[live-transcript] Gemini updated memory for lead ${leadId} (final=${isFinal})`)
  } catch (err) {
    console.warn('[live-transcript] Gemini error:', err instanceof Error ? err.message : err)
  }
}

// ── Main handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const leadId = searchParams.get('leadId') || ''

    const formData = await req.formData()
    const eventType = (formData.get('TranscriptionEvent') as string) || ''
    const callSid = (formData.get('CallSid') as string) || null

    console.log(`[live-transcript] event=${eventType} leadId=${leadId} callSid=${callSid}`)

    if (!leadId) {
      return new NextResponse('OK', { status: 200 })
    }

    // ── transcription-started ──────────────────────────────────────────────
    if (eventType === 'transcription-started') {
      await query(
        `UPDATE leads
         SET context_memory = COALESCE(context_memory, '{}'::jsonb) ||
           jsonb_build_object(
             'call_active', true::boolean,
             'live_transcript', '[]'::jsonb,
             'live_call_sid', $1::text::jsonb
           ),
         updated_at = NOW()
         WHERE id = $2`,
        [JSON.stringify(callSid), leadId]
      )
      return new NextResponse('OK', { status: 200 })
    }

    // ── transcription-content ──────────────────────────────────────────────
    if (eventType === 'transcription-content') {
      const rawData = formData.get('TranscriptionData') as string | null
      if (!rawData) return new NextResponse('OK', { status: 200 })

      let text = ''
      try {
        const parsed = JSON.parse(rawData)
        text = (parsed.transcript || '').trim()
      } catch {
        return new NextResponse('OK', { status: 200 })
      }

      if (!text) return new NextResponse('OK', { status: 200 })

      // Append this chunk to live_transcript array atomically
      await query(
        `UPDATE leads
         SET context_memory = COALESCE(context_memory, '{}'::jsonb) ||
           jsonb_build_object(
             'call_active', true::boolean,
             'live_transcript',
               COALESCE(context_memory->'live_transcript', '[]'::jsonb) || $1::jsonb
           ),
         updated_at = NOW()
         WHERE id = $2`,
        [JSON.stringify([text]), leadId]
      )

      // Keyword detection → async Gemini enrichment
      const { address, price } = detectKeywords(text)
      if (address || price) {
        console.log(`[live-transcript] Keyword detected (address=${address} price=${price}) — queuing Gemini`)
        runGeminiUpdate(leadId, text).catch(() => {})
      }

      return new NextResponse('OK', { status: 200 })
    }

    // ── transcription-stopped ─────────────────────────────────────────────
    if (eventType === 'transcription-stopped') {
      // Read existing memory to build final transcript and archive it
      const lead = await queryOne<{ context_memory: Record<string, unknown>; name: string }>(
        `SELECT context_memory, name FROM leads WHERE id = $1`,
        [leadId]
      )

      if (lead) {
        const existing = (lead.context_memory || {}) as Record<string, unknown>
        const liveChunks = Array.isArray(existing.live_transcript)
          ? (existing.live_transcript as string[])
          : []
        const fullTranscript = liveChunks.join(' ').trim()

        // Run final Gemini pass with full transcript
        if (fullTranscript.length > 30) {
          runGeminiUpdate(leadId, fullTranscript, true).catch(() => {})
        }

        // Archive transcript to highlights, then clear live fields
        const existingHighlights = Array.isArray(existing.transcript_highlights)
          ? (existing.transcript_highlights as Array<string | { text: string; timestamp: string }>)
          : []
        const updatedHighlights = fullTranscript
          ? [
              ...existingHighlights,
              {
                text: fullTranscript.slice(0, 500),
                timestamp: new Date().toISOString(),
              },
            ].slice(-10)
          : existingHighlights

        await query(
          `UPDATE leads
           SET context_memory = COALESCE(context_memory, '{}'::jsonb) ||
             jsonb_build_object(
               'call_active', false::boolean,
               'live_transcript', '[]'::jsonb,
               'live_call_sid', 'null'::jsonb,
               'transcript_highlights', $1::jsonb
             ),
           updated_at = NOW()
           WHERE id = $2`,
          [JSON.stringify(updatedHighlights), leadId]
        )
      }

      return new NextResponse('OK', { status: 200 })
    }

    // Unknown event — acknowledge and continue
    return new NextResponse('OK', { status: 200 })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    console.error('[live-transcript]', msg)
    // Always return 200 so Twilio doesn't retry indefinitely
    return new NextResponse('OK', { status: 200 })
  }
}
