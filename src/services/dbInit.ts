import { query } from '@/lib/db'

const LISTINGS_DATA = [
  { address: '2331 S Missouri Avenue, Springfield, MO 65807', price: 175000, bedrooms: 4, bathrooms: 2, sq_ft: 1707.0, property_type: 'Active', listing_url: 'https://www.zillow.com/homedetails/2331-S-Missouri-Ave-Springfield-MO-65807/50269911_zpid/' },
  { address: '1341 N Fremont Avenue, Springfield, MO 65802', price: 121800, bedrooms: 3, bathrooms: 2, sq_ft: 984.0, property_type: 'Active', listing_url: 'https://www.zillow.com/homedetails/1341-N-Fremont-Ave-Springfield-MO-65802/50232435_zpid/' },
  { address: '3046 W Countryside Dr, Springfield, MO 65807', price: 198000, bedrooms: 3, bathrooms: 2, sq_ft: 1200.0, property_type: 'For Sale By Owner', listing_url: 'https://www.zillow.com/homedetails/3046-W-Countryside-Dr-Springfield-MO-65807/50282319_zpid/' },
  { address: '1949 S Broadway Avenue, Springfield, MO 65807', price: 145000, bedrooms: 3, bathrooms: 2, sq_ft: 1775.0, property_type: 'Active', listing_url: 'https://www.zillow.com/homedetails/1949-S-Broadway-Ave-Springfield-MO-65807/50268809_zpid/' },
  { address: '1135 S Ferguson Avenue, Springfield, MO 65807', price: 217000, bedrooms: 3, bathrooms: 1, sq_ft: 1668.0, property_type: 'Active', listing_url: 'https://www.zillow.com/homedetails/1135-S-Ferguson-Ave-Springfield-MO-65807/50264657_zpid/' },
  { address: '3320 S Graystone Avenue, Springfield, MO 65804', price: 310000, bedrooms: 4, bathrooms: 2, sq_ft: 1974.0, property_type: 'Active', listing_url: 'https://www.zillow.com/homedetails/3320-S-Graystone-Ave-Springfield-MO-65804/50295485_zpid/' },
  { address: '1733 South Avenue #S, Springfield, MO 65807', price: 149000, bedrooms: 2, bathrooms: 1, sq_ft: 1080.0, property_type: 'Active', listing_url: 'https://www.zillow.com/homedetails/1733-South-Ave-S-Springfield-MO-65807/461301307_zpid/' },
  { address: '2317 S Hilton Avenue, Springfield, MO 65807', price: 375000, bedrooms: 4, bathrooms: 4, sq_ft: 3472.0, property_type: 'Active', listing_url: 'https://www.zillow.com/homedetails/2317-S-Hilton-Ave-Springfield-MO-65807/50267774_zpid/' },
  { address: '3753 W Harrison Street, Springfield, MO 65802', price: 214900, bedrooms: 3, bathrooms: 2, sq_ft: 1186.0, property_type: 'Active', listing_url: 'https://www.zillow.com/homedetails/3753-W-Harrison-St-Springfield-MO-65802/50258434_zpid/' },
  { address: '5923 S Hilltop Dr, Springfield, MO', price: 399900, bedrooms: 4, bathrooms: 3, sq_ft: null, property_type: 'Active', listing_url: 'https://www.zillow.com/springfield-mo/' },
]

export async function initializeDatabase() {
  try {
    await query(`
      CREATE TABLE IF NOT EXISTS listings (
        id SERIAL PRIMARY KEY,
        address TEXT NOT NULL UNIQUE,
        price INTEGER NOT NULL,
        bedrooms INTEGER NOT NULL,
        bathrooms INTEGER NOT NULL,
        sq_ft DECIMAL(10, 1),
        property_type VARCHAR(50),
        listing_url TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `)

    const existingCount = await query<{ count: string }>(`
      SELECT COUNT(*) as count FROM listings
    `)

    if (parseInt(existingCount[0]?.count || '0') === 0) {
      for (const listing of LISTINGS_DATA) {
        await query(
          `INSERT INTO listings (address, price, bedrooms, bathrooms, sq_ft, property_type, listing_url)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (address) DO NOTHING`,
          [listing.address, listing.price, listing.bedrooms, listing.bathrooms, listing.sq_ft, listing.property_type, listing.listing_url]
        )
      }
      console.log('[DB] Listings table initialized with Springfield MO data')
    }
  } catch (error) {
    console.error('[DB] Failed to initialize listings table:', error)
  }
}
