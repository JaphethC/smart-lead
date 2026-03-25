/**
 * /api/voice/inbound
 * ──────────────────
 * TwiML webhook called by Twilio when a lead calls the War Room Twilio number.
 *
 * Flow:
 *   1. Extract caller's phone (From) and CallSid from Twilio POST
 *   2. Normalise the phone → look up the lead in the DB
 *   3. Resolve the agent's phone from the settings table
 *   4. Dial the agent via REST API; agent hears the caller's name on answer
 *   5. Return TwiML that places the inbound lead in a conference room (on hold)
 *   6. When the agent picks up (/api/voice/agent-join), they join the same room
 *   7. Conference is recorded; callback fires /api/voice/transcription-callback
 */

import { NextRequest, NextResponse } from 'next/server'
import { queryOne, query } from '@/lib/db'
import { resolveAgentPhone, getTwilioClient, getAppDomain } from '@/services/voiceService'

export const dynamic = 'force-dynamic'

/** Escapes a value for safe use inside an XML attribute or text node. */
function xmlSafe(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/**
 * Normalises a phone string to its last 10 digits for fuzzy matching.
 * Handles E.164, local formats, and everything in between.
 */
function last10(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  return digits.length >= 10 ? digits.slice(-10) : digits
}

async function handleInbound(req: NextRequest): Promise<NextResponse> {
  // ── Parse Twilio POST body ────────────────────────────────────────────────
  let callerPhone = ''
  let callSid = ''

  try {
    const formData = await req.formData()
    callerPhone = String(formData.get('From') || '')
    callSid = String(formData.get('CallSid') || '')
  } catch {
    // Fallback: read from query params (e.g. during GET testing)
    const { searchParams } = new URL(req.url)
    callerPhone = searchParams.get('From') || ''
    callSid = searchParams.get('CallSid') || `test-${Date.now()}`
  }

  console.log(`[inbound] Incoming call from ${callerPhone} (CallSid: ${callSid})`)

  const appDomain = getAppDomain()

  // ── Require agent phone ───────────────────────────────────────────────────
  const agentPhone = await resolveAgentPhone()

  if (!agentPhone) {
    console.warn('[inbound] No agent phone configured — cannot route inbound call')
    const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response>
  <Say voice="Polly.Joanna">Thank you for calling. Your agent is not available at this time. Please try again later.</Say>
  <Hangup/>
</Response>`
    return new NextResponse(twiml, { headers: { 'Content-Type': 'text/xml; charset=utf-8' } })
  }

  // ── Look up lead by phone number ──────────────────────────────────────────
  // Normalise both sides to last 10 digits so format differences don't block matches.
  const normalised = last10(callerPhone)

  let lead: { id: string; name: string } | null = null
  if (normalised.length === 10) {
    lead = await queryOne<{ id: string; name: string }>(
      `SELECT id, name
         FROM leads
        WHERE RIGHT(regexp_replace(phone, '[^0-9]', '', 'g'), 10) = $1
        LIMIT 1`,
      [normalised]
    ).catch(() => null)
  }

  // If no match, create a blank lead so the call transcript gets stored
  if (!lead) {
    try {
      const newLeadId = `inbound-${callSid.slice(0, 8)}`
      await query(
        `INSERT INTO leads (id, phone, name, email, status, lead_type, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
         ON CONFLICT DO NOTHING`,
        [newLeadId, callerPhone, 'Unknown Caller', '', 'NEW', 'inbound']
      )
      lead = { id: newLeadId, name: 'Unknown Caller' }
      console.log(`[inbound] Created new lead for inbound call: ${newLeadId}`)
    } catch (err) {
      console.error('[inbound] Failed to create lead for inbound call:', err)
    }
  }

  const leadId = lead?.id || ''
  const leadName = lead?.name || 'Unknown Caller'
  const conferenceRoom = `warroom-inbound-${callSid}`

  console.log(
    lead
      ? `[inbound] Matched lead: ${lead.name} (${lead.id})`
      : `[inbound] No lead match for ${callerPhone} — will still connect agent`
  )

  // ── Update lead's last_contacted_at ───────────────────────────────────────
  if (leadId) {
    await query(
      `UPDATE leads
          SET last_contacted_at = NOW(),
              contact_count = COALESCE(contact_count, 0) + 1,
              updated_at = NOW()
        WHERE id = $1`,
      [leadId]
    ).catch((err) => console.error('[inbound] Failed to update last_contacted_at:', err))
  }

  // ── Dial the agent ────────────────────────────────────────────────────────
  // When agent answers, Twilio hits /api/voice/agent-join with the conference
  // name so they can join the same room as the inbound caller.
  const agentJoinUrl =
    `${appDomain}/api/voice/agent-join?` +
    new URLSearchParams({
      conference: conferenceRoom,
      leadId,
      leadName,
      callerPhone,
    }).toString()

  try {
    const { client, fromNumber } = getTwilioClient()
    const agentCall = await client.calls.create({
      to: agentPhone,
      from: fromNumber,
      url: agentJoinUrl,
      statusCallback: `${appDomain}/api/webhooks/call-status`,
      statusCallbackEvent: ['completed'],
      statusCallbackMethod: 'POST',
    })
    console.log(`[inbound] Agent call initiated — SID: ${agentCall.sid}`)
  } catch (err) {
    console.error('[inbound] Failed to call agent:', err)
    // Lead is already on the line; we still return valid TwiML so they hear hold music.
  }

  // ── Return TwiML: place lead in conference (hold until agent joins) ────────
  // record="record-from-start" captures the whole call from the moment the
  // conference begins. recordingStatusCallback reuses the existing pipeline.
  const recordingCallback = xmlSafe(
    `${appDomain}/api/voice/transcription-callback?leadId=${encodeURIComponent(leadId)}&type=recording`
  )

  const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response>
  <Say voice="Polly.Joanna">Please hold while we connect you to your agent.</Say>
  <Dial>
    <Conference
      startConferenceOnEnter="true"
      endConferenceOnExit="true"
      record="record-from-start"
      recordingStatusCallback="${recordingCallback}"
      recordingStatusCallbackEvent="completed"
      recordingStatusCallbackMethod="POST"
      waitUrl="https://twimlets.com/holdmusic?Bucket=com.twilio.music.classical"
      beep="false">${xmlSafe(conferenceRoom)}</Conference>
  </Dial>
</Response>`

  return new NextResponse(twiml, {
    headers: { 'Content-Type': 'text/xml; charset=utf-8' },
  })
}

export async function POST(req: NextRequest) {
  return handleInbound(req)
}

export async function GET(req: NextRequest) {
  return handleInbound(req)
}
