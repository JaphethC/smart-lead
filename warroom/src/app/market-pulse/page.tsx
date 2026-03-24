'use client'
import Sidebar from '@/components/layout/Sidebar'
import BottomNav from '@/components/layout/BottomNav'
import MobileTopBar from '@/components/layout/MobileTopBar'
import TopBar from '@/components/layout/TopBar'

const metrics = [
  { label: 'Median Sale Price', value: '$4.2M', change: '+8.4%', up: true },
  { label: 'Days on Market', value: '12', change: '-3 days', up: true },
  { label: 'Active Listings', value: '248', change: '+12%', up: false },
  { label: 'Absorption Rate', value: '0.04%', change: 'Stable', up: true },
]

export default function MarketPulse() {
  return (
    <>
      <MobileTopBar />
      <BottomNav />
      <div className="hidden md:block">
        <Sidebar />
      </div>
      <div className="lg:ml-72 min-h-screen">
        <TopBar title="Market Pulse" badge="LIVE DATA" />
        <main className="pt-16 pb-24 lg:pb-8 px-4 lg:px-8 py-8">
          <div className="mb-8">
            <h2 className="font-headline text-4xl font-extrabold tracking-tight">Market Pulse</h2>
            <p className="font-label text-xs text-slate-500 uppercase tracking-widest mt-1">Real-Time Intelligence</p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {metrics.map((m) => (
              <div key={m.label} className="bg-surface-container rounded-xl p-5">
                <p className="font-label text-[10px] uppercase tracking-widest text-slate-500 mb-2">{m.label}</p>
                <p className="font-headline text-3xl font-extrabold tracking-tight">{m.value}</p>
                <p className={`font-label text-xs mt-1 ${m.up ? 'text-primary' : 'text-tertiary'}`}>{m.change}</p>
              </div>
            ))}
          </div>
          <div className="bg-surface-container rounded-xl p-6">
            <h3 className="font-label text-xs uppercase tracking-widest text-slate-500 mb-4">Market Commentary</h3>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              Luxury residential demand remains elevated driven by high-net-worth relocation activity. 
              West Village and Bel Air corridors show 12% month-over-month appreciation. 
              Off-market transactions represent 34% of volume — AI recommends prioritizing dossier outreach.
            </p>
          </div>
        </main>
      </div>
    </>
  )
}
