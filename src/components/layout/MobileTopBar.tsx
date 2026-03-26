'use client'
import { useState, useEffect } from 'react'
import SettingsDialog from '@/components/features/SettingsDialog'

interface RiskData {
  atRiskCount: number
  commissionAtRisk: number
  staleCount: number
  criticalCount: number
}

export default function MobileTopBar() {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [risk, setRisk] = useState<RiskData | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [syncMsg, setSyncMsg] = useState('')

  useEffect(() => {
    const fetchRisk = () => {
      fetch('/api/leads/risk')
        .then((r) => r.json())
        .then((d) => { if (!d.error) setRisk(d) })
        .catch(() => {})
    }
    fetchRisk()
    const interval = setInterval(fetchRisk, 60_000)
    return () => clearInterval(interval)
  }, [])

  const handleSync = async () => {
    if (syncing) return
    setSyncing(true)
    try {
      await fetch('/api/inbox/poll', { method: 'POST' })
      setSyncMsg('Checked')
    } catch {
      setSyncMsg('Failed')
    }
    setSyncing(false)
    setTimeout(() => setSyncMsg(''), 2500)
  }

  const fmt = (n: number) => n >= 1000 ? `$${(n / 1000).toFixed(0)}K` : `$${n}`

  return (
    <>
      <header className="md:hidden bg-background/95 backdrop-blur-md fixed top-0 left-0 w-full z-40 border-b border-outline-variant/10">
        {/* Main bar */}
        <div className="flex justify-between items-center px-4 h-14">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-on-primary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>
                real_estate_agent
              </span>
            </div>
            <span className="font-headline tracking-tight font-black uppercase text-base text-on-surface">
              Smart Lead
            </span>
          </div>

          <div className="flex items-center gap-1">
            {syncMsg && (
              <span className="font-label text-[10px] text-primary uppercase tracking-widest mr-1">{syncMsg}</span>
            )}
            <button
              onClick={handleSync}
              disabled={syncing}
              className="p-2 rounded-full text-slate-400 hover:text-primary transition-colors disabled:opacity-40"
            >
              <span className={`material-symbols-outlined text-sm ${syncing ? 'animate-spin' : ''}`}>sync</span>
            </button>
            <button
              onClick={() => setSettingsOpen(true)}
              className="p-2 rounded-full text-slate-400 hover:text-primary transition-colors"
            >
              <span className="material-symbols-outlined text-sm">settings</span>
            </button>
          </div>
        </div>

        {/* Commission at risk sub-bar */}
        {risk && risk.atRiskCount > 0 && (
          <div className="mx-4 mb-2 px-3 py-1.5 bg-red-950/60 border border-red-500/30 rounded-lg flex items-center gap-2">
            <span className="material-symbols-outlined text-red-400 text-xs" style={{ fontVariationSettings: "'FILL' 1" }}>emergency_home</span>
            <span className="font-label text-[10px] text-red-400 uppercase tracking-widest">Commission at Risk</span>
            <span className="font-headline font-bold text-red-300 text-sm ml-auto">{fmt(risk.commissionAtRisk)}</span>
            {risk.staleCount > 0 && <span className="font-label text-[9px] text-red-400/70">{risk.staleCount} stale</span>}
            {risk.criticalCount > 0 && <span className="font-label text-[9px] text-red-300">{risk.criticalCount} critical</span>}
          </div>
        )}
      </header>

      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  )
}
