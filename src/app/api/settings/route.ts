import { NextRequest, NextResponse } from 'next/server'
import { queryOne, query } from '@/lib/db'

async function getSetting(key: string): Promise<string | null> {
  const row = await queryOne<{ value: string }>(
    `SELECT value FROM settings WHERE key = $1`,
    [key]
  )
  return row?.value ?? null
}

export async function GET() {
  try {
    const [agentPhone, criticalEnabled, criticalWindowMins] = await Promise.all([
      getSetting('agent_phone'),
      getSetting('critical_alerts_enabled'),
      getSetting('critical_window_minutes'),
    ])

    return NextResponse.json({
      agent_phone: agentPhone || process.env.AGENT_PHONE_NUMBER || '',
      critical_alerts_enabled: criticalEnabled !== 'false',
      critical_window_minutes: criticalWindowMins ? parseInt(criticalWindowMins, 10) : 5,
      twilio_phone_number: process.env.TWILIO_PHONE_NUMBER || '',
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json()

    const upsert = async (key: string, value: string) => {
      await query(
        `INSERT INTO settings (key, value, updated_at)
         VALUES ($1, $2, NOW())
         ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = NOW()`,
        [key, value]
      )
    }

    if (typeof body.agent_phone === 'string') {
      await upsert('agent_phone', body.agent_phone.trim().replace(/\s/g, ''))
    }

    if (typeof body.critical_alerts_enabled === 'boolean') {
      await upsert('critical_alerts_enabled', body.critical_alerts_enabled ? 'true' : 'false')
    }

    if (typeof body.critical_window_minutes === 'number') {
      const clamped = Math.max(1, Math.min(120, Math.round(body.critical_window_minutes)))
      await upsert('critical_window_minutes', String(clamped))
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
