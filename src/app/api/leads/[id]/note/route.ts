import { NextRequest, NextResponse } from 'next/server'
import { query, queryOne } from '@/lib/db'
import { analyzeAgentNote } from '@/lib/personaEngine'

interface Lead {
  name: string
  context_memory?: Record<string, unknown>
}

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

    // Get lead name and existing memory for AI context
    const lead = await queryOne<Lead>(
      `SELECT name, context_memory FROM leads WHERE id = $1`,
      [params.id]
    )

    const timestamp = new Date().toISOString()

    // Store the note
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
          timestamp,
        }]),
      ]
    )

    // Analyze the note with Gemini and get suggested tips
    const analysis = await analyzeAgentNote(
      text,
      lead?.name,
      lead?.context_memory as Record<string, unknown>
    )

    // Merge tips into context_memory if we got any
    if (analysis.suggested_tips.length > 0) {
      const existingTips = (lead?.context_memory?.suggested_tips as string[]) || []
      const newTips = [...analysis.suggested_tips, ...existingTips].slice(0, 5) // Keep top 5 tips

      await query(
        `UPDATE leads
         SET context_memory = jsonb_set(
           COALESCE(context_memory, '{}'),
           '{suggested_tips}',
           $2::jsonb
         ),
         updated_at = NOW()
         WHERE id = $1`,
        [params.id, JSON.stringify(newTips)]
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
