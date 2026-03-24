'use client'
import { useState } from 'react'
import { LEADS, Lead } from '@/lib/leads'

interface DrawerProps {
  lead: Lead
  onClose: () => void
}

function LeadDrawer({ lead, onClose }: DrawerProps) {
  const [callLoading, setCallLoading] = useState(false)
  const [emailLoading, setEmailLoading] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3000)
  }

  const handleCall = async () => {
    setCallLoading(true)
    try {
      const res = await fetch('/api/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: lead.phone, name: lead.name }),
      })
      const data = await res.json()
      if (res.ok) showToast(`Call initiated to ${lead.name}`)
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
          to: lead.email,
          name: lead.name,
          subject: `Intelligence Brief — ${lead.name}`,
          message: `Hi ${lead.name},\n\nWe have an exciting update for you.\n\nBest regards,\nLead Agent`,
        }),
      })
      const data = await res.json()
      if (res.ok) showToast(`Email sent to ${lead.name}`)
      else showToast(data.error || 'Email failed')
    } catch {
      showToast('Email failed — check SendGrid credentials')
    }
    setEmailLoading(false)
  }

  return (
    <div
      className="fixed inset-0 z-[60] bg-background/80 backdrop-blur-sm flex items-end"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full bg-surface rounded-t-[2rem] shadow-2xl overflow-y-auto border-t border-outline-variant/15 px-6 pt-4 pb-28 max-h-[90dvh]">
        {toast && (
          <div className="fixed top-4 left-4 right-4 z-50 bg-surface-container-highest border border-primary/30 text-primary font-label text-sm px-4 py-3 rounded-xl shadow-xl">
            {toast}
          </div>
        )}

        <div className="w-12 h-1.5 bg-surface-container-highest rounded-full mx-auto mb-8" />

        <div className="flex justify-between items-start mb-8">
          <div>
            <h2 className="font-headline text-3xl font-extrabold tracking-tight">{lead.name}</h2>
            <div className="flex items-center gap-2 mt-1">
              <span className="material-symbols-outlined text-primary text-sm">verified</span>
              <span className="font-label text-xs uppercase tracking-widest text-outline">
                Pre-Approved {lead.preApproved || '$1.5M'}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-surface-container-highest flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-on-surface">close</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-8">
          <div className="glass-card rounded-xl p-4 flex flex-col">
            <span className="font-label text-[10px] uppercase text-outline mb-2">Lead Score</span>
            <span className="font-headline text-2xl font-bold text-primary">{lead.score || 90}/100</span>
          </div>
          <div className="glass-card rounded-xl p-4 flex flex-col">
            <span className="font-label text-[10px] uppercase text-outline mb-2">Est. Commission</span>
            <span className="font-headline text-2xl font-bold text-on-surface">{lead.commission || '$30,000'}</span>
          </div>
        </div>

        <h3 className="font-label text-xs uppercase tracking-widest text-outline mb-4">Lead History</h3>
        <div className="space-y-4">
          <div className="glass-card rounded-xl overflow-hidden">
            <div className="h-32 w-full bg-surface-container-highest flex items-center justify-center">
              <span className="material-symbols-outlined text-4xl text-primary/30">home</span>
            </div>
            <div className="p-4">
              <h4 className="font-headline font-bold text-lg">{lead.viewingProperty || '742 Oakwood Drive'}</h4>
              {lead.note && (
                <p className="text-xs text-on-surface-variant mb-3">{lead.note}</p>
              )}
              <div className="flex gap-2">
                {['KITCHEN', 'MODERN', 'VIEW'].map((tag) => (
                  <span key={tag} className="bg-primary/10 text-primary text-[10px] px-2 py-1 rounded font-label font-bold">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-surface-container-lowest rounded-xl p-4 border-l-2 border-primary">
            <div className="flex items-center gap-2 mb-3">
              <span className="material-symbols-outlined text-primary text-sm">terminal</span>
              <span className="font-label text-[10px] uppercase text-primary tracking-widest font-bold">Audio Transcript Snippet</span>
            </div>
            <div className="font-label text-sm space-y-2 opacity-80 leading-relaxed">
              <p>
                <span className="text-outline">{lead.name.split(' ')[0]}:</span> &ldquo;We really need to close by{' '}
                <span className="terminal-glow">September 15th</span> before school starts.&rdquo;
              </p>
              <p>
                <span className="text-outline">Agent:</span> &ldquo;The property has a very motivated seller...&rdquo;
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mt-8">
          <button
            onClick={handleCall}
            disabled={callLoading}
            className="bg-surface-container-highest text-primary font-headline font-bold py-4 rounded-xl active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-sm">add_call</span>
            {callLoading ? 'CALLING…' : 'START CALL'}
          </button>
          <button
            onClick={handleEmail}
            disabled={emailLoading}
            className="font-headline font-bold py-4 rounded-xl active:scale-95 transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-60 text-on-primary"
            style={{ background: 'linear-gradient(135deg, #10b981, #4edea3)' }}
          >
            <span className="material-symbols-outlined text-sm">mail</span>
            {emailLoading ? 'SENDING…' : 'EMAIL'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function MobileFeed() {
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null)

  const statusColor: Record<string, string> = {
    HOT: 'bg-primary/20 text-primary',
    WARM: 'bg-slate-800 text-slate-400',
    NEW: 'bg-slate-800 text-slate-400',
  }

  const statusBorder: Record<string, string> = {
    HOT: 'border-l-4 border-primary',
    WARM: '',
    NEW: '',
  }

  return (
    <main className="lg:hidden pt-20 pb-36 px-4 space-y-6 max-w-md mx-auto">
      <section className="mt-4 mb-8">
        <div className="flex flex-col">
          <span className="font-label text-xs uppercase tracking-widest text-primary mb-1">Active Pipeline</span>
          <div className="flex items-baseline gap-4">
            <h1 className="font-headline text-5xl font-extrabold tracking-tighter">$12.4M</h1>
            <span className="font-label text-sm text-primary flex items-center gap-1">
              <span className="material-symbols-outlined text-xs">trending_up</span>
              +18%
            </span>
          </div>
        </div>
      </section>

      <div className="flex justify-between items-center mb-4">
        <h2 className="font-headline text-lg font-bold tracking-tight">ACTIVITY PULSE</h2>
        <span className="font-label text-[10px] text-outline uppercase tracking-widest">Live Updates</span>
      </div>

      <div className="space-y-4">
        {LEADS.map((lead) => (
          <button
            key={lead.id}
            onClick={() => setSelectedLead(lead)}
            className={`glass-card w-full text-left rounded-xl p-5 shadow-lg transition-transform active:scale-[0.98] ${statusBorder[lead.status] || ''}`}
          >
            <div className="flex justify-between items-start mb-4">
              <div className="flex flex-col">
                <span className={`font-label text-[10px] uppercase mb-1 ${lead.status === 'HOT' ? 'text-primary' : lead.status === 'WARM' ? 'text-outline' : 'text-tertiary'}`}>
                  {lead.status === 'HOT' ? 'High Intent Lead' : lead.status === 'WARM' ? 'Market Inquiry' : 'Price Alert Match'}
                </span>
                <h3 className="font-headline text-xl font-bold">{lead.name}</h3>
                <p className="text-sm text-on-surface-variant font-medium">
                  {lead.viewingProperty ? `Viewing: ${lead.viewingProperty}` : lead.type}
                </p>
              </div>
              <div className="text-right">
                {lead.status === 'HOT' && (
                  <span className={`${statusColor[lead.status]} px-2 py-0.5 rounded font-label text-[10px] font-bold`}>HOT</span>
                )}
              </div>
            </div>

            {lead.status === 'HOT' && lead.note && (
              <div className="bg-surface-container-lowest rounded-lg p-3">
                <p className="font-label text-xs text-secondary italic">&ldquo;{lead.note}&rdquo;</p>
              </div>
            )}

            {lead.status === 'WARM' && (
              <div className="flex gap-2">
                <span className="material-symbols-outlined text-sm text-primary">history_edu</span>
                <p className="font-label text-xs text-on-surface-variant">{lead.touchpoints || 2}nd touchpoint this week</p>
              </div>
            )}

            {lead.status === 'NEW' && lead.matchPct && (
              <>
                <div className="w-full h-2 bg-surface-container-lowest rounded-full overflow-hidden">
                  <div className="bg-primary h-full rounded-full" style={{ width: `${lead.matchPct}%` }} />
                </div>
                <p className="font-label text-[10px] text-outline mt-2 uppercase">{lead.matchPct}% Match to New Listing</p>
              </>
            )}
          </button>
        ))}
      </div>

      {selectedLead && (
        <LeadDrawer lead={selectedLead} onClose={() => setSelectedLead(null)} />
      )}
    </main>
  )
}
