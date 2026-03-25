/**
 * /api/voice/agent-join
 * ─────────────────────
 * TwiML webhook called by Twilio when the agent answers the inbound-bridge call.
 *
 * Announces who is calling, then drops the agent into the conference room that
 * the inbound lead is already waiting in. Once both participants are in the room
 * the hold music stops and the conversation begins.
 */

import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

function xmlSafe(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

async function handleAgentJoin(req: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(req.url)
  const conference = searchParams.get('conference') || ''
  const rawLeadName = searchParams.get('leadName') || 'an unknown caller'

  // XML-safe lead name for embedding in TwiML
  const leadName = xmlSafe(rawLeadName)

  console.log(`[agent-join] Agent answered — joining conference "${conference}" for caller: ${rawLeadName}`)

  const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response>
  <Say voice="Polly.Joanna">War Room. Incoming call from ${leadName}. Connecting now.</Say>
  <Dial>
    <Conference
      startConferenceOnEnter="true"
      endConferenceOnExit="true"
      beep="false">${xmlSafe(conference)}</Conference>
  </Dial>
</Response>`

  return new NextResponse(twiml, {
    headers: { 'Content-Type': 'text/xml; charset=utf-8' },
  })
}

export async function POST(req: NextRequest) {
  return handleAgentJoin(req)
}

export async function GET(req: NextRequest) {
  return handleAgentJoin(req)
}
