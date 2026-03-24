'use client'
import { usePathname } from 'next/navigation'
import Link from 'next/link'

const navItems = [
  { icon: 'insights', label: 'Intelligence', href: '/' },
  { icon: 'domain', label: 'Properties', href: '/inventory' },
  { icon: 'add_call', label: 'Call Bridge', href: '/call-bridge' },
  { icon: 'terminal', label: 'Transcripts', href: '/client-logs' },
  { icon: 'hub', label: 'Network', href: '/market-pulse' },
]

export default function BottomNav() {
  const pathname = usePathname()

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 w-full z-50 flex justify-around items-center px-4 pb-6 pt-3 bg-surface-container-low/80 backdrop-blur-xl shadow-[0_-10px_30px_rgba(0,0,0,0.5)] rounded-t-2xl">
      {navItems.map((item) => {
        const isActive = pathname === item.href
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex flex-col items-center justify-center transition-all ${
              isActive
                ? 'text-primary bg-surface-container-highest rounded-xl px-3 py-1 shadow-[0_0_15px_rgba(16,185,129,0.3)]'
                : 'text-slate-400 opacity-60 hover:opacity-100 px-3 py-1'
            }`}
          >
            <span
              className="material-symbols-outlined mb-0.5"
              style={isActive ? { fontVariationSettings: "'FILL' 1" } : {}}
            >
              {item.icon}
            </span>
            <span className="font-label text-[10px] uppercase tracking-widest">{item.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
