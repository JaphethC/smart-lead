'use client'
import { useState } from 'react'
import MobileTopBar from '@/components/layout/MobileTopBar'
import BottomNav from '@/components/layout/BottomNav'
import { LEADS } from '@/lib/leads'

export default function CallBridge() {
  const [selected, setSelected] = useState(LEADS[0].id)
  const [loading, setLoading] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const lead = LEADS.find((l) => l.id === selected) || LEADS[0]

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 3000)
  }

  const handleCall = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: lead.phone, name: lead.name }),
      })
      const data = await res.json()
      if (res.ok) showToast(`Call bridge established with ${lead.name}`)
      else showToast(data.error || 'Call failed')
    } catch {
      showToast('Call failed — check Twilio credentials')
    }
    setLoading(false)
  }

  return (
    <>
      <MobileTopBar />
      <BottomNav />
      {toast && (
        <div className="fixed top-20 left-4 right-4 z-50 bg-surface-container-highest border border-primary/30 text-primary font-label text-sm px-4 py-3 rounded-xl shadow-xl">
          {toast}
        </div>
      )}
      <main className="pt-20 pb-32 px-4 max-w-md mx-auto space-y-6">
        <div className="mt-4">
          <p className="font-label text-xs uppercase tracking-widest text-primary mb-1">Call Bridge</p>
          <h1 className="font-headline text-3xl font-extrabold tracking-tight">Establish Connection</h1>
        </div>

        <div className="space-y-3">
          {LEADS.map((l) => (
            <button
              key={l.id}
              onClick={() => setSelected(l.id)}
              className={`w-full text-left p-4 rounded-xl transition-all ${selected === l.id ? 'bg-surface-container-highest border-l-4 border-primary' : 'bg-surface-container hover:bg-surface-container-high'}`}
            >
              <div className="flex justify-between items-center">
                <div>
                  <h3 className={`font-bold ${selected === l.id ? 'text-primary' : 'text-on-surface'}`}>{l.name}</h3>
                  <p className="font-label text-[10px] text-slate-500">{l.phone}</p>
                </div>
                <span className={`font-label text-[10px] px-2 py-0.5 rounded-full ${l.status === 'HOT' ? 'text-primary bg-primary/10' : 'text-slate-400 bg-slate-800'}`}>{l.status}</span>
              </div>
            </button>
          ))}
        </div>

        <button
          onClick={handleCall}
          disabled={loading}
          className="w-full py-5 rounded-xl font-headline font-bold text-on-primary flex items-center justify-center gap-3 shadow-[0_0_25px_rgba(16,185,129,0.4)] active:scale-95 transition-all disabled:opacity-60"
          style={{ background: 'linear-gradient(135deg, #10b981, #4edea3)' }}
        >
          <span className="material-symbols-outlined material-symbols-filled">add_call</span>
          {loading ? 'CONNECTING…' : `CALL ${lead.name.split(' ')[0].toUpperCase()}`}
        </button>
      </main>
    </>
  )
}
