import { NextRequest } from 'next/server'
import { queryOne } from '@/lib/db'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const encoder = new TextEncoder()
  let closed = false
  let lastUpdated: string | null = null

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: unknown) => {
        if (closed) return
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(data)}\n\n`)
        )
      }

      const poll = async () => {
        if (closed) return
        try {
          const row = await queryOne<{
            context_memory: unknown
            updated_at: string
            name: string
            sentiment: string
            sentiment_pct: number
          }>(
            `SELECT context_memory, updated_at, name, sentiment, sentiment_pct FROM leads WHERE id = $1`,
            [params.id]
          )

          if (row && row.updated_at !== lastUpdated) {
            lastUpdated = row.updated_at
            send({
              type: 'memory_update',
              context_memory: row.context_memory,
              updated_at: row.updated_at,
              name: row.name,
              sentiment: row.sentiment,
              sentiment_pct: row.sentiment_pct,
            })
          }
        } catch {
          // DB transient error — continue polling
        }

        if (!closed) setTimeout(poll, 3000)
      }

      send({ type: 'connected', id: params.id })
      await poll()
    },
    cancel() {
      closed = true
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  })
}
