import { NextRequest, NextResponse } from 'next/server'
import { queryOne } from '@/lib/db'
import { extractMemoryFromEmail } from '@/lib/gemini'

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || ''
    let from = ''
    let subject = ''
    let body = ''

    if (contentType.includes('application/json')) {
      const json = await req.json()
      from = json.from || ''
      subject = json.subject || ''
      body = json.text || json.body || ''
    } else {
      // SendGrid Inbound Parse sends multipart/form-data
      const formData = await req.formData()
      from = String(formData.get('from') || '')
      subject = String(formData.get('subject') || '')
      body = String(formData.get('text') || formData.get('html') || '')
    }

    // Extract sender email from "Name <email>" format
    const emailMatch = from.match(/<([^>]+)>/) || from.match(/([^\s]+@[^\s]+)/)
    const senderEmail = emailMatch?.[1] || from.trim()

    if (!senderEmail) {
      return NextResponse.json({ error: 'No sender email found' }, { status: 400 })
    }

    // Find lead by email
    const lead = await queryOne<{
      id: string
      name: string
      context_memory: Record<string, unknown>
    }>(
      `SELECT id, name, context_memory FROM leads WHERE LOWER(email) = LOWER($1)`,
      [senderEmail]
    )

    if (!lead) {
      console.log(`No lead found for email: ${senderEmail}`)
      return NextResponse.json({ received: true, matched: false })
    }

    const emailContent = `Subject: ${subject}\n\n${body}`
    const extracted = await extractMemoryFromEmail(emailContent, lead.name)

    const existing = (lead.context_memory as Record<string, unknown>) || {}
    const merged = {
      facts: mergeArrays(existing.facts, extracted.facts),
      budget: extracted.budget || existing.budget || null,
      neighborhoods: mergeArrays(existing.neighborhoods, extracted.neighborhoods),
      specific_needs: mergeArrays(existing.specific_needs, extracted.specific_needs),
      suggested_tips: extracted.suggested_tips.length
        ? extracted.suggested_tips
        : (existing.suggested_tips || []),
      transcript_highlights: existing.transcript_highlights || [],
    }

    const { query } = await import('@/lib/db')
    await query(
      `UPDATE leads SET context_memory = $1::jsonb, updated_at = NOW() WHERE id = $2`,
      [JSON.stringify(merged), lead.id]
    )

    return NextResponse.json({
      success: true,
      lead_id: lead.id,
      lead_name: lead.name,
      extracted,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    console.error('Email webhook error:', msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

function mergeArrays(existing: unknown, incoming: unknown): string[] {
  const base = Array.isArray(existing) ? (existing as string[]) : []
  const next = Array.isArray(incoming) ? (incoming as string[]) : []
  return [...new Set([...base, ...next])].slice(0, 20)
}
