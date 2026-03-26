import { NextResponse } from 'next/server'
import { query } from '@/lib/db'

interface AgentNote {
  text: string
  method: string
  timestamp: string
}

interface TranscriptRecord {
  text: string
  timestamp: string
}

interface ActivityEvent {
  id: string
  leadId: string
  leadName: string
  leadEmail: string
  type: 'call' | 'email' | 'note' | 'contact' | 'transcript' | 'manual'
  method?: string
  note?: string
  transcript?: string
  timestamp: string
}

export async function GET() {
  try {
    const rows = await query<{
      id: string
      name: string
      email: string | null
      context_memory: {
        agent_notes?: AgentNote[]
        transcript_highlights?: (string | TranscriptRecord)[]
      } | null
      last_contacted_at: string | null
      contact_count: number
      created_at: string
    }>(
      `SELECT id, name, email, context_memory, last_contacted_at, contact_count, created_at
       FROM leads
       ORDER BY last_contacted_at DESC NULLS LAST`
    )

    const events: ActivityEvent[] = []

    for (const row of rows) {
      const mem = row.context_memory || {}

      // Extract agent_notes as events
      if (Array.isArray(mem.agent_notes)) {
        for (const note of mem.agent_notes as AgentNote[]) {
          const method = (note.method || 'manual').toLowerCase()
          let type: ActivityEvent['type'] = 'manual'
          if (method.includes('call') || method === 'phone') type = 'call'
          else if (method.includes('email')) type = 'email'
          else if (method.includes('text') || method.includes('chat')) type = 'note'

          events.push({
            id: `${row.id}-note-${note.timestamp}`,
            leadId: row.id,
            leadName: row.name,
            leadEmail: row.email || '',
            type,
            method: note.method,
            note: note.text,
            timestamp: note.timestamp,
          })
        }
      }

      // Extract transcript_highlights as events
      if (Array.isArray(mem.transcript_highlights)) {
        let transcriptIdx = 0
        for (const highlight of mem.transcript_highlights as (string | TranscriptRecord)[]) {
          const record = typeof highlight === 'string'
            ? { text: highlight, timestamp: row.last_contacted_at || row.created_at }
            : highlight

          if (record.text && record.timestamp) {
            events.push({
              id: `${row.id}-transcript-${transcriptIdx}-${record.timestamp}`,
              leadId: row.id,
              leadName: row.name,
              leadEmail: row.email || '',
              type: 'transcript',
              transcript: record.text,
              timestamp: record.timestamp,
            })
            transcriptIdx++
          }
        }
      }

      // If lead has contacts but no agent_notes, synthesize a contact event
      const hasNotes = Array.isArray(mem.agent_notes) && mem.agent_notes.length > 0
      if (!hasNotes && row.last_contacted_at && row.contact_count > 0) {
        events.push({
          id: `${row.id}-contact-${row.last_contacted_at}`,
          leadId: row.id,
          leadName: row.name,
          leadEmail: row.email || '',
          type: 'contact',
          note: `${row.contact_count} contact${row.contact_count !== 1 ? 's' : ''} logged`,
          timestamp: row.last_contacted_at,
        })
      }
    }

    // Sort newest first
    events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())

    return NextResponse.json(events)
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'DB error'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
