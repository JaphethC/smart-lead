/**
 * Debug endpoint — shows IMAP config (masked) and tests basic connectivity
 */
import { NextResponse } from 'next/server'

export async function GET() {
  const host = process.env.IMAP_HOST
  const user = process.env.IMAP_USER
  const pass = process.env.IMAP_PASS
  const port = process.env.IMAP_PORT || '993'
  const tls = process.env.IMAP_TLS !== 'false'

  if (!host || !user || !pass) {
    return NextResponse.json(
      {
        configured: false,
        missing: [!host && 'IMAP_HOST', !user && 'IMAP_USER', !pass && 'IMAP_PASS'].filter(
          Boolean
        ),
      },
      { status: 400 }
    )
  }

  // Test DNS resolution
  let hostResolvable = false
  let resolveError = ''
  try {
    const { resolve4 } = require('dns').promises
    await resolve4(host)
    hostResolvable = true
  } catch (err) {
    resolveError = err instanceof Error ? err.message : 'Unknown error'
  }

  // Test TCP connection (without TLS handshake for now)
  let tcpConnectable = false
  let tcpError = ''
  try {
    const net = require('net')
    const socket = net.createConnection({ host, port: parseInt(port, 10), timeout: 5000 })

    await new Promise<void>((resolve, reject) => {
      socket.on('connect', () => {
        tcpConnectable = true
        socket.destroy()
        resolve()
      })
      socket.on('error', (err: Error) => {
        tcpError = err.message
        socket.destroy()
        reject(err)
      })
      socket.on('timeout', () => {
        tcpError = 'TCP timeout'
        socket.destroy()
        reject(new Error('timeout'))
      })
    })
  } catch (err) {
    if (!tcpError) tcpError = err instanceof Error ? err.message : 'Unknown error'
  }

  return NextResponse.json({
    configured: true,
    config: {
      host,
      port: parseInt(port, 10),
      tls,
      user: user.replace(/(.{2})(.*)(.{2})/, '$1***$3'), // Mask middle
    },
    dns_resolvable: hostResolvable,
    dns_error: resolveError || null,
    tcp_connectable: tcpConnectable,
    tcp_error: tcpError || null,
    next_steps:
      hostResolvable && tcpConnectable
        ? 'TCP OK — likely an IMAP protocol/auth issue. Try connecting via client.'
        : hostResolvable && !tcpConnectable
        ? `TCP failed — check host/port. Port ${port} may be wrong for your provider.`
        : 'DNS failed — check IMAP_HOST spelling.',
  })
}
