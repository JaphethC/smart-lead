'use client'
import { useState } from 'react'
import { Lead } from '@/lib/leads'

interface LeadContextProps {
  lead: Lead
}

export default function LeadContext({ lead }: LeadContextProps) {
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
          message: `Hi ${lead.name},\n\nWe have an exclusive off-market opportunity that aligns with your criteria.\n\nBest regards,\nLead Agent`,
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

  const bars = [20, 40, 60, 80, 100]

  return (
    <section className="hidden md:flex flex-1 bg-background flex-col overflow-hidden relative">
      {toast && (
        <div className="absolute top-4 left-4 right-4 z-50 bg-surface-container-highest border border-primary/30 text-primary font-label text-sm px-4 py-3 rounded-xl shadow-xl">
          {toast}
        </div>
      )}

      <header className="p-6 lg:p-8 flex justify-between items-center bg-surface-container-low/30 backdrop-blur-md border-b border-outline-variant/10 shrink-0">
        <div className="flex items-center gap-5">
          <div className="relative">
            <div className="w-16 h-16 lg:w-20 lg:h-20 rounded-2xl overflow-hidden border-2 border-primary shadow-[0_0_20px_rgba(16,185,129,0.2)] bg-surface-container-highest flex items-center justify-center">
              <span className="material-symbols-outlined text-3xl text-primary">person</span>
            </div>
            <div className="absolute -bottom-2 -right-2 bg-primary w-6 h-6 rounded-lg flex items-center justify-center border-2 border-background">
              <span className="material-symbols-outlined text-[14px] text-on-primary material-symbols-filled">verified</span>
            </div>
          </div>
          <div>
            <h1 className="font-headline text-3xl lg:text-4xl font-black text-on-background tracking-tight">{lead.name}</h1>
            <div className="flex items-center gap-4 mt-2">
              {lead.location && (
                <span className="font-label text-xs text-primary flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">location_on</span>
                  {lead.location.toUpperCase()}
                </span>
              )}
              {lead.budget && (
                <span className="font-label text-xs text-slate-500 flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">payments</span>
                  BUDGET: {lead.budget}
                </span>
              )}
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
                    background: `rgba(78, 222, 163, ${h / 100})`,
                    boxShadow: i === bars.length - 1 ? '0 0 10px #4edea3' : 'none',
                  }}
                />
              ))}
            </div>
            <p className="font-headline font-black text-primary text-xl mt-1">{lead.sentiment}</p>
          </div>
        )}
      </header>

      <div className="flex-1 overflow-y-auto p-6 lg:p-8 space-y-8 lg:space-y-12">
        <section>
          <h3 className="font-label text-xs text-slate-500 uppercase tracking-[0.2em] mb-6">Memory Timeline</h3>
          <div className="space-y-6 relative border-l border-outline-variant/10 ml-4 pl-8">
            <div className="relative group">
              <div className="absolute -left-[41px] top-4 w-4 h-4 rounded-full bg-primary border-4 border-background shadow-[0_0_0_4px_rgba(16,185,129,0.1)]" />
              <div className="glass-card p-6 rounded-xl border border-white/5 group-hover:border-primary/20 transition-all">
                <div className="flex justify-between items-start mb-4">
                  <span className="font-label text-[10px] text-primary bg-primary/10 px-2 py-0.5 rounded">CONFERENCE CALL • 10:42 AM</span>
                  <span className="material-symbols-outlined text-slate-500 text-sm">more_horiz</span>
                </div>
                <h4 className="font-headline font-bold text-lg mb-2">
                  Final walk-through scheduled for {lead.viewingProperty || '124 Perry St'}.
                </h4>
                <div className="bg-surface-container-lowest p-4 rounded-lg">
                  <p className="font-label text-sm text-on-surface-variant leading-relaxed italic">
                    &ldquo;The natural light in the morning is a non-negotiable for my partner. Let&rsquo;s make sure the{' '}
                    <span className="terminal-glow">penthouse</span> access is cleared by Thursday.&rdquo;
                  </p>
                </div>
              </div>
            </div>

            {lead.note && (
              <div className="relative group">
                <div className="absolute -left-[41px] top-4 w-4 h-4 rounded-full bg-surface-container-highest border-4 border-background" />
                <div className="glass-card p-6 rounded-xl border border-white/5 opacity-80 group-hover:opacity-100 transition-all">
                  <div className="mb-4">
                    <span className="font-label text-[10px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded">AI ANALYSIS • YESTERDAY</span>
                  </div>
                  <h4 className="font-headline font-bold text-lg mb-2">Portfolio Alignment Detected</h4>
                  <p className="text-sm text-slate-400">{lead.note}</p>
                </div>
              </div>
            )}
          </div>
        </section>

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

          <div className="bg-primary/5 p-6 rounded-xl border border-primary/10 flex flex-col justify-between">
            <div>
              <h5 className="font-label text-[10px] text-primary uppercase tracking-widest mb-2">Next Suggested Move</h5>
              <p className="font-headline font-bold text-lg leading-tight">
                Send &lsquo;Off-Market&rsquo; dossier for 45 Greene St.
              </p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                onClick={handleCall}
                disabled={callLoading}
                className="py-3 rounded-lg font-headline font-bold text-sm active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-60 bg-surface-container-highest text-primary"
              >
                <span className="material-symbols-outlined text-sm">add_call</span>
                {callLoading ? 'Calling…' : 'Call'}
              </button>
              <button
                onClick={handleEmail}
                disabled={emailLoading}
                className="py-3 rounded-lg font-headline font-bold text-on-primary text-sm shadow-[0_10px_20px_rgba(16,185,129,0.2)] active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                style={{ background: 'linear-gradient(135deg, #10b981, #4edea3)' }}
              >
                <span className="material-symbols-outlined text-sm">mail</span>
                {emailLoading ? 'Sending…' : 'Email'}
              </button>
            </div>
          </div>
        </section>
      </div>
    </section>
  )
}
