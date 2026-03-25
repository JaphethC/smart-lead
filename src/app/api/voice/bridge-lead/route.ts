/**
 * /api/voice/bridge-lead
 * ───────────────────────
 * TwiML webhook called by Twilio when the Agent answers their phone.
 * Returns <Dial> TwiML that connects (bridges) the Agent to the Lead.
 *
 * Recording: dual-channel (channel 0 = agent, channel 1 = lead)
 * When recording completes, Twilio calls recordingStatusCallback with RecordingUrl.
 *
 * NOTE: <Dial> does NOT support transcribe/transcribeCallback.
 * Transcription is handled via the recording callback.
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

async function handleBridge(req: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(req.url)
  const leadNumber = searchParams.get('leadNumber') || ''
  const leadId = searchParams.get('leadId') || ''

  // Escape lead name for safe use inside XML text content
  const leadName = (searchParams.get('leadName') || 'the lead')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

  const appDomain = process.env.REPLIT_DEV_DOMAIN
    ? `https://${process.env.REPLIT_DEV_DOMAIN}`
    : process.env.NEXT_PUBLIC_APP_URL || ''

  // Build callback URL and XML-escape the & separating query params
  const recordingCallback = xmlAttr(
    `${appDomain}/api/voice/transcription-callback?leadId=${encodeURIComponent(leadId)}&type=recording`
  )

  if (!leadNumber) {
    const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response>
  <Say voice="Polly.Joanna">Error: no lead number was provided. Disconnecting.</Say>
  <Hangup/>
</Response>`
    return new NextResponse(twiml, {
      headers: { 'Content-Type': 'text/xml; charset=utf-8' },
    })
  }

  // Valid <Dial> recording attributes only — transcribe/transcribeCallback
  // are <Record> attributes and will cause Twilio error 12100 if placed here.
  const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response>
  <Say voice="Polly.Joanna" language="en-US">War Room connecting you to ${leadName} now.</Say>
  <Dial record="record-from-answer" recordingChannels="dual" recordingStatusCallback="${recordingCallback}" recordingStatusCallbackEvent="completed" recordingStatusCallbackMethod="POST">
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
