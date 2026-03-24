import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  const { to, name } = await req.json()

  if (!to) {
    return NextResponse.json({ error: 'Phone number required' }, { status: 400 })
  }

  const accountSid = process.env.TWILIO_ACCOUNT_SID
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const fromNumber = process.env.TWILIO_PHONE_NUMBER

  if (!accountSid || !authToken || !fromNumber) {
    return NextResponse.json(
      { error: 'Twilio credentials not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER in environment.' },
      { status: 503 }
    )
  }

  try {
    const twilio = require('twilio')
    const client = twilio(accountSid, authToken)

    const call = await client.calls.create({
      url: 'http://demo.twilio.com/docs/voice.xml',
      to,
      from: fromNumber,
    })

    return NextResponse.json({
      success: true,
      sid: call.sid,
      status: call.status,
      message: `Call initiated to ${name || to}`,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
