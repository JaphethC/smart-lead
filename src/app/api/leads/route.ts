import { NextResponse } from 'next/server'
import { query } from '@/lib/db'

export async function GET() {
  try {
    const leads = await query(`
      SELECT id, name, phone, email, status, lead_type, location, budget,
             sentiment, sentiment_pct, score, commission, pre_approved,
             viewing_property, touch_points, match_pct, context_memory,
             updated_at
      FROM leads
      ORDER BY
        CASE status WHEN 'HOT' THEN 1 WHEN 'WARM' THEN 2 ELSE 3 END,
        updated_at DESC
    `)
    return NextResponse.json(leads)
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
