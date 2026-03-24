import { NextRequest, NextResponse } from 'next/server'
import { queryOne, query } from '@/lib/db'

export async function GET() {
  try {
    const agentPhone = await queryOne<{ value: string }>(
      `SELECT value FROM settings WHERE key = 'agent_phone'`
    )
    return NextResponse.json({
      agent_phone: agentPhone?.value || process.env.AGENT_PHONE_NUMBER || '',
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function PUT(req: NextRequest) {
  try {
    const { agent_phone } = await req.json()
    if (!agent_phone || typeof agent_phone !== 'string') {
      return NextResponse.json({ error: 'agent_phone required' }, { status: 400 })
    }

    const cleaned = agent_phone.trim().replace(/\s/g, '')

    await query(
      `INSERT INTO settings (key, value, updated_at)
       VALUES ('agent_phone', $1, NOW())
       ON CONFLICT (key) DO UPDATE SET value = $1, updated_at = NOW()`,
      [cleaned]
    )

    return NextResponse.json({ success: true, agent_phone: cleaned })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
