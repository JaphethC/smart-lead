/**
 * Debug endpoint — show detailed INBOX status and list all emails
 */
import { NextResponse } from 'next/server'
import { ImapFlow } from 'imapflow'
import { simpleParser } from 'mailparser'
import { Readable } from 'stream'

export async function GET() {
  const host = process.env.IMAP_HOST
  const user = process.env.IMAP_USER
  const pass = process.env.IMAP_PASS
  const port = parseInt(process.env.IMAP_PORT || '993', 10)
  const tls = process.env.IMAP_TLS !== 'false'

  if (!host || !user || !pass) {
    return NextResponse.json({ error: 'IMAP credentials not configured' }, { status: 400 })
  }

  try {
    const client = new ImapFlow({
      host,
      port,
      secure: tls,
      auth: { user, pass },
      logger: false,
      connectionTimeout: 10000,
      socketTimeout: 10000,
    })

    await client.connect()
    const lock = await client.getMailboxLock('INBOX')

    try {
      // Get all emails (both seen and unseen)
      const allUids = await client.search({ all: true })
      const unseenUids = await client.search({ seen: false })

      const emails: any[] = []

      // Fetch last 10 emails with full details
      const idsToFetch = allUids.slice(-10).reverse()

      for await (const msg of client.fetch(idsToFetch, { envelope: true, source: true, flags: true })) {
        try {
          const source = msg.source
          const stream =
            source instanceof Buffer
              ? Readable.from(source)
              : (source as unknown as Readable)

          const parsed = await simpleParser(stream)

          const from =
            parsed.from?.text ||
            (parsed.from?.value?.[0]
              ? `${parsed.from.value[0].name || ''} <${parsed.from.value[0].address}>`
              : '')

          const body = parsed.text || parsed.html?.replace(/<[^>]+>/g, ' ').trim() || '(no body)'

          const isSeen = msg.flags?.has('\\Seen') ?? false

          emails.push({
            uid: msg.uid,
            from: from.trim(),
            subject: parsed.subject || '(no subject)',
            body_preview: body.slice(0, 150),
            seen: isSeen,
            flags: Array.from(msg.flags || []),
          })
        } catch (parseErr) {
          console.error('Parse error:', parseErr)
        }
      }

      return NextResponse.json({
        config: { host, port, tls },
        inbox_totals: {
          total: allUids.length,
          unseen: unseenUids.length,
          seen: allUids.length - unseenUids.length,
        },
        unseen_uids: unseenUids.slice(0, 20),
        recent_emails: emails,
      })
    } finally {
      lock.release()
      await client.logout()
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    console.error('Error:', message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
