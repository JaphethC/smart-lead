import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json()
    const text = body.text?.trim()
    if (!text) {
      return NextResponse.json({ error: 'note text required' }, { status: 400 })
    }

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
          text,
          method: 'note',
          timestamp: new Date().toISOString(),
        }]),
      ]
    )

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
    const timestamp = body.timestamp

    if (!timestamp) {
      return NextResponse.json({ error: 'timestamp required' }, { status: 400 })
    }

    // Remove note by timestamp from agent_notes array
    await query(
      `UPDATE leads
       SET context_memory = jsonb_set(
         COALESCE(context_memory, '{}'),
         '{agent_notes}',
         (SELECT jsonb_agg(note) FROM jsonb_array_elements(COALESCE(context_memory->'agent_notes', '[]')) AS note WHERE note->>'timestamp' != $2)
       ),
       updated_at = NOW()
       WHERE id = $1`,
      [params.id, timestamp]
    )

    return NextResponse.json({ ok: true })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
