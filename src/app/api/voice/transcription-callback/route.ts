/**
 * /api/voice/transcription-callback
 * ────────────────────────────────────
 * Called by Twilio when a call recording is complete.
 *
 * Flow:
 *   1. Twilio fires with type=recording → we download the audio from Twilio
 *   2. We send the audio to Gemini for transcription (via Google AI or OpenRouter)
 *   3. Gemini returns the transcript text
 *   4. We run the transcript through analyzeCallTranscript (AI memory enrichment)
 *   5. Lead's context_memory is updated → SSE stream notifies the UI
 *
 * Transcription approach:
 *   - Primary:  GOOGLE_AI_API_KEY  → Google AI Studio (Gemini Flash, free tier)
 *   - Fallback: OPENROUTER_API_KEY → OpenRouter multimodal (best-effort)
 */

import { NextRequest, NextResponse } from 'next/server'
import { queryOne, query } from '@/lib/db'
import { analyzeCallTranscript } from '@/lib/personaEngine'

export const dynamic = 'force-dynamic'

// ── Audio download ────────────────────────────────────────────────────────────

async function downloadTwilioRecording(recordingUrl: string): Promise<Buffer | null> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN
  if (!accountSid || !authToken) {
    console.warn('[transcription-callback] Twilio credentials missing — cannot download recording')
    return null
  }

  // Ensure we request MP3 format
  const mp3Url = recordingUrl.endsWith('.mp3') ? recordingUrl : `${recordingUrl}.mp3`

  try {
    const resp = await fetch(mp3Url, {
      headers: {
        Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
      },
    })
    if (!resp.ok) {
      console.warn(`[transcription-callback] Failed to download recording (${resp.status}): ${mp3Url}`)
      return null
    }
    const arrayBuffer = await resp.arrayBuffer()
    return Buffer.from(arrayBuffer)
  } catch (err) {
    console.error('[transcription-callback] Error downloading recording:', err)
    return null
  }
}

// ── Gemini transcription via Google AI Studio (primary) ───────────────────────

async function transcribeWithGoogleAI(audioBuffer: Buffer): Promise<string | null> {
  const apiKey = process.env.GOOGLE_AI_API_KEY
  if (!apiKey) return null

  const base64Audio = audioBuffer.toString('base64')

  const body = {
    contents: [
      {
        parts: [
          {
            inline_data: {
              mime_type: 'audio/mp3',
              data: base64Audio,
            },
          },
          {
            text: 'Transcribe this real estate phone call recording. Include both sides of the conversation. Label speakers as Agent and Lead where identifiable. Return only the transcript text.',
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0,
    },
  }

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    )
    if (!resp.ok) {
      const err = await resp.text()
      console.warn(`[transcription-callback] Google AI transcription failed (${resp.status}): ${err}`)
      return null
    }
    const data = await resp.json()
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || ''
    return text.trim() || null
  } catch (err) {
    console.error('[transcription-callback] Google AI transcription error:', err)
    return null
  }
}

// ── Gemini transcription via OpenRouter (fallback) ────────────────────────────

async function transcribeWithOpenRouter(audioBuffer: Buffer): Promise<string | null> {
  const apiKey = process.env.OPENROUTER_API_KEY
  if (!apiKey) return null

  const base64Audio = audioBuffer.toString('base64')

  const body = {
    model: 'google/gemini-2.0-flash-001',
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'input_audio',
            input_audio: {
              data: base64Audio,
              format: 'mp3',
            },
          },
          {
            type: 'text',
            text: 'Transcribe this real estate phone call recording. Include both sides of the conversation. Label speakers as Agent and Lead where identifiable. Return only the transcript text.',
          },
        ],
      },
    ],
  }

  try {
    const resp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://warroom.replit.app',
        'X-Title': 'War Room',
      },
      body: JSON.stringify(body),
    })
    if (!resp.ok) {
      const err = await resp.text()
      console.warn(`[transcription-callback] OpenRouter transcription failed (${resp.status}): ${err}`)
      return null
    }
    const data = await resp.json()
    const text = data?.choices?.[0]?.message?.content || ''
    return text.trim() || null
  } catch (err) {
    console.error('[transcription-callback] OpenRouter transcription error:', err)
    return null
  }
}

// ── Extract caller's name from transcript ────────────────────────────────────

function extractCallerName(transcript: string): string | null {
  if (!transcript) return null

  // Common patterns: "my name is X", "this is X", "I'm X", "It's X"
  const patterns = [
    /(?:my\s+name\s+is|this\s+is|I'm|it's)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i,
    /(?:call\s+me|you\s+can\s+call\s+me)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i,
  ]

  for (const pattern of patterns) {
    const match = transcript.match(pattern)
    if (match && match[1]) {
      const name = match[1].trim()
      // Only accept if it looks like a reasonable name (2-20 chars, mostly letters)
      if (name.length >= 2 && name.length <= 30 && /^[A-Za-z\s]+$/.test(name)) {
        return name
      }
    }
  }

  return null
}

// ── Main transcription function ───────────────────────────────────────────────

async function transcribeAudio(audioBuffer: Buffer): Promise<string | null> {
  // Try Google AI first (most reliable for audio)
  const googleResult = await transcribeWithGoogleAI(audioBuffer)
  if (googleResult) {
    console.log('[transcription-callback] Transcription via Google AI ✓')
    return googleResult
  }

  // Fall back to OpenRouter/Gemini
  const orResult = await transcribeWithOpenRouter(audioBuffer)
  if (orResult) {
    console.log('[transcription-callback] Transcription via OpenRouter ✓')
    return orResult
  }

  console.warn(
    '[transcription-callback] No transcription service available. ' +
    'Add GOOGLE_AI_API_KEY (free at aistudio.google.com) to enable audio transcription.'
  )
  return null
}

// ── Route handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const leadId = searchParams.get('leadId') || ''
    const callbackType = searchParams.get('type') || 'recording'

    const contentType = req.headers.get('content-type') || ''
    let recordingUrl = ''
    let recordingDuration = ''
    let recordingSid = ''
    let transcriptText = ''

    if (contentType.includes('application/json')) {
      const json = await req.json()
      recordingUrl = json.RecordingUrl || ''
      recordingDuration = String(json.RecordingDuration || '')
      recordingSid = json.RecordingSid || ''
      transcriptText = json.TranscriptionText || ''
    } else {
      const formData = await req.formData()
      recordingUrl = String(formData.get('RecordingUrl') || '')
      recordingDuration = String(formData.get('RecordingDuration') || '')
      recordingSid = String(formData.get('RecordingSid') || '')
      transcriptText = String(formData.get('TranscriptionText') || '')
    }

    // ── Recording ready: download + transcribe ─────────────────────────────
    if (callbackType === 'recording') {
      const durationSecs = parseInt(recordingDuration || '0', 10)
      console.log(
        `[transcription-callback] Recording ready for lead ${leadId}` +
        ` — ${recordingSid} (${durationSecs}s) ${recordingUrl}`
      )

      if (durationSecs < 4) {
        console.log('[transcription-callback] Recording too short — skipping')
        return NextResponse.json({ received: true, skipped: 'too short' })
      }

      // Download the audio
      const audioBuffer = await downloadTwilioRecording(recordingUrl)
      if (!audioBuffer) {
        return NextResponse.json({ received: true, skipped: 'download failed' })
      }
      console.log(`[transcription-callback] Downloaded ${audioBuffer.length} bytes`)

      // Transcribe
      transcriptText = (await transcribeAudio(audioBuffer)) || ''
      if (!transcriptText) {
        return NextResponse.json({ received: true, skipped: 'transcription unavailable' })
      }

      console.log(`[transcription-callback] Transcript (${transcriptText.length} chars): ${transcriptText.slice(0, 120)}...`)
    }

    // ── Process transcript through AI ──────────────────────────────────────
    if (!transcriptText) {
      return NextResponse.json({ received: true, skipped: 'empty transcript' })
    }
    if (!leadId) {
      return NextResponse.json({ received: true, skipped: 'no leadId' })
    }

    const lead = await queryOne<{
      id: string
      name: string
      context_memory: Record<string, unknown>
    }>(`SELECT id, name, context_memory FROM leads WHERE id = $1`, [leadId])

    if (!lead) {
      console.warn(`[transcription-callback] Lead not found: ${leadId}`)
      return NextResponse.json({ received: true, matched: false })
    }

    // Try to extract caller's name from transcript if lead is "Unknown Caller"
    if (lead.name === 'Unknown Caller') {
      const extractedName = extractCallerName(transcriptText)
      if (extractedName) {
        console.log(`[transcription-callback] Extracted caller name: ${extractedName}`)
        await query(
          `UPDATE leads SET name = $1, updated_at = NOW() WHERE id = $2`,
          [extractedName, leadId]
        ).catch((err) =>
          console.error('[transcription-callback] Failed to update lead name:', err)
        )
        lead.name = extractedName
      }
    }

    const existingMemory = (lead.context_memory as Record<string, unknown>) || {}

    console.log(`[transcription-callback] Enriching memory for ${lead.name} from call transcript`)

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
      console.log(`[transcription-callback] No new intelligence for lead ${leadId}`)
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
      `[transcription-callback] ✓ ${lead.name} memory updated from call — ` +
      `sentiment: ${extracted.sentiment_label}, strategy: ${extracted.strategy_tip?.slice(0, 80)}`
    )

    return NextResponse.json({ success: true, lead_id: lead.id, extracted })
  } catch (err) {
    console.error('[transcription-callback] Unhandled error:', err)
    return NextResponse.json({ error: 'internal error' }, { status: 500 })
  }
}
