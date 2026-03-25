import { NextResponse } from 'next/server'
import { query } from '@/lib/db'

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000
const FIVE_MIN_MS = 5 * 60 * 1000
const AVG_COMMISSION = 7500

export async function GET() {
  try {
    const rows = await query<{
      id: string
      name: string
      status: string
      last_contacted_at: string | null
      contact_count: number
      created_at: string
    }>(`
      SELECT id, name, status, last_contacted_at, contact_count, created_at
      FROM leads
    `)

    const now = Date.now()
    let staleCount = 0
    let criticalCount = 0
    const criticalLeads: { id: string; name: string; elapsedMs: number }[] = []

    for (const row of rows) {
      const lastContactedAt = row.last_contacted_at
      const contactCount = row.contact_count ?? 0
      const createdAt = row.created_at ? new Date(row.created_at).getTime() : now

      let isStale = false
      if (lastContactedAt) {
        isStale = now - new Date(lastContactedAt).getTime() > THREE_DAYS_MS
      } else {
        isStale = now - createdAt > THREE_DAYS_MS
      }

      if (isStale) staleCount++

      const neverContacted = contactCount === 0
      const elapsedSinceCreation = now - createdAt
      if (neverContacted && elapsedSinceCreation > FIVE_MIN_MS && elapsedSinceCreation < 24 * 60 * 60 * 1000) {
        criticalCount++
        criticalLeads.push({ id: row.id, name: row.name, elapsedMs: elapsedSinceCreation })
      }
    }

    const atRiskCount = staleCount + criticalCount
    const commissionAtRisk = atRiskCount * AVG_COMMISSION

    return NextResponse.json({
      staleCount,
      criticalCount,
      atRiskCount,
      commissionAtRisk,
      criticalLeads,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
