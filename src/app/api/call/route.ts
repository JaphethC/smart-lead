import { NextRequest, NextResponse } from 'next/server'
import { queryOne } from '@/lib/db'

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { to, name, leadId } = body
  // agentPhone can be passed directly from the UI (Settings), or fall back to DB then env
  let agentPhone: string = body.agentPhone || ''

  if (!to) {
    return NextResponse.json({ error: 'Lead phone number (to) required' }, { status: 400 })
  }

  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const fromNumber = process.env.TWILIO_PHONE_NUMBER

  if (!accountSid || !authToken || !fromNumber) {
    return NextResponse.json(
      {
        error:
          'Twilio credentials not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER in Secrets.',
      },
      { status: 503 }
    )
  }

  // If agentPhone not supplied by client, look up from settings table then env
  if (!agentPhone) {
    try {
      const setting = await queryOne<{ value: string }>(
        `SELECT value FROM settings WHERE key = 'agent_phone'`
      )
      agentPhone = setting?.value || process.env.AGENT_PHONE_NUMBER || ''
    } catch {
      agentPhone = process.env.AGENT_PHONE_NUMBER || ''
    }
  }

  const appDomain = process.env.REPLIT_DEV_DOMAIN
    ? `https://${process.env.REPLIT_DEV_DOMAIN}`
    : process.env.NEXT_PUBLIC_APP_URL || ''

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const twilio = require('twilio')
  const client = twilio(accountSid, authToken)

  const conferenceName = `warroom-${leadId || Date.now()}`
  const transcriptWebhook = `${appDomain}/api/webhooks/call-transcript?leadId=${encodeURIComponent(leadId || '')}&conference=${encodeURIComponent(conferenceName)}`

  try {
    // ── AGENT LEG TwiML ──
    // Plays a whisper before joining the conference so the agent knows what's happening
    const agentTwiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna" language="en-US">War Room call bridge connecting. You will now be joined to ${name || 'your lead'}.</Say>
  <Dial>
    <Conference
      beep="false"
      startConferenceOnEnter="true"
      endConferenceOnExit="true"
      record="record-from-start"
      trim="trim-silence"
      transcribe="true"
      transcribeCallback="${transcriptWebhook}"
    >${conferenceName}</Conference>
  </Dial>
</Response>`

    // ── LEAD LEG TwiML ──
    // Plays hold music / message while waiting for agent
    const leadTwiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna" language="en-US">Please hold while we connect your call.</Say>
  <Dial>
    <Conference
      beep="false"
      startConferenceOnEnter="false"
      endConferenceOnExit="false"
    >${conferenceName}</Conference>
  </Dial>
</Response>`

    const callsCreated: Record<string, string> = {}

    if (agentPhone) {
      // Dial agent FIRST — they join and wait
      const agentCall = await client.calls.create({
        twiml: agentTwiml,
        to: agentPhone,
        from: fromNumber,
        statusCallback: `${appDomain}/api/webhooks/call-status`,
        statusCallbackEvent: ['completed'],
        statusCallbackMethod: 'POST',
      })
      callsCreated.agentSid = agentCall.sid
    }

    // Then dial the lead — they join once agent answers
    const leadCall = await client.calls.create({
      twiml: leadTwiml,
      to,
      from: fromNumber,
    })
    callsCreated.leadSid = leadCall.sid

    return NextResponse.json({
      success: true,
      conference: conferenceName,
      agentPhone: agentPhone || null,
      message: agentPhone
        ? `Call bridge active — dialing your phone first, then connecting to ${name || to}`
        : `Direct call initiated to ${name || to} (set Agent Phone in Settings for full bridge)`,
      ...callsCreated,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown Twilio error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
