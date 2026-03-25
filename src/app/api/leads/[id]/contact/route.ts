import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'

export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await query(
      `UPDATE leads
       SET last_contacted_at = NOW(),
           contact_count = contact_count + 1,
           updated_at = NOW()
       WHERE id = $1`,
      [params.id]
    )
    return NextResponse.json({ ok: true })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
