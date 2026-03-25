/**
 * Email Service  ─  IMAP Listener
 * ────────────────────────────────
 * Polls the agent's inbox every 5 minutes for UNSEEN messages.
 * Each email is classified and parsed by the Persona Engine, then
 * merged into the matching lead's Cognitive Core in PostgreSQL.
 *
 * Environment variables required:
 *   IMAP_HOST  – e.g. imap.gmail.com
 *   IMAP_USER  – e.g. agent@springfieldrealty.com
 *   IMAP_PASS  – app password or OAuth token
 *   IMAP_PORT  – optional, defaults to 993
 *   IMAP_TLS   – optional, "false" to disable (default: true)
 */

import { ImapFlow } from 'imapflow'
import { simpleParser } from 'mailparser'
import { Readable } from 'stream'
import { query, queryOne } from '@/lib/db'
import { analyzeEmail, mergeIntoMemory, type PersonaExtraction } from '@/lib/personaEngine'

// ─── Config ───────────────────────────────────────────────────────────────────

const POLL_INTERVAL_MS = 5 * 60 * 1000 // 5 minutes

function getImapConfig() {
  const host = process.env.IMAP_HOST
  const user = process.env.IMAP_USER
  const pass = process.env.IMAP_PASS

  if (!host || !user || !pass) {
    return null
  }

  return {
    host,
    port: parseInt(process.env.IMAP_PORT || '993', 10),
    secure: process.env.IMAP_TLS !== 'false',
    auth: { user, pass },
    logger: false as const,
  }
}

// ─── IMAP Fetch ───────────────────────────────────────────────────────────────

interface RawEmail {
  uid: number
  from: string
  subject: string
  body: string
}

async function fetchUnseenEmails(): Promise<RawEmail[]> {
  const config = getImapConfig()
  if (!config) return []

  const client = new ImapFlow(config)
  const emails: RawEmail[] = []

  try {
    await client.connect()
    const lock = await client.getMailboxLock('INBOX')

    try {
      // Search for UNSEEN messages first, but also check recent emails in case Gmail marks them as seen
      const unseenUids = await client.search({ seen: false })
      // Also get the last 50 emails to catch recently-received ones that might be marked seen
      const allUids = await client.search({ all: true })
      const recentUids = allUids.slice(-50)
      
      // Combine: prioritize unseen, but include recent emails
      const uidSet = new Set([...unseenUids, ...recentUids])
      const uids = Array.from(uidSet).sort((a, b) => b - a)

      console.log(`[EmailService] INBOX check: ${allUids.length} total, ${unseenUids.length} unseen, processing ${uids.length} recent`)

      if (uids.length === 0) return []

      for await (const msg of client.fetch(uids, { envelope: true, source: true })) {
        try {
          // Convert Buffer / AsyncIterable to readable stream for mailparser
          const source = msg.source
          const stream =
            source instanceof Buffer
              ? Readable.from(source)
              : Buffer.isBuffer(source)
              ? Readable.from(source as Buffer)
              : (source as unknown as Readable)

          const parsed = await simpleParser(stream)

          const from =
            parsed.from?.text ||
            (parsed.from?.value?.[0]
              ? `${parsed.from.value[0].name} <${parsed.from.value[0].address}>`
              : '')

          const body =
            parsed.text ||
            parsed.html?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() ||
            ''

          emails.push({
            uid: msg.uid,
            from,
            subject: parsed.subject || '(no subject)',
            body,
          })
        } catch (parseErr) {
          console.error('[EmailService] Failed to parse message uid=%d:', msg.uid, parseErr)
        }
      }

      // Mark fetched messages as \Seen
      if (uids.length > 0) {
        await client.messageFlagsAdd(uids, ['\\Seen'])
      }
    } finally {
      lock.release()
    }
  } finally {
    await client.logout()
  }

  return emails
}

// ─── Lead Lookup / Creation ───────────────────────────────────────────────────

interface LeadRow {
  id: string
  name: string
  context_memory: Record<string, unknown>
}

async function findLeadByEmail(emailAddress: string): Promise<LeadRow | null> {
  // Extract bare email from "Name <email@domain.com>" format
  const match = emailAddress.match(/<([^>]+)>/) || emailAddress.match(/([^\s]+@[^\s]+)/)
  const bare = (match?.[1] || emailAddress).trim().toLowerCase()

  return queryOne<LeadRow>(
    `SELECT id, name, context_memory FROM leads WHERE LOWER(email) = $1`,
    [bare]
  )
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48)
}

async function createNewLead(
  extraction: PersonaExtraction,
  rawFrom: string,
  existingMemory: Record<string, unknown>
): Promise<string> {
  let name = extraction.lead_name || rawFrom.split('<')[0].trim() || 'Unknown Lead'
  // Remove surrounding quotes from email header names
  name = name.replace(/^["']|["']$/g, '').trim()
  const baseSlug = slugify(name)

  // Ensure unique ID
  let slug = baseSlug
  let suffix = 0
  while (true) {
    const existing = await queryOne(`SELECT id FROM leads WHERE id = $1`, [slug])
    if (!existing) break
    suffix++
    slug = `${baseSlug}-${suffix}`
  }

  // Extract bare email address
  const emailMatch = rawFrom.match(/<([^>]+)>/) || rawFrom.match(/([^\s]+@[^\s]+)/)
  const email = emailMatch?.[1] || rawFrom.trim()

  await query(
    `INSERT INTO leads
       (id, name, email, phone, status, lead_type, budget, location, context_memory, created_at, updated_at)
     VALUES ($1, $2, $3, $4, 'NEW', $5, $6, $7, $8::jsonb, NOW(), NOW())`,
    [
      slug,
      name,
      email,
      extraction.lead_phone || null,
      extraction.intent
        ? `${extraction.intent.charAt(0).toUpperCase() + extraction.intent.slice(1)} Lead`
        : 'Inbound Lead',
      extraction.budget || null,
      extraction.neighborhoods[0] || null,
      JSON.stringify(existingMemory),
    ]
  )

  return slug
}

async function updateLeadMemory(leadId: string, memory: Record<string, unknown>): Promise<void> {
  await query(
    `UPDATE leads SET context_memory = $1::jsonb, updated_at = NOW() WHERE id = $2`,
    [JSON.stringify(memory), leadId]
  )
}

// ─── Process One Email ────────────────────────────────────────────────────────

async function processEmail(email: RawEmail): Promise<void> {
  const existing = await findLeadByEmail(email.from)

  let extraction: PersonaExtraction
  try {
    console.log(`[EmailService] Analyzing email from ${email.from.slice(0, 50)}...`)
    extraction = await analyzeEmail({
      from: email.from,
      subject: email.subject,
      body: email.body,
      existingMemory: existing?.context_memory as Partial<PersonaExtraction> | undefined,
      existingLeadName: existing?.name,
    })
    console.log(
      `[EmailService] Gemini classification: ${extraction.email_type} | ` +
        `sentiment: ${extraction.sentiment_label} | ` +
        `intent: ${extraction.intent}`
    )
  } catch (err) {
    console.error('[EmailService] Gemini extraction failed:', err)
    return
  }

  if (existing) {
    // ── Ongoing Conversation ──
    const merged = mergeIntoMemory(existing.context_memory || {}, extraction)
    await updateLeadMemory(existing.id, merged)
    console.log(`[EmailService] Conversation Updated: ${existing.name}`)
    console.log(
      `  → Sentiment: ${extraction.sentiment_label || 'N/A'} | ` +
        `Intent: ${extraction.intent || 'N/A'} | ` +
        `Budget: ${extraction.budget || 'N/A'}`
    )
    if (extraction.strategy_tip) {
      console.log(`  → Strategy Tip: ${extraction.strategy_tip}`)
    }
  } else {
    // ── New Lead ──
    const initialMemory = mergeIntoMemory({}, extraction)
    const newId = await createNewLead(extraction, email.from, initialMemory)
    console.log(`[EmailService] New Lead Detected: ${extraction.lead_name || email.from}`)
    console.log(
      `  → ID: ${newId} | ` +
        `Type: ${extraction.email_type} | ` +
        `Intent: ${extraction.intent || 'N/A'} | ` +
        `Budget: ${extraction.budget || 'N/A'}`
    )
    if (extraction.strategy_tip) {
      console.log(`  → Strategy Tip: ${extraction.strategy_tip}`)
    }
  }
}

// ─── Processed Cache & Helpers ────────────────────────────────────────────

const processedEmails = new Set<string>()

function getEmailHash(from: string, subject: string, body: string): string {
  const crypto = require('crypto')
  return crypto
    .createHash('md5')
    .update(`${from}|${subject}|${body.slice(0, 100)}`)
    .digest('hex')
}

// ─── Polling Loop ─────────────────────────────────────────────────────────────

async function pollInbox(): Promise<void> {
  if (!getImapConfig()) {
    console.warn(
      '[EmailService] IMAP not configured — set IMAP_HOST, IMAP_USER, IMAP_PASS in Secrets.'
    )
    return
  }

  let emails: RawEmail[] = []
  try {
    emails = await fetchUnseenEmails()
  } catch (err) {
    console.error('[EmailService] IMAP fetch error:', err)
    return
  }

  if (emails.length === 0) {
    return
  }

  console.log(`[EmailService] Processing ${emails.length} message(s)…`)
  for (const email of emails) {
    const hash = getEmailHash(email.from, email.subject, email.body)
    if (processedEmails.has(hash)) {
      console.log(`[EmailService] Skipping already-processed: "${email.subject.slice(0, 40)}"`)
      continue
    }
    processedEmails.add(hash)
    await processEmail(email)
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

let _started = false

/**
 * Starts the IMAP email listener. Safe to call multiple times — only initializes once.
 * The listener polls immediately, then every 5 minutes thereafter.
 *
 * Usage:
 *   import { startEmailListener } from '@/services/emailService'
 *   startEmailListener()
 */
export function startEmailListener(): void {
  if (_started) return
  _started = true

  console.log('[EmailService] Starting IMAP email listener (interval: 5 min)…')

  // Initial poll immediately on startup
  pollInbox().catch((err) => console.error('[EmailService] Initial poll error:', err))

  // Then every 5 minutes
  setInterval(() => {
    pollInbox().catch((err) => console.error('[EmailService] Poll error:', err))
  }, POLL_INTERVAL_MS)
}
