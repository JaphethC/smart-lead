/**
 * /api/voice/bridge-lead
 * ───────────────────────
 * TwiML webhook called by Twilio when the Agent answers their phone.
 *
 * Returns <Dial> TwiML that bridges the agent directly to the lead's number.
 * Records the full conversation (mono, both sides) and fires a recording
 * status callback when complete. The callback handler downloads the audio
 * and transcribes it via Gemini.
 */

import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

/** Escapes a string for safe embedding inside an XML attribute value. */
function xmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/**
 * Strips invisible Unicode direction marks (BiDi) and control characters
 * that can be silently added when copy-pasting phone numbers.
 */
function sanitizePhone(raw: string): string {
  return raw.replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '').trim()
}

async function handleBridge(req: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(req.url)
  const leadNumber = sanitizePhone(searchParams.get('leadNumber') || '')
  const leadId = searchParams.get('leadId') || ''
  const leadName = (searchParams.get('leadName') || 'the lead')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

  const appDomain = process.env.REPLIT_DEV_DOMAIN
    ? `https://${process.env.REPLIT_DEV_DOMAIN}`
    : process.env.NEXT_PUBLIC_APP_URL || ''

  // Recording callback fires when the recording is ready for download
  const recordingCallback = xmlAttr(
    `${appDomain}/api/voice/transcription-callback?leadId=${encodeURIComponent(leadId)}&type=recording`
  )

  if (!leadNumber) {
    const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response>
  <Say voice="Polly.Joanna">Error: no lead number provided. Disconnecting.</Say>
  <Hangup/>
</Response>`
    return new NextResponse(twiml, { headers: { 'Content-Type': 'text/xml; charset=utf-8' } })
  }

  console.log(`[bridge-lead] Connecting agent to ${leadId} (${leadNumber})`)

  // Live transcription callback: Twilio Voice Intelligence streams transcript chunks
  // to this webhook in real-time as the call progresses.
  const liveTranscriptCallback = xmlAttr(
    `${appDomain}/api/webhooks/live-transcript?leadId=${encodeURIComponent(leadId)}`
  )

  // Mono recording: both sides merged into one track (fallback post-call analysis)
  const intelligenceSid = process.env.TWILIO_INTELLIGENCE_SERVICE_SID || ''
  const intelligenceAttr = intelligenceSid
    ? `\n      intelligenceService="${xmlAttr(intelligenceSid)}"`
    : ''

  const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response>
  <Start>
    <Transcription
      statusCallbackUrl="${liveTranscriptCallback}"
      statusCallbackMethod="POST"
      track="both_tracks"${intelligenceAttr}
    />
  </Start>
  <Say voice="Polly.Joanna" language="en-US">War Room connecting you to ${leadName} now.</Say>
  <Dial record="record-from-answer" recordingStatusCallback="${recordingCallback}" recordingStatusCallbackEvent="completed" recordingStatusCallbackMethod="POST">
    <Number>${leadNumber}</Number>
  </Dial>
</Response>`

  return new NextResponse(twiml, {
    headers: { 'Content-Type': 'text/xml; charset=utf-8' },
  })
}

export async function POST(req: NextRequest) {
  return handleBridge(req)
}

export async function GET(req: NextRequest) {
  return handleBridge(req)
}
