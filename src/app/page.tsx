'use client'
import { useState } from 'react'
import Sidebar from '@/components/layout/Sidebar'
import BottomNav from '@/components/layout/BottomNav'
import TopBar from '@/components/layout/TopBar'
import MobileTopBar from '@/components/layout/MobileTopBar'
import ActivityFeed from '@/components/features/ActivityFeed'
import IntelligencePanel from '@/components/features/IntelligencePanel'
import LeadList from '@/components/features/LeadList'
import LeadContext from '@/components/features/LeadContext'
import MobileFeed from '@/components/features/MobileFeed'
import LiveTranscriptBar from '@/components/features/LiveTranscriptBar'
import { LEADS, Lead } from '@/lib/leads'

export default function WarRoom() {
  const [selectedLead, setSelectedLead] = useState<Lead>(LEADS[0])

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

        {/* Tablet two-pane / Desktop three-pane */}
        <div className="flex flex-1 md:ml-0 lg:ml-72 lg:mr-96 overflow-hidden flex-col">
          <TopBar />
          <div className="flex flex-1 overflow-hidden">
            {/* Left pane: Lead List (tablet 33%, desktop 72px sidebar already there) */}
            <LeadList selectedId={selectedLead.id} onSelect={setSelectedLead} />
            {/* Right pane: Lead Context */}
            <LeadContext lead={selectedLead} />
          </div>
        </div>

        {/* Intelligence Panel — desktop only */}
        <IntelligencePanel
          leadId={selectedLead.id}
          leadName={selectedLead.name}
          leadStatus={selectedLead.type}
          sentimentPct={selectedLead.sentimentPct || 88}
          phone={selectedLead.phone}
          email={selectedLead.email}
        />
      </div>
    </>
  )
}
