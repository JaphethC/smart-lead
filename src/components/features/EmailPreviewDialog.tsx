'use client'
import { useState, useEffect, useRef } from 'react'
import { Lead } from '@/lib/leads'
import { ContextMemory } from '@/lib/useLeadMemory'

interface EmailPreviewDialogProps {
  open: boolean
  lead: Lead
  memory: ContextMemory
  onClose: () => void
  onSent: () => void
}

export default function EmailPreviewDialog({
  open,
  lead,
  memory,
  onClose,
  onSent,
}: EmailPreviewDialogProps) {
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const bodyRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    generateDraft()
  }, [open, lead.id])

  const generateDraft = async () => {
    setLoading(true)
    setSubject('')
    setBody('')
    try {
      const res = await fetch('/api/email/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: lead.name,
          email: lead.email,
          budget: memory.budget || lead.budget,
          location: lead.location,
          neighborhoods: memory.neighborhoods,
          facts: memory.facts,
          specific_needs: memory.specific_needs,
          strategy_tip: memory.strategy_tip,
          property_interest: memory.property_interest,
          isStale: lead.isStale,
          viewingProperty: lead.viewingProperty,
        }),
      })
      const data = await res.json()
      if (data.subject) setSubject(data.subject)
      if (data.body) setBody(data.body)
    } catch {
      setError('Failed to generate draft — you can type your email below.')
      setSubject(`Intelligence Brief — ${lead.name}`)
      setBody(`Hi ${lead.name.split(' ')[0]},\n\n\n\nBest,\n[Your Name]`)
    }
    setLoading(false)
  }

  const handleSend = async () => {
    if (!subject.trim() || !body.trim()) return
    setSending(true)
    setError(null)
    try {
      const res = await fetch('/api/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: lead.email,
          name: lead.name,
          subject: subject.trim(),
          message: body.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to send email')
        setSending(false)
        return
      }

      // Save style sample for future learning
      await fetch('/api/email/style', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: subject.trim(),
          body: body.trim(),
          leadName: lead.name,
        }),
      }).catch(() => {})

      onSent()
      onClose()
    } catch {
      setError('Network error — check your connection')
    }
    setSending(false)
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={(e) => { if (e.target === e.currentTarget && !sending) onClose() }}
    >
      <div className="bg-[#0e1321] border border-white/10 rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[90vh]">

        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-white/5 flex items-center justify-between shrink-0">
          <div>
            <p className="font-label text-[10px] uppercase tracking-widest text-primary mb-0.5">
              Email Preview
            </p>
            <h3 className="font-headline font-bold text-lg text-on-surface flex items-center gap-2">
              {lead.name}
              {loading && (
                <span className="font-label text-[10px] text-slate-400 normal-case tracking-normal font-normal animate-pulse">
                  Generating draft…
                </span>
              )}
            </h3>
            <p className="font-label text-[11px] text-slate-500 mt-0.5">{lead.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={generateDraft}
              disabled={loading || sending}
              title="Regenerate draft"
              className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-slate-400 hover:text-primary hover:bg-surface-container-high transition-colors disabled:opacity-40"
            >
              <span className={`material-symbols-outlined text-sm ${loading ? 'animate-spin' : ''}`}>
                refresh
              </span>
            </button>
            <button
              onClick={onClose}
              disabled={sending}
              className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-slate-400 hover:text-on-surface hover:bg-surface-container-high transition-colors disabled:opacity-40"
            >
              <span className="material-symbols-outlined text-lg">close</span>
            </button>
          </div>
        </div>

        {/* Form */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">

          {/* Style learning notice */}
          <div className="flex items-start gap-2 bg-primary/5 border border-primary/15 rounded-xl p-3">
            <span className="material-symbols-outlined text-primary text-sm shrink-0 mt-0.5" style={{ fontVariationSettings: "'FILL' 1" }}>
              auto_awesome
            </span>
            <p className="font-label text-[10px] text-primary/80 leading-relaxed">
              Edit freely — every email you send teaches the AI your writing style. Future drafts will match your greeting, signature, and tone.
            </p>
          </div>

          {/* Subject */}
          <div>
            <label className="font-label text-[10px] uppercase tracking-[0.18em] text-slate-400 block mb-1.5">
              Subject
            </label>
            {loading ? (
              <div className="w-full h-11 bg-surface-container border border-outline-variant/20 rounded-xl animate-pulse" />
            ) : (
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full bg-surface-container border border-outline-variant/20 rounded-xl px-4 py-2.5 text-on-surface text-sm focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all"
                placeholder="Email subject…"
              />
            )}
          </div>

          {/* Body */}
          <div>
            <label className="font-label text-[10px] uppercase tracking-[0.18em] text-slate-400 block mb-1.5">
              Message
            </label>
            {loading ? (
              <div className="w-full h-64 bg-surface-container border border-outline-variant/20 rounded-xl animate-pulse" />
            ) : (
              <textarea
                ref={bodyRef}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={14}
                className="w-full bg-surface-container border border-outline-variant/20 rounded-xl px-4 py-3 text-on-surface text-sm font-label leading-relaxed focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all resize-none"
                placeholder="Email body…"
              />
            )}
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-start gap-2 bg-red-950/40 border border-red-500/30 rounded-xl p-3">
              <span className="material-symbols-outlined text-red-400 text-sm shrink-0 mt-0.5">error</span>
              <p className="font-label text-xs text-red-300">{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 pt-4 border-t border-white/5 grid grid-cols-2 gap-3 shrink-0">
          <button
            onClick={onClose}
            disabled={sending}
            className="py-3 rounded-xl font-headline font-bold text-sm bg-surface-container text-slate-400 hover:text-on-surface hover:bg-surface-container-high transition-colors active:scale-95 disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            onClick={handleSend}
            disabled={loading || sending || !subject.trim() || !body.trim()}
            className="py-3 rounded-xl font-headline font-bold text-sm text-on-primary flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-40"
            style={{ background: 'linear-gradient(135deg, #10b981, #4edea3)', color: '#003824' }}
          >
            {sending ? (
              <>
                <span className="w-4 h-4 rounded-full border-2 border-current/30 border-t-current animate-spin" />
                Sending…
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>send</span>
                Send Email
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
