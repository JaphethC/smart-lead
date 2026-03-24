import { NextRequest, NextResponse } from 'next/server'
import { queryOne, query } from '@/lib/db'

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const row = await queryOne<{ context_memory: unknown; updated_at: string }>(
      `SELECT context_memory, updated_at FROM leads WHERE id = $1`,
      [params.id]
    )
    if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return NextResponse.json({
      context_memory: row.context_memory,
      updated_at: row.updated_at,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json()
    const existing = await queryOne<{ context_memory: Record<string, unknown> }>(
      `SELECT context_memory FROM leads WHERE id = $1`,
      [params.id]
    )
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    const current = (existing.context_memory as Record<string, unknown>) || {}

    const merged = {
      facts: mergeArrays(current.facts, body.facts),
      budget: body.budget || current.budget || null,
      neighborhoods: mergeArrays(current.neighborhoods, body.neighborhoods),
      specific_needs: mergeArrays(current.specific_needs, body.specific_needs),
      suggested_tips: body.suggested_tips?.length
        ? body.suggested_tips
        : (current.suggested_tips || []),
      transcript_highlights: mergeArrays(
        current.transcript_highlights,
        body.transcript_highlights
      ),
      sentiment_label: body.sentiment_label || current.sentiment_label || null,
      strategy_tip: body.strategy_tip || current.strategy_tip || null,
    }

    await query(
      `UPDATE leads
         SET context_memory = $1::jsonb, updated_at = NOW()
       WHERE id = $2`,
      [JSON.stringify(merged), params.id]
    )

    return NextResponse.json({ success: true, context_memory: merged })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

function mergeArrays(existing: unknown, incoming: unknown): string[] {
  const base = Array.isArray(existing) ? (existing as string[]) : []
  const next = Array.isArray(incoming) ? (incoming as string[]) : []
  const combined = [...base, ...next]
  return [...new Set(combined)].slice(0, 20)
}
