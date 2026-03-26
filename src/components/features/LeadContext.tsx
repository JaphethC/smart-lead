'use client'
import { useState, useRef, useEffect } from 'react'
import { Lead } from '@/lib/leads'
import { useLeadMemory, useAgentPhone, useSettings } from '@/lib/useLeadMemory'

interface LeadContextProps {
  lead: Lead
}

type Tab = 'overview' | 'actions' | 'contact'

function formatPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.length === 10) return `+1 (${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
  if (digits.length === 11 && digits[0] === '1') return `+1 (${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`
  return phone
}

function ElapsedTimer({ createdAt }: { createdAt?: string }) {
  const [elapsed, setElapsed] = useState(() => {
    if (!createdAt) return 0
    return Math.floor((Date.now() - new Date(createdAt).getTime()) / 1000)
  })

  if (typeof window !== 'undefined') {
    setTimeout(() => {
      if (!createdAt) return
      setElapsed(Math.floor((Date.now() - new Date(createdAt).getTime()) / 1000))
    }, 1000)
  }

  const mins = Math.floor(elapsed / 60)
  const secs = elapsed % 60
  return <span>{mins}m {secs.toString().padStart(2, '0')}s</span>
}

export default function LeadContext({ lead }: LeadContextProps) {
  const { memory, isLive } = useLeadMemory(lead.id)
  const agentPhone = useAgentPhone()
  const settings = useSettings()
  const [activeTab, setActiveTab] = useState<Tab>('overview')
  const [callLoading, setCallLoading] = useState(false)
  const [emailLoading, setEmailLoading] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [contactMethod, setContactMethod] = useState<string>('in-person')
  const [contactNote, setContactNote] = useState('')
  const [contactLoading, setContactLoading] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [noteLoading, setNoteLoading] = useState(false)
  const [deletingNote, setDeletingNote] = useState<string | null>(null)
  const [showCallDialog, setShowCallDialog] = useState(false)
  const [callLeadPhone, setCallLeadPhone] = useState('')
  const [callAgentPhone, setCallAgentPhone] = useState('')
  const [editPhone, setEditPhone] = useState(lead.phone)
  const [editEmail, setEditEmail] = useState(lead.email)
  const [editLocation, setEditLocation] = useState(lead.location || '')
  const [contactSaving, setContactSaving] = useState(false)
  const [expandedTranscript, setExpandedTranscript] = useState<number | null>(null)
  const [enriching, setEnriching] = useState(false)

  // Live transcript auto-scroll
  const transcriptRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (transcriptRef.current) {
      transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight
    }
  }, [memory.live_transcript])

  // Reset contact fields when lead changes
  useEffect(() => {
    setEditPhone(lead.phone)
    setEditEmail(lead.email)
    setEditLocation(lead.location || '')
  }, [lead.id])

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3500)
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
    } catch {
      showToast('Failed to remove contact')
    }
  }

  const recordContact = async (method?: string, note?: string) => {
    try {
      await fetch(`/api/leads/${lead.id}/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method: method || undefined, note: note || undefined }),
      })
    } catch {}
  }

  const handleLogManualContact = async () => {
    setContactLoading(true)
    try {
      await recordContact(contactMethod, contactNote.trim() || undefined)
      showToast(`Contact logged — ${contactMethod.replace('-', ' ')}`)
      setContactNote('')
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
    } catch {
      showToast('Failed to save note')
    }
    setNoteLoading(false)
  }

  const openCallDialog = () => {
    setCallLeadPhone(lead.phone || '')
    setCallAgentPhone(agentPhone || '')
    setShowCallDialog(true)
  }

  const handleCall = async () => {
    const targetPhone = callLeadPhone.trim()
    if (!targetPhone) {
      showToast('Enter the lead\'s phone number to continue')
      return
    }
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
        showToast(data.message || `Call bridge established with ${lead.name}`)
        await recordContact()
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
      const valueScript = lead.isStale && memory.budget
        ? `Hi ${lead.name},\n\nI wanted to reach out because a new listing just came up in ${memory.neighborhoods?.[0] || lead.location || 'your area'} that fits your budget of ${memory.budget}. This is an off-market opportunity I thought you'd want to know about first.\n\nBest regards,\nLead Agent`
        : `Hi ${lead.name},\n\nWe have an exclusive off-market opportunity that aligns with your criteria.\n\nBest regards,\nLead Agent`

      const res = await fetch('/api/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: lead.email,
          name: lead.name,
          subject: lead.isStale
            ? `New Listing Alert — ${memory.neighborhoods?.[0] || lead.location || 'Your Area'}`
            : `Intelligence Brief — ${lead.name}`,
          message: valueScript,
        }),
      })
      const data = await res.json()
      if (res.ok) {
        showToast(`Email sent to ${lead.name}`)
        await recordContact()
      } else {
        showToast(data.error || 'Email failed')
      }
    } catch {
      showToast('Email failed — check Gmail credentials')
    }
    setEmailLoading(false)
  }

  async function handleRefreshIntel() {
    setEnriching(true)
    try {
      const res = await fetch(`/api/leads/${lead.id}/enrich`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: true }),
      })
      const data = await res.json()
      if (data.success) {
        showToast(`Intel refreshed — ${data.stale_facts} flags, ${data.local_intel} intel sections`)
      } else if (data.skipped) {
        showToast('Intel is current — enriched within last 12 hours')
      } else {
        showToast('Refresh failed — try again')
      }
    } catch {
      showToast('Refresh failed')
    }
    setEnriching(false)
  }

  const bars = [20, 40, 60, 80, 100]
  const hasFacts = memory.facts && memory.facts.length > 0
  const hasNeeds = memory.specific_needs && memory.specific_needs.length > 0
  const hasTips = memory.suggested_tips && memory.suggested_tips.length > 0
  const hasHighlights = memory.transcript_highlights && memory.transcript_highlights.length > 0
  const hasNeighborhoods = memory.neighborhoods && memory.neighborhoods.length > 0
  const hasNuggets = memory.memory_nuggets && memory.memory_nuggets.length > 0
  const hasStrategyTip = !!memory.strategy_tip
  const hasLocalIntel = memory.local_intel && memory.local_intel.length > 0
  const hasStaleFacts = memory.stale_facts && memory.stale_facts.length > 0

  // Build a lookup map: fact text → stale info
  const staleFactMap = new Map<string, { reason: string; confidence: 'likely-stale' | 'possibly-stale' }>()
  if (hasStaleFacts) {
    for (const sf of memory.stale_facts!) {
      staleFactMap.set(sf.fact.toLowerCase().trim(), { reason: sf.reason, confidence: sf.confidence })
    }
  }

  const nextMove = memory.strategy_tip
    || (hasTips ? memory.suggested_tips[0] : null)
    || (lead.note ? `Follow up on: ${lead.note.slice(0, 60)}…` : null)
    || `Send Off-Market dossier for ${lead.viewingProperty || 'new listing'}.`

  const windowMs = (settings.critical_window_minutes ?? 5) * 60 * 1000

  const isNewUncontacted = !lead.lastContactedAt && lead.contactCount === 0
  const createdMsAgo = lead.createdAt ? Date.now() - new Date(lead.createdAt).getTime() : Infinity
  const isWithin5Min = createdMsAgo < windowMs
  const isCritical = settings.critical_alerts_enabled && isNewUncontacted && createdMsAgo > windowMs && createdMsAgo < 24 * 60 * 60 * 1000

  return (
    <section className="hidden md:flex flex-1 bg-background flex-col overflow-hidden relative">
      {toast && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-surface-container-highest border border-primary/30 text-primary font-label text-sm px-5 py-3 rounded-xl shadow-xl whitespace-nowrap">
          {toast}
        </div>
      )}

      {/* Pre-Call Dialog */}
      {showCallDialog && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) setShowCallDialog(false) }}
        >
          <div className="bg-[#131929] border border-white/10 rounded-2xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden">
            {/* Dialog Header */}
            <div className="px-6 pt-6 pb-4 border-b border-white/5 flex items-center justify-between">
              <div>
                <p className="font-label text-[10px] uppercase tracking-widest text-primary mb-0.5">Call Bridge</p>
                <h3 className="font-headline font-bold text-lg text-on-surface">{lead.name}</h3>
              </div>
              <button
                onClick={() => setShowCallDialog(false)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-slate-400 hover:text-on-surface hover:bg-surface-container-high transition-colors"
              >
                <span className="material-symbols-outlined text-lg">close</span>
              </button>
            </div>

            {/* Twilio Phone Notice */}
            {settings.twilio_phone_number && (
              <div className="px-6 pt-5 pb-0">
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

            {/* Fields */}
            <div className="px-6 py-5 space-y-4">
              {/* Lead Phone */}
              <div>
                <label className="font-label text-[10px] uppercase tracking-widest text-slate-400 block mb-1.5">
                  Lead&apos;s Phone Number
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-slate-500 text-base">person</span>
                  <input
                    type="tel"
                    value={callLeadPhone}
                    onChange={(e) => setCallLeadPhone(e.target.value)}
                    onMouseDown={(e) => e.stopPropagation()}
                    placeholder="+1 (417) 555-0100"
                    autoFocus
                    className="w-full bg-surface-container border border-white/8 rounded-xl pl-9 pr-4 py-3 font-label text-sm text-on-surface placeholder-slate-600 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all"
                  />
                </div>
                {!callLeadPhone && (
                  <p className="font-label text-[10px] text-amber-500/80 mt-1">Required — enter the number to dial</p>
                )}
              </div>

              {/* Agent Phone */}
              <div>
                <label className="font-label text-[10px] uppercase tracking-widest text-slate-400 block mb-1.5">
                  Your Callback Number <span className="text-slate-600 normal-case">(your phone rings first)</span>
                </label>
                <div className="relative" onClick={(e) => e.stopPropagation()}>
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-slate-500 text-base">smartphone</span>
                  <input
                    type="tel"
                    value={callAgentPhone}
                    onChange={(e) => setCallAgentPhone(e.target.value)}
                    placeholder="+1 (417) 555-0000"
                    className="w-full bg-surface-container border border-white/8 rounded-xl pl-9 pr-4 py-3 font-label text-sm text-on-surface placeholder-slate-600 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all"
                  />
                </div>
                {!callAgentPhone && (
                  <p className="font-label text-[10px] text-slate-600 mt-1">Optional — set in Settings to save permanently</p>
                )}
              </div>

              {/* How it works */}
              <div className="bg-surface-container rounded-xl p-3">
                <ol className="font-label text-[10px] text-slate-500 space-y-1 list-decimal list-inside">
                  <li>Your phone rings first</li>
                  <li>Answer → War Room bridges you to {lead.name}</li>
                  <li>Call is recorded + AI extracts intel</li>
                </ol>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="px-6 pb-6 grid grid-cols-2 gap-3">
              <button
                onClick={() => setShowCallDialog(false)}
                className="py-3 rounded-xl font-headline font-bold text-sm bg-surface-container text-slate-400 hover:text-on-surface hover:bg-surface-container-high transition-colors active:scale-95"
              >
                Cancel
              </button>
              <button
                onClick={handleCall}
                disabled={!callLeadPhone.trim() || callLoading}
                className="py-3 rounded-xl font-headline font-bold text-sm text-white flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-40"
                style={{ background: isCritical ? '#dc2626' : 'linear-gradient(135deg, #10b981, #4edea3)' }}
              >
                <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>add_call</span>
                {callLoading ? 'Connecting…' : 'Call Now'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lead Header */}
      <header className="p-6 lg:p-8 flex justify-between items-center bg-surface-container-low/30 backdrop-blur-md border-b border-outline-variant/10 shrink-0">
        <div className="flex items-center gap-5">
          <div className="relative">
            <div className={`w-16 h-16 lg:w-20 lg:h-20 rounded-2xl overflow-hidden border-2 ${isCritical ? 'border-red-500 animate-pulse' : 'border-primary'} shadow-[0_0_20px_rgba(16,185,129,0.2)] bg-surface-container-highest flex items-center justify-center`}>
              <span className={`material-symbols-outlined text-3xl ${isCritical ? 'text-red-400' : 'text-primary'}`}>person</span>
            </div>
            <div className={`absolute -bottom-2 -right-2 ${isCritical ? 'bg-red-500' : 'bg-primary'} w-6 h-6 rounded-lg flex items-center justify-center border-2 border-background`}>
              <span className="material-symbols-outlined text-[14px] text-on-primary" style={{ fontVariationSettings: "'FILL' 1" }}>
                {isCritical ? 'warning' : 'verified'}
              </span>
            </div>
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="font-headline text-3xl lg:text-4xl font-black text-on-background tracking-tight">{lead.name}</h1>
              {lead.isStale && (
                <span className="px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-400 border border-orange-500/30 font-label text-[10px] uppercase tracking-widest">
                  Stale
                </span>
              )}
              {isCritical && (
                <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 border border-red-500/30 font-label text-[10px] uppercase tracking-widest animate-pulse">
                  Critical
                </span>
              )}
              {isWithin5Min && (
                <span className="px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30 font-label text-[10px] uppercase tracking-widest">
                  New Lead
                </span>
              )}
            </div>
            <div className="flex items-center gap-4 mt-2">
              {lead.location && (
                <span className="font-label text-xs text-primary flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">location_on</span>
                  {lead.location.toUpperCase()}
                </span>
              )}
              {(memory.budget || lead.budget) && (
                <span className="font-label text-xs text-slate-500 flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">payments</span>
                  BUDGET: {memory.budget || lead.budget}
                </span>
              )}
              {lead.contactCount !== undefined && (
                <span className="font-label text-xs text-slate-500 flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">call</span>
                  {lead.contactCount} contacts
                </span>
              )}
              <span className={`flex items-center gap-1 text-[10px] font-label ${isLive ? 'text-primary' : 'text-slate-500'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${isLive ? 'bg-primary animate-pulse' : 'bg-slate-600'}`} />
                {isLive ? 'LIVE' : 'SYNCING'}
              </span>
            </div>
          </div>
        </div>

        {lead.sentiment && (
          <div className="text-right hidden lg:block">
            <p className="font-label text-[10px] uppercase tracking-tighter text-slate-400 mb-1">Sentiment Velocity</p>
            <div className="flex items-end gap-1 h-12">
              {bars.map((h, i) => (
                <div
                  key={i}
                  className="w-2 rounded-t-sm"
                  style={{
                    height: `${(h / 100) * 48}px`,
                    background: isCritical
                      ? `rgba(239, 68, 68, ${h / 100})`
                      : `rgba(78, 222, 163, ${h / 100})`,
                    boxShadow: i === bars.length - 1
                      ? isCritical ? '0 0 10px #ef4444' : '0 0 10px #4edea3'
                      : 'none',
                  }}
                />
              ))}
            </div>
            <p className={`font-headline font-black text-xl mt-1 ${isCritical ? 'text-red-400' : 'text-primary'}`}>
              {lead.sentiment}
            </p>
          </div>
        )}
      </header>

      {/* Critical / Stale Alerts */}
      {isCritical && (
        <div className="mx-6 mt-4 p-4 rounded-xl border border-red-500/40 bg-red-950/40 flex items-start gap-3 animate-pulse">
          <span className="material-symbols-outlined text-red-400 shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>alarm</span>
          <div className="flex-1">
            <p className="font-label text-xs text-red-400 uppercase tracking-widest font-bold">{settings.critical_window_minutes}-Minute Window Expired</p>
            <p className="text-sm text-red-300 mt-0.5">
              78% of leads go to the first responder. Time elapsed: <span className="font-bold font-mono">
                <ElapsedTimer createdAt={lead.createdAt} />
              </span>
            </p>
          </div>
          <button
            onClick={openCallDialog}
            className="px-3 py-1.5 bg-red-500 text-white rounded-lg font-label text-xs font-bold uppercase shrink-0 active:scale-95"
          >
            CALL NOW
          </button>
        </div>
      )}

      {lead.isStale && !isCritical && (
        <div className="mx-6 mt-4 p-4 rounded-xl border border-orange-500/30 bg-orange-950/30 flex items-start gap-3">
          <span className="material-symbols-outlined text-orange-400 shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>schedule</span>
          <div>
            <p className="font-label text-xs text-orange-400 uppercase tracking-widest font-bold">3-3-3 Rule: Needs Attention</p>
            <p className="text-sm text-orange-300/80 mt-0.5">
              {lead.lastContactedAt
                ? `Last contacted ${Math.floor((Date.now() - new Date(lead.lastContactedAt).getTime()) / (1000 * 60 * 60 * 24))} days ago — 3-day follow-up rule triggered.`
                : 'Never contacted — send a value-added message to re-engage.'}
            </p>
          </div>
        </div>
      )}

      {/* ── Live Transcription Panel (visible only during active call) ── */}
      {memory.call_active && (
        <div className="mx-6 mt-4 rounded-2xl border border-primary/40 overflow-hidden bg-surface-container-low/50 backdrop-blur-sm shadow-[0_0_20px_rgba(78,222,163,0.08)]">
          <div className="px-4 py-2.5 flex items-center gap-2 bg-primary/10 border-b border-primary/20">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span className="font-label text-[10px] uppercase tracking-[0.22em] text-primary font-bold">
              Live Transcription
            </span>
            <div className="ml-auto flex items-center gap-1.5">
              <span className="material-symbols-outlined text-slate-400" style={{ fontSize: '14px' }}>psychology</span>
              <span className="font-label text-[10px] text-slate-400">Gemini listening</span>
            </div>
          </div>
          <div
            ref={transcriptRef}
            className="p-4 max-h-80 overflow-y-auto space-y-2 scroll-smooth"
          >
            {(!memory.live_transcript || memory.live_transcript.length === 0) ? (
              <p className="text-xs text-slate-500 italic">Waiting for speech…</p>
            ) : (
              memory.live_transcript.map((chunk, i, arr) => (
                <p
                  key={i}
                  className={`text-xs leading-relaxed transition-colors ${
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

      {/* Tab Bar */}
      <div className="flex border-b border-outline-variant/10 bg-surface-container-low/20 shrink-0 mt-4">
        {(['overview', 'actions', 'contact'] as Tab[]).map((tab) => {
          const active = activeTab === tab
          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`relative flex-1 py-4 font-label text-xs uppercase tracking-[0.18em] transition-colors ${
                active ? 'text-primary' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {tab === 'overview' ? 'Overview' : tab === 'actions' ? 'Actions' : 'Contact'}
              {active && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary shadow-[0_0_8px_rgba(78,222,163,0.6)]" />
              )}
            </button>
          )
        })}
      </div>

      {/* ── OVERVIEW TAB ── */}
      {activeTab === 'overview' && (
        <div className="flex-1 overflow-y-auto p-6 lg:p-8 space-y-8 lg:space-y-10">

          {/* Memory Nuggets — Relationship Context (shown prominently) */}
          {hasNuggets && (
            <section>
              <h3 className="font-label text-xs text-primary uppercase tracking-[0.2em] mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>favorite</span>
                Relationship Context
              </h3>
              <div className="grid grid-cols-2 gap-3">
                {memory.memory_nuggets.map((nugget, i) => (
                  <div key={i} className="bg-primary/5 border border-primary/15 rounded-xl p-4 flex items-start gap-3">
                    <span className="material-symbols-outlined text-primary text-sm shrink-0 mt-0.5" style={{ fontVariationSettings: "'FILL' 1" }}>
                      {i % 3 === 0 ? 'person' : i % 3 === 1 ? 'home' : 'work'}
                    </span>
                    <p className="text-xs text-on-surface leading-relaxed">{nugget}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* AI Intelligence — facts */}
          {hasFacts && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-label text-xs text-primary uppercase tracking-[0.2em] flex items-center gap-2">
                  <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>psychology</span>
                  AI Intelligence
                </h3>
                <button
                  onClick={handleRefreshIntel}
                  disabled={enriching}
                  className="flex items-center gap-1 font-label text-[10px] uppercase tracking-wider text-slate-500 hover:text-primary transition-colors disabled:opacity-50"
                  title="Re-run stale fact detection and local intel enrichment"
                >
                  <span className={`material-symbols-outlined text-sm ${enriching ? 'animate-spin' : ''}`}>refresh</span>
                  {enriching ? 'Refreshing…' : 'Refresh Intel'}
                </button>
              </div>
              <div className="glass-card p-5 rounded-xl border border-primary/10">
                <div className="flex items-center gap-2 mb-3">
                  <span className="font-label text-[10px] text-primary bg-primary/10 px-2 py-0.5 rounded">AI EXTRACTION • GEMINI</span>
                  {hasStaleFacts && (
                    <span className="font-label text-[10px] text-orange-400 bg-orange-500/10 border border-orange-500/20 px-2 py-0.5 rounded flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs" style={{ fontVariationSettings: "'FILL' 1" }}>warning</span>
                      {memory.stale_facts!.length} possibly outdated
                    </span>
                  )}
                </div>
                <ul className="space-y-2">
                  {memory.facts.slice(0, 8).map((fact, i) => {
                    const staleInfo = staleFactMap.get(fact.toLowerCase().trim())
                    return (
                      <li key={i} className={`text-sm flex gap-2 items-start group ${staleInfo ? 'text-orange-300/80' : 'text-slate-300'}`}>
                        <span className={`shrink-0 mt-0.5 ${staleInfo ? 'text-orange-400' : 'text-primary'}`}>
                          {staleInfo ? '⚠' : '•'}
                        </span>
                        <div className="flex-1 min-w-0">
                          <span className={staleInfo ? 'line-through opacity-60' : ''}>{fact}</span>
                          {staleInfo && (
                            <p className="text-[11px] text-orange-400/80 mt-0.5 not-italic">
                              {staleInfo.confidence === 'likely-stale' ? '⚠ Likely outdated' : '? May be outdated'} — {staleInfo.reason}
                            </p>
                          )}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>

              {hasNeeds && (
                <div className="glass-card p-5 rounded-xl border border-white/5">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="font-label text-[10px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded">REQUIREMENTS DETECTED</span>
                  </div>
                  <ul className="space-y-2">
                    {memory.specific_needs.map((need, i) => (
                      <li key={i} className="text-sm text-slate-300 flex gap-2 items-start">
                        <span className="text-primary shrink-0 mt-0.5">→</span>
                        <span>{need}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* Gemini Strategy Tip */}
          {hasStrategyTip && (
            <section className="space-y-3">
              <h3 className="font-label text-xs text-primary uppercase tracking-[0.2em] flex items-center gap-2">
                <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>lightbulb</span>
                Gemini Strategy
              </h3>
              <div className="bg-primary/5 border border-primary/20 rounded-xl p-4">
                <p className="text-sm text-slate-200 leading-relaxed">{memory.strategy_tip}</p>
              </div>
            </section>
          )}

          {/* Neighborhoods */}
          {hasNeighborhoods && (
            <section className="space-y-3">
              <h3 className="font-label text-xs text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2">
                <span className="material-symbols-outlined text-sm">location_on</span>
                Target Neighborhoods
              </h3>
              <div className="flex flex-wrap gap-2">
                {memory.neighborhoods.map((nb, i) => (
                  <span key={i} className="font-label text-xs bg-surface-container-high border border-outline-variant/20 text-slate-300 px-3 py-1.5 rounded-full">
                    {nb}
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Agent Note */}
          {lead.note && (
            <section className="space-y-3">
              <h3 className="font-label text-xs text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2">
                <span className="material-symbols-outlined text-sm">sticky_note_2</span>
                Agent Note
              </h3>
              <div className="bg-surface-container-low/40 border border-outline-variant/10 rounded-xl p-4">
                <p className="text-sm text-slate-300 leading-relaxed">{lead.note}</p>
              </div>
            </section>
          )}

          {/* Local Intelligence — dog parks, schools, commute, etc. */}
          {hasLocalIntel && (
            <section className="space-y-3">
              <h3 className="font-label text-xs text-slate-400 uppercase tracking-[0.2em] flex items-center gap-2">
                <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>travel_explore</span>
                Local Intelligence
                <span className="ml-auto font-label text-[9px] text-slate-600 normal-case tracking-normal">Springfield, MO • Gemini</span>
              </h3>
              <div className="space-y-3">
                {memory.local_intel!.map((entry, i) => (
                  <div key={i} className="bg-surface-container-low/40 border border-outline-variant/10 rounded-xl p-4 space-y-2.5">
                    <div className="flex items-center gap-2">
                      <span
                        className="material-symbols-outlined text-primary text-sm"
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        {entry.icon || 'place'}
                      </span>
                      <p className="font-label text-[10px] uppercase tracking-widest text-primary">{entry.title}</p>
                    </div>
                    <ul className="space-y-1.5">
                      {entry.items.map((item, j) => (
                        <li key={j} className="text-xs text-slate-300 leading-relaxed flex gap-2 items-start">
                          <span className="text-slate-600 shrink-0 mt-0.5">›</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Call Transcript History — only when data exists */}
          {hasHighlights && (
            <section className="space-y-3">
              <h3 className="font-label text-xs text-slate-500 uppercase tracking-[0.2em] flex items-center gap-2">
                <span className="material-symbols-outlined text-sm">mic</span>
                Call Transcripts
              </h3>
              <div className="space-y-2">
                {[...memory.transcript_highlights].reverse().map((highlight, i) => {
                  const record = typeof highlight === 'string' ? { text: highlight, timestamp: '' } : highlight
                  const callDate = record.timestamp
                    ? new Date(record.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
                    : 'Unknown time'
                  const preview = record.text.slice(0, 150)
                  const isLong = record.text.length > 150
                  const isExpanded = expandedTranscript === i

                  return (
                    <div key={`transcript-${i}`} className="bg-surface-container-low/40 border border-outline-variant/10 rounded-xl overflow-hidden hover:border-primary/20 transition-colors">
                      <button
                        onClick={() => setExpandedTranscript(isExpanded ? null : i)}
                        className="w-full px-4 py-3 flex items-start justify-between hover:bg-surface-container-low/60 transition-colors text-left"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="font-label text-[10px] text-primary uppercase tracking-wider mb-1">
                            {callDate}
                          </p>
                          <p className="font-label text-xs text-on-surface-variant leading-relaxed">
                            {preview}{isLong && !isExpanded && '…'}
                          </p>
                        </div>
                        {isLong && (
                          <span className={`material-symbols-outlined text-slate-400 shrink-0 ml-3 text-lg transition-transform ${isExpanded ? 'rotate-180' : ''}`}>
                            expand_more
                          </span>
                        )}
                      </button>

                      {isExpanded && isLong && (
                        <div className="px-4 pb-3 pt-0 border-t border-outline-variant/5 max-h-96 overflow-y-auto">
                          <p className="font-label text-xs text-on-surface-variant leading-relaxed whitespace-pre-wrap">
                            {record.text}
                          </p>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* Empty state — no AI data or transcripts yet */}
          {!hasFacts && !hasHighlights && !lead.note && (
            <div className="flex flex-col items-center justify-center py-10 text-center gap-3">
              <span className="material-symbols-outlined text-4xl text-slate-600" style={{ fontVariationSettings: "'FILL' 1" }}>insights</span>
              <p className="font-label text-xs text-slate-500 uppercase tracking-widest">No Intelligence Yet</p>
              <p className="text-sm text-slate-600 max-w-xs">Start a call or send an email — Gemini will automatically extract key facts, needs, and strategy tips.</p>
            </div>
          )}

          {/* Bottom grid */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-surface-container-lowest p-6 rounded-xl border border-outline-variant/5">
              <h5 className="font-label text-[10px] text-slate-500 uppercase tracking-widest mb-4">Transaction History</h5>
              <div className="space-y-3">
                {[
                  { name: 'Tribeca Loft A', amount: '$3.2M' },
                  { name: 'Gramercy Suite', amount: '$1.8M' },
                  { name: 'Chelsea Garden', amount: 'PENDING' },
                ].map((tx) => (
                  <div key={tx.name} className="flex justify-between items-center py-2 border-b border-outline-variant/5 last:border-0">
                    <span className="text-sm font-medium">{tx.name}</span>
                    <span className={`text-sm font-label ${tx.amount === 'PENDING' ? 'text-slate-500' : 'text-primary'}`}>{tx.amount}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className={`${lead.isStale ? 'bg-orange-950/30 border-orange-500/20' : 'bg-primary/5 border-primary/10'} p-6 rounded-xl border flex flex-col justify-between`}>
              <div>
                <h5 className={`font-label text-[10px] ${lead.isStale ? 'text-orange-400' : 'text-primary'} uppercase tracking-widest mb-2`}>
                  {lead.isStale ? 'Value-Added Script' : 'Next Suggested Move'}
                </h5>
                {lead.isStale ? (
                  <p className="font-headline font-bold text-lg leading-tight text-orange-200">
                    {memory.neighborhoods?.length
                      ? `Tell ${lead.name.split(' ')[0]} about the new listing in ${memory.neighborhoods[0]} that fits their ${memory.budget || 'budget'}.`
                      : `Share market update with ${lead.name.split(' ')[0]} — new off-market opportunities in ${lead.location || 'their target area'}.`
                    }
                  </p>
                ) : (
                  <p className="font-headline font-bold text-lg leading-tight">{nextMove}</p>
                )}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  onClick={openCallDialog}
                  disabled={callLoading}
                  className="py-3 rounded-lg font-headline font-bold text-sm active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-60 bg-surface-container-highest text-primary"
                >
                  <span className="material-symbols-outlined text-sm">add_call</span>
                  {callLoading ? 'Calling…' : 'Call'}
                </button>
                <button
                  onClick={handleEmail}
                  disabled={emailLoading}
                  className={`py-3 rounded-lg font-headline font-bold text-sm shadow-lg active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-60 ${
                    lead.isStale
                      ? 'bg-orange-500 text-white'
                      : 'text-on-primary'
                  }`}
                  style={!lead.isStale ? { background: 'linear-gradient(135deg, #10b981, #4edea3)' } : {}}
                >
                  <span className="material-symbols-outlined text-sm">mail</span>
                  {emailLoading ? 'Sending…' : lead.isStale ? 'Re-Engage' : 'Email'}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ── ACTIONS TAB ── */}
      {activeTab === 'actions' && (
        <div className="flex-1 overflow-y-auto p-6 lg:p-8 space-y-5">

          {/* Sentiment badge */}
          <div className="space-y-3 pb-1">
            <div className="flex items-center gap-3">
              {memory.sentiment_label ? (
                <span
                  className={`px-3 py-1 rounded-full font-label text-[10px] uppercase tracking-widest font-bold border ${
                    memory.sentiment_label === 'High Intent'
                      ? 'bg-primary/10 text-primary border-primary/30'
                      : memory.sentiment_label === 'Frustrated'
                      ? 'bg-red-500/10 text-red-400 border-red-500/30'
                      : 'bg-slate-700/50 text-slate-400 border-slate-600/30'
                  }`}
                >
                  {memory.sentiment_label === 'High Intent' && '🔥 '}
                  {memory.sentiment_label === 'Frustrated' && '⚡ '}
                  {memory.sentiment_label}
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full font-label text-[10px] uppercase tracking-widest bg-slate-700/40 text-slate-500 border border-slate-600/30">
                  {lead.sentiment || 'Analyzing…'}
                </span>
              )}
              <span className="font-label text-[10px] text-slate-500 uppercase tracking-widest ml-auto">
                {lead.sentimentPct || 88}% Match
              </span>
            </div>
            <div className="h-1.5 w-full bg-surface-container-highest rounded-full overflow-hidden">
              <div
                className="h-full rounded-full shadow-[0_0_10px_rgba(16,185,129,0.3)] transition-all duration-700"
                style={{
                  width: `${lead.sentimentPct || 88}%`,
                  background: memory.sentiment_label === 'Frustrated'
                    ? 'linear-gradient(90deg, #ef4444, #f97316)'
                    : 'linear-gradient(90deg, #10b981, #4edea3)',
                }}
              />
            </div>
          </div>

          {/* 3-3-3 Rule Tracker */}
          <div className={`p-4 rounded-xl border ${lead.isStale ? 'border-orange-500/30 bg-orange-950/20' : 'border-outline-variant/10 bg-surface-container-low/30'}`}>
            <div className="flex items-center justify-between mb-3">
              <span className={`font-label text-[10px] uppercase tracking-widest ${lead.isStale ? 'text-orange-400' : 'text-slate-500'}`}>
                3-3-3 Follow-Up Rule
              </span>
              <div className="flex items-center gap-2">
                <span className={`font-label text-[10px] font-bold ${lead.isStale ? 'text-orange-400' : 'text-primary'}`}>
                  {lead.contactCount || 0} contacts logged
                </span>
                {(lead.contactCount || 0) > 0 && (
                  <button
                    onClick={handleDeleteContact}
                    className="p-1 rounded text-red-500 hover:bg-red-500/10 text-xs transition-colors"
                    title="Remove last contact and reverse count"
                  >
                    <span className="material-symbols-outlined text-sm">undo</span>
                  </button>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              {[
                { label: 'Week 1', target: 3 },
                { label: 'Month 1', target: 6 },
                { label: 'Month 3', target: 9 },
              ].map((phase, pi) => {
                const phaseCount = Math.min(Math.max((lead.contactCount || 0) - pi * 3, 0), 3)
                return (
                  <div key={phase.label} className="flex-1">
                    <p className="font-label text-[9px] text-slate-600 uppercase mb-1.5">{phase.label}</p>
                    <div className="flex gap-1">
                      {[0, 1, 2].map((dot) => (
                        <div
                          key={dot}
                          className={`flex-1 h-1.5 rounded-full ${
                            dot < phaseCount
                              ? 'bg-primary'
                              : lead.isStale && pi === 0
                              ? 'bg-orange-500/30'
                              : 'bg-surface-container-highest'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="font-label text-[9px] text-slate-600 mt-1">{phaseCount}/3</p>
                  </div>
                )
              })}
            </div>
          </div>

          {/* AI Talking Points */}
          {hasTips && (
            <div className="p-4 rounded-xl border border-outline-variant/10 bg-surface-container-low/30 space-y-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>record_voice_over</span>
                <h3 className="font-label text-[10px] uppercase tracking-[0.2em] text-primary">AI Talking Points</h3>
              </div>
              <ul className="space-y-2.5">
                {memory.suggested_tips.map((tip, i) => (
                  <li key={i} className="flex gap-3 items-start">
                    <span className="font-label text-[10px] text-primary bg-primary/10 rounded-full w-5 h-5 shrink-0 flex items-center justify-center font-bold mt-0.5">{i + 1}</span>
                    <p className="text-xs text-slate-300 leading-relaxed">{tip}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Primary CTAs */}
          <button
            onClick={openCallDialog}
            disabled={callLoading}
            className={`w-full py-4 rounded-xl font-headline font-bold flex items-center justify-center gap-3 shadow-[0_10px_30px_rgba(16,185,129,0.2)] active:scale-95 transition-transform disabled:opacity-60 ${
              isCritical ? 'animate-pulse' : ''
            }`}
            style={{ background: isCritical ? '#dc2626' : 'linear-gradient(135deg, #10b981, #4edea3)', color: '#fff' }}
          >
            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>add_call</span>
            {callLoading ? 'CONNECTING…' : isCritical ? 'CALL NOW — 78% WIN RATE' : 'ESTABLISH CALL BRIDGE'}
          </button>

          <button
            onClick={handleEmail}
            disabled={emailLoading}
            className="w-full py-3 rounded-xl font-headline font-bold flex items-center justify-center gap-3 bg-surface-container-highest text-primary hover:bg-surface-container-high transition-colors active:scale-95 disabled:opacity-60"
          >
            <span className="material-symbols-outlined">mail</span>
            {emailLoading ? 'SENDING…' : lead.isStale ? 'SEND VALUE-ADDED EMAIL' : 'SEND INTELLIGENCE BRIEF'}
          </button>

          {/* ── Log Manual Contact ── */}
          <div className="p-5 rounded-xl border border-outline-variant/15 bg-surface-container-low/40 space-y-4">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>fact_check</span>
              <h3 className="font-label text-xs uppercase tracking-[0.2em] text-primary">Log Manual Contact</h3>
            </div>
            <p className="text-xs text-slate-500">Record a contact that happened outside the app — in person, phone, text, etc.</p>

            {/* Method selector */}
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'in-person', label: 'In Person', icon: 'handshake' },
                { id: 'phone', label: 'Phone Call', icon: 'call' },
                { id: 'text', label: 'Text Message', icon: 'chat' },
                { id: 'other', label: 'Other', icon: 'more_horiz' },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => setContactMethod(m.id)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-lg font-label text-xs transition-all ${
                    contactMethod === m.id
                      ? 'bg-primary/15 text-primary border border-primary/40'
                      : 'bg-surface-container text-slate-400 border border-outline-variant/10 hover:text-slate-200'
                  }`}
                >
                  <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: `'FILL' ${contactMethod === m.id ? 1 : 0}` }}>{m.icon}</span>
                  {m.label}
                </button>
              ))}
            </div>

            {/* Optional note */}
            <textarea
              value={contactNote}
              onChange={(e) => setContactNote(e.target.value)}
              placeholder="Optional note (e.g. met at open house, very interested in 3br…)"
              rows={2}
              className="w-full bg-surface-container-highest border border-outline-variant/20 rounded-xl px-4 py-3 text-on-surface font-label text-xs placeholder:text-slate-600 focus:outline-none focus:border-primary/40 focus:ring-1 focus:ring-primary/20 transition-all resize-none"
            />

            <button
              onClick={handleLogManualContact}
              disabled={contactLoading}
              className="w-full py-3 rounded-xl font-headline font-bold text-sm flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-60 bg-surface-container-highest text-primary hover:bg-surface-container-high"
            >
              {contactLoading ? (
                <><span className="w-3 h-3 rounded-full border-2 border-current/30 border-t-current animate-spin" />Logging…</>
              ) : (
                <><span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>Mark as Followed Up</>
              )}
            </button>
          </div>

          {/* ── Agent Notes ── */}
          <div className="p-5 rounded-xl border border-slate-700/40 bg-surface-container-low/30 space-y-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-slate-400 text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>edit_note</span>
              <h3 className="font-label text-xs uppercase tracking-[0.2em] text-slate-400">Memory Notes</h3>
            </div>

            {/* Existing notes */}
            {memory.agent_notes && memory.agent_notes.length > 0 && (
              <ul className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {[...memory.agent_notes].reverse().map((n, i) => (
                  <li key={i} className="bg-surface-container rounded-lg px-3 py-2.5 space-y-1 group">
                    <div className="flex justify-between items-start gap-2">
                      <p className="text-xs text-on-surface leading-relaxed flex-1">{n.text}</p>
                      <button
                        onClick={() => handleDeleteNote(n.timestamp)}
                        disabled={deletingNote === n.timestamp}
                        className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded text-red-500 hover:bg-red-500/10 disabled:opacity-50 text-xs"
                        title="Delete this note"
                      >
                        <span className="material-symbols-outlined text-sm">close</span>
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-label text-slate-600 capitalize">{n.method?.replace('-', ' ')}</span>
                      <span className="text-[10px] text-slate-700">·</span>
                      <span className="text-[10px] font-label text-slate-600">
                        {new Date(n.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {/* New note input */}
            <textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleAddNote() }}
              placeholder="Add a memory note… (Cmd+Enter to save)"
              rows={3}
              className="w-full bg-surface-container-highest border border-outline-variant/20 rounded-xl px-4 py-3 text-on-surface font-label text-xs placeholder:text-slate-600 focus:outline-none focus:border-slate-500/40 focus:ring-1 focus:ring-slate-500/20 transition-all resize-none"
            />
            <button
              onClick={handleAddNote}
              disabled={noteLoading || !noteText.trim()}
              className="w-full py-2.5 rounded-xl font-headline font-bold text-sm flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-50 bg-slate-800 text-slate-200 hover:bg-slate-700"
            >
              {noteLoading ? (
                <><span className="w-3 h-3 rounded-full border-2 border-current/30 border-t-current animate-spin" />Saving…</>
              ) : (
                <><span className="material-symbols-outlined text-sm">save</span>Save to Memory</>
              )}
            </button>
          </div>

          {/* Memory Nuggets — Relationship Context in Actions tab */}
          {hasNuggets && (
            <div className="p-5 rounded-xl border border-primary/20 bg-primary/5 space-y-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>favorite</span>
                <h3 className="font-label text-xs uppercase tracking-[0.2em] text-primary">Relationship Context</h3>
              </div>
              <ul className="space-y-2">
                {memory.memory_nuggets.map((nugget, i) => (
                  <li key={i} className="text-xs text-on-surface leading-relaxed flex gap-2">
                    <span className="text-primary shrink-0">♥</span>
                    <span>{nugget}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* AI Tips */}
          {hasTips && (
            <div className="glass-card p-5 rounded-xl border border-primary/20 space-y-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>lightbulb</span>
                <h3 className="font-label text-xs uppercase tracking-[0.2em] text-primary">AI Agent Tips</h3>
                <span className="ml-auto w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              </div>
              <ul className="space-y-2">
                {memory.suggested_tips.map((tip, i) => (
                  <li key={i} className="text-xs text-on-surface leading-relaxed flex gap-2">
                    <span className="text-primary shrink-0">→</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Strategy Tip */}
          {memory.strategy_tip && (
            <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-4 flex gap-3">
              <span className="material-symbols-outlined text-amber-400 text-sm shrink-0 mt-0.5" style={{ fontVariationSettings: "'FILL' 1" }}>tips_and_updates</span>
              <div>
                <p className="font-label text-[10px] text-amber-400 uppercase tracking-widest mb-1">AI Strategy Tip</p>
                <p className="text-xs text-on-surface leading-relaxed">{memory.strategy_tip}</p>
              </div>
            </div>
          )}

          {/* Contextual Memory */}
          <div className="glass-card p-5 rounded-xl border border-white/5 space-y-4">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-sm">memory</span>
              <h3 className="font-label text-xs uppercase tracking-[0.2em] text-white">Contextual Memory</h3>
            </div>

            {memory.budget && (
              <div>
                <p className="text-[10px] font-label text-slate-500 uppercase tracking-widest mb-1">Budget</p>
                <p className="text-sm text-primary font-bold">{memory.budget}</p>
              </div>
            )}

            {memory.intent && (
              <div>
                <p className="text-[10px] font-label text-slate-500 uppercase tracking-widest mb-1">Intent</p>
                <p className="text-sm text-on-surface capitalize">{memory.intent}</p>
              </div>
            )}

            {memory.urgency && (
              <div>
                <p className="text-[10px] font-label text-slate-500 uppercase tracking-widest mb-1">Urgency</p>
                <p className="text-sm text-amber-300">{memory.urgency}</p>
              </div>
            )}

            {memory.property_interest && (
              <div>
                <p className="text-[10px] font-label text-slate-500 uppercase tracking-widest mb-1">Property Interest</p>
                <p className="text-sm text-on-surface">{memory.property_interest}</p>
              </div>
            )}

            {hasNeighborhoods && (
              <div>
                <p className="text-[10px] font-label text-slate-500 uppercase tracking-widest mb-1">Neighborhoods</p>
                <div className="flex flex-wrap gap-1">
                  {memory.neighborhoods.map((n, i) => (
                    <span key={i} className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-label">{n}</span>
                  ))}
                </div>
              </div>
            )}

            {hasNeeds && (
              <div>
                <p className="text-[10px] font-label text-slate-500 uppercase tracking-widest mb-1">Specific Needs</p>
                <ul className="space-y-1">
                  {memory.specific_needs.map((need, i) => (
                    <li key={i} className="text-xs text-slate-300 flex gap-2">
                      <span className="text-primary">•</span> {need}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {hasFacts && (
              <div>
                <p className="text-[10px] font-label text-slate-500 uppercase tracking-widest mb-2">Key Facts</p>
                <p className="text-sm text-slate-300 leading-relaxed italic">
                  &ldquo;{memory.facts.slice(0, 2).join(' ')}&rdquo;
                </p>
              </div>
            )}

            {!hasFacts && !hasNeeds && !memory.budget && (
              <p className="text-sm text-slate-500 italic">
                Memory will populate as emails arrive and calls are transcribed.
              </p>
            )}
          </div>

          {/* Live Transcript */}
          <div className="bg-surface-container-lowest rounded-xl p-5 border border-outline-variant/5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-label text-xs uppercase tracking-widest text-slate-500">Live Transcript</h3>
              <span className="flex h-2 w-2 rounded-full bg-red-500 animate-pulse" />
            </div>

            {hasHighlights ? (
              <div className="space-y-3 font-label text-xs leading-relaxed">
                {memory.transcript_highlights.slice(-3).map((line, i) => (
                  <div key={i} className="flex gap-3">
                    <span className="text-primary/50 shrink-0">↳</span>
                    <p className="text-on-surface-variant">{typeof line === 'string' ? line : line.text}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-4 font-label text-xs leading-relaxed">
                <div className="flex gap-3">
                  <span className="text-primary/50 shrink-0">14:22</span>
                  <p>
                    <span className="text-primary font-bold">AGENT:</span> I understand the square footage is a priority for your collection.
                  </p>
                </div>
                <div className="flex gap-3">
                  <span className="text-slate-500 shrink-0">14:23</span>
                  <p>
                    <span className="text-secondary font-bold">CLIENT:</span> The{' '}
                    <span className="terminal-glow">security system</span> needs to be grade-A. My{' '}
                    <span className="terminal-glow">budget</span> is flexible.
                  </p>
                </div>
                <div className="flex gap-3 opacity-60">
                  <span className="text-slate-500 italic">AI: Detected interest in Security Features</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── CONTACT TAB ── */}
      {activeTab === 'contact' && (
        <div className="flex-1 overflow-y-auto p-6 lg:p-8">
          <div className="max-w-2xl space-y-6">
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
        </div>
      )}
    </section>
  )
}
