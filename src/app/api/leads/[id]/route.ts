import { NextRequest, NextResponse } from 'next/server'
import { queryOne } from '@/lib/db'

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const lead = await queryOne(
      `SELECT id, name, phone, email, status, lead_type, location, budget,
              sentiment, sentiment_pct, score, commission, pre_approved,
              viewing_property, touch_points, match_pct, context_memory,
              updated_at
       FROM leads WHERE id = $1`,
      [params.id]
    )
    if (!lead) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return NextResponse.json(lead)
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
