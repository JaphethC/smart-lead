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
