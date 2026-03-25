/**
 * Debug endpoint — attempt actual IMAP connection and show detailed errors
 */
import { NextResponse } from 'next/server'
import { ImapFlow } from 'imapflow'

export async function GET() {
  const host = process.env.IMAP_HOST
  const user = process.env.IMAP_USER
  const pass = process.env.IMAP_PASS
  const port = parseInt(process.env.IMAP_PORT || '993', 10)
  const tls = process.env.IMAP_TLS !== 'false'

  if (!host || !user || !pass) {
    return NextResponse.json({ error: 'IMAP credentials not configured' }, { status: 400 })
  }

  console.log(`[IMAP Test] Attempting connection to ${host}:${port} (TLS: ${tls})...`)

  try {
    const client = new ImapFlow({
      host,
      port,
      secure: tls,
      auth: { user, pass },
      logger: false,
      connectionTimeout: 10000,
      socketTimeout: 10000,
      greetingTimeout: 10000,
    })

    console.log('[IMAP Test] Connecting...')
    await client.connect()

    console.log('[IMAP Test] Connected! Getting mailbox list...')
    const mailboxes = await client.mailboxes()
    const inboxInfo = await client.mailboxStatus('INBOX')

    console.log(`[IMAP Test] INBOX has ${inboxInfo.unseen} unseen messages`)

    const result = {
      status: 'success',
      message: 'Connected to IMAP server',
      config: { host, port, tls, user: user.slice(0, 3) + '***' },
      inbox: {
        unseen: inboxInfo.unseen,
        messages: inboxInfo.messages,
        uidValidity: inboxInfo.uidValidity,
      },
    }

    await client.logout()
    return NextResponse.json(result)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    const code = err instanceof Error && 'code' in err ? (err as any).code : undefined

    console.error('[IMAP Test] Error:', message, 'Code:', code)

    return NextResponse.json(
      {
        status: 'failed',
        error: message,
        code,
        hint:
          code === 'CONNECT_TIMEOUT'
            ? 'Connection timed out — server unreachable or port blocked'
            : code === 'ERR_INVALID_AUTH'
            ? 'Invalid credentials'
            : 'See error message for details',
      },
      { status: 500 }
    )
  }
}
