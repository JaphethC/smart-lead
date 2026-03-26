import { NextRequest, NextResponse } from 'next/server'
import { queryOne, query } from '@/lib/db'
import { enrichLead, needsEnrichment } from '@/lib/localIntelEngine'

interface LeadRow {
  id: string
  name: string
  context_memory: Record<string, unknown>
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params
  const body = await req.json().catch(() => ({}))
  const force = body.force === true

  try {
    const lead = await queryOne<LeadRow>(
      `SELECT id, name, context_memory FROM leads WHERE id = $1`,
      [id]
    )
    if (!lead) {
      return NextResponse.json({ error: 'Lead not found' }, { status: 404 })
    }

    const mem = (lead.context_memory || {}) as Record<string, unknown>
    const enrichedAt = mem.intel_enriched_at as string | undefined

    // Skip if recently enriched (unless forced)
    if (!force && !needsEnrichment(enrichedAt, 12)) {
      return NextResponse.json({
        skipped: true,
        reason: 'Enriched within last 12 hours',
        enriched_at: enrichedAt,
      })
    }

    console.log(`[LocalIntel] Enriching lead: ${lead.name}`)

    const result = await enrichLead(lead.name, {
      facts: Array.isArray(mem.facts) ? (mem.facts as string[]) : [],
      specific_needs: Array.isArray(mem.specific_needs) ? (mem.specific_needs as string[]) : [],
      memory_nuggets: Array.isArray(mem.memory_nuggets) ? (mem.memory_nuggets as string[]) : [],
      neighborhoods: Array.isArray(mem.neighborhoods) ? (mem.neighborhoods as string[]) : [],
      property_interest: (mem.property_interest as string) || null,
      urgency: (mem.urgency as string) || null,
    })

    console.log(
      `[LocalIntel] ${lead.name}: ${result.stale_facts.length} stale facts, ${result.local_intel.length} intel sections`
    )

    // Merge into existing context_memory (preserve all other fields)
    const updatedMemory = {
      ...mem,
      stale_facts: result.stale_facts,
      local_intel: result.local_intel,
      intel_enriched_at: result.enriched_at,
    }

    await query(
      `UPDATE leads SET context_memory = $1::jsonb, updated_at = NOW() WHERE id = $2`,
      [JSON.stringify(updatedMemory), id]
    )

    return NextResponse.json({
      success: true,
      stale_facts: result.stale_facts.length,
      local_intel: result.local_intel.length,
      enriched_at: result.enriched_at,
    })
  } catch (err) {
    console.error('[LocalIntel] Enrichment failed:', err)
    return NextResponse.json(
      { error: 'Enrichment failed', details: String(err) },
      { status: 500 }
    )
  }
}

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params

  const lead = await queryOne<LeadRow>(
    `SELECT id, name, context_memory FROM leads WHERE id = $1`,
    [id]
  )
  if (!lead) {
    return NextResponse.json({ error: 'Lead not found' }, { status: 404 })
  }

  const mem = (lead.context_memory || {}) as Record<string, unknown>
  return NextResponse.json({
    stale_facts: mem.stale_facts || [],
    local_intel: mem.local_intel || [],
    intel_enriched_at: mem.intel_enriched_at || null,
  })
}
