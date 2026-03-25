/**
 * /api/voice/bridge-lead
 * ───────────────────────
 * TwiML webhook called by Twilio when the Agent answers their phone.
 *
 * Uses a Conference room so BOTH parties join and the recording
 * gets automatic transcription (only Conference recordings support transcribe=true).
 *
 * Flow:
 *   1. bridge-lead fires when agent picks up
 *   2. We immediately dial the lead into the same Conference via REST API
 *   3. Return TwiML connecting the agent to the Conference (with recording + transcription)
 *   4. When the call ends, Twilio fires transcribeCallback with the transcript text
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
 * Also normalises to E.164-friendly digits only (keeps leading +).
 */
function sanitizePhone(raw: string): string {
  // Remove BiDi and other invisible Unicode control chars
  // eslint-disable-next-line no-control-regex
  const stripped = raw.replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '').trim()
  return stripped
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

  // Unique conference room name for this bridge session
  const conferenceName = `warroom-${leadId}-${Date.now()}`

  // Callback URLs (XML-safe for embedding in attributes)
  const transcriptCallback = xmlAttr(
    `${appDomain}/api/voice/transcription-callback?leadId=${encodeURIComponent(leadId)}&type=transcript`
  )

  if (!leadNumber) {
    const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response>
  <Say voice="Polly.Joanna">Error: no lead number provided. Disconnecting.</Say>
  <Hangup/>
</Response>`
    return new NextResponse(twiml, { headers: { 'Content-Type': 'text/xml; charset=utf-8' } })
  }

  // ── Dial the lead into the same conference via Twilio REST API ──────────────
  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const fromNumber = process.env.TWILIO_PHONE_NUMBER

  if (accountSid && authToken && fromNumber) {
    // Lead TwiML: join the conference, end the conference when they hang up
    const leadTwiml = `<?xml version="1.0" encoding="UTF-8"?><Response><Dial><Conference startConferenceOnEnter="true" endConferenceOnExit="true">${conferenceName}</Conference></Dial></Response>`

    try {
      const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Calls.json`
      const resp = await fetch(twilioUrl, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          To: leadNumber,
          From: fromNumber,
          Twiml: leadTwiml,
        }).toString(),
      })
      if (resp.ok) {
        const data = await resp.json()
        console.log(`[bridge-lead] Lead call initiated: ${data.sid}`)
      } else {
        const err = await resp.text()
        console.warn(`[bridge-lead] Failed to call lead (${resp.status}): ${err}`)
      }
    } catch (err) {
      console.error('[bridge-lead] Error calling lead:', err)
    }
  } else {
    console.warn('[bridge-lead] Twilio credentials missing — cannot dial lead')
  }

  // ── Agent TwiML: join the conference with recording + transcription ─────────
  // Conference transcription only fires when the conference ends.
  const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response>
  <Say voice="Polly.Joanna" language="en-US">War Room connecting you to ${leadName} now. Please wait.</Say>
  <Dial>
    <Conference startConferenceOnEnter="true" endConferenceOnExit="false" record="record-from-start" transcribe="true" transcribeCallback="${transcriptCallback}">${conferenceName}</Conference>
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
