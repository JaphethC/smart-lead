/**
 * /api/voice/bridge-lead
 * ───────────────────────
 * TwiML webhook called by Twilio when the Agent answers their phone.
 * Returns <Dial> TwiML that connects (bridges) the Agent to the Lead.
 *
 * Also enables:
 *   - Dual-channel recording (channel 0 = agent, channel 1 = lead)
 *   - Transcription with callback to /api/voice/transcription-callback
 */

import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

async function handleBridge(req: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(req.url)
  const leadNumber = searchParams.get('leadNumber') || ''
  const leadId = searchParams.get('leadId') || ''
  const leadName = (searchParams.get('leadName') || 'the lead')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

  const appDomain = process.env.REPLIT_DEV_DOMAIN
    ? `https://${process.env.REPLIT_DEV_DOMAIN}`
    : process.env.NEXT_PUBLIC_APP_URL || ''

  const transcriptCallback =
    `${appDomain}/api/voice/transcription-callback?` +
    new URLSearchParams({ leadId, type: 'transcript' }).toString()

  const recordingCallback =
    `${appDomain}/api/voice/transcription-callback?` +
    new URLSearchParams({ leadId, type: 'recording' }).toString()

  if (!leadNumber) {
    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna">Error: no lead number was provided. Disconnecting.</Say>
  <Hangup/>
</Response>`
    return new NextResponse(twiml, { headers: { 'Content-Type': 'text/xml' } })
  }

  const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna" language="en-US">War Room call bridge connecting. You will now be connected to ${leadName}.</Say>
  <Dial
    record="record-from-start"
    recordingChannels="dual"
    recordingStatusCallback="${recordingCallback}"
    recordingStatusCallbackEvent="completed"
    recordingStatusCallbackMethod="POST"
    transcribe="true"
    transcribeCallback="${transcriptCallback}"
  >
    <Number>${leadNumber}</Number>
  </Dial>
</Response>`

  return new NextResponse(twiml, {
    headers: { 'Content-Type': 'text/xml' },
  })
}

export async function POST(req: NextRequest) {
  return handleBridge(req)
}

export async function GET(req: NextRequest) {
  return handleBridge(req)
}
