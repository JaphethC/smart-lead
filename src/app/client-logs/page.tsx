'use client'
import { useState, useEffect } from 'react'
import Sidebar from '@/components/layout/Sidebar'
import BottomNav from '@/components/layout/BottomNav'
import MobileTopBar from '@/components/layout/MobileTopBar'
import TopBar from '@/components/layout/TopBar'

interface ActivityEvent {
  id: string
  leadId: string
  leadName: string
  leadEmail: string
  type: 'call' | 'email' | 'note' | 'contact' | 'transcript' | 'manual'
  method?: string
  note?: string
  transcript?: string
  timestamp: string
}

function getTypeIcon(type: ActivityEvent['type'], method?: string): string {
  if (type === 'transcript') return 'mic'
  if (type === 'call' || method === 'phone') return 'call'
  if (type === 'email') return 'mail'
  if (type === 'note') return 'chat'
  if (type === 'contact') return 'handshake'
  return 'history'
}

function getTypeLabel(type: ActivityEvent['type'], method?: string): string {
  if (type === 'transcript') return 'Call Transcript'
  if (type === 'call' || method === 'phone') return 'Phone Call'
  if (type === 'email') return 'Email Sent'
  if (type === 'note') return 'Text / Chat'
  if (type === 'contact') return 'Contact Logged'
  const m = method || ''
  if (m === 'in-person') return 'In-Person Meeting'
  return 'Manual Contact'
}

function formatTimestamp(ts: string): { date: string; time: string } {
  const d = new Date(ts)
  const now = new Date()
  const isToday = d.toDateString() === now.toDateString()
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  const isYesterday = d.toDateString() === yesterday.toDateString()

  const date = isToday ? 'Today' : isYesterday ? 'Yesterday' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  return { date, time }
}

function getInitials(name: string): string {
  return name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2)
}

export default function ClientLogs() {
  const [events, setEvents] = useState<ActivityEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'call' | 'transcript' | 'email' | 'note'>('all')
  const [expandedTranscripts, setExpandedTranscripts] = useState<Set<string>>(new Set())

  const fetchEvents = async () => {
    try {
      const res = await fetch('/api/leads/activity-log')
      const data = await res.json()
      if (Array.isArray(data)) setEvents(data)
    } catch {}
    setLoading(false)
  }

  useEffect(() => {
    fetchEvents()
    const interval = setInterval(fetchEvents, 30_000)
    return () => clearInterval(interval)
  }, [])

  const toggleTranscript = (id: string) => {
    setExpandedTranscripts(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const filtered = filter === 'all'
    ? events
    : events.filter(e => {
        if (filter === 'call') return e.type === 'call' || e.method === 'phone'
        if (filter === 'transcript') return e.type === 'transcript'
        if (filter === 'email') return e.type === 'email'
        if (filter === 'note') return e.type === 'note' || e.type === 'manual' || e.type === 'contact'
        return true
      })

  const filterTabs = [
    { key: 'all', label: 'All', icon: 'list_alt' },
    { key: 'call', label: 'Calls', icon: 'call' },
    { key: 'transcript', label: 'Transcripts', icon: 'mic' },
    { key: 'email', label: 'Emails', icon: 'mail' },
    { key: 'note', label: 'Notes', icon: 'sticky_note_2' },
  ] as const

  return (
    <>
      <MobileTopBar />
      <BottomNav />
      <div className="hidden md:block">
        <Sidebar />
      </div>
      <div className="lg:ml-72 min-h-screen">
        <TopBar title="Client Logs" badge="HISTORY" />
        <main className="pt-16 pb-24 lg:pb-8 px-4 lg:px-8 py-8">
          <div className="mb-6">
            <h2 className="font-headline text-4xl font-extrabold tracking-tight">Client Logs</h2>
            <p className="font-label text-xs text-slate-500 uppercase tracking-widest mt-1">
              All interactions — contacts, calls, transcripts &amp; notes
            </p>
          </div>

          {/* Filter Tabs */}
          <div className="flex gap-2 mb-6 flex-wrap">
            {filterTabs.map(tab => (
              <button
                key={tab.key}
                onClick={() => setFilter(tab.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-label text-[11px] uppercase tracking-widest transition-all ${
                  filter === tab.key
                    ? 'bg-primary/15 text-primary border border-primary/40'
                    : 'bg-surface-container text-slate-400 border border-outline-variant/10 hover:text-slate-200'
                }`}
              >
                <span className="material-symbols-outlined text-sm">{tab.icon}</span>
                {tab.label}
              </button>
            ))}
            <span className="ml-auto font-label text-[10px] text-slate-600 uppercase tracking-widest self-center">
              {filtered.length} event{filtered.length !== 1 ? 's' : ''}
            </span>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="bg-surface-container p-5 rounded-xl animate-pulse h-20" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center gap-3">
              <span className="material-symbols-outlined text-5xl text-slate-600" style={{ fontVariationSettings: "'FILL' 1" }}>history_edu</span>
              <p className="font-label text-xs text-slate-500 uppercase tracking-widest">No Activity Yet</p>
              <p className="text-sm text-slate-600 max-w-xs">
                Log a contact, call, or email from any lead to see it appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map(event => {
                const { date, time } = formatTimestamp(event.timestamp)
                const icon = getTypeIcon(event.type, event.method)
                const label = getTypeLabel(event.type, event.method)
                const isTranscript = event.type === 'transcript'
                const isExpanded = expandedTranscripts.has(event.id)
                const transcriptPreview = isTranscript && event.transcript
                  ? event.transcript.slice(0, 200)
                  : null
                const isLong = isTranscript && event.transcript && event.transcript.length > 200

                return (
                  <div
                    key={event.id}
                    className={`bg-surface-container rounded-xl overflow-hidden transition-colors ${
                      isTranscript ? 'border border-primary/10' : 'hover:bg-surface-container-high'
                    }`}
                  >
                    <div className={`p-5 flex gap-4 items-start ${isTranscript ? 'cursor-pointer hover:bg-surface-container-high' : ''}`}
                      onClick={isTranscript ? () => toggleTranscript(event.id) : undefined}
                    >
                      {/* Avatar */}
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm font-headline font-bold shrink-0 ${
                        isTranscript
                          ? 'bg-primary/10 border border-primary/20 text-primary'
                          : 'bg-surface-container-lowest text-on-surface'
                      }`}>
                        {isTranscript
                          ? <span className="material-symbols-outlined text-base">{icon}</span>
                          : getInitials(event.leadName)
                        }
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start mb-1 gap-2">
                          <div>
                            <span className="font-semibold text-on-surface text-sm">{event.leadName}</span>
                            {event.leadEmail && (
                              <span className="font-label text-[10px] text-slate-600 ml-2">{event.leadEmail}</span>
                            )}
                          </div>
                          <span className="font-label text-[10px] text-slate-500 uppercase tracking-widest shrink-0">
                            {date} · {time}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 mb-1">
                          <span className={`material-symbols-outlined text-sm ${isTranscript ? 'text-primary' : 'text-slate-400'}`}>{icon}</span>
                          <span className={`font-label text-[10px] uppercase tracking-widest ${isTranscript ? 'text-primary' : 'text-slate-400'}`}>
                            {label}
                          </span>
                        </div>

                        {/* Note text */}
                        {event.note && (
                          <p className="text-sm text-on-surface-variant leading-relaxed">{event.note}</p>
                        )}

                        {/* Transcript preview */}
                        {isTranscript && transcriptPreview && (
                          <p className="text-xs text-slate-400 leading-relaxed mt-1">
                            {isExpanded ? event.transcript : `${transcriptPreview}${isLong ? '…' : ''}`}
                          </p>
                        )}
                      </div>

                      {/* Expand arrow for transcripts */}
                      {isTranscript && isLong && (
                        <span className={`material-symbols-outlined text-slate-500 shrink-0 transition-transform ${isExpanded ? 'rotate-180' : ''}`}>
                          expand_more
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </main>
      </div>
    </>
  )
}
