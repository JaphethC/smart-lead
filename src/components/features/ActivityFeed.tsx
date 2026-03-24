'use client'
import { useState } from 'react'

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
  },
]

export default function ActivityFeed() {
  const [loading, setLoading] = useState<number | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3000)
  }

  const handleCall = async (name: string, phone: string) => {
    setLoading(1)
    try {
      const res = await fetch('/api/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: phone, name }),
      })
      const data = await res.json()
      if (res.ok) showToast(`Call initiated to ${name}`)
      else showToast(data.error || 'Call failed')
    } catch {
      showToast('Call failed — check Twilio config')
    }
    setLoading(null)
  }

  const handleEmail = async (name: string, email: string) => {
    setLoading(2)
    try {
      const res = await fetch('/api/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: email, name, subject: `Follow-up: ${name}`, message: 'Following up on your recent inquiry.' }),
      })
      const data = await res.json()
      if (res.ok) showToast(`Email sent to ${name}`)
      else showToast(data.error || 'Email failed')
    } catch {
      showToast('Email failed — check SendGrid config')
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
              {!item.dimmed && (
                <div className="flex gap-2 mt-2">
                  <button
                    onClick={() => handleCall('Sarah Jenkins', '+15550001002')}
                    disabled={loading === 1}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary font-label text-xs uppercase tracking-widest hover:bg-primary/20 transition-colors active:scale-95 disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-sm">add_call</span>
                    {loading === 1 ? 'Calling…' : 'Call'}
                  </button>
                  <button
                    onClick={() => handleEmail('Sarah Jenkins', 'sarah.jenkins@example.com')}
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
