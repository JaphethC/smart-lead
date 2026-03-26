'use client'
import { useState, useEffect } from 'react'
import Sidebar from '@/components/layout/Sidebar'
import BottomNav from '@/components/layout/BottomNav'
import MobileTopBar from '@/components/layout/MobileTopBar'
import TopBar from '@/components/layout/TopBar'

interface Listing {
  id: number
  address: string
  price: number
  bedrooms: number
  bathrooms: number
  sq_ft: number | null
  property_type: string
  listing_url: string
}

export default function Inventory() {
  const [listings, setListings] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchListings = async () => {
      try {
        const res = await fetch('/api/listings')
        if (res.ok) {
          const data = await res.json()
          setListings(data)
        }
      } catch (error) {
        console.error('Failed to fetch listings:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchListings()
  }, [])

  const formatPrice = (price: number): string => {
    if (price >= 1000000) {
      return `$${(price / 1000000).toFixed(2)}M`
    }
    return `$${price.toLocaleString()}`
  }

  return (
    <>
      <MobileTopBar />
      <BottomNav />
      <div className="hidden md:block">
        <Sidebar />
      </div>
      <div className="lg:ml-72 min-h-screen">
        <TopBar title="Inventory" badge={`${listings.length} PROPERTIES`} />
        <main className="pt-16 pb-24 lg:pb-8 px-4 lg:px-8 py-8">
          <div className="mb-8">
            <h2 className="font-headline text-4xl font-extrabold tracking-tight">Property Inventory</h2>
            <p className="font-label text-xs text-slate-500 uppercase tracking-widest mt-1">Springfield, MO Active Market</p>
          </div>
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-surface-container rounded-xl p-6 animate-pulse">
                  <div className="h-4 bg-slate-700 rounded w-24 mb-3" />
                  <div className="h-6 bg-slate-700 rounded w-48 mb-4" />
                  <div className="h-8 bg-slate-700 rounded w-32" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {listings.map((listing) => (
                <a
                  key={listing.id}
                  href={listing.listing_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-surface-container rounded-xl p-6 hover:bg-surface-container-high transition-colors cursor-pointer"
                >
                  <div className="flex justify-between mb-3">
                    <span className="font-label text-[10px] text-primary uppercase tracking-widest">Springfield, MO</span>
                    <span className={`font-label text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-full ${listing.property_type === 'Active' ? 'text-primary bg-primary/10' : 'text-slate-400 bg-slate-800'}`}>{listing.property_type}</span>
                  </div>
                  <h3 className="font-headline font-bold text-lg mb-2 line-clamp-2">{listing.address}</h3>
                  <p className="font-headline text-2xl font-extrabold text-primary tracking-tight mb-3">{formatPrice(listing.price)}</p>
                  <div className="flex gap-4 font-label text-xs text-slate-500 uppercase tracking-widest">
                    <span>{listing.bedrooms} BED</span>
                    <span>{listing.bathrooms} BATH</span>
                    {listing.sq_ft && <span>{listing.sq_ft.toLocaleString()} SQ FT</span>}
                  </div>
                </a>
              ))}
            </div>
          )}
        </main>
      </div>
    </>
  )
}
