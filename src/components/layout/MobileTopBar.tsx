'use client'

export default function MobileTopBar() {
  return (
    <header className="lg:hidden bg-background fixed top-0 left-0 w-full z-40 flex justify-between items-center px-6 h-16">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-primary-container flex items-center justify-center">
          <span className="material-symbols-outlined text-on-primary-container text-sm material-symbols-filled">
            rocket_launch
          </span>
        </div>
        <span className="font-headline tracking-tight font-black uppercase text-xl text-primary-container tracking-tighter">
          WAR ROOM
        </span>
      </div>
      <button className="text-primary-container p-2 rounded-lg hover:bg-surface-container-highest transition-colors active:scale-95 duration-100">
        <span className="material-symbols-outlined">settings</span>
      </button>
    </header>
  )
}
