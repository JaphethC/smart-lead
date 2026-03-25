/**
 * Debug endpoint — trigger an immediate inbox poll for testing.
 * Call: GET /api/debug/poll-inbox
 * Response: JSON with fetch results + Gemini parsing details
 */
import { NextRequest, NextResponse } from 'next/server'
import { ImapFlow } from 'imapflow'
import { simpleParser } from 'mailparser'
import { Readable } from 'stream'
import { analyzeEmail } from '@/lib/personaEngine'

interface RawEmail {
  uid: number
  from: string
  subject: string
  body: string
}

async function fetchUnseenEmails(): Promise<RawEmail[]> {
  const host = process.env.IMAP_HOST
  const user = process.env.IMAP_USER
  const pass = process.env.IMAP_PASS

  if (!host || !user || !pass) {
    throw new Error('IMAP credentials not configured')
  }

  const client = new ImapFlow({
    host,
    port: parseInt(process.env.IMAP_PORT || '993', 10),
    secure: process.env.IMAP_TLS !== 'false',
    auth: { user, pass },
    logger: false,
  })

  const emails: RawEmail[] = []

  try {
    await client.connect()
    const lock = await client.getMailboxLock('INBOX')

    try {
      const uids = await client.search({ seen: false })
      console.log(`[Debug Poll] Found ${uids.length} unseen messages`)

      for await (const msg of client.fetch(uids, { envelope: true, source: true })) {
        try {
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

          console.log(`[Debug Poll] Parsed email UID ${msg.uid} from ${from}`)

          emails.push({
            uid: msg.uid,
            from,
            subject: parsed.subject || '(no subject)',
            body: body.slice(0, 2000),
          })
        } catch (parseErr) {
          console.error('[Debug Poll] Parse error:', parseErr)
        }
      }

      if (uids.length > 0) {
        await client.messageFlagsAdd(uids, ['\\Seen'])
        console.log(`[Debug Poll] Marked ${uids.length} messages as \\Seen`)
      }
    } finally {
      lock.release()
    }
  } finally {
    await client.logout()
  }

  return emails
}

export async function GET(req: NextRequest) {
  try {
    console.log('[Debug Poll] Manually triggered inbox poll...')

    const emails = await fetchUnseenEmails()

    if (emails.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No unseen emails in inbox',
        email_count: 0,
      })
    }

    const results = []

    for (const email of emails) {
      try {
        console.log(
          `[Debug Poll] Sending to Gemini: "${email.subject}" from ${email.from.slice(0, 40)}`
        )

        const extraction = await analyzeEmail({
          from: email.from,
          subject: email.subject,
          body: email.body,
        })

        console.log(`[Debug Poll] Gemini response:`, JSON.stringify(extraction, null, 2))

        results.push({
          uid: email.uid,
          from: email.from,
          subject: email.subject,
          body_preview: email.body.slice(0, 200),
          gemini_extraction: extraction,
        })
      } catch (geminiErr) {
        console.error('[Debug Poll] Gemini error:', geminiErr)
        results.push({
          uid: email.uid,
          from: email.from,
          subject: email.subject,
          error: geminiErr instanceof Error ? geminiErr.message : 'Unknown error',
        })
      }
    }

    return NextResponse.json({
      success: true,
      email_count: emails.length,
      results,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error'
    console.error('[Debug Poll] Error:', err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
