'use client'
import Sidebar from '@/components/layout/Sidebar'
import BottomNav from '@/components/layout/BottomNav'
import MobileTopBar from '@/components/layout/MobileTopBar'
import TopBar from '@/components/layout/TopBar'

const metrics = [
  { label: 'Median Sale Price', value: '$224,900', change: '+5.2% YoY', up: true, icon: 'payments' },
  { label: 'Days on Market', value: '38', change: '+4 days vs Q3', up: false, icon: 'schedule' },
  { label: 'Active Listings', value: '1,043', change: '-6.1% vs last mo.', up: true, icon: 'home_work' },
  { label: 'Absorption Rate', value: '2.4 mo.', change: 'Slight seller edge', up: true, icon: 'speed' },
]

const schoolDistricts = [
  {
    name: 'Springfield Public Schools (R-12)',
    grades: 'PreK–12',
    schools: '50+ schools',
    rating: '★★★★',
    note: 'Largest district in SW Missouri. Includes Kickapoo, Glendale & Central High.',
  },
  {
    name: 'Willard R-II',
    grades: 'PreK–12',
    schools: '6 schools',
    rating: '★★★★★',
    note: 'Highly rated suburban district. Strong athletics and academic programs.',
  },
  {
    name: 'Republic R-III',
    grades: 'PreK–12',
    schools: '7 schools',
    rating: '★★★★',
    note: 'Growing district south of Springfield. New construction driving enrollment up.',
  },
  {
    name: 'Nixa R-II',
    grades: 'PreK–12',
    schools: '8 schools',
    rating: '★★★★★',
    note: 'Top-rated district. Nixa is one of the fastest-growing communities in MO.',
  },
  {
    name: 'Ozark R-VI',
    grades: 'PreK–12',
    schools: '7 schools',
    rating: '★★★★',
    note: 'Popular for family buyers. Close-knit community with strong school culture.',
  },
]

const neighborhoods = [
  { name: 'South Springfield', med: '$195K', trend: 'Steady', type: 'Starter homes, high inventory' },
  { name: 'Republic / Battlefield', med: '$265K', trend: '↑ Hot', type: 'Suburban growth, new builds' },
  { name: 'Ozark', med: '$280K', trend: '↑ Hot', type: 'Family-friendly, lake proximity' },
  { name: 'Nixa', med: '$290K', trend: '↑ Hot', type: 'Top schools, fast-moving market' },
  { name: 'East Sunshine Corridor', med: '$175K', trend: 'Stable', type: 'Investor/rental friendly' },
  { name: 'Downtown Springfield', med: '$210K', trend: '↑ Growing', type: 'Urban revitalization, condos' },
  { name: 'Willard', med: '$240K', trend: 'Stable', type: 'Northwest corridor, commuter-friendly' },
  { name: 'Rogersville', med: '$255K', trend: '↑ Growing', type: 'Rural-suburban mix, acreage lots' },
]

const buyerData = [
  { icon: 'school', label: 'Universities Nearby', value: 'Missouri State, Drury, Evangel, OTC' },
  { icon: 'local_hospital', label: 'Major Employers', value: 'CoxHealth, Mercy, Bass Pro, O\'Reilly Auto' },
  { icon: 'directions_car', label: 'Avg. Commute', value: '18 min (city core), 25–35 min (suburbs)' },
  { icon: 'wb_sunny', label: 'Climate', value: 'Hot summers, mild winters. 4 seasons.' },
  { icon: 'nature', label: 'Lifestyle', value: 'Table Rock Lake, Ozark trails, 250+ parks' },
  { icon: 'store', label: 'Cost of Living', value: '12% below national average' },
  { icon: 'trending_up', label: 'Population Growth', value: '+2.1% annually (Springfield MSA)' },
  { icon: 'attach_money', label: 'Avg. Property Tax', value: '~1.0% effective rate' },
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
        <TopBar title="Market Pulse" badge="SPRINGFIELD, MO" />
        <main className="pt-16 pb-24 lg:pb-8 px-4 lg:px-8 py-8">
          <div className="mb-8">
            <h2 className="font-headline text-4xl font-extrabold tracking-tight">Market Pulse</h2>
            <p className="font-label text-xs text-slate-500 uppercase tracking-widest mt-1">
              Springfield, Missouri · Greene County · Real-Time Intelligence
            </p>
          </div>

          {/* Key Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {metrics.map((m) => (
              <div key={m.label} className="bg-surface-container rounded-xl p-5">
                <div className="flex items-center gap-2 mb-3">
                  <span className="material-symbols-outlined text-primary text-lg">{m.icon}</span>
                  <p className="font-label text-[10px] uppercase tracking-widest text-slate-500">{m.label}</p>
                </div>
                <p className="font-headline text-3xl font-extrabold tracking-tight">{m.value}</p>
                <p className={`font-label text-xs mt-1 ${m.up ? 'text-primary' : 'text-amber-400'}`}>{m.change}</p>
              </div>
            ))}
          </div>

          {/* Market Commentary */}
          <div className="bg-surface-container rounded-xl p-6 mb-8">
            <h3 className="font-label text-xs uppercase tracking-widest text-slate-500 mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-sm">analytics</span>
              Market Commentary — Springfield, MO
            </h3>
            <p className="text-sm text-on-surface-variant leading-relaxed mb-4">
              The Springfield, Missouri residential market continues to outperform comparable Midwest metros. Median home prices 
              have risen 5.2% year-over-year to <strong className="text-on-surface">$224,900</strong>, fueled by in-migration from 
              larger metros and the region's healthcare and logistics employment base. Inventory remains tight — particularly in the 
              <strong className="text-on-surface"> $200K–$325K range</strong> — where well-priced homes are receiving multiple 
              offers within days of listing.
            </p>
            <p className="text-sm text-on-surface-variant leading-relaxed mb-4">
              Suburban submarkets such as <strong className="text-on-surface">Nixa, Ozark, and Republic</strong> are the 
              fastest-moving segments due to top-rated school districts and new construction activity. Buyers in these areas 
              should expect <strong className="text-on-surface">competition at list price or above</strong>, with days-on-market 
              averaging under 20 days for move-in-ready homes.
            </p>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              Investor-friendly zones along the <strong className="text-on-surface">East Sunshine Corridor</strong> and South 
              Springfield continue to attract buy-and-hold buyers, with gross rental yields averaging 7–9%. 
              The absorption rate of <strong className="text-primary">2.4 months</strong> signals a slight seller&apos;s advantage 
              market-wide, though first-time buyer activity remains strong thanks to USDA rural eligibility zones on the city&apos;s perimeter.
            </p>
          </div>

          {/* Neighborhood Breakdown */}
          <div className="bg-surface-container rounded-xl p-6 mb-8">
            <h3 className="font-label text-xs uppercase tracking-widest text-slate-500 mb-5 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-sm">location_on</span>
              Neighborhood Breakdown
            </h3>
            <div className="space-y-3">
              {neighborhoods.map(n => (
                <div key={n.name} className="flex items-start justify-between gap-4 py-3 border-b border-outline-variant/10 last:border-0">
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-on-surface">{n.name}</p>
                    <p className="font-label text-[10px] text-slate-500 uppercase tracking-widest mt-0.5">{n.type}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-headline text-lg font-bold text-on-surface">{n.med}</p>
                    <p className={`font-label text-[10px] uppercase tracking-widest ${n.trend.includes('Hot') ? 'text-red-400' : n.trend.includes('Growing') ? 'text-primary' : 'text-slate-500'}`}>
                      {n.trend}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* School Districts */}
          <div className="bg-surface-container rounded-xl p-6 mb-8">
            <h3 className="font-label text-xs uppercase tracking-widest text-slate-500 mb-5 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-sm">school</span>
              School Districts
            </h3>
            <div className="space-y-4">
              {schoolDistricts.map(d => (
                <div key={d.name} className="bg-surface-container-low/50 rounded-xl p-4 border border-outline-variant/10">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="text-sm font-semibold text-on-surface">{d.name}</p>
                      <div className="flex gap-3 mt-1">
                        <span className="font-label text-[10px] text-slate-500">{d.grades}</span>
                        <span className="font-label text-[10px] text-slate-500">·</span>
                        <span className="font-label text-[10px] text-slate-500">{d.schools}</span>
                      </div>
                    </div>
                    <span className="font-label text-sm text-amber-400 shrink-0">{d.rating}</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">{d.note}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Buyer Intelligence */}
          <div className="bg-surface-container rounded-xl p-6">
            <h3 className="font-label text-xs uppercase tracking-widest text-slate-500 mb-5 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-sm">lightbulb</span>
              Buyer Intelligence — Springfield, MO
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {buyerData.map(b => (
                <div key={b.label} className="flex gap-3 items-start">
                  <span className="material-symbols-outlined text-primary text-lg shrink-0 mt-0.5">{b.icon}</span>
                  <div>
                    <p className="font-label text-[10px] text-slate-500 uppercase tracking-widest">{b.label}</p>
                    <p className="text-sm text-on-surface mt-0.5">{b.value}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>
    </>
  )
}
