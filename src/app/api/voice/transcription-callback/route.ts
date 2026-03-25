/**
 * /api/voice/transcription-callback
 * ────────────────────────────────────
 * Called by Twilio when a call recording or transcription is ready.
 *
 * Handles two callback types (via ?type= query param):
 *   - "recording"  — recording metadata → requests Twilio transcription
 *   - "transcript" — transcription text → AI extraction → update lead memory
 *
 * Flow: recording completed → Twilio calls this with type=recording
 *       → we call Twilio API to request transcription
 *       → Twilio transcribes and calls this with type=transcript
 *       → AI extracts intelligence → updates context_memory
 */

import { NextRequest, NextResponse } from 'next/server'
import { queryOne, query } from '@/lib/db'
import { analyzeCallTranscript } from '@/lib/personaEngine'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const leadId = searchParams.get('leadId') || ''
    const callbackType = searchParams.get('type') || 'transcript'

    const contentType = req.headers.get('content-type') || ''
    let transcriptText = ''
    let recordingUrl = ''
    let recordingDuration = ''
    let recordingSid = ''

    if (contentType.includes('application/json')) {
      const json = await req.json()
      transcriptText = json.TranscriptionText || json.transcription || json.text || ''
      recordingUrl = json.RecordingUrl || ''
      recordingDuration = String(json.RecordingDuration || '')
      recordingSid = json.RecordingSid || ''
    } else {
      const formData = await req.formData()
      transcriptText = String(formData.get('TranscriptionText') || formData.get('transcription') || '')
      recordingUrl = String(formData.get('RecordingUrl') || '')
      recordingDuration = String(formData.get('RecordingDuration') || '')
      recordingSid = String(formData.get('RecordingSid') || '')
    }

    // ── Recording callback: log for reference ────────────────────────────────
    // Transcription is handled automatically by the Conference (transcribe="true"
    // on the <Conference> verb fires transcribeCallback when the call ends).
    if (callbackType === 'recording') {
      const durationSecs = parseInt(recordingDuration || '0', 10)
      console.log(
        `[voice/transcription-callback] Conference recording ready for lead ${leadId}` +
        ` — ${recordingSid} (${durationSecs}s)`
      )
      return NextResponse.json({ received: true, type: 'recording' })
    }

    // Transcription callback
    if (!transcriptText) {
      return NextResponse.json({ received: true, skipped: 'empty transcript' })
    }
    if (!leadId) {
      return NextResponse.json({ received: true, skipped: 'no leadId' })
    }

    console.log(
      `[voice/transcription-callback] Processing transcript for lead ${leadId} ` +
      `(${transcriptText.length} chars)`
    )

    const lead = await queryOne<{
      id: string
      name: string
      context_memory: Record<string, unknown>
    }>(`SELECT id, name, context_memory FROM leads WHERE id = $1`, [leadId])

    if (!lead) {
      console.warn(`[voice/transcription-callback] Lead not found: ${leadId}`)
      return NextResponse.json({ received: true, matched: false })
    }

    const existingMemory = (lead.context_memory as Record<string, unknown>) || {}

    // Use the enhanced call-transcript analyser (multi-speaker, implicit signals)
    const extracted = await analyzeCallTranscript(transcriptText, lead.name, existingMemory)

    const hasNewInfo =
      (extracted.facts?.length ?? 0) > 0 ||
      (extracted.specific_needs?.length ?? 0) > 0 ||
      (extracted.neighborhoods?.length ?? 0) > 0 ||
      (extracted.suggested_tips?.length ?? 0) > 0 ||
      (extracted.implicit_signals?.length ?? 0) > 0 ||
      extracted.budget ||
      extracted.sentiment_label ||
      extracted.strategy_tip

    if (!hasNewInfo) {
      console.log(`[voice/transcription-callback] No new intelligence extracted for lead ${leadId}`)
      return NextResponse.json({ received: true, no_new_info: true })
    }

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
        : (existingMemory.suggested_tips || []),
      transcript_highlights: mergeArr(existingMemory.transcript_highlights, [
        transcriptText.slice(0, 300),
      ]),
      sentiment_label: extracted.sentiment_label || existingMemory.sentiment_label || null,
      strategy_tip: extracted.strategy_tip || existingMemory.strategy_tip || null,
      implicit_signals: mergeArr(existingMemory.implicit_signals, extracted.implicit_signals),
    }

    await query(
      `UPDATE leads SET context_memory = $1::jsonb, updated_at = NOW() WHERE id = $2`,
      [JSON.stringify(merged), lead.id]
    )

    console.log(
      `[voice/transcription-callback] Lead ${lead.id} (${lead.name}) memory updated with call intelligence`
    )
    return NextResponse.json({ success: true, lead_id: lead.id, extracted })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    console.error('[voice/transcription-callback]', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
