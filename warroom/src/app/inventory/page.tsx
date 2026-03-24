'use client'
import Sidebar from '@/components/layout/Sidebar'
import BottomNav from '@/components/layout/BottomNav'
import MobileTopBar from '@/components/layout/MobileTopBar'
import TopBar from '@/components/layout/TopBar'

const properties = [
  { id: 1, address: '1402 Bel Air Crest', type: 'Residential', price: '$8.45M', status: 'Active Viewing', beds: 6, baths: 8 },
  { id: 2, address: '742 Oakwood Drive', type: 'Residential', price: '$4.2M', status: 'Listed', beds: 4, baths: 5 },
  { id: 3, address: '124 Perry St', type: 'Luxury', price: '$6.1M', status: 'Under Contract', beds: 5, baths: 6 },
  { id: 4, address: '45 Greene St', type: 'Commercial', price: '$3.8M', status: 'Off-Market', beds: 0, baths: 0 },
]

export default function Inventory() {
  return (
    <>
      <MobileTopBar />
      <BottomNav />
      <div className="hidden md:block">
        <Sidebar />
      </div>
      <div className="lg:ml-72 min-h-screen">
        <TopBar title="Inventory" badge="PROPERTIES" />
        <main className="pt-16 pb-24 lg:pb-8 px-4 lg:px-8 py-8">
          <div className="mb-8">
            <h2 className="font-headline text-4xl font-extrabold tracking-tight">Property Inventory</h2>
            <p className="font-label text-xs text-slate-500 uppercase tracking-widest mt-1">Active Portfolio</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {properties.map((p) => (
              <div key={p.id} className="bg-surface-container rounded-xl p-6 hover:bg-surface-container-high transition-colors">
                <div className="flex justify-between mb-3">
                  <span className="font-label text-[10px] text-primary uppercase tracking-widest">{p.type}</span>
                  <span className={`font-label text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-full ${p.status === 'Active Viewing' ? 'text-primary bg-primary/10' : 'text-slate-400 bg-slate-800'}`}>{p.status}</span>
                </div>
                <h3 className="font-headline font-bold text-xl mb-1">{p.address}</h3>
                <p className="font-headline text-2xl font-extrabold text-primary tracking-tight">{p.price}</p>
                {p.beds > 0 && (
                  <div className="flex gap-4 mt-3 font-label text-xs text-slate-500 uppercase tracking-widest">
                    <span>{p.beds} BED</span>
                    <span>{p.baths} BATH</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </main>
      </div>
    </>
  )
}
