import { NextRequest, NextResponse } from 'next/server'
import { queryOne, query } from '@/lib/db'

const STYLE_KEY = 'email_style_samples'
const MAX_SAMPLES = 10

export interface EmailSample {
  subject: string
  body: string
  sentAt: string
  leadName: string
}

export async function GET() {
  try {
    const row = await queryOne<{ value: string }>(
      `SELECT value FROM settings WHERE key = $1`,
      [STYLE_KEY]
    )
    const samples: EmailSample[] = row?.value ? JSON.parse(row.value) : []
    return NextResponse.json({ samples })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const { subject, body, leadName } = await req.json()
    if (!body) return NextResponse.json({ error: 'Body required' }, { status: 400 })

    const row = await queryOne<{ value: string }>(
      `SELECT value FROM settings WHERE key = $1`,
      [STYLE_KEY]
    )
    const existing: EmailSample[] = row?.value ? JSON.parse(row.value) : []

    const newSample: EmailSample = {
      subject: subject || '',
      body,
      leadName: leadName || '',
      sentAt: new Date().toISOString(),
    }

    const updated = [newSample, ...existing].slice(0, MAX_SAMPLES)

    await query(
      `INSERT INTO settings (key, value, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = NOW()`,
      [STYLE_KEY, JSON.stringify(updated)]
    )

    return NextResponse.json({ ok: true, count: updated.length })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
