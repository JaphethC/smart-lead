/**
 * /api/leads/duplicates
 * ────────────────────
 * Finds potential duplicate leads based on name, email, or phone.
 * Returns groups of leads that likely refer to the same person.
 */

import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'

export const dynamic = 'force-dynamic'

interface DuplicateGroup {
  matchType: 'name' | 'email' | 'phone'
  leads: Array<{
    id: string
    name: string
    email: string
    phone: string
    createdAt: string
  }>
}

export async function GET(_req: NextRequest) {
  try {
    // Get all leads
    const allLeads = await query<{
      id: string
      name: string
      email: string
      phone: string
      created_at: string
    }>(`
      SELECT id, name, email, phone, created_at
      FROM leads
      ORDER BY name, created_at
    `)

    const duplicateGroups: DuplicateGroup[] = []
    const processedIds = new Set<string>()

    // Find duplicates by name
    const byName = new Map<string, typeof allLeads>()
    allLeads.forEach((lead) => {
      const key = lead.name.toLowerCase().trim()
      if (!byName.has(key)) byName.set(key, [])
      byName.get(key)!.push(lead)
    })

    byName.forEach((group, name) => {
      if (group.length > 1 && !group.every((l) => processedIds.has(l.id))) {
        duplicateGroups.push({
          matchType: 'name',
          leads: group.map((l) => ({
            id: l.id,
            name: l.name,
            email: l.email,
            phone: l.phone,
            createdAt: l.created_at,
          })),
        })
        group.forEach((l) => processedIds.add(l.id))
      }
    })

    // Find duplicates by email (non-empty)
    const byEmail = new Map<string, typeof allLeads>()
    allLeads.forEach((lead) => {
      if (lead.email?.trim()) {
        const key = lead.email.toLowerCase().trim()
        if (!byEmail.has(key)) byEmail.set(key, [])
        byEmail.get(key)!.push(lead)
      }
    })

    byEmail.forEach((group, email) => {
      if (group.length > 1 && !group.every((l) => processedIds.has(l.id))) {
        duplicateGroups.push({
          matchType: 'email',
          leads: group.map((l) => ({
            id: l.id,
            name: l.name,
            email: l.email,
            phone: l.phone,
            createdAt: l.created_at,
          })),
        })
        group.forEach((l) => processedIds.add(l.id))
      }
    })

    // Find duplicates by phone (non-empty)
    const byPhone = new Map<string, typeof allLeads>()
    allLeads.forEach((lead) => {
      if (lead.phone?.trim()) {
        const key = lead.phone
          .toLowerCase()
          .trim()
          .replace(/\D/g, '')
          .slice(-10) // Last 10 digits
        if (!byPhone.has(key)) byPhone.set(key, [])
        byPhone.get(key)!.push(lead)
      }
    })

    byPhone.forEach((group) => {
      if (group.length > 1 && !group.every((l) => processedIds.has(l.id))) {
        duplicateGroups.push({
          matchType: 'phone',
          leads: group.map((l) => ({
            id: l.id,
            name: l.name,
            email: l.email,
            phone: l.phone,
            createdAt: l.created_at,
          })),
        })
        group.forEach((l) => processedIds.add(l.id))
      }
    })

    return NextResponse.json({ duplicateGroups })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    console.error('[duplicates] Error:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
