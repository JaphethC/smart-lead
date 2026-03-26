/**
 * /api/leads/[id]/contact-info
 * ────────────────────────────
 * Updates contact information for a lead (phone, email, location).
 */

import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json()
    const { phone, email, location } = body

    const updates: Record<string, unknown> = {}
    if (phone !== undefined) updates.phone = phone
    if (email !== undefined) updates.email = email
    if (location !== undefined) updates.location = location

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 })
    }

    const setClauses = Object.keys(updates)
      .map((key, i) => `${key} = $${i + 1}`)
      .join(', ')
    const values = Object.values(updates)

    await query(
      `UPDATE leads SET ${setClauses}, updated_at = NOW() WHERE id = $${values.length + 1}`,
      [...values, params.id]
    )

    return NextResponse.json({ ok: true })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
