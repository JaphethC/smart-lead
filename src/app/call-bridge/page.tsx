'use client'
import { useState, useEffect } from 'react'
import MobileTopBar from '@/components/layout/MobileTopBar'
import BottomNav from '@/components/layout/BottomNav'

interface Lead {
  id: string
  name: string
  phone: string
  status: string
  type?: string
}

export default function CallBridge() {
  const [leads, setLeads] = useState<Lead[]>([])
  const [selected, setSelected] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [leadsLoading, setLeadsLoading] = useState(true)
  const [toast, setToast] = useState<string | null>(null)
  const [toastType, setToastType] = useState<'success' | 'error'>('success')

  useEffect(() => {
    fetch('/api/leads')
      .then((r) => r.json())
      .then((data: Lead[]) => {
        const withPhone = data.filter((l) => l.phone && l.phone.trim() !== '')
        setLeads(withPhone)
        if (withPhone.length > 0) setSelected(withPhone[0].id)
      })
      .catch(() => {})
      .finally(() => setLeadsLoading(false))
  }, [])

  const lead = leads.find((l) => l.id === selected) || leads[0]

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToastType(type)
    setToast(msg)
    setTimeout(() => setToast(null), 4000)
  }

  const handleCall = async () => {
    if (!lead) return
    setLoading(true)
    try {
      const res = await fetch('/api/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: lead.phone, name: lead.name, leadId: lead.id }),
      })
      const data = await res.json()
      if (res.ok) {
        showToast(data.message || `Call bridge established with ${lead.name}`, 'success')
        // Log contact
        await fetch(`/api/leads/${lead.id}/contact`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ method: 'phone' }),
        })
      } else {
        showToast(data.error || 'Call failed', 'error')
      }
    } catch {
      showToast('Call failed — check Twilio credentials', 'error')
    }
    setLoading(false)
  }

  return (
    <>
      <MobileTopBar />
      <BottomNav />
      {toast && (
        <div
          className={`fixed top-20 left-4 right-4 z-50 border font-label text-sm px-4 py-3 rounded-xl shadow-xl transition-all ${
            toastType === 'error'
              ? 'bg-red-900/80 border-red-500/40 text-red-200'
              : 'bg-surface-container-highest border-primary/30 text-primary'
          }`}
        >
          {toast}
        </div>
      )}
      <main className="pt-20 pb-32 px-4 max-w-md mx-auto space-y-6">
        <div className="mt-4">
          <p className="font-label text-xs uppercase tracking-widest text-primary mb-1">
            Call Bridge
          </p>
          <h1 className="font-headline text-3xl font-extrabold tracking-tight">
            Establish Connection
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Your phone rings first — then bridges to the lead
          </p>
        </div>

        {leadsLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-surface-container rounded-xl animate-pulse" />
            ))}
          </div>
        ) : leads.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-sm">
            No leads with phone numbers found
          </div>
        ) : (
          <div className="space-y-3">
            {leads.map((l) => (
              <button
                key={l.id}
                onClick={() => setSelected(l.id)}
                className={`w-full text-left p-4 rounded-xl transition-all ${
                  selected === l.id
                    ? 'bg-surface-container-highest border-l-4 border-primary'
                    : 'bg-surface-container hover:bg-surface-container-high'
                }`}
              >
                <div className="flex justify-between items-center">
                  <div>
                    <h3
                      className={`font-bold ${
                        selected === l.id ? 'text-primary' : 'text-on-surface'
                      }`}
                    >
                      {l.name}
                    </h3>
                    <p className="font-label text-[10px] text-slate-500">{l.phone}</p>
                    {l.type && (
                      <p className="font-label text-[10px] text-slate-600 mt-0.5">{l.type}</p>
                    )}
                  </div>
                  <span
                    className={`font-label text-[10px] px-2 py-0.5 rounded-full ${
                      l.status === 'HOT'
                        ? 'text-primary bg-primary/10'
                        : l.status === 'WARM'
                        ? 'text-amber-400 bg-amber-400/10'
                        : 'text-slate-400 bg-slate-800'
                    }`}
                  >
                    {l.status}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}

        {lead && (
          <button
            onClick={handleCall}
            disabled={loading || leadsLoading}
            className="w-full py-5 rounded-xl font-headline font-bold text-on-primary flex items-center justify-center gap-3 shadow-[0_0_25px_rgba(16,185,129,0.4)] active:scale-95 transition-all disabled:opacity-60"
            style={{ background: 'linear-gradient(135deg, #10b981, #4edea3)' }}
          >
            <span className="material-symbols-outlined material-symbols-filled">add_call</span>
            {loading
              ? 'CONNECTING…'
              : `CALL ${(lead.name || '').split(' ')[0].toUpperCase()}`}
          </button>
        )}

        <div className="bg-surface-container rounded-xl p-4 space-y-2">
          <p className="font-label text-xs uppercase tracking-widest text-primary">How it works</p>
          <ol className="text-xs text-slate-400 space-y-1 list-decimal list-inside">
            <li>Your phone rings first</li>
            <li>Answer → Smart Lead bridges you to the lead</li>
            <li>Call is recorded (dual-channel)</li>
            <li>AI extracts intel from conversation automatically</li>
          </ol>
        </div>
      </main>
    </>
  )
}
