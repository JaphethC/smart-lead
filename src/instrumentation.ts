/**
 * Next.js Instrumentation Hook
 * ─────────────────────────────
 * Runs once on server startup (Node.js runtime only).
 * This is the official Next.js 14 pattern for starting background services.
 *
 * Docs: https://nextjs.org/docs/app/building-your-application/optimizing/instrumentation
 */
export async function register() {
  // Only run in the Node.js runtime (not the Edge runtime)
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { startEmailListener } = await import('@/services/emailService')
    startEmailListener()
  }
}
