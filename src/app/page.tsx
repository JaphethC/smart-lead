'use client'
import { useState, useEffect } from 'react'
import Sidebar from '@/components/layout/Sidebar'
import BottomNav from '@/components/layout/BottomNav'
import TopBar from '@/components/layout/TopBar'
import MobileTopBar from '@/components/layout/MobileTopBar'
import LeadList from '@/components/features/LeadList'
import LeadContext from '@/components/features/LeadContext'
import Dashboard from '@/components/features/Dashboard'
import MobileFeed from '@/components/features/MobileFeed'
import LiveTranscriptBar from '@/components/features/LiveTranscriptBar'
import { Lead } from '@/lib/leads'

export default function WarRoom() {
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null)

  const handleBackToDashboard = () => {
    setSelectedLead(null)
  }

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
          {selectedLead ? (
            <>
              <TopBar onBackToDashboard={handleBackToDashboard} />
              <div className="flex flex-1 overflow-hidden">
                {/* Lead list pane */}
                <LeadList selectedId={selectedLead.id} onSelect={setSelectedLead} />
                {/* Tabbed detail pane — Overview & Actions */}
                <LeadContext lead={selectedLead} />
              </div>
            </>
          ) : (
            <>
              <TopBar onBackToDashboard={handleBackToDashboard} />
              <div className="flex flex-1 overflow-hidden">
                {/* Lead list pane */}
                <LeadList selectedId={''} onSelect={setSelectedLead} />
                {/* Dashboard */}
                <Dashboard />
              </div>
            </>
          )}
        </div>
      </div>
    </>
  )
}
