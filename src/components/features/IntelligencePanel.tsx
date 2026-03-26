'use client'
import { useState } from 'react'
import { useLeadMemory } from '@/lib/useLeadMemory'

interface IntelligencePanelProps {
  leadId?: string
  leadName?: string
  leadStatus?: string
  sentimentPct?: number
  phone?: string
  email?: string
}

export default function IntelligencePanel({
  leadId = 'sarah-jenkins',
  leadName = 'Sarah Jenkins',
  leadStatus = 'Active Lead • Platinum',
  sentimentPct = 88,
  phone = '+15550001002',
  email = 'sarah.jenkins@example.com',
}: IntelligencePanelProps) {
  const { memory, isLive } = useLeadMemory(leadId)
  const [callLoading, setCallLoading] = useState(false)
  const [emailLoading, setEmailLoading] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 4000)
  }

  const handleCall = async () => {
    if (!phone) {
      showToast('No phone number on file — open this lead to add one')
      return
    }
    setCallLoading(true)
    try {
      const res = await fetch('/api/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: phone, name: leadName, leadId }),
      })
      const data = await res.json()
      if (res.ok) showToast(data.message || `Call bridge established with ${leadName}`)
      else showToast(data.error || 'Call failed')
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
        body: JSON.stringify({
          to: email,
          name: leadName,
          subject: `Intelligence Brief — ${leadName}`,
          message: `Hi ${leadName},\n\nFollowing up on your recent inquiry. We have some exciting options to share.\n\nBest regards,\nLead Agent`,
        }),
      })
      const data = await res.json()
      if (res.ok) showToast(`Email sent to ${leadName}`)
      else showToast(data.error || 'Email failed')
    } catch {
      showToast('Email failed — check Gmail credentials')
    }
    setEmailLoading(false)
  }

  const hasTips = memory.suggested_tips && memory.suggested_tips.length > 0
  const hasNeeds = memory.specific_needs && memory.specific_needs.length > 0
  const hasFacts = memory.facts && memory.facts.length > 0
  const hasHighlights = memory.transcript_highlights && memory.transcript_highlights.length > 0
  const hasNeighborhoods = memory.neighborhoods && memory.neighborhoods.length > 0

  return (
    <aside className="hidden lg:flex w-96 h-screen fixed right-0 top-0 bg-surface border-l border-outline-variant/10 z-40 flex-col">
      {toast && (
        <div className="absolute top-4 left-4 right-4 z-50 bg-surface-container-highest border border-primary/30 text-primary font-label text-sm px-4 py-3 rounded-xl shadow-xl">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="p-8 border-b border-outline-variant/5 shrink-0">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h2 className="font-headline text-2xl font-bold tracking-tight">{leadName}</h2>
            <p className="font-label text-xs text-primary uppercase tracking-widest">{leadStatus}</p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full transition-colors ${isLive ? 'bg-primary animate-pulse' : 'bg-slate-600'}`}
              title={isLive ? 'Live Intelligence Active' : 'Connecting...'}
            />
            <button className="bg-primary/10 text-primary p-2 rounded-lg active:scale-95 duration-100 hover:bg-primary/20">
              <span className="material-symbols-outlined">star</span>
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-[10px] font-label uppercase tracking-widest">
            <span className="text-slate-500">Sentiment: Enthusiastic</span>
            <span className="text-primary">{sentimentPct}% Match</span>
          </div>
          <div className="h-1.5 w-full bg-surface-container-highest rounded-full overflow-hidden">
            <div
              className="h-full rounded-full shadow-[0_0_10px_rgba(16,185,129,0.3)] transition-all duration-700"
              style={{
                width: `${sentimentPct}%`,
                background: 'linear-gradient(90deg, #10b981, #4edea3)',
              }}
            />
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-5">
        {/* CTA Buttons */}
        <button
          onClick={handleCall}
          disabled={callLoading}
          className="w-full py-4 rounded-xl font-headline font-bold flex items-center justify-center gap-3 shadow-[0_10px_30px_rgba(16,185,129,0.2)] active:scale-95 transition-transform disabled:opacity-60"
          style={{ background: 'linear-gradient(135deg, #10b981, #4edea3)', color: '#003824' }}
        >
          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>add_call</span>
          {callLoading ? 'CONNECTING…' : 'ESTABLISH CALL BRIDGE'}
        </button>

        <button
          onClick={handleEmail}
          disabled={emailLoading}
          className="w-full py-3 rounded-xl font-headline font-bold flex items-center justify-center gap-3 bg-surface-container-highest text-primary hover:bg-surface-container-high transition-colors active:scale-95 disabled:opacity-60"
        >
          <span className="material-symbols-outlined">mail</span>
          {emailLoading ? 'SENDING…' : 'SEND INTELLIGENCE BRIEF'}
        </button>

        {/* AI-Suggested Tips — shown when Gemini has extracted them */}
        {hasTips && (
          <div className="glass-card p-5 rounded-xl border border-primary/20 space-y-3">
            <div className="flex items-center gap-2">
              <span
                className="material-symbols-outlined text-primary text-sm"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                lightbulb
              </span>
              <h3 className="font-label text-xs uppercase tracking-[0.2em] text-primary">
                AI Agent Tips
              </h3>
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

          {hasNeighborhoods && (
            <div>
              <p className="text-[10px] font-label text-slate-500 uppercase tracking-widest mb-1">Neighborhoods</p>
              <div className="flex flex-wrap gap-1">
                {memory.neighborhoods.map((n, i) => (
                  <span key={i} className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-label">
                    {n}
                  </span>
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

      {/* Footer */}
      <div className="p-5 bg-surface-container-low border-t border-outline-variant/10 shrink-0">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-slate-500 text-sm">hub</span>
            <span className="font-label text-[10px] text-slate-500 uppercase tracking-widest">
              {isLive ? 'Live Intelligence Active' : 'Nodes Active: 42'}
            </span>
          </div>
          <div className="flex gap-4">
            <button className="material-symbols-outlined text-slate-500 text-sm hover:text-primary transition-colors">share</button>
            <button className="material-symbols-outlined text-slate-500 text-sm hover:text-primary transition-colors">archive</button>
          </div>
        </div>
      </div>
    </aside>
  )
}
