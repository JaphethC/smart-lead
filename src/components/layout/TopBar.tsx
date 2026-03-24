'use client'
import { useState } from 'react'
import SettingsDialog from '@/components/features/SettingsDialog'

interface TopBarProps {
  title?: string
  badge?: string
}

export default function TopBar({ title = 'Activity Pulse', badge = 'LIVE FEED' }: TopBarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false)

  return (
    <>
      <header className="sticky top-0 z-30 flex justify-between items-center w-full px-6 lg:px-8 h-16 bg-background border-b border-outline-variant/10">
        <div className="flex items-center gap-4">
          <h1 className="font-headline tracking-tight font-bold uppercase text-on-surface">
            {title}
          </h1>
          {badge && (
            <span className="px-2 py-0.5 rounded bg-primary/10 text-primary font-label text-[10px] tracking-tighter">
              {badge}
            </span>
          )}
        </div>
        <div className="flex items-center gap-6">
          <div className="hidden md:flex items-center gap-2 text-slate-500 font-label text-xs uppercase tracking-widest">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            Syncing Intelligence
          </div>
          <button
            onClick={() => setSettingsOpen(true)}
            className="text-slate-500 hover:text-primary hover:bg-surface-container-highest p-2 rounded-full transition-colors active:scale-95 duration-100"
            title="Agent Settings"
          >
            <span className="material-symbols-outlined">settings</span>
          </button>
        </div>
      </header>

      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  )
}
