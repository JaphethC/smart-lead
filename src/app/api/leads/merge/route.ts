/**
 * /api/leads/merge
 * ───────────────
 * Merges multiple leads into a single lead.
 * Combines context_memory, preserves contact history, and archives merged leads.
 */

import { NextRequest, NextResponse } from 'next/server'
import { query, queryOne } from '@/lib/db'

export const dynamic = 'force-dynamic'

interface MergeRequest {
  keepLeadId: string // The lead to keep
  mergeLeadIds: string[] // Leads to merge into keepLeadId
  newData?: {
    name?: string
    email?: string
    phone?: string
  }
}

interface Lead {
  id: string
  name: string
  email: string
  phone: string
  context_memory: Record<string, unknown>
}

function mergeMemory(memories: Record<string, unknown>[]): Record<string, unknown> {
  const merged: Record<string, unknown> = {
    facts: [],
    neighborhoods: [],
    specific_needs: [],
    memory_nuggets: [],
    suggested_tips: [],
    transcript_highlights: [],
    agent_notes: [],
  }

  memories.forEach((mem) => {
    if (mem.facts && Array.isArray(mem.facts)) {
      const existing = Array.isArray(merged.facts) ? (merged.facts as string[]) : []
      merged.facts = Array.from(new Set([...existing, ...(mem.facts as string[])]))
    }
    if (mem.neighborhoods && Array.isArray(mem.neighborhoods)) {
      const existing = Array.isArray(merged.neighborhoods) ? (merged.neighborhoods as string[]) : []
      merged.neighborhoods = Array.from(new Set([...existing, ...(mem.neighborhoods as string[])]))
    }
    if (mem.specific_needs && Array.isArray(mem.specific_needs)) {
      const existing = Array.isArray(merged.specific_needs) ? (merged.specific_needs as string[]) : []
      merged.specific_needs = Array.from(new Set([...existing, ...(mem.specific_needs as string[])]))
    }
    if (mem.memory_nuggets && Array.isArray(mem.memory_nuggets)) {
      const existing = Array.isArray(merged.memory_nuggets) ? (merged.memory_nuggets as string[]) : []
      merged.memory_nuggets = Array.from(new Set([...existing, ...(mem.memory_nuggets as string[])]))
    }
    if (mem.suggested_tips && Array.isArray(mem.suggested_tips)) {
      merged.suggested_tips = Array.isArray(mem.suggested_tips) ? mem.suggested_tips : []
    }
    if (mem.transcript_highlights && Array.isArray(mem.transcript_highlights)) {
      const existing = Array.isArray(merged.transcript_highlights) ? (merged.transcript_highlights as string[]) : []
      merged.transcript_highlights = Array.from(new Set([...existing, ...(mem.transcript_highlights as string[])]))
    }
    if (mem.agent_notes && Array.isArray(mem.agent_notes)) {
      const existing = Array.isArray(merged.agent_notes) ? (merged.agent_notes as object[]) : []
      merged.agent_notes = existing.concat(mem.agent_notes as object[])
    }

    // Scalar fields: use most recent non-null value
    if (mem.budget) merged.budget = mem.budget
    if (mem.intent) merged.intent = mem.intent
    if (mem.urgency) merged.urgency = mem.urgency
    if (mem.financing_status) merged.financing_status = mem.financing_status
    if (mem.sentiment_label) merged.sentiment_label = mem.sentiment_label
    if (mem.strategy_tip) merged.strategy_tip = mem.strategy_tip
  })

  // Limit arrays to 20 items
  for (const key of ['facts', 'neighborhoods', 'specific_needs', 'memory_nuggets', 'transcript_highlights']) {
    if (Array.isArray(merged[key])) {
      merged[key] = (merged[key] as unknown[]).slice(0, 20)
    }
  }

  return merged
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as MergeRequest
    const { keepLeadId, mergeLeadIds, newData } = body

    if (!keepLeadId || !mergeLeadIds || mergeLeadIds.length === 0) {
      return NextResponse.json({ error: 'keepLeadId and mergeLeadIds required' }, { status: 400 })
    }

    // Fetch all leads involved
    const keeps = await queryOne<Lead>(
      `SELECT id, name, email, phone, context_memory FROM leads WHERE id = $1`,
      [keepLeadId]
    )
    if (!keeps) {
      return NextResponse.json({ error: 'Keep lead not found' }, { status: 404 })
    }

    const toMerge = await query<Lead>(
      `SELECT id, name, email, phone, context_memory FROM leads WHERE id = ANY($1)`,
      [mergeLeadIds]
    )

    // Combine all memories
    const allMemories = [keeps.context_memory as Record<string, unknown>]
      .concat((toMerge.map((l) => l.context_memory) as Record<string, unknown>[]))
      .filter((m) => m && typeof m === 'object')

    const mergedMemory = mergeMemory(allMemories)

    // Update the keep lead
    const finalName = newData?.name || keeps.name
    const finalEmail = newData?.email || keeps.email
    const finalPhone = newData?.phone || keeps.phone

    await query(
      `UPDATE leads
       SET name = $1,
           email = $2,
           phone = $3,
           context_memory = $4::jsonb,
           updated_at = NOW()
       WHERE id = $5`,
      [finalName, finalEmail, finalPhone, JSON.stringify(mergedMemory), keepLeadId]
    )

    // Mark merged leads as archived (set status to 'MERGED')
    if (mergeLeadIds.length > 0) {
      await query(
        `UPDATE leads
         SET status = 'MERGED',
             updated_at = NOW()
         WHERE id = ANY($1)`,
        [mergeLeadIds]
      )
    }

    console.log(
      `[merge] Merged ${mergeLeadIds.length} lead(s) into ${keepLeadId}. ` +
        `Combined memory: ${Object.keys(mergedMemory).length} fields`
    )

    return NextResponse.json({
      ok: true,
      keepLeadId,
      mergedCount: mergeLeadIds.length,
      mergedMemory,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    console.error('[merge] Error:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
