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
import { enrichLead, needsEnrichment } from '@/lib/localIntelEngine'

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
      // Only fetch genuinely unseen messages to preserve Gemini quota
      const allUids = await client.search({ all: true })
      const unseenUids = await client.search({ seen: false })

      // Also grab last 5 (not 50) recent emails as a safety net for Gmail's auto-mark-seen behaviour
      const recentUids = allUids.slice(-5)
      const uidSet = new Set([...unseenUids, ...recentUids])
      const uids = Array.from(uidSet).sort((a, b) => b - a)

      console.log(`[EmailService] INBOX check: ${allUids.length} total, ${unseenUids.length} unseen, processing ${uids.length} candidate(s)`)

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

/**
 * Fire-and-forget local intelligence enrichment.
 * Runs stale fact detection + Springfield local intel in the background
 * without blocking the email processing pipeline.
 */
function scheduleLocalIntelEnrichment(
  leadId: string,
  leadName: string,
  memory: Record<string, unknown>
): void {
  const enrichedAt = memory.intel_enriched_at as string | undefined
  if (!needsEnrichment(enrichedAt, 12)) {
    // Enriched within 12 hours — skip
    return
  }

  // Async fire-and-forget — do not await
  ;(async () => {
    try {
      console.log(`[LocalIntel] Scheduling enrichment for: ${leadName}`)
      const result = await enrichLead(leadName, {
        facts: Array.isArray(memory.facts) ? (memory.facts as string[]) : [],
        specific_needs: Array.isArray(memory.specific_needs) ? (memory.specific_needs as string[]) : [],
        memory_nuggets: Array.isArray(memory.memory_nuggets) ? (memory.memory_nuggets as string[]) : [],
        neighborhoods: Array.isArray(memory.neighborhoods) ? (memory.neighborhoods as string[]) : [],
        property_interest: (memory.property_interest as string) || null,
        urgency: (memory.urgency as string) || null,
      })

      const updatedMemory = {
        ...memory,
        stale_facts: result.stale_facts,
        local_intel: result.local_intel,
        intel_enriched_at: result.enriched_at,
      }

      await query(
        `UPDATE leads SET context_memory = $1::jsonb, updated_at = NOW() WHERE id = $2`,
        [JSON.stringify(updatedMemory), leadId]
      )

      console.log(
        `[LocalIntel] ${leadName}: ${result.stale_facts.length} stale flags, ${result.local_intel.length} intel sections`
      )
    } catch (err) {
      console.error(`[LocalIntel] Enrichment failed for ${leadName}:`, err)
    }
  })()
}

// ─── Noise Filtering ─────────────────────────────────────────────────────────

const NOISE_DOMAINS = [
  'accounts.google.com',
  'no-reply@google.com',
  'noreply@google.com',
  'no-reply@accounts.google.com',
  'googlemail.com',
  'mailer-daemon',
  'postmaster@',
  'noreply@',
  'no-reply@',
  'donotreply@',
  'notifications@',
  'bounce',
]

function isNoiseSender(from: string): boolean {
  const lower = from.toLowerCase()
  return NOISE_DOMAINS.some((n) => lower.includes(n))
}

function extractNameAndEmail(rawFrom: string): { name: string; email: string } {
  const emailMatch = rawFrom.match(/<([^>]+)>/)
  const email = emailMatch?.[1]?.trim() || rawFrom.trim()
  const namePart = rawFrom.split('<')[0].trim().replace(/^["']|["']$/g, '').trim()
  const name = namePart && namePart !== email ? namePart : email.split('@')[0]
  return { name, email }
}

// ─── Process One Email ────────────────────────────────────────────────────────

async function processEmail(email: RawEmail): Promise<void> {
  // Skip noise/automated senders entirely
  if (isNoiseSender(email.from)) {
    console.log(`[EmailService] Skipping noise sender: ${email.from.slice(0, 50)}`)
    return
  }

  const existing = await findLeadByEmail(email.from)

  let extraction: PersonaExtraction | null = null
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
    const is429 = (err as { status?: number })?.status === 429 ||
      (err instanceof Error && err.message.includes('429'))
    if (is429) {
      console.warn(`[EmailService] Gemini quota exhausted — creating basic lead from headers for: ${email.from.slice(0, 50)}`)
    } else {
      console.error('[EmailService] Gemini extraction failed:', err)
    }
    // Fall through with null extraction — use header-only fallback below
  }

  if (extraction) {
    // ── Full AI-enriched path ──
    if (existing) {
      const merged = mergeIntoMemory(existing.context_memory || {}, extraction)
      await updateLeadMemory(existing.id, merged)
      console.log(`[EmailService] Conversation Updated (AI): ${existing.name}`)
      // Fire-and-forget local intel enrichment (don't block email processing)
      scheduleLocalIntelEnrichment(existing.id, existing.name, merged)
    } else {
      const initialMemory = mergeIntoMemory({}, extraction)
      const newId = await createNewLead(extraction, email.from, initialMemory)
      console.log(`[EmailService] New Lead (AI): ${extraction.lead_name || email.from} → ID: ${newId}`)
      // Enrich new lead after creation
      scheduleLocalIntelEnrichment(newId, extraction.lead_name || email.from.split('@')[0], initialMemory)
    }
    if (extraction.strategy_tip) console.log(`  → Strategy Tip: ${extraction.strategy_tip}`)
  } else {
    // ── Fallback: header-only path (no Gemini) ──
    if (existing) {
      // Lead already in system — just log, nothing to update without AI
      console.log(`[EmailService] Existing lead email received (no AI enrichment): ${existing.name}`)
    } else {
      // New unknown sender — create a minimal lead so it appears in the app immediately
      const { name, email: emailAddr } = extractNameAndEmail(email.from)
      const fallbackExtraction: PersonaExtraction = {
        email_type: 'lead_inquiry',
        lead_name: name,
        lead_phone: null,
        intent: 'inquiry',
        budget: null,
        neighborhoods: [],
        specific_needs: [],
        facts: [],
        suggested_tips: [],
        transcript_highlights: [],
        sentiment_label: null,
        strategy_tip: null,
        memory_nuggets: [],
      }
      const bareEmail = emailAddr.match(/<([^>]+)>/) ? emailAddr.match(/<([^>]+)>/)![1] : emailAddr
      const initialMemory = mergeIntoMemory({}, fallbackExtraction)
      const newId = await createNewLead(fallbackExtraction, email.from, initialMemory)
      console.log(`[EmailService] New Lead (fallback, no AI): ${name} <${bareEmail}> → ID: ${newId}`)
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

/**
 * Manually trigger an immediate inbox poll (useful for testing and on-demand refresh).
 */
export async function pollInboxNow(): Promise<void> {
  console.log('[EmailService] Manual inbox poll triggered…')
  await pollInbox()
}
