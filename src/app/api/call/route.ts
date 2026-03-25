import { NextRequest, NextResponse } from 'next/server'
import { initiateCallBridge } from '@/services/voiceService'

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { to, name, leadId, agentPhone } = body

  if (!to) {
    return NextResponse.json({ error: 'Lead phone number (to) required' }, { status: 400 })
  }

  try {
    const result = await initiateCallBridge({
      leadPhone: to,
      leadName: name || to,
      leadId: leadId || '',
      agentPhone: agentPhone || '',
    })

    return NextResponse.json(result)
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
