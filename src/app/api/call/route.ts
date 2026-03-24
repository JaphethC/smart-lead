import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  const { to, name, leadId } = await req.json()

  if (!to) {
    return NextResponse.json({ error: 'Phone number required' }, { status: 400 })
  }

  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const fromNumber = process.env.TWILIO_PHONE_NUMBER
  const agentPhone = process.env.AGENT_PHONE_NUMBER
  const appDomain = process.env.REPLIT_DEV_DOMAIN
    ? `https://${process.env.REPLIT_DEV_DOMAIN}`
    : process.env.NEXT_PUBLIC_APP_URL || ''

  if (!accountSid || !authToken || !fromNumber) {
    return NextResponse.json(
      {
        error:
          'Twilio credentials not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER in environment.',
      },
      { status: 503 }
    )
  }

  const twilio = require('twilio')
  const client = twilio(accountSid, authToken)

  try {
    const conferenceName = `warroom-${leadId || Date.now()}`
    const transcriptWebhook = `${appDomain}/api/webhooks/call-transcript`

    // TwiML for AGENT leg — joins conference and enables live transcription
    const agentTwiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna">Connecting you to the War Room call bridge. Please hold.</Say>
  <Dial>
    <Conference
      beep="false"
      startConferenceOnEnter="true"
      endConferenceOnExit="true"
      transcribe="true"
      transcribeCallback="${transcriptWebhook}?leadId=${leadId || ''}&amp;conferenceName=${conferenceName}"
    >
      ${conferenceName}
    </Conference>
  </Dial>
</Response>`

    // TwiML for LEAD leg — joins same conference
    const leadTwiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Joanna">Hello, please hold while we connect your call.</Say>
  <Dial>
    <Conference
      beep="false"
      startConferenceOnEnter="false"
      endConferenceOnExit="false"
    >
      ${conferenceName}
    </Conference>
  </Dial>
</Response>`

    const callsCreated: Record<string, string> = {}

    // First: Dial the agent (you)
    if (agentPhone) {
      const agentCall = await client.calls.create({
        twiml: agentTwiml,
        to: agentPhone,
        from: fromNumber,
      })
      callsCreated.agentSid = agentCall.sid
    }

    // Then: Dial the lead
    const leadCall = await client.calls.create({
      twiml: leadTwiml,
      to,
      from: fromNumber,
    })
    callsCreated.leadSid = leadCall.sid

    return NextResponse.json({
      success: true,
      conference: conferenceName,
      message: agentPhone
        ? `Conference bridge established — dialing you first, then ${name || to}`
        : `Calling ${name || to} directly (set AGENT_PHONE_NUMBER to use conference mode)`,
      ...callsCreated,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
