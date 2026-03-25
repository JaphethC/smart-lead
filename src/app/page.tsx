'use client'
import { useState, useEffect } from 'react'
import Sidebar from '@/components/layout/Sidebar'
import BottomNav from '@/components/layout/BottomNav'
import TopBar from '@/components/layout/TopBar'
import MobileTopBar from '@/components/layout/MobileTopBar'
import LeadList from '@/components/features/LeadList'
import LeadContext from '@/components/features/LeadContext'
import MobileFeed from '@/components/features/MobileFeed'
import LiveTranscriptBar from '@/components/features/LiveTranscriptBar'
import { LEADS, Lead } from '@/lib/leads'

export default function WarRoom() {
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null)

  useEffect(() => {
    fetch('/api/leads')
      .then((r) => r.json())
      .then((leads) => {
        // Default to Marcus Thorne if available, else first lead
        const defaultLead = leads.find((l: Lead) => l.id === 'marcus-thorne') || leads[0] || LEADS[0]
        setSelectedLead(defaultLead)
      })
      .catch(() => setSelectedLead(LEADS[0]))
  }, [])

  return (
    <>
      {/* ──────────── MOBILE (sm) ──────────── */}
      <MobileTopBar />
      <MobileFeed />
      <LiveTranscriptBar />
      <BottomNav />

      {/* ──────────── TABLET (md) & DESKTOP (lg) ──────────── */}
      <div className="hidden md:flex h-screen overflow-hidden">
        {/* Sidebar — desktop only */}
        <Sidebar />

        {/* Main content area — full width after sidebar */}
        <div className="flex flex-1 md:ml-0 lg:ml-72 overflow-hidden flex-col">
          <TopBar />
          <div className="flex flex-1 overflow-hidden">
            {/* Lead list pane */}
            <LeadList selectedId={selectedLead?.id || ''} onSelect={setSelectedLead} />
            {/* Tabbed detail pane — Overview & Actions */}
            {selectedLead && <LeadContext lead={selectedLead} />}
          </div>
        </div>
      </div>
    </>
  )
}
