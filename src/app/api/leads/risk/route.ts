import { NextResponse } from 'next/server'
import { query, queryOne } from '@/lib/db'

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000
const AVG_COMMISSION = 7500

async function getSettingValue(key: string): Promise<string | null> {
  const row = await queryOne<{ value: string }>(`SELECT value FROM settings WHERE key = $1`, [key])
  return row?.value ?? null
}

export async function GET() {
  try {
    const [criticalEnabledRaw, criticalWindowRaw] = await Promise.all([
      getSettingValue('critical_alerts_enabled'),
      getSettingValue('critical_window_minutes'),
    ])

    const criticalEnabled = criticalEnabledRaw !== 'false'
    const windowMs = Math.max(1, parseInt(criticalWindowRaw ?? '5', 10)) * 60 * 1000

    const rows = await query<{
      id: string
      name: string
      status: string
      last_contacted_at: string | null
      contact_count: number
      created_at: string
    }>(`SELECT id, name, status, last_contacted_at, contact_count, created_at FROM leads`)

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

      if (criticalEnabled) {
        const neverContacted = contactCount === 0
        const elapsedSinceCreation = now - createdAt
        if (neverContacted && elapsedSinceCreation > windowMs && elapsedSinceCreation < 24 * 60 * 60 * 1000) {
          criticalCount++
          criticalLeads.push({ id: row.id, name: row.name, elapsedMs: elapsedSinceCreation })
        }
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
      criticalEnabled,
      windowMinutes: Math.round(windowMs / 60000),
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
