import { NextResponse } from 'next/server'
import { query } from '@/lib/db'

export interface Listing {
  id: number
  address: string
  price: number
  bedrooms: number
  bathrooms: number
  sq_ft: number | null
  property_type: string
  listing_url: string
}

export async function GET() {
  try {
    const listings = await query<Listing>(`
      SELECT id, address, price, bedrooms, bathrooms, sq_ft, property_type, listing_url
      FROM listings
      ORDER BY price DESC
    `)
    return NextResponse.json(listings)
  } catch (error) {
    console.error('Failed to fetch listings:', error)
    return NextResponse.json({ error: 'Failed to fetch listings' }, { status: 500 })
  }
}
