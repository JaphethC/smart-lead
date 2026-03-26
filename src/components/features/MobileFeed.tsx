'use client'
import { useState, useEffect, useCallback, useRef } from 'react'
import { Lead } from '@/lib/leads'
import { useLeadMemory, useSettings, useAgentPhone } from '@/lib/useLeadMemory'

// ── Phone formatter ────────────────────────────────────────────────────────────
function formatPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.length === 10) return `+1 (${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
  if (digits.length === 11 && digits[0] === '1') return `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`
  return phone
}

// ── Elapsed timer ──────────────────────────────────────────────────────────────
function ElapsedBadge({ createdAt }: { createdAt?: string }) {
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    if (!createdAt) return
    const tick = () => setElapsed(Math.floor((Date.now() - new Date(createdAt).getTime()) / 1000))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [createdAt])
  const m = Math.floor(elapsed / 60)
  const s = elapsed % 60
  return <span className="font-mono">{m}m {s.toString().padStart(2, '0')}s ago</span>
}

// ── Lead Drawer ────────────────────────────────────────────────────────────────
function LeadDrawer({ lead, windowMs, onClose, onRefresh }: {
  lead: Lead
  windowMs: number
  onClose: () => void
  onRefresh: () => void
}) {
  const { memory } = useLeadMemory(lead.id)
  const agentPhone = useAgentPhone()
  const settings = useSettings()
  const [callLoading, setCallLoading] = useState(false)
  const [emailLoading, setEmailLoading] = useState(false)
  const [contactMethod, setContactMethod] = useState('in-person')
  const [contactNote, setContactNote] = useState('')
  const [contactLoading, setContactLoading] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [noteLoading, setNoteLoading] = useState(false)
  const [deletingNote, setDeletingNote] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [tab, setTab] = useState<'overview' | 'actions' | 'contact'>('overview')
  const [showCallDialog, setShowCallDialog] = useState(false)
  const [callLeadPhone, setCallLeadPhone] = useState('')
  const [callAgentPhone, setCallAgentPhone] = useState('')
  const [editPhone, setEditPhone] = useState(lead.phone)
  const [editEmail, setEditEmail] = useState(lead.email)
  const [editLocation, setEditLocation] = useState(lead.location || '')
  const [contactSaving, setContactSaving] = useState(false)

  // Live transcript auto-scroll
  const transcriptRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (transcriptRef.current) {
      transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight
    }
  }, [memory.live_transcript])

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3000)
  }

  const handleDeleteNote = async (timestamp: string) => {
    setDeletingNote(timestamp)
    try {
      await fetch(`/api/leads/${lead.id}/note`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timestamp }),
      })
      showToast('Note deleted')
    } catch {
      showToast('Failed to delete note')
    }
    setDeletingNote(null)
  }

  const handleDeleteContact = async () => {
    try {
      await fetch(`/api/leads/${lead.id}/contact`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'all' }),
      })
      showToast('Contact removed and count reversed')
      onRefresh()
    } catch {
      showToast('Failed to remove contact')
    }
  }

  const createdMsAgo = lead.createdAt ? Date.now() - new Date(lead.createdAt).getTime() : Infinity
  const isCritical = !lead.lastContactedAt && lead.contactCount === 0
    && createdMsAgo > windowMs && createdMsAgo < 24 * 60 * 60 * 1000

  const openCallDialog = () => {
    setCallLeadPhone(lead.phone || '')
    setCallAgentPhone(agentPhone || '')
    setShowCallDialog(true)
  }

  const handleCall = async () => {
    const targetPhone = callLeadPhone.trim()
    if (!targetPhone) return
    setShowCallDialog(false)
    setCallLoading(true)
    try {
      const res = await fetch('/api/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: targetPhone,
          name: lead.name,
          leadId: lead.id,
          agentPhone: callAgentPhone.trim() || agentPhone,
        }),
      })
      const data = await res.json()
      if (res.ok) {
        showToast(data.message || `Call bridge active — calling ${lead.name}…`)
        await fetch(`/api/leads/${lead.id}/contact`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ method: 'phone' }) })
        onRefresh()
      } else {
        showToast(data.error || 'Call failed')
      }
    } catch {
      showToast('Call failed — check Twilio credentials')
    }
    setCallLoading(false)
  }

  const handleEmail = async () => {
    setEmailLoading(true)
    try {
      const res = await fetch('/api/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: lead.email, name: lead.name, subject: `Intelligence Brief — ${lead.name}`, message: `Hi ${lead.name},\n\nFollowing up on your inquiry.\n\nBest,\nLead Agent` }),
      })
      const data = await res.json()
      if (res.ok) {
        showToast(`Email sent to ${lead.name}`)
        await fetch(`/api/leads/${lead.id}/contact`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ method: 'email' }) })
        onRefresh()
      } else {
        showToast(data.error || 'Email failed')
      }
    } catch {
      showToast('Email failed')
    }
    setEmailLoading(false)
  }

  const handleLogContact = async () => {
    setContactLoading(true)
    try {
      await fetch(`/api/leads/${lead.id}/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method: contactMethod, note: contactNote.trim() || undefined }),
      })
      showToast(`Contact logged — ${contactMethod.replace('-', ' ')}`)
      setContactNote('')
      onRefresh()
    } catch {
      showToast('Failed to log contact')
    }
    setContactLoading(false)
  }

  const handleAddNote = async () => {
    const text = noteText.trim()
    if (!text) return
    setNoteLoading(true)
    try {
      await fetch(`/api/leads/${lead.id}/note`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      })
      showToast('Note saved — AI analyzing…')
      setNoteText('')
      onRefresh()
    } catch {
      showToast('Failed to save note')
    }
    setNoteLoading(false)
  }

  const hasFacts = memory.facts?.length > 0
  const hasNuggets = memory.memory_nuggets?.length > 0
  const hasNeeds = memory.specific_needs?.length > 0
  const hasNotes = memory.agent_notes?.length > 0
  const hasLocalIntel = memory.local_intel && memory.local_intel.length > 0

  const staleFactMap = new Map<string, string>()
  if (memory.stale_facts?.length) {
    for (const sf of memory.stale_facts) {
      staleFactMap.set(sf.fact.toLowerCase().trim(), sf.confidence)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm flex items-end"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full bg-surface rounded-t-3xl shadow-2xl border-t border-outline-variant/15 overflow-hidden flex flex-col max-h-[92dvh]">
        {toast && (
          <div className="absolute top-4 left-4 right-4 z-50 bg-surface-container-highest border border-primary/30 text-primary font-label text-sm px-4 py-3 rounded-xl shadow-xl text-center">
            {toast}
          </div>
        )}

        {/* Handle */}
        <div className="w-10 h-1 bg-surface-container-highest rounded-full mx-auto mt-3 mb-0 shrink-0" />

        {/* Lead header */}
        <div className={`px-5 pt-4 pb-4 shrink-0 ${isCritical ? 'border-b border-red-500/30 bg-red-950/20' : lead.isStale ? 'border-b border-orange-500/20 bg-orange-950/10' : 'border-b border-outline-variant/10'}`}>
          <div className="flex justify-between items-start">
            <div>
              <div className="flex items-center gap-2 mb-1">
                {isCritical && (
                  <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30 font-label text-[9px] uppercase tracking-widest animate-pulse">
                    CRITICAL
                  </span>
                )}
                {lead.isStale && !isCritical && (
                  <span className="px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-400 border border-orange-500/30 font-label text-[9px] uppercase tracking-widest">
                    STALE
                  </span>
                )}
                {!isCritical && !lead.isStale && (
                  <span className={`px-2 py-0.5 rounded-full font-label text-[9px] uppercase tracking-widest ${lead.status === 'HOT' ? 'bg-primary/10 text-primary border border-primary/20' : 'bg-slate-700 text-slate-400'}`}>
                    {lead.status}
                  </span>
                )}
              </div>
              <h2 className={`font-headline text-2xl font-black tracking-tight ${isCritical ? 'text-red-300' : lead.isStale ? 'text-orange-200' : 'text-on-surface'}`}>
                {lead.name}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">{lead.type} {lead.location ? `· ${lead.location}` : ''}</p>
            </div>
            <button onClick={onClose} className="w-9 h-9 rounded-full bg-surface-container-highest flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-sm text-slate-400">close</span>
            </button>
          </div>

          {/* Quick stats */}
          <div className="grid grid-cols-3 gap-2 mt-3">
            <div className="bg-surface-container rounded-xl px-3 py-2 text-center">
              <p className="font-label text-[9px] uppercase text-slate-500 mb-0.5">Budget</p>
              <p className="font-headline font-bold text-sm text-primary">{lead.budget || '—'}</p>
            </div>
            <div className="bg-surface-container rounded-xl px-3 py-2 text-center">
              <p className="font-label text-[9px] uppercase text-slate-500 mb-0.5">Contacts</p>
              <p className="font-headline font-bold text-sm text-on-surface">{lead.contactCount ?? 0}</p>
            </div>
            <div className="bg-surface-container rounded-xl px-3 py-2 text-center">
              <p className="font-label text-[9px] uppercase text-slate-500 mb-0.5">Score</p>
              <p className="font-headline font-bold text-sm text-on-surface">{lead.score || '—'}</p>
            </div>
          </div>

          {/* Critical / Stale alert */}
          {isCritical && (
            <div className="mt-3 bg-red-950/40 border border-red-500/30 rounded-xl p-3 flex items-center gap-2">
              <span className="material-symbols-outlined text-red-400 text-sm shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>alarm</span>
              <div className="flex-1 min-w-0">
                <p className="font-label text-[10px] text-red-400 uppercase tracking-widest font-bold">Response Window Expired</p>
                <p className="text-xs text-red-300/80"><ElapsedBadge createdAt={lead.createdAt} /> · 78% go to first responder</p>
              </div>
            </div>
          )}
          {lead.isStale && !isCritical && (
            <div className="mt-3 bg-orange-950/30 border border-orange-500/20 rounded-xl p-3 flex items-center gap-2">
              <span className="material-symbols-outlined text-orange-400 text-sm shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>schedule</span>
              <p className="text-xs text-orange-300/80">3-3-3 Rule: this lead needs attention — last contact was too long ago</p>
            </div>
          )}
        </div>

        {/* Live Transcription Panel — visible only during active call */}
        {memory.call_active && (
          <div className="mx-0 mt-3 rounded-xl border border-primary/40 overflow-hidden bg-surface-container-low/50">
            <div className="px-3 py-2 flex items-center gap-2 bg-primary/10 border-b border-primary/20">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <span className="font-label text-[9px] uppercase tracking-[0.2em] text-primary font-bold">Live Transcription</span>
              <div className="ml-auto flex items-center gap-1">
                <span className="material-symbols-outlined text-slate-400" style={{ fontSize: '12px' }}>psychology</span>
                <span className="font-label text-[9px] text-slate-400">Gemini</span>
              </div>
            </div>
            <div
              ref={transcriptRef}
              className="px-3 py-3 max-h-36 overflow-y-auto space-y-1.5 scroll-smooth"
            >
              {(!memory.live_transcript || memory.live_transcript.length === 0) ? (
                <p className="text-[11px] text-slate-500 italic">Waiting for speech…</p>
              ) : (
                memory.live_transcript.map((chunk, i, arr) => (
                  <p
                    key={i}
                    className={`text-[11px] leading-relaxed ${
                      i === arr.length - 1 ? 'text-on-surface' : 'text-slate-400'
                    }`}
                  >
                    {chunk}
                  </p>
                ))
              )}
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b border-outline-variant/10 shrink-0">
          {(['overview', 'actions', 'contact'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 py-3 font-label text-xs uppercase tracking-widest transition-colors ${tab === t ? 'text-primary border-b-2 border-primary' : 'text-slate-500'}`}
            >
              {t === 'overview' ? 'Overview' : t === 'actions' ? 'Actions' : 'Contact'}
            </button>
          ))}
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {tab === 'overview' && (
            <>
              {/* AI Memory */}
              {hasFacts && (
                <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                    <p className="font-label text-[10px] uppercase tracking-widest text-primary">AI Extraction · Gemini</p>
                    {staleFactMap.size > 0 && (
                      <span className="ml-auto font-label text-[9px] text-orange-400 bg-orange-500/10 border border-orange-500/20 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                        <span className="material-symbols-outlined text-[10px]" style={{ fontVariationSettings: "'FILL' 1" }}>warning</span>
                        {staleFactMap.size} outdated
                      </span>
                    )}
                  </div>
                  <ul className="space-y-1.5">
                    {memory.facts.map((f, i) => {
                      const isStale = staleFactMap.has(f.toLowerCase().trim())
                      return (
                        <li key={i} className={`text-sm flex gap-2 items-start ${isStale ? 'text-orange-300/70' : 'text-on-surface'}`}>
                          <span className={`shrink-0 ${isStale ? 'text-orange-400' : 'text-primary'}`}>{isStale ? '⚠' : '•'}</span>
                          <span className={isStale ? 'line-through opacity-60' : ''}>{f}</span>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}

              {/* Gemini Strategy Tip */}
              {memory.strategy_tip && (
                <div className="bg-primary/5 border border-primary/20 rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="material-symbols-outlined text-primary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>lightbulb</span>
                    <p className="font-label text-[10px] uppercase tracking-widest text-primary">Gemini Strategy</p>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">{memory.strategy_tip}</p>
                </div>
              )}

              {/* Memory Nuggets */}
              {hasNuggets && (
                <div className="bg-primary/5 border border-primary/15 rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="material-symbols-outlined text-primary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>favorite</span>
                    <p className="font-label text-[10px] uppercase tracking-widest text-primary">Relationship Context</p>
                  </div>
                  <ul className="space-y-1.5">
                    {memory.memory_nuggets.map((n, i) => (
                      <li key={i} className="text-xs text-on-surface flex gap-2">
                        <span className="text-primary shrink-0">♥</span> {n}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Specific needs */}
              {hasNeeds && (
                <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
                  <p className="font-label text-[10px] uppercase tracking-widest text-slate-500 mb-2">Specific Needs</p>
                  <ul className="space-y-1">
                    {memory.specific_needs.map((n, i) => (
                      <li key={i} className="text-xs text-slate-300 flex gap-2"><span className="text-primary">→</span> {n}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Neighborhoods */}
              {memory.neighborhoods?.length > 0 && (
                <div>
                  <p className="font-label text-[10px] uppercase tracking-widest text-slate-500 mb-2">Target Neighborhoods</p>
                  <div className="flex flex-wrap gap-1.5">
                    {memory.neighborhoods.map((n, i) => (
                      <span key={i} className="px-2 py-1 rounded-full bg-primary/10 text-primary text-[10px] font-label">{n}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Agent notes */}
              {hasNotes && (
                <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/10">
                  <p className="font-label text-[10px] uppercase tracking-widest text-slate-500 mb-2">Memory Notes</p>
                  <ul className="space-y-2">
                    {[...memory.agent_notes].reverse().slice(0, 3).map((n, i) => (
                      <li key={i} className="text-xs text-slate-300 leading-relaxed flex justify-between items-start gap-2 group">
                        <span><span className="text-slate-500 mr-1">{n.method?.replace('-', ' ')} ·</span>{n.text}</span>
                        <button
                          onClick={() => handleDeleteNote(n.timestamp)}
                          disabled={deletingNote === n.timestamp}
                          className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity p-0.5 text-red-500 text-xs disabled:opacity-50"
                          title="Delete note"
                        >
                          <span className="material-symbols-outlined text-xs">close</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Call Transcript History */}
              {memory.transcript_highlights?.length > 0 && (
                <div>
                  <p className="font-label text-[10px] uppercase tracking-widest text-slate-500 mb-2 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-xs">mic</span>
                    Call Transcripts
                  </p>
                  <div className="space-y-2">
                    {[...memory.transcript_highlights].reverse().slice(0, 3).map((h, i) => {
                      const record = typeof h === 'string' ? { text: h, timestamp: '' } : h
                      const callDate = record.timestamp
                        ? new Date(record.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
                        : 'Call'
                      return (
                        <div key={i} className="bg-surface-container-low/40 border border-outline-variant/10 rounded-xl px-3 py-2.5">
                          <p className="font-label text-[10px] text-primary uppercase tracking-wider mb-1">{callDate}</p>
                          <p className="text-xs text-slate-400 leading-relaxed">{record.text}</p>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Local Intelligence */}
              {hasLocalIntel && (
                <div>
                  <p className="font-label text-[10px] uppercase tracking-widest text-slate-500 mb-2 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-xs" style={{ fontVariationSettings: "'FILL' 1" }}>travel_explore</span>
                    Local Intelligence
                  </p>
                  <div className="space-y-2">
                    {memory.local_intel!.map((entry, i) => (
                      <div key={i} className="bg-surface-container-low/40 border border-outline-variant/10 rounded-xl px-3 py-2.5">
                        <div className="flex items-center gap-1.5 mb-2">
                          <span className="material-symbols-outlined text-primary text-xs" style={{ fontVariationSettings: "'FILL' 1" }}>
                            {entry.icon || 'place'}
                          </span>
                          <p className="font-label text-[10px] text-primary uppercase tracking-wider">{entry.title}</p>
                        </div>
                        <ul className="space-y-1">
                          {entry.items.map((item, j) => (
                            <li key={j} className="text-xs text-slate-400 leading-relaxed flex gap-1.5 items-start">
                              <span className="text-slate-600 shrink-0 mt-0.5">›</span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 3-3-3 tracker */}
              <div className={`p-4 rounded-xl border ${lead.isStale ? 'border-orange-500/30 bg-orange-950/20' : 'border-outline-variant/10 bg-surface-container-low/30'}`}>
                <div className="flex items-center justify-between mb-3">
                  <span className={`font-label text-[10px] uppercase tracking-widest ${lead.isStale ? 'text-orange-400' : 'text-slate-500'}`}>3-3-3 Follow-Up Rule</span>
                  <div className="flex items-center gap-1.5">
                    <span className={`font-label text-[10px] font-bold ${lead.isStale ? 'text-orange-400' : 'text-primary'}`}>{lead.contactCount ?? 0} contacts</span>
                    {(lead.contactCount ?? 0) > 0 && (
                      <button
                        onClick={handleDeleteContact}
                        className="p-0.5 rounded text-red-500 hover:bg-red-500/10 text-xs transition-colors"
                        title="Remove last contact and reverse count"
                      >
                        <span className="material-symbols-outlined text-xs">undo</span>
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  {[{ label: 'Week 1', target: 3 }, { label: 'Month 1', target: 6 }, { label: 'Month 3', target: 9 }].map((phase, pi) => {
                    const phaseCount = Math.min(Math.max((lead.contactCount ?? 0) - pi * 3, 0), 3)
                    return (
                      <div key={phase.label} className="flex-1">
                        <p className="font-label text-[9px] text-slate-600 uppercase mb-1.5">{phase.label}</p>
                        <div className="flex gap-1">
                          {[0, 1, 2].map((dot) => (
                            <div key={dot} className={`flex-1 h-1.5 rounded-full ${dot < phaseCount ? 'bg-primary' : lead.isStale && pi === 0 ? 'bg-orange-500/30' : 'bg-surface-container-highest'}`} />
                          ))}
                        </div>
                        <p className="font-label text-[9px] text-slate-600 mt-1">{phaseCount}/3</p>
                      </div>
                    )
                  })}
                </div>
              </div>

              {!hasFacts && !hasNuggets && !hasNeeds && (
                <p className="text-sm text-slate-500 italic text-center py-8">Memory will populate as emails arrive and calls are transcribed.</p>
              )}
            </>
          )}

          {/* Pre-Call Dialog */}
          {showCallDialog && (
            <div
              className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 backdrop-blur-sm pb-safe"
              onClick={(e) => { if (e.target === e.currentTarget) setShowCallDialog(false) }}
            >
              <div className="bg-[#131929] border border-white/10 rounded-t-2xl shadow-2xl w-full max-w-lg overflow-hidden">
                <div className="px-5 pt-5 pb-4 border-b border-white/5 flex items-center justify-between">
                  <div>
                    <p className="font-label text-[10px] uppercase tracking-widest text-primary mb-0.5">Call Bridge</p>
                    <h3 className="font-headline font-bold text-base text-on-surface">{lead.name}</h3>
                  </div>
                  <button onClick={() => setShowCallDialog(false)} className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-slate-400">
                    <span className="material-symbols-outlined text-lg">close</span>
                  </button>
                </div>

                {/* Twilio Phone Notice */}
                {settings.twilio_phone_number && (
                  <div className="px-5 pt-4 pb-0">
                    <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 flex items-start gap-3">
                      <span className="material-symbols-outlined text-blue-400 text-lg shrink-0 mt-0.5">info</span>
                      <div className="flex-1">
                        <p className="font-label text-[11px] uppercase tracking-widest text-blue-300 mb-0.5">
                          How calls work
                        </p>
                        <p className="font-label text-[11px] text-blue-200/80">
                          Both you and {lead.name} will receive a call from <span className="font-semibold text-blue-100">{formatPhoneNumber(settings.twilio_phone_number)}</span>
                        </p>
                        <p className="font-label text-[11px] text-blue-200/60 mt-1">
                          If {lead.name} calls that number, your phone will ring automatically.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <div className="px-5 py-4 space-y-4">
                  <div>
                    <label className="font-label text-[10px] uppercase tracking-widest text-slate-400 block mb-1.5">Lead&apos;s Phone Number</label>
                    <input
                      type="tel"
                      value={callLeadPhone}
                      onChange={(e) => setCallLeadPhone(e.target.value)}
                      placeholder="+1 (417) 555-0100"
                      autoFocus
                      className="w-full bg-surface-container border border-white/8 rounded-xl px-4 py-3 font-label text-sm text-on-surface placeholder-slate-600 focus:outline-none focus:border-primary/50"
                    />
                    {!callLeadPhone && <p className="font-label text-[10px] text-amber-500/80 mt-1">Required — enter the number to dial</p>}
                  </div>
                  <div>
                    <label className="font-label text-[10px] uppercase tracking-widest text-slate-400 block mb-1.5">Your Callback Number <span className="text-slate-600 normal-case">(rings first)</span></label>
                    <input
                      type="tel"
                      value={callAgentPhone}
                      onChange={(e) => setCallAgentPhone(e.target.value)}
                      placeholder="+1 (417) 555-0000"
                      className="w-full bg-surface-container border border-white/8 rounded-xl px-4 py-3 font-label text-sm text-on-surface placeholder-slate-600 focus:outline-none focus:border-primary/50"
                    />
                  </div>
                </div>
                <div className="px-5 pb-6 grid grid-cols-2 gap-3">
                  <button onClick={() => setShowCallDialog(false)} className="py-3 rounded-xl font-headline font-bold text-sm bg-surface-container text-slate-400 active:scale-95">Cancel</button>
                  <button
                    onClick={handleCall}
                    disabled={!callLeadPhone.trim() || callLoading}
                    className="py-3 rounded-xl font-headline font-bold text-sm text-white flex items-center justify-center gap-2 active:scale-95 disabled:opacity-40"
                    style={{ background: isCritical ? '#dc2626' : 'linear-gradient(135deg, #10b981, #4edea3)' }}
                  >
                    <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>add_call</span>
                    {callLoading ? 'Connecting…' : 'Call Now'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'actions' && (
            <>
              {/* Primary CTAs */}
              <button
                onClick={openCallDialog}
                disabled={callLoading}
                className={`w-full py-4 rounded-xl font-headline font-bold text-sm flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-60 ${isCritical ? 'animate-pulse' : ''}`}
                style={{ background: isCritical ? '#dc2626' : 'linear-gradient(135deg, #10b981, #4edea3)', color: '#fff' }}
              >
                <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>add_call</span>
                {callLoading ? 'CONNECTING…' : isCritical ? 'CALL NOW — 78% WIN RATE' : 'ESTABLISH CALL BRIDGE'}
              </button>
              <button
                onClick={handleEmail}
                disabled={emailLoading}
                className="w-full py-3.5 rounded-xl font-headline font-bold text-sm flex items-center justify-center gap-2 bg-surface-container-highest text-primary active:scale-95 transition-all disabled:opacity-60"
              >
                <span className="material-symbols-outlined">mail</span>
                {emailLoading ? 'SENDING…' : lead.isStale ? 'SEND VALUE-ADDED EMAIL' : 'SEND INTELLIGENCE BRIEF'}
              </button>

              {/* Log Manual Contact */}
              <div className="p-4 rounded-xl border border-outline-variant/15 bg-surface-container-low/40 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>fact_check</span>
                  <h3 className="font-label text-xs uppercase tracking-[0.2em] text-primary">Log Manual Contact</h3>
                </div>
                <p className="text-xs text-slate-500">Record contact that happened outside the app.</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'in-person', label: 'In Person', icon: 'handshake' },
                    { id: 'phone', label: 'Phone Call', icon: 'call' },
                    { id: 'text', label: 'Text', icon: 'chat' },
                    { id: 'other', label: 'Other', icon: 'more_horiz' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setContactMethod(m.id)}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-lg font-label text-xs transition-all ${
                        contactMethod === m.id
                          ? 'bg-primary/15 text-primary border border-primary/40'
                          : 'bg-surface-container text-slate-400 border border-outline-variant/10'
                      }`}
                    >
                      <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: `'FILL' ${contactMethod === m.id ? 1 : 0}` }}>{m.icon}</span>
                      {m.label}
                    </button>
                  ))}
                </div>
                <textarea
                  value={contactNote}
                  onChange={(e) => setContactNote(e.target.value)}
                  placeholder="Optional note…"
                  rows={2}
                  className="w-full bg-surface-container-highest border border-outline-variant/20 rounded-xl px-3 py-2.5 text-on-surface font-label text-xs placeholder:text-slate-600 focus:outline-none focus:border-primary/40 resize-none"
                />
                <button
                  onClick={handleLogContact}
                  disabled={contactLoading}
                  className="w-full py-3 rounded-xl font-headline font-bold text-sm flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-60 bg-surface-container-highest text-primary"
                >
                  {contactLoading ? <><span className="w-3 h-3 rounded-full border-2 border-current/30 border-t-current animate-spin" />Logging…</> : <><span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>Mark as Followed Up</>}
                </button>
              </div>

              {/* Add Memory Note */}
              <div className="p-4 rounded-xl border border-slate-700/40 bg-surface-container-low/30 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-slate-400 text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>edit_note</span>
                  <h3 className="font-label text-xs uppercase tracking-[0.2em] text-slate-400">Memory Notes</h3>
                </div>
                {hasNotes && (
                  <ul className="space-y-1.5 max-h-28 overflow-y-auto">
                    {[...memory.agent_notes].reverse().map((n, i) => (
                      <li key={i} className="bg-surface-container rounded-lg px-3 py-2 text-xs text-on-surface flex justify-between items-start gap-2 group">
                        <span>
                          {n.text}
                          <span className="text-slate-600 text-[10px] ml-2 block">{n.method?.replace('-', ' ')}</span>
                        </span>
                        <button
                          onClick={() => handleDeleteNote(n.timestamp)}
                          disabled={deletingNote === n.timestamp}
                          className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity p-0.5 text-red-500 text-xs disabled:opacity-50"
                          title="Delete note"
                        >
                          <span className="material-symbols-outlined text-xs">close</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <textarea
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Add a memory note…"
                  rows={3}
                  className="w-full bg-surface-container-highest border border-outline-variant/20 rounded-xl px-3 py-2.5 text-on-surface font-label text-xs placeholder:text-slate-600 focus:outline-none focus:border-slate-500/40 resize-none"
                />
                <button
                  onClick={handleAddNote}
                  disabled={noteLoading || !noteText.trim()}
                  className="w-full py-2.5 rounded-xl font-headline font-bold text-sm flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-50 bg-slate-800 text-slate-200"
                >
                  {noteLoading ? <><span className="w-3 h-3 rounded-full border-2 border-current/30 border-t-current animate-spin" />Saving…</> : <><span className="material-symbols-outlined text-sm">save</span>Save to Memory</>}
                </button>
              </div>

              {/* AI Tips */}
              {memory.suggested_tips?.length > 0 && (
                <div className="p-4 rounded-xl border border-primary/20 bg-primary/5 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>lightbulb</span>
                    <h3 className="font-label text-xs uppercase tracking-[0.2em] text-primary">AI Agent Tips</h3>
                  </div>
                  <ul className="space-y-1.5">
                    {memory.suggested_tips.map((tip, i) => (
                      <li key={i} className="text-xs text-on-surface flex gap-2"><span className="text-primary">→</span>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {/* Contact Tab */}
          {tab === 'contact' && (
            <div className="space-y-4">
              <div>
                <label className="font-label text-xs uppercase tracking-[0.18em] text-slate-400 block mb-2">
                  <span className="material-symbols-outlined text-sm align-middle mr-1">smartphone</span>
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full bg-surface-container border border-outline-variant/20 rounded-xl px-4 py-3 text-on-surface focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all"
                  placeholder="+1 (417) 555-0100"
                />
              </div>

              <div>
                <label className="font-label text-xs uppercase tracking-[0.18em] text-slate-400 block mb-2">
                  <span className="material-symbols-outlined text-sm align-middle mr-1">mail</span>
                  Email Address
                </label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full bg-surface-container border border-outline-variant/20 rounded-xl px-4 py-3 text-on-surface focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all"
                  placeholder="lead@example.com"
                />
              </div>

              <div>
                <label className="font-label text-xs uppercase tracking-[0.18em] text-slate-400 block mb-2">
                  <span className="material-symbols-outlined text-sm align-middle mr-1">location_on</span>
                  Location
                </label>
                <input
                  type="text"
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                  className="w-full bg-surface-container border border-outline-variant/20 rounded-xl px-4 py-3 text-on-surface focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all"
                  placeholder="Springfield, MO"
                />
              </div>

              <button
                onClick={async () => {
                  setContactSaving(true)
                  try {
                    const res = await fetch(`/api/leads/${lead.id}/contact-info`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ phone: editPhone, email: editEmail, location: editLocation }),
                    })
                    if (res.ok) {
                      showToast('Contact information saved')
                    } else {
                      showToast('Failed to save contact information')
                    }
                  } catch {
                    showToast('Error saving contact information')
                  }
                  setContactSaving(false)
                }}
                disabled={contactSaving}
                className="w-full py-3 px-4 rounded-xl font-headline font-bold text-sm active:scale-95 transition-all disabled:opacity-50"
                style={{ background: 'linear-gradient(135deg, #10b981, #4edea3)', color: '#003824' }}
              >
                {contactSaving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Main MobileFeed ────────────────────────────────────────────────────────────
export default function MobileFeed() {
  const [leads, setLeads] = useState<Lead[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null)
  const settings = useSettings()
  const windowMs = (settings.critical_window_minutes ?? 5) * 60 * 1000

  const fetchLeads = useCallback(() => {
    fetch('/api/leads')
      .then((r) => r.json())
      .then((data) => { setLeads(data || []); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  useEffect(() => {
    fetchLeads()
    const interval = setInterval(fetchLeads, 30_000)
    return () => clearInterval(interval)
  }, [fetchLeads])

  const staleLeads = leads.filter((l) => l.isStale)
  const activeLeads = leads.filter((l) => !l.isStale)

  const getIsCritical = (lead: Lead) => {
    if (!settings.critical_alerts_enabled) return false
    const createdMsAgo = lead.createdAt ? Date.now() - new Date(lead.createdAt).getTime() : Infinity
    return !lead.lastContactedAt && lead.contactCount === 0 && createdMsAgo > windowMs && createdMsAgo < 24 * 60 * 60 * 1000
  }

  return (
    <>
      <main className="md:hidden pt-20 pb-28 px-4 space-y-5">
        {loading && (
          <div className="flex items-center justify-center py-16">
            <span className="w-6 h-6 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
          </div>
        )}

        {!loading && (
          <>
            {/* Needs Attention */}
            {staleLeads.length > 0 && (
              <section className="mt-3">
                <div className="flex items-center gap-2 mb-3">
                  <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
                  <h2 className="font-label text-xs uppercase tracking-[0.2em] text-orange-400">Needs Attention</h2>
                  <span className="ml-auto px-1.5 py-0.5 rounded-full bg-orange-500/20 text-orange-400 font-label text-[10px]">{staleLeads.length}</span>
                </div>
                <div className="space-y-2">
                  {staleLeads.map((lead) => {
                    const isCritical = getIsCritical(lead)
                    return (
                      <button
                        key={lead.id}
                        onClick={() => setSelectedLead(lead)}
                        className={`w-full text-left p-4 rounded-xl transition-all active:scale-[0.98] ${
                          isCritical
                            ? 'bg-red-950/40 border border-red-500/30 animate-pulse'
                            : 'bg-orange-950/20 border border-orange-500/20'
                        }`}
                      >
                        <div className="flex justify-between items-center">
                          <div>
                            <h3 className={`font-semibold text-sm ${isCritical ? 'text-red-200' : 'text-orange-200'}`}>{lead.name}</h3>
                            <p className="text-[11px] text-slate-500 mt-0.5">{isCritical ? '⚠ Call now — response window expired' : '⏰ Needs follow-up'}</p>
                          </div>
                          <span className={`font-label text-[9px] px-2 py-0.5 rounded-full ${isCritical ? 'text-red-300 bg-red-500/20' : 'text-orange-300 bg-orange-500/20'}`}>
                            {isCritical ? 'CRITICAL' : 'STALE'}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </section>
            )}

            {/* Active leads */}
            {activeLeads.length > 0 && (
              <section>
                <div className="flex items-center gap-2 mb-3 mt-2">
                  <h2 className="font-label text-xs uppercase tracking-[0.2em] text-slate-400">Active Pipeline</h2>
                  <span className="ml-auto font-label text-[10px] text-slate-600">{activeLeads.length} leads</span>
                </div>
                <div className="space-y-2">
                  {activeLeads.map((lead) => {
                    const isCritical = getIsCritical(lead)
                    return (
                      <button
                        key={lead.id}
                        onClick={() => setSelectedLead(lead)}
                        className={`w-full text-left p-4 rounded-xl transition-all active:scale-[0.98] ${
                          isCritical
                            ? 'bg-red-950/40 border border-red-500/30 animate-pulse'
                            : 'bg-surface-container-low border border-outline-variant/10 hover:bg-surface-container'
                        }`}
                      >
                        <div className="flex justify-between items-start">
                          <div className="min-w-0">
                            <h3 className={`font-semibold text-sm truncate ${isCritical ? 'text-red-200' : 'text-slate-200'}`}>{lead.name}</h3>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {isCritical
                                ? `⚠ Call now — ${settings.critical_window_minutes}m window expired`
                                : lead.type || 'Inbound Lead'}
                            </p>
                            {lead.budget && <p className="text-[11px] text-primary mt-0.5">{lead.budget}</p>}
                          </div>
                          <div className="text-right ml-3 shrink-0">
                            <span className={`font-label text-[9px] px-2 py-0.5 rounded-full ${
                              isCritical ? 'text-red-300 bg-red-500/20' :
                              lead.status === 'HOT' ? 'text-primary bg-primary/10' : 'text-slate-400 bg-slate-800'
                            }`}>
                              {isCritical ? 'CRITICAL' : lead.status}
                            </span>
                            {(lead.contactCount ?? 0) > 0 && (
                              <p className="font-label text-[9px] text-slate-600 mt-1">{lead.contactCount} contacts</p>
                            )}
                          </div>
                        </div>

                        {/* Contact progress bar */}
                        <div className="flex gap-1 mt-3">
                          {[0, 1, 2].map((dot) => (
                            <div key={dot} className={`flex-1 h-0.5 rounded-full ${dot < Math.min(lead.contactCount ?? 0, 3) ? (isCritical ? 'bg-red-500' : 'bg-primary') : 'bg-surface-container-highest'}`} />
                          ))}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </section>
            )}

            {leads.length === 0 && (
              <div className="text-center py-16">
                <span className="material-symbols-outlined text-4xl text-slate-700">person_search</span>
                <p className="text-slate-500 text-sm mt-2">No leads yet — emails will appear here</p>
              </div>
            )}
          </>
        )}
      </main>

      {selectedLead && (
        <LeadDrawer
          lead={selectedLead}
          windowMs={windowMs}
          onClose={() => setSelectedLead(null)}
          onRefresh={fetchLeads}
        />
      )}
    </>
  )
}
