import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    let method: string | null = null
    let note: string | null = null

    try {
      const body = await req.json()
      method = body.method || null
      note = body.note?.trim() || null
    } catch {
    }

    await query(
      `UPDATE leads
       SET last_contacted_at = NOW(),
           contact_count = contact_count + 1,
           updated_at = NOW()
       WHERE id = $1`,
      [params.id]
    )

    if (note) {
      await query(
        `UPDATE leads
         SET context_memory = jsonb_set(
           COALESCE(context_memory, '{}'),
           '{agent_notes}',
           COALESCE(context_memory->'agent_notes', '[]') || $2::jsonb
         ),
         updated_at = NOW()
         WHERE id = $1`,
        [
          params.id,
          JSON.stringify([{
            text: note,
            method: method || 'manual',
            timestamp: new Date().toISOString(),
          }]),
        ]
      )
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json()
    const deleteType = body.type // 'all' to delete the most recent contact

    if (deleteType === 'all') {
      // Decrement contact count and optionally clear last_contacted_at if no more contacts
      await query(
        `UPDATE leads
         SET contact_count = GREATEST(contact_count - 1, 0),
             last_contacted_at = CASE WHEN contact_count <= 1 THEN NULL ELSE last_contacted_at END,
             updated_at = NOW()
         WHERE id = $1`,
        [params.id]
      )
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
