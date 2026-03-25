import { NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { Lead } from '@/lib/leads'

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000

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
      last_contacted_at: string | null
      contact_count: number
      created_at: string
    }>(`
      SELECT id, name, phone, email, status, lead_type, location, budget,
             sentiment, sentiment_pct, score, commission, pre_approved,
             viewing_property, touch_points, match_pct,
             last_contacted_at, contact_count, created_at
      FROM leads
      ORDER BY
        CASE status WHEN 'HOT' THEN 1 WHEN 'WARM' THEN 2 ELSE 3 END,
        updated_at DESC
    `)

    const now = Date.now()
    const leads: Lead[] = rows.map((row) => {
      const lastContactedAt = row.last_contacted_at
      const contactCount = row.contact_count ?? 0

      let isStale = false
      if (lastContactedAt) {
        isStale = now - new Date(lastContactedAt).getTime() > THREE_DAYS_MS
      } else {
        const createdAt = row.created_at ? new Date(row.created_at).getTime() : now
        isStale = now - createdAt > THREE_DAYS_MS
      }

      return {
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
        lastContactedAt: lastContactedAt || null,
        contactCount,
        isStale,
        createdAt: row.created_at,
      }
    })

    return NextResponse.json(leads)
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
