import { NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { Lead } from '@/lib/leads'

export async function GET() {
  try {
    const rows = await query<{
      id: string
      name: string
      phone: string | null
      email: string | null
      status: string
      lead_type: string | null
      location: string | null
      budget: string | null
      sentiment: string | null
      sentiment_pct: number | null
      score: number | null
      commission: string | null
      pre_approved: string | null
      viewing_property: string | null
      touch_points: number | null
      match_pct: number | null
    }>(`
      SELECT id, name, phone, email, status, lead_type, location, budget,
             sentiment, sentiment_pct, score, commission, pre_approved,
             viewing_property, touch_points, match_pct
      FROM leads
      ORDER BY
        CASE status WHEN 'HOT' THEN 1 WHEN 'WARM' THEN 2 ELSE 3 END,
        updated_at DESC
    `)

    // Transform snake_case database columns to camelCase interface fields
    const leads: Lead[] = rows.map((row) => ({
      id: row.id,
      name: row.name,
      phone: row.phone || '',
      email: row.email || '',
      status: (row.status as 'HOT' | 'WARM' | 'NEW') || 'NEW',
      type: row.lead_type || '',
      location: row.location || undefined,
      budget: row.budget || undefined,
      sentiment: row.sentiment || undefined,
      sentimentPct: row.sentiment_pct || undefined,
      score: row.score || undefined,
      commission: row.commission || undefined,
      preApproved: row.pre_approved || undefined,
      viewingProperty: row.viewing_property || undefined,
      touchpoints: row.touch_points || undefined,
      matchPct: row.match_pct || undefined,
    }))

    return NextResponse.json(leads)
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
