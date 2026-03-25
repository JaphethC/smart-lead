'use client'
import { useState, useEffect, useCallback } from 'react'
import { Lead } from '@/lib/leads'
import { useSettings } from '@/lib/useLeadMemory'

interface CriticalLead {
  id: string
  name: string
  elapsedMs: number
  phone?: string
}

const activityItems = [
  {
    id: 1,
    icon: 'call_made',
    title: 'Outbound Intelligence: Sarah Jenkins',
    time: '2m ago',
    body: 'Initial screening complete. High intent detected for \'The Heights\' development. Budget confirmed at $4.2M.',
    tags: [
      { label: 'High Intent', color: 'text-primary' },
      { label: 'Residential', color: 'text-secondary' },
    ],
    type: 'call',
    phone: '+15550001002',
    email: 'sarah.jenkins@example.com',
    leadName: 'Sarah Jenkins',
  },
  {
    id: 2,
    icon: 'schedule',
    title: 'Outbound Intelligence: Marcus Thorne',
    time: '8m ago',
    body: 'Conference call complete. Final walk-through scheduled for 124 Perry St. Client expressed strong interest in penthouse access.',
    tags: [
      { label: 'Conference', color: 'text-primary' },
      { label: 'Luxury', color: 'text-secondary' },
    ],
    type: 'call',
    phone: '+15550001001',
    email: 'marcus.thorne@example.com',
    leadName: 'Marcus Thorne',
  },
  {
    id: 3,
    icon: 'mark_email_read',
    title: 'Email Follow-up: Elena Rodriguez',
    time: '45m ago',
    body: 'Off-market dossier for Heights District listing sent. 85% match to client search criteria.',
    tags: [
      { label: 'Email Sent', color: 'text-primary' },
      { label: 'Match', color: 'text-secondary' },
    ],
    type: 'email',
    phone: '+15550001003',
    email: 'elena.rodriguez@example.com',
    leadName: 'Elena Rodriguez',
  },
  {
    id: 4,
    icon: 'schedule',
    title: 'Follow-up Reminder',
    time: '1h ago',
    body: "Scheduled call with Legal Team regarding escrow on 'The Palms' project.",
    tags: [],
    type: 'reminder',
    dimmed: true,
    phone: '',
    email: '',
    leadName: '',
  },
]

function ElapsedDisplay({ elapsedMs }: { elapsedMs: number }) {
  const [elapsed, setElapsed] = useState(elapsedMs)

  useEffect(() => {
    const interval = setInterval(() => setElapsed((e) => e + 1000), 1000)
    return () => clearInterval(interval)
  }, [])

  const totalSecs = Math.floor(elapsed / 1000)
  const mins = Math.floor(totalSecs / 60)
  const secs = totalSecs % 60

  let color = 'text-yellow-400'
  if (mins >= 15) color = 'text-red-400'
  else if (mins >= 5) color = 'text-orange-400'

  return (
    <span className={`font-mono font-bold ${color}`}>
      {mins}:{secs.toString().padStart(2, '0')}
    </span>
  )
}

export default function ActivityFeed() {
  const [loading, setLoading] = useState<number | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [criticalLeads, setCriticalLeads] = useState<CriticalLead[]>([])
  const [riskData, setRiskData] = useState<{ commissionAtRisk: number; atRiskCount: number } | null>(null)
  const [staleLeads, setStaleLeads] = useState<Lead[]>([])
  const [windowMinutes, setWindowMinutes] = useState(5)
  const [criticalEnabled, setCriticalEnabled] = useState(true)

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3000)
  }

  const fetchRisk = useCallback(async () => {
    try {
      const [riskRes, leadsRes] = await Promise.all([
        fetch('/api/leads/risk'),
        fetch('/api/leads'),
      ])
      const risk = await riskRes.json()
      const leads: Lead[] = await leadsRes.json()
      if (!risk.error) {
        setRiskData(risk)
        const enriched = (risk.criticalLeads || []).map((cl: CriticalLead) => ({
          ...cl,
          phone: leads.find((l: Lead) => l.id === cl.id)?.phone || '',
        }))
        setCriticalLeads(enriched)
        setWindowMinutes(risk.windowMinutes ?? 5)
        setCriticalEnabled(risk.criticalEnabled !== false)
      }
      setStaleLeads(leads.filter((l: Lead) => l.isStale))
    } catch {}
  }, [])

  useEffect(() => {
    fetchRisk()
    const interval = setInterval(fetchRisk, 30_000)
    return () => clearInterval(interval)
  }, [fetchRisk])

  const handleCall = async (name: string, phone: string, leadId?: string) => {
    if (!phone) {
      showToast('Open this lead to enter a phone number before calling')
      return
    }
    setLoading(1)
    try {
      const res = await fetch('/api/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: phone, name, leadId }),
      })
      const data = await res.json()
      if (res.ok) {
        showToast(data.message || `Call bridge active — calling ${name}…`)
        if (leadId) await fetch(`/api/leads/${leadId}/contact`, { method: 'POST' })
      } else {
        showToast(data.error || 'Call failed')
      }
    } catch {
      showToast('Call failed — check Twilio config')
    }
    setLoading(null)
  }

  const handleEmail = async (name: string, email: string, leadId?: string) => {
    setLoading(2)
    try {
      const res = await fetch('/api/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: email, name, subject: `Follow-up: ${name}`, message: 'Following up on your recent inquiry.' }),
      })
      const data = await res.json()
      if (res.ok) {
        showToast(`Email sent to ${name}`)
        if (leadId) await fetch(`/api/leads/${leadId}/contact`, { method: 'POST' })
      } else {
        showToast(data.error || 'Email failed')
      }
    } catch {
      showToast('Email failed — check Gmail config')
    }
    setLoading(null)
  }

  return (
    <section className="p-6 lg:p-8 space-y-8">
      {toast && (
        <div className="fixed top-20 right-6 z-50 bg-surface-container-highest border border-primary/20 text-primary font-label text-sm px-4 py-3 rounded-xl shadow-xl transition-all">
          {toast}
        </div>
      )}

      {/* Portfolio value header */}
      <div className="grid grid-cols-12 gap-6 lg:gap-8">
        <div className="col-span-8">
          <div className="flex flex-col gap-1">
            <p className="font-label text-xs uppercase tracking-[0.2em] text-slate-500">Total Portfolio Value</p>
            <h2 className="font-headline text-5xl lg:text-6xl font-extrabold tracking-tighter text-on-surface">$124.8M</h2>
          </div>
        </div>
        <div className="col-span-4 flex items-end justify-end">
          <div className="text-right">
            <p className="font-label text-xs uppercase tracking-widest text-primary">+12.4% THIS MONTH</p>
            <p className="text-slate-500 text-sm">Market volatility at 0.04%</p>
          </div>
        </div>
      </div>

      {/* Commission at Risk Banner */}
      {riskData && riskData.atRiskCount > 0 && (
        <div className="bg-red-950/50 border border-red-500/30 rounded-2xl p-5 lg:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="material-symbols-outlined text-red-400" style={{ fontVariationSettings: "'FILL' 1" }}>emergency_home</span>
                <h3 className="font-label text-xs uppercase tracking-[0.2em] text-red-400">Lead Leak Alert — Commission at Risk</h3>
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              </div>
              <p className="font-headline text-4xl font-black text-red-300">
                ${riskData.commissionAtRisk.toLocaleString()}
              </p>
              <p className="text-sm text-red-400/70 mt-1">
                {riskData.atRiskCount} lead{riskData.atRiskCount !== 1 ? 's' : ''} × $7,500 avg commission
              </p>
            </div>
            <div className="text-right shrink-0">
              <p className="font-label text-[10px] text-red-400/60 uppercase tracking-widest">Industry Stat</p>
              <p className="text-sm text-red-300 font-bold">78% go to</p>
              <p className="text-sm text-red-300 font-bold">first responder</p>
            </div>
          </div>
        </div>
      )}

      {/* Speed-to-Lead — Critical Leads */}
      {criticalEnabled && criticalLeads.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
            <h3 className="font-label text-xs uppercase tracking-[0.2em] text-red-400">{windowMinutes}-Minute Window Expired</h3>
          </div>

          {criticalLeads.map((cl) => (
            <div key={cl.id} className="border border-red-500/40 bg-red-950/40 rounded-xl p-5 animate-pulse">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-lg bg-red-950 flex items-center justify-center border border-red-500/40 shrink-0">
                  <span className="material-symbols-outlined text-red-400" style={{ fontVariationSettings: "'FILL' 1" }}>alarm</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between mb-1 gap-2">
                    <h3 className="font-semibold text-red-200 text-sm leading-snug">
                      New Lead: {cl.name}
                    </h3>
                    <span className="font-label text-[10px] text-red-400 uppercase tracking-widest shrink-0 font-mono">
                      <ElapsedDisplay elapsedMs={cl.elapsedMs} />
                    </span>
                  </div>
                  <p className="text-sm text-red-300/80 leading-relaxed mb-3">
                    This lead has not been contacted. Studies show 78% of leads go to the first agent who responds.
                  </p>
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-red-500/20 border border-red-500/30 rounded-lg mb-3">
                    <span className="material-symbols-outlined text-red-400 text-xs">trending_up</span>
                    <span className="font-label text-[10px] text-red-300 uppercase tracking-widest">
                      78% of leads go to the first responder. CALL NOW.
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleCall(cl.name, cl.phone || '', cl.id)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-500 text-white font-label text-xs font-bold uppercase tracking-widest hover:bg-red-600 transition-colors active:scale-95"
                    >
                      <span className="material-symbols-outlined text-sm">add_call</span>
                      CALL NOW
                    </button>
                    <button
                      onClick={() => handleEmail(cl.name, '', cl.id)}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-950 text-red-300 border border-red-500/30 font-label text-xs uppercase tracking-widest hover:bg-red-900 transition-colors active:scale-95"
                    >
                      <span className="material-symbols-outlined text-sm">mail</span>
                      Email
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Needs Attention — Stale Leads */}
      {staleLeads.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-orange-400 text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>schedule</span>
            <h3 className="font-label text-xs uppercase tracking-[0.2em] text-orange-400">Needs Attention — 3-3-3 Rule</h3>
          </div>
          {staleLeads.map((lead) => (
            <div key={lead.id} className="border border-orange-500/25 bg-orange-950/25 rounded-xl p-5">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-lg bg-orange-950/50 flex items-center justify-center border border-orange-500/30 shrink-0">
                  <span className="material-symbols-outlined text-orange-400 text-lg">person</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between mb-1 gap-2">
                    <h3 className="font-semibold text-orange-200 text-sm">{lead.name}</h3>
                    <span className="font-label text-[10px] text-orange-400 bg-orange-500/15 px-2 py-0.5 rounded-full">STALE</span>
                  </div>
                  <p className="text-sm text-orange-300/70 mb-2">
                    {lead.lastContactedAt
                      ? `Last contacted ${Math.floor((Date.now() - new Date(lead.lastContactedAt).getTime()) / (1000 * 60 * 60 * 24))} days ago — follow-up overdue.`
                      : `Never contacted — ${lead.contactCount === 0 ? 'initial outreach needed.' : 'follow-up required.'}`
                    }
                  </p>
                  <p className="text-xs text-orange-400/60 italic mb-3">
                    Instead of &ldquo;just checking in,&rdquo; mention a new listing in their target area.
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleCall(lead.name, lead.phone || '', lead.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500/20 text-orange-300 font-label text-xs uppercase tracking-widest hover:bg-orange-500/30 transition-colors active:scale-95"
                    >
                      <span className="material-symbols-outlined text-sm">add_call</span>
                      Call
                    </button>
                    <button
                      onClick={() => handleEmail(lead.name, lead.email || '', lead.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container text-slate-400 font-label text-xs uppercase tracking-widest hover:text-orange-300 transition-colors active:scale-95"
                    >
                      <span className="material-symbols-outlined text-sm">mail</span>
                      Re-Engage
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Standard Activity Feed */}
      <div className="space-y-4">
        {activityItems.map((item) => (
          <div
            key={item.id}
            className={`bg-surface-container p-5 lg:p-6 rounded-xl flex items-start gap-4 lg:gap-6 group hover:bg-surface-container-high transition-colors ${item.dimmed ? 'opacity-60' : ''}`}
          >
            <div className="w-10 h-10 lg:w-12 lg:h-12 rounded-lg bg-surface-container-lowest flex items-center justify-center text-primary border border-outline-variant/10 shrink-0">
              <span className="material-symbols-outlined text-lg">{item.icon}</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex justify-between mb-1 gap-2">
                <h3 className="font-semibold text-on-surface text-sm leading-snug">{item.title}</h3>
                <span className="font-label text-[10px] text-slate-500 uppercase tracking-widest shrink-0">{item.time}</span>
              </div>
              <p className="text-sm text-on-surface-variant leading-relaxed mb-3">{item.body}</p>
              {item.tags.length > 0 && (
                <div className="flex gap-2 mb-3 flex-wrap">
                  {item.tags.map((tag) => (
                    <span
                      key={tag.label}
                      className={`px-3 py-1 rounded-full bg-surface-container-highest ${tag.color} text-[10px] font-label uppercase tracking-widest`}
                    >
                      {tag.label}
                    </span>
                  ))}
                </div>
              )}
              {!item.dimmed && item.phone && (
                <div className="flex gap-2 mt-2">
                  <button
                    onClick={() => handleCall(item.leadName, item.phone)}
                    disabled={loading === 1}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary font-label text-xs uppercase tracking-widest hover:bg-primary/20 transition-colors active:scale-95 disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-sm">add_call</span>
                    {loading === 1 ? 'Calling…' : 'Call'}
                  </button>
                  <button
                    onClick={() => handleEmail(item.leadName, item.email)}
                    disabled={loading === 2}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-highest text-on-surface-variant font-label text-xs uppercase tracking-widest hover:text-primary transition-colors active:scale-95 disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-sm">mail</span>
                    {loading === 2 ? 'Sending…' : 'Email'}
                  </button>
                </div>
              )}
            </div>
            <button className="opacity-0 group-hover:opacity-100 transition-opacity p-2 text-slate-500 hover:text-white shrink-0">
              <span className="material-symbols-outlined">more_vert</span>
            </button>
          </div>
        ))}
      </div>
    </section>
  )
}
