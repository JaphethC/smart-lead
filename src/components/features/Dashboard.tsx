'use client'
import { useState, useEffect } from 'react'

interface RiskData {
  atRiskCount: number
  commissionAtRisk: number
  staleCount: number
  criticalCount: number
}

export default function Dashboard() {
  const [risk, setRisk] = useState<RiskData | null>(null)
  const [stats, setStats] = useState<{ total: number; contacted: number; new: number } | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      try {
        const [riskRes, leadsRes] = await Promise.all([
          fetch('/api/leads/risk'),
          fetch('/api/leads'),
        ])
        
        const riskData = await riskRes.json()
        if (!riskData.error) setRisk(riskData)
        
        const leadsData = await leadsRes.json()
        if (Array.isArray(leadsData)) {
          const total = leadsData.length
          const contacted = leadsData.filter((l: any) => l.contactCount > 0).length
          const newLeads = leadsData.filter((l: any) => !l.lastContactedAt && l.contactCount === 0).length
          setStats({ total, contacted, new: newLeads })
        }
      } catch {}
      setLoading(false)
    }
    
    fetchData()
    const interval = setInterval(fetchData, 60_000)
    return () => clearInterval(interval)
  }, [])

  const formatCurrency = (n: number) =>
    n >= 1000 ? `$${(n / 1000).toFixed(0)}K` : `$${n}`

  const contactedPercentage = stats ? Math.round((stats.contacted / stats.total) * 100) : 0

  return (
    <section className="flex-1 bg-background overflow-auto">
      <div className="h-full flex flex-col">
        {/* Header */}
        <header className="sticky top-0 z-30 flex justify-between items-center w-full px-6 lg:px-8 h-16 bg-background border-b border-outline-variant/10 shrink-0">
          <h1 className="font-headline tracking-tight font-bold uppercase text-on-surface">
            Dashboard
          </h1>
          <span className="px-2 py-0.5 rounded bg-primary/10 text-primary font-label text-[10px] tracking-tighter">
            ANALYTICS
          </span>
        </header>

        {/* Content */}
        <div className="flex-1 p-6 lg:p-8 space-y-8">
          {/* Welcome Section */}
          <div className="max-w-2xl">
            <h2 className="font-headline text-4xl lg:text-5xl font-black text-on-background mb-2 tracking-tight">
              Welcome Back
            </h2>
            <p className="font-label text-slate-400">
              Select a lead from the list to get started, or review your portfolio analytics below.
            </p>
          </div>

          {/* Key Metrics Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Total Leads */}
            <div className="rounded-2xl border border-outline-variant/20 bg-surface-container-low/50 p-6 backdrop-blur-sm">
              <div className="flex items-start justify-between mb-4">
                <span className="material-symbols-outlined text-primary text-3xl">groups</span>
              </div>
              <p className="font-label text-xs text-slate-400 uppercase tracking-widest mb-1">
                Total Leads
              </p>
              <p className="font-headline text-4xl font-black text-on-surface">
                {stats?.total || 0}
              </p>
              <p className="font-label text-xs text-slate-500 mt-2">
                In your portfolio
              </p>
            </div>

            {/* Contacted */}
            <div className="rounded-2xl border border-primary/20 bg-primary/5 p-6 backdrop-blur-sm">
              <div className="flex items-start justify-between mb-4">
                <span className="material-symbols-outlined text-primary text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>call_received</span>
              </div>
              <p className="font-label text-xs text-slate-400 uppercase tracking-widest mb-1">
                Contacted
              </p>
              <p className="font-headline text-4xl font-black text-primary">
                {stats?.contacted || 0}
              </p>
              <p className="font-label text-xs text-primary/70 mt-2">
                {contactedPercentage}% of portfolio
              </p>
            </div>

            {/* New Leads */}
            <div className="rounded-2xl border border-outline-variant/20 bg-surface-container-low/50 p-6 backdrop-blur-sm">
              <div className="flex items-start justify-between mb-4">
                <span className="material-symbols-outlined text-amber-400 text-3xl">new_releases</span>
              </div>
              <p className="font-label text-xs text-slate-400 uppercase tracking-widest mb-1">
                New This Week
              </p>
              <p className="font-headline text-4xl font-black text-amber-400">
                {stats?.new || 0}
              </p>
              <p className="font-label text-xs text-slate-500 mt-2">
                Awaiting first contact
              </p>
            </div>
          </div>

          {/* Risk Alert */}
          {risk && risk.atRiskCount > 0 && (
            <div className="rounded-2xl border border-red-500/30 bg-red-950/30 p-6 backdrop-blur-sm">
              <div className="flex items-start gap-4">
                <span className="material-symbols-outlined text-red-400 text-2xl mt-1" style={{ fontVariationSettings: "'FILL' 1" }}>
                  emergency_home
                </span>
                <div className="flex-1">
                  <h3 className="font-headline font-bold text-lg text-red-300 mb-2">
                    Commission at Risk
                  </h3>
                  <p className="font-headline text-3xl font-black text-red-400 mb-3">
                    {formatCurrency(risk.commissionAtRisk)}
                  </p>
                  <div className="grid grid-cols-2 gap-4 mt-4">
                    <div>
                      <p className="font-label text-xs text-red-400/70 uppercase tracking-widest mb-1">
                        Stale Leads
                      </p>
                      <p className="font-headline text-2xl font-black text-red-400">
                        {risk.staleCount}
                      </p>
                    </div>
                    {risk.criticalCount > 0 && (
                      <div>
                        <p className="font-label text-xs text-red-300 uppercase tracking-widest mb-1">
                          Critical Leads
                        </p>
                        <p className="font-headline text-2xl font-black text-red-300 animate-pulse">
                          {risk.criticalCount}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Quick Actions */}
          <div className="rounded-2xl border border-outline-variant/20 bg-surface-container-low/50 p-6 backdrop-blur-sm">
            <h3 className="font-headline font-bold text-lg text-on-surface mb-4">Quick Start</h3>
            <p className="font-label text-sm text-slate-400 mb-4">
              Select a lead from the list on the left to:
            </p>
            <ul className="space-y-2 font-label text-sm text-slate-400">
              <li className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-base">check_circle</span>
                View detailed intelligence and property preferences
              </li>
              <li className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-base">check_circle</span>
                Log calls and emails with AI-powered insights
              </li>
              <li className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-base">check_circle</span>
                Track engagement metrics and sentiment
              </li>
              <li className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-base">check_circle</span>
                Get next-action recommendations
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
