'use client'
import { useState, useEffect } from 'react'
import SettingsDialog from '@/components/features/SettingsDialog'

interface RiskData {
  atRiskCount: number
  commissionAtRisk: number
  staleCount: number
  criticalCount: number
}

interface TopBarProps {
  title?: string
  badge?: string
  onBackToDashboard?: () => void
}

export default function TopBar({ title = 'Activity Pulse', badge = 'LIVE FEED', onBackToDashboard }: TopBarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [risk, setRisk] = useState<RiskData | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [syncToast, setSyncToast] = useState<string | null>(null)

  const handleSyncNow = async () => {
    if (syncing) return
    setSyncing(true)
    setSyncToast(null)
    try {
      await fetch('/api/inbox/poll', { method: 'POST' })
      setSyncToast('Inbox checked')
    } catch {
      setSyncToast('Sync failed')
    }
    setSyncing(false)
    setTimeout(() => setSyncToast(null), 3000)
  }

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

  const formatCurrency = (n: number) =>
    n >= 1000 ? `$${(n / 1000).toFixed(0)}K` : `$${n}`

  return (
    <>
      <header className="sticky top-0 z-30 flex justify-between items-center w-full px-6 lg:px-8 h-16 bg-background border-b border-outline-variant/10">
        <div className="flex items-center gap-4">
          {onBackToDashboard && (
            <button
              onClick={onBackToDashboard}
              title="Back to Dashboard"
              className="text-slate-500 hover:text-primary hover:bg-surface-container-highest p-2 rounded-full transition-colors active:scale-95 duration-100"
            >
              <span className="material-symbols-outlined">arrow_back</span>
            </button>
          )}
          <h1 className="font-headline tracking-tight font-bold uppercase text-on-surface">
            {title}
          </h1>
          {badge && (
            <span className="px-2 py-0.5 rounded bg-primary/10 text-primary font-label text-[10px] tracking-tighter">
              {badge}
            </span>
          )}
        </div>

        <div className="flex items-center gap-4">
          {risk && risk.atRiskCount > 0 && (
            <div className="flex items-center gap-2 bg-red-950/60 border border-red-500/30 rounded-xl px-4 py-2 animate-pulse">
              <span className="material-symbols-outlined text-red-400 text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>
                emergency_home
              </span>
              <div>
                <p className="font-label text-[9px] uppercase tracking-widest text-red-400">Commission at Risk</p>
                <p className="font-headline font-bold text-red-300 text-sm leading-none">
                  {formatCurrency(risk.commissionAtRisk)}
                </p>
              </div>
              <div className="ml-1 text-right">
                <p className="font-label text-[9px] text-red-400/70">{risk.staleCount} stale</p>
                {risk.criticalCount > 0 && (
                  <p className="font-label text-[9px] text-red-300">{risk.criticalCount} critical</p>
                )}
              </div>
            </div>
          )}

          <div className="hidden md:flex items-center gap-2 text-slate-500 font-label text-xs uppercase tracking-widest">
            <span className={`w-2 h-2 rounded-full bg-primary ${syncing ? 'animate-ping' : 'animate-pulse'}`} />
            {syncToast || 'Syncing Intelligence'}
          </div>

          <button
            onClick={handleSyncNow}
            disabled={syncing}
            title="Check inbox now"
            className="text-slate-500 hover:text-primary hover:bg-surface-container-highest p-2 rounded-full transition-colors active:scale-95 duration-100 disabled:opacity-50"
          >
            <span className={`material-symbols-outlined text-sm ${syncing ? 'animate-spin' : ''}`}>
              sync
            </span>
          </button>

          <button
            onClick={() => setSettingsOpen(true)}
            className="text-slate-500 hover:text-primary hover:bg-surface-container-highest p-2 rounded-full transition-colors active:scale-95 duration-100"
            title="Agent Settings"
          >
            <span className="material-symbols-outlined">settings</span>
          </button>
        </div>
      </header>

      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  )
}
