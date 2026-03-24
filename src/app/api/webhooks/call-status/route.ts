import { NextRequest, NextResponse } from 'next/server'

/**
 * Twilio status callback — logs call completion.
 * Minimal implementation; extend to update lead activity log if needed.
 */
export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || ''
    let status = ''
    let sid = ''

    if (contentType.includes('application/json')) {
      const json = await req.json()
      status = json.CallStatus || ''
      sid = json.CallSid || ''
    } else {
      const formData = await req.formData()
      status = String(formData.get('CallStatus') || '')
      sid = String(formData.get('CallSid') || '')
    }

    console.log(`[call-status] CallSid=${sid} Status=${status}`)
    return NextResponse.json({ received: true })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
