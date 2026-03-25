/**
 * Voice Service
 * ─────────────
 * Encapsulates Twilio call initiation logic for the War Room call bridge.
 *
 * Bridge Flow:
 *   1. App calls Agent phone with a Url webhook pointing to /api/voice/bridge-lead
 *   2. Agent answers → Twilio hits the bridge webhook
 *   3. Bridge webhook returns <Dial> TwiML → connects Agent to Lead
 *   4. Conversation is recorded (dual-channel) + transcribed
 *   5. Transcription callback hits /api/voice/transcription-callback
 *   6. AI extracts intelligence and updates lead's context_memory
 */

import { queryOne } from '@/lib/db'

export interface BridgeCallResult {
  success: boolean
  mode: 'bridge' | 'direct'
  callSid: string
  agentPhone: string | null
  leadPhone: string
  leadName: string
  message: string
}

/**
 * Resolves the agent's phone number from: supplied param → settings table → env var
 */
export async function resolveAgentPhone(supplied?: string): Promise<string> {
  if (supplied) return supplied
  try {
    const setting = await queryOne<{ value: string }>(
      `SELECT value FROM settings WHERE key = 'agent_phone'`
    )
    return setting?.value || process.env.AGENT_PHONE_NUMBER || ''
  } catch {
    return process.env.AGENT_PHONE_NUMBER || ''
  }
}

/**
 * Returns the public app domain for constructing webhook URLs.
 */
export function getAppDomain(): string {
  return process.env.REPLIT_DEV_DOMAIN
    ? `https://${process.env.REPLIT_DEV_DOMAIN}`
    : process.env.NEXT_PUBLIC_APP_URL || ''
}

/**
 * Returns an authenticated Twilio client and the from-number.
 * Throws if credentials are missing.
 */
export function getTwilioClient(): { client: ReturnType<typeof import('twilio')>, fromNumber: string } {
  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const fromNumber = process.env.TWILIO_PHONE_NUMBER

  if (!accountSid || !authToken || !fromNumber) {
    throw new Error(
      'Twilio credentials not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER in Secrets.'
    )
  }

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const twilio = require('twilio')
  return { client: twilio(accountSid, authToken), fromNumber }
}

/**
 * Initiates a call bridge:
 *   - BRIDGE MODE (preferred): Calls agent first with a webhook URL. When agent answers,
 *     Twilio hits the bridge endpoint which returns <Dial> TwiML to connect to the lead.
 *   - DIRECT MODE (fallback): Dials lead directly if no agent phone is configured.
 */
export async function initiateCallBridge(opts: {
  leadPhone: string
  leadName: string
  leadId: string
  agentPhone?: string
}): Promise<BridgeCallResult> {
  const { client, fromNumber } = getTwilioClient()
  const agentPhone = await resolveAgentPhone(opts.agentPhone)
  const appDomain = getAppDomain()

  const statusCallback = `${appDomain}/api/webhooks/call-status`

  if (agentPhone) {
    // ── BRIDGE MODE ──────────────────────────────────────────────────────────
    // Call agent. When they pick up, Twilio hits the bridge URL which dials the lead.
    const bridgeUrl =
      `${appDomain}/api/voice/bridge-lead?` +
      new URLSearchParams({
        leadNumber: opts.leadPhone,
        leadId: opts.leadId,
        leadName: opts.leadName,
      }).toString()

    const agentCall = await client.calls.create({
      to: agentPhone,
      from: fromNumber,
      url: bridgeUrl,
      statusCallback,
      statusCallbackEvent: ['completed'],
      statusCallbackMethod: 'POST',
    })

    return {
      success: true,
      mode: 'bridge',
      callSid: agentCall.sid,
      agentPhone,
      leadPhone: opts.leadPhone,
      leadName: opts.leadName,
      message: `Call bridge active — your phone will ring first, then connect to ${opts.leadName || opts.leadPhone}`,
    }
  } else {
    // ── DIRECT MODE ──────────────────────────────────────────────────────────
    // No agent phone configured — call lead directly without bridge.
    const call = await client.calls.create({
      to: opts.leadPhone,
      from: fromNumber,
      statusCallback,
      statusCallbackEvent: ['completed'],
      statusCallbackMethod: 'POST',
    })

    return {
      success: true,
      mode: 'direct',
      callSid: call.sid,
      agentPhone: null,
      leadPhone: opts.leadPhone,
      leadName: opts.leadName,
      message: `Direct call to ${opts.leadName || opts.leadPhone} (set Agent Phone in Settings for bridge mode)`,
    }
  }
}
