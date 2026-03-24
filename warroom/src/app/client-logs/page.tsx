'use client'
import Sidebar from '@/components/layout/Sidebar'
import BottomNav from '@/components/layout/BottomNav'
import MobileTopBar from '@/components/layout/MobileTopBar'
import TopBar from '@/components/layout/TopBar'

const logs = [
  { id: 1, client: 'Sarah Jenkins', action: 'Outbound Call', note: 'High intent detected. Budget $4.2M confirmed.', time: '14:22', date: 'Today' },
  { id: 2, client: 'Marcus Thorne', action: 'Conference Call', note: 'Final walk-through scheduled for 124 Perry St.', time: '10:42', date: 'Today' },
  { id: 3, client: 'Elena Rodriguez', action: 'Email Sent', note: 'Off-market dossier for Heights District listing sent.', time: '09:15', date: 'Today' },
  { id: 4, client: 'Julian Chen', action: 'Initial Contact', note: 'Commercial lease inquiry for Midtown space.', time: '16:30', date: 'Yesterday' },
]

export default function ClientLogs() {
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
          <div className="mb-8">
            <h2 className="font-headline text-4xl font-extrabold tracking-tight">Client Logs</h2>
            <p className="font-label text-xs text-slate-500 uppercase tracking-widest mt-1">Interaction History</p>
          </div>
          <div className="space-y-3">
            {logs.map((log) => (
              <div key={log.id} className="bg-surface-container p-5 rounded-xl flex gap-4 items-start hover:bg-surface-container-high transition-colors">
                <div className="w-10 h-10 rounded-lg bg-surface-container-lowest flex items-center justify-center text-primary shrink-0">
                  <span className="material-symbols-outlined text-lg">{log.action.includes('Call') ? 'call' : 'mail'}</span>
                </div>
                <div className="flex-1">
                  <div className="flex justify-between mb-1">
                    <h3 className="font-semibold text-on-surface text-sm">{log.client}</h3>
                    <span className="font-label text-[10px] text-slate-500 uppercase tracking-widest">{log.date} {log.time}</span>
                  </div>
                  <p className="font-label text-[10px] text-primary uppercase tracking-widest mb-1">{log.action}</p>
                  <p className="text-sm text-on-surface-variant">{log.note}</p>
                </div>
              </div>
            ))}
          </div>
        </main>
      </div>
    </>
  )
}
