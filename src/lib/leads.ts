export interface Lead {
  id: string
  name: string
  phone: string
  email: string
  status: 'HOT' | 'WARM' | 'NEW'
  type: string
  location?: string
  budget?: string
  sentiment?: string
  sentimentPct?: number
  score?: number
  commission?: string
  preApproved?: string
  viewingProperty?: string
  note?: string
  avatar?: string
  touchpoints?: number
  matchPct?: number
  lastContactedAt?: string | null
  contactCount?: number
  isStale?: boolean
  createdAt?: string
}

export const LEADS: Lead[] = [
  {
    id: 'marcus-thorne',
    name: 'Marcus Thorne',
    phone: '+15550001001',
    email: 'marcus.thorne@example.com',
    status: 'HOT',
    type: 'High-Value Investor',
    location: 'Greenwich Village, NY',
    budget: '$4.5M – $6.2M',
    sentiment: 'OPTIMISTIC',
    sentimentPct: 88,
    score: 96,
    commission: '$52,000',
    preApproved: '$6.0M',
    viewingProperty: '124 Perry St',
    note: 'Client\'s recent searches align with 85% of luxury multi-family zoning trends in West Village.',
    touchpoints: 3,
    matchPct: 85,
  },
  {
    id: 'sarah-jenkins',
    name: 'Sarah Jenkins',
    phone: '+15550001002',
    email: 'sarah.jenkins@example.com',
    status: 'HOT',
    type: 'Active Lead • Platinum',
    location: 'Bel Air, CA',
    budget: '$4.0M – $4.5M',
    sentiment: 'ENTHUSIASTIC',
    sentimentPct: 88,
    score: 98,
    commission: '$37,500',
    preApproved: '$1.5M',
    viewingProperty: '742 Oakwood Drive',
    note: 'Mentioned they are moving from Chicago and need a home office with natural light by August.',
    touchpoints: 2,
    matchPct: 88,
  },
  {
    id: 'elena-rodriguez',
    name: 'Elena Rodriguez',
    phone: '+15550001003',
    email: 'elena.rodriguez@example.com',
    status: 'WARM',
    type: 'Residential Buyer',
    location: 'Heights District',
    budget: '$1.2M – $1.8M',
    sentiment: 'POSITIVE',
    sentimentPct: 65,
    score: 72,
    commission: '$22,500',
    preApproved: '$1.5M',
    viewingProperty: 'Heights District listings',
    note: 'Price alert match — 85% match to new listing.',
    touchpoints: 2,
    matchPct: 85,
  },
  {
    id: 'julian-chen',
    name: 'Julian Chen',
    phone: '+15550001004',
    email: 'julian.chen@example.com',
    status: 'NEW',
    type: 'Commercial Lease',
    location: 'Midtown',
    budget: '$800K – $1.2M',
    sentiment: 'NEUTRAL',
    sentimentPct: 40,
    score: 55,
    commission: '$18,000',
    touchpoints: 1,
    matchPct: 60,
  },
]
