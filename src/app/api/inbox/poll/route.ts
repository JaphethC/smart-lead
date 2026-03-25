import { NextResponse } from 'next/server'
import { pollInboxNow } from '@/services/emailService'

export async function POST() {
  try {
    await pollInboxNow()
    return NextResponse.json({ ok: true, message: 'Inbox polled' })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
