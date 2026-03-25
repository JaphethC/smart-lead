'use client'
import { useState, useEffect } from 'react'
import { Lead } from '@/lib/leads'

interface LeadListProps {
  selectedId: string
  onSelect: (lead: Lead) => void
}

export default function LeadList({ selectedId, onSelect }: LeadListProps) {
  const [leads, setLeads] = useState<Lead[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/leads')
      .then((r) => r.json())
      .then((data) => {
        console.log('[LeadList] Fetched leads:', data?.length, 'total')
        console.log('[LeadList] Lead names:', data?.map((l: Lead) => l.name))
        setLeads(data || [])
        setLoading(false)
      })
      .catch((err) => {
        console.error('[LeadList] Error fetching leads:', err)
        setLoading(false)
      })
  }, [])

  const statusColor: Record<string, string> = {
    HOT: 'text-primary bg-primary/10',
    WARM: 'text-slate-400 bg-slate-800',
    NEW: 'text-slate-400 bg-slate-800',
  }

  return (
    <section className="w-full md:w-[33%] lg:w-72 bg-surface flex flex-col border-r border-outline-variant/10 h-full overflow-hidden">
      <div className="p-6 border-b border-outline-variant/5 shrink-0">
        <div className="flex justify-between items-end mb-5">
          <div>
            <h2 className="font-headline text-2xl lg:text-3xl font-extrabold tracking-tight">Leads</h2>
            <p className="font-label text-[10px] text-slate-500 uppercase tracking-widest mt-1">Active Pipeline</p>
          </div>
          <button className="bg-primary-container text-on-primary-container p-2 rounded-xl hover:scale-95 transition-transform">
            <span className="material-symbols-outlined">add</span>
          </button>
        </div>
        <div className="relative">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">search</span>
          <input
            className="w-full bg-surface-container-low border-none rounded-xl pl-10 pr-4 py-2 text-sm focus:ring-1 focus:ring-primary/20 placeholder-slate-600 font-body text-on-surface outline-none"
            placeholder="Filter agents..."
            type="text"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {loading ? (
          <div className="text-slate-500 text-sm text-center py-8">Loading leads…</div>
        ) : leads.length === 0 ? (
          <div className="text-slate-500 text-sm text-center py-8">No leads found. Try refreshing.</div>
        ) : (
          leads.map((lead) => {
            const isActive = lead.id === selectedId
            return (
              <button
                key={lead.id}
                onClick={() => onSelect(lead)}
                className={`w-full text-left p-4 rounded-xl transition-all cursor-pointer ${
                  isActive
                    ? 'bg-surface-container-highest border-l-4 border-primary shadow-lg'
                    : 'bg-surface-container-low hover:bg-surface-container group'
                }`}
              >
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full bg-surface-container flex items-center justify-center overflow-hidden ${isActive ? 'border border-primary/20' : 'border border-transparent grayscale group-hover:grayscale-0 transition-all'}`}>
                      <span className="material-symbols-outlined text-primary">person</span>
                    </div>
                    <div>
                      <h4 className={`text-sm font-bold ${isActive ? 'text-primary' : 'text-slate-300'}`}>
                        {lead.name}
                      </h4>
                      <p className="text-[10px] text-slate-500">{lead.type}</p>
                    </div>
                  </div>
                  <span className={`text-[10px] font-label px-2 py-0.5 rounded-full ${statusColor[lead.status] || 'text-slate-500 bg-slate-800'}`}>
                    {lead.status}
                  </span>
                </div>
                {isActive && (
                  <div className="mt-3 flex gap-2">
                    <div className="h-1 flex-1 bg-primary rounded-full" />
                    <div className="h-1 flex-1 bg-primary rounded-full" />
                    <div className="h-1 flex-1 bg-surface-container rounded-full" />
                  </div>
                )}
              </button>
            )
          })
        )}
      </div>
    </section>
  )
}
