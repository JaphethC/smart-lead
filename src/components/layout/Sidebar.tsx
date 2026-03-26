'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const navItems = [
  { icon: 'dashboard', label: 'Dashboard', href: '/' },
  { icon: 'list_alt', label: 'Inventory', href: '/inventory' },
  { icon: 'history_edu', label: 'Client Logs', href: '/client-logs' },
  { icon: 'query_stats', label: 'Market Pulse', href: '/market-pulse' },
]

export default function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="hidden lg:flex flex-col h-screen fixed left-0 bg-surface-container-low z-40 w-72">
      <div className="p-8 flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-primary-container flex items-center justify-center">
          <span className="material-symbols-outlined text-on-primary-container material-symbols-filled">
            real_estate_agent
          </span>
        </div>
        <span className="text-primary-container font-headline font-black text-xl tracking-tighter uppercase">
          Smart Lead
        </span>
      </div>

      <nav className="flex-1 px-4 space-y-2">
        {navItems.map((item) => {
          const isActive = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-4 px-4 py-3 rounded-lg font-body font-medium text-sm transition-all duration-300 ease-in-out ${
                isActive
                  ? 'text-primary bg-surface-container-highest border-r-4 border-primary-container'
                  : 'text-slate-400 hover:text-white hover:bg-surface-container'
              }`}
            >
              <span className="material-symbols-outlined">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>

      <div className="p-6 bg-surface mt-auto">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-10 h-10 rounded-full bg-surface-container-highest flex items-center justify-center">
              <span className="material-symbols-outlined text-primary">person</span>
            </div>
            <div className="absolute bottom-0 right-0 w-3 h-3 bg-primary rounded-full border-2 border-surface" />
          </div>
          <div>
            <p className="text-sm font-bold text-on-surface">Lead Agent</p>
            <p className="text-xs text-slate-500 font-label tracking-widest uppercase">Online</p>
          </div>
          <div className="ml-auto">
            <span className="text-[10px] font-label text-slate-600">v2.4.0</span>
          </div>
        </div>
      </div>
    </aside>
  )
}
