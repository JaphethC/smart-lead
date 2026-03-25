'use client'
import { useState, useEffect } from 'react'
import { Lead } from '@/lib/leads'
import { useSettings } from '@/lib/useLeadMemory'
import AddLeadModal from './AddLeadModal'

interface LeadListProps {
  selectedId: string
  onSelect: (lead: Lead) => void
}

export default function LeadList({ selectedId, onSelect }: LeadListProps) {
  const [leads, setLeads] = useState<Lead[]>([])
  const [loading, setLoading] = useState(true)
  const [addModalOpen, setAddModalOpen] = useState(false)
  const settings = useSettings()

  useEffect(() => {
    const fetchLeads = () => {
      fetch('/api/leads')
        .then((r) => r.json())
        .then((data) => {
          setLeads(data || [])
          setLoading(false)
        })
        .catch(() => setLoading(false))
    }
    fetchLeads()
    const interval = setInterval(fetchLeads, 30_000)
    return () => clearInterval(interval)
  }, [])

  const statusColor: Record<string, string> = {
    HOT: 'text-primary bg-primary/10',
    WARM: 'text-slate-400 bg-slate-800',
    NEW: 'text-slate-400 bg-slate-800',
  }

  const staleLeads = leads.filter((l) => l.isStale)
  const activeLeads = leads.filter((l) => !l.isStale)

  const renderLead = (lead: Lead) => {
    const isActive = lead.id === selectedId
    const windowMs = (settings.critical_window_minutes ?? 5) * 60 * 1000
    const createdMsAgo = lead.createdAt ? Date.now() - new Date(lead.createdAt).getTime() : Infinity
    const isCritical = settings.critical_alerts_enabled
      && !lead.lastContactedAt && lead.contactCount === 0
      && createdMsAgo > windowMs
      && createdMsAgo < 24 * 60 * 60 * 1000

    return (
      <button
        key={lead.id}
        onClick={() => onSelect(lead)}
        className={`w-full text-left p-4 rounded-xl transition-all cursor-pointer ${
          isActive
            ? 'bg-surface-container-highest border-l-4 border-primary shadow-lg'
            : isCritical
            ? 'bg-red-950/30 border border-red-500/30 hover:bg-red-950/50 animate-pulse'
            : lead.isStale
            ? 'bg-orange-950/20 border border-orange-500/20 hover:bg-orange-950/30'
            : 'bg-surface-container-low hover:bg-surface-container group'
        }`}
      >
        <div className="flex justify-between items-start">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center overflow-hidden border ${
              isActive
                ? 'bg-surface-container border-primary/20'
                : isCritical
                ? 'bg-red-950/50 border-red-500/40'
                : lead.isStale
                ? 'bg-orange-950/40 border-orange-500/30'
                : 'bg-surface-container border-transparent grayscale group-hover:grayscale-0 transition-all'
            }`}>
              <span className={`material-symbols-outlined ${
                isCritical ? 'text-red-400' : lead.isStale ? 'text-orange-400' : 'text-primary'
              }`}>person</span>
            </div>
            <div>
              <h4 className={`text-sm font-bold ${
                isActive ? 'text-primary' : isCritical ? 'text-red-300' : lead.isStale ? 'text-orange-200' : 'text-slate-300'
              }`}>
                {lead.name}
              </h4>
              <p className="text-[10px] text-slate-500">
                {isCritical ? `⚠ Call now — ${settings.critical_window_minutes}m window` : lead.isStale ? '⏰ Needs follow-up' : lead.type}
              </p>
            </div>
          </div>
          <span className={`text-[10px] font-label px-2 py-0.5 rounded-full ${
            isCritical
              ? 'text-red-300 bg-red-500/20'
              : lead.isStale
              ? 'text-orange-300 bg-orange-500/20'
              : statusColor[lead.status] || 'text-slate-500 bg-slate-800'
          }`}>
            {isCritical ? 'CRITICAL' : lead.isStale ? 'STALE' : lead.status}
          </span>
        </div>
        {isActive && (
          <div className="mt-3 flex gap-2">
            <div className={`h-1 flex-1 rounded-full ${isCritical ? 'bg-red-500' : 'bg-primary'}`} />
            <div className={`h-1 flex-1 rounded-full ${isCritical ? 'bg-red-500' : 'bg-primary'}`} />
            <div className="h-1 flex-1 bg-surface-container rounded-full" />
          </div>
        )}
      </button>
    )
  }

  return (
    <section className="w-full md:w-[33%] lg:w-72 bg-surface flex flex-col border-r border-outline-variant/10 h-full overflow-hidden">
      <div className="p-6 border-b border-outline-variant/5 shrink-0">
        <div className="flex justify-between items-end mb-5">
          <div>
            <h2 className="font-headline text-2xl lg:text-3xl font-extrabold tracking-tight">Leads</h2>
            <p className="font-label text-[10px] text-slate-500 uppercase tracking-widest mt-1">Active Pipeline</p>
          </div>
          <button
            onClick={() => setAddModalOpen(true)}
            className="bg-primary-container text-on-primary-container p-2 rounded-xl hover:scale-95 transition-transform active:scale-90"
          >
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
          <>
            {/* Needs Attention — Stale leads */}
            {staleLeads.length > 0 && (
              <div className="mb-2">
                <div className="flex items-center gap-2 mb-2 px-1">
                  <span className="material-symbols-outlined text-orange-400 text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>schedule</span>
                  <p className="font-label text-[9px] uppercase tracking-[0.15em] text-orange-400">Needs Attention</p>
                  <span className="ml-auto font-label text-[9px] text-orange-400 bg-orange-500/15 px-2 py-0.5 rounded-full">
                    {staleLeads.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {staleLeads.map(renderLead)}
                </div>
                <div className="border-t border-outline-variant/10 my-3" />
              </div>
            )}

            {/* Active leads */}
            {activeLeads.length > 0 && (
              <div>
                {staleLeads.length > 0 && (
                  <p className="font-label text-[9px] uppercase tracking-[0.15em] text-slate-600 px-1 mb-2">Active</p>
                )}
                <div className="space-y-2">
                  {activeLeads.map(renderLead)}
                </div>
              </div>
            )}
          </>
        )}
      </div>
      <AddLeadModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onSuccess={(newLead) => {
          setLeads([newLead, ...leads])
          onSelect(newLead)
        }}
      />
    </section>
  )
}
