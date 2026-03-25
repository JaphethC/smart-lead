import { NextRequest, NextResponse } from 'next/server'
import { query, queryOne } from '@/lib/db'
import { analyzeAgentNote, mergeIntoMemory, PersonaExtraction } from '@/lib/personaEngine'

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

    const lead = await queryOne<Lead>(
      `SELECT name, context_memory FROM leads WHERE id = $1`,
      [params.id]
    )

    const existingMemory = (lead?.context_memory as Record<string, unknown>) || {}
    const timestamp = new Date().toISOString()

    // Store the note first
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

    // Analyze the note with Gemini — extracts ALL intelligence fields
    const extracted = await analyzeAgentNote(text, lead?.name, existingMemory)

    // Merge ALL extracted fields into the existing memory
    const merged = mergeIntoMemory(existingMemory, extracted as PersonaExtraction)

    // Persist the fully merged memory (preserving agent_notes already saved above)
    await query(
      `UPDATE leads
       SET context_memory = context_memory || $2::jsonb,
       updated_at = NOW()
       WHERE id = $1`,
      [params.id, JSON.stringify(merged)]
    )

    return NextResponse.json({ ok: true, analysis: extracted })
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
         COALESCE(
           (SELECT jsonb_agg(note) FROM jsonb_array_elements(COALESCE(context_memory->'agent_notes', '[]')) AS note WHERE note->>'timestamp' != $2),
           '[]'
         )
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
