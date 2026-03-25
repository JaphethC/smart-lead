import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { name, email, phone, type, location, budget, status } = body

    if (!name || !email || !phone) {
      return NextResponse.json({ error: 'Name, email, and phone are required' }, { status: 400 })
    }

    const id = `${name.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`

    const result = await query(
      `INSERT INTO leads (id, name, email, phone, lead_type, location, budget, status, created_at, updated_at, contact_count, context_memory)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW(), 0, $9)
       RETURNING *`,
      [
        id,
        name,
        email,
        phone,
        type || 'New Lead',
        location || null,
        budget || null,
        status || 'NEW',
        JSON.stringify({
          facts: [],
          budget: budget || null,
          neighborhoods: [],
          specific_needs: [],
          suggested_tips: [],
          transcript_highlights: [],
          sentiment_label: null,
          strategy_tip: null,
          memory_nuggets: [],
          agent_notes: [],
        }),
      ]
    )

    return NextResponse.json({ ok: true, lead: result[0] })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
