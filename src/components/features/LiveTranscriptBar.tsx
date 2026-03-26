'use client'
import { useState } from 'react'

export default function LiveTranscriptBar() {
  const [expanded, setExpanded] = useState(false)
  const [visible, setVisible] = useState(true)

  if (!visible) return null

  return (
    <div className="lg:hidden w-full px-4 py-4">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full bg-surface-container-lowest rounded-t-xl p-3 border-t border-outline-variant/15 flex justify-between items-center shadow-2xl"
      >
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          <span className="font-label text-[10px] uppercase text-outline tracking-tighter">Live Transcript • Idle</span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="material-symbols-outlined text-lg text-outline transition-transform"
            style={{ transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)' }}
          >
            keyboard_arrow_up
          </span>
        </div>
      </button>

      {expanded && (
        <div className="bg-surface-container-lowest border-t border-outline-variant/10 p-4 space-y-3">
          <div className="flex justify-end pb-2 border-b border-outline-variant/10">
            <button
              onClick={() => setVisible(false)}
              className="text-outline hover:text-on-surface transition-colors"
              title="Close transcript"
            >
              <span className="material-symbols-outlined text-lg">close</span>
            </button>
          </div>
          {[
            { time: '14:22', speaker: 'AGENT', text: 'I understand the square footage is a priority for your collection.', isAgent: true },
            { time: '14:23', speaker: 'CLIENT', text: 'The security system needs to be grade-A.', isAgent: false },
          ].map((line, i) => (
            <div key={i} className="flex gap-3 font-label text-xs">
              <span className="text-primary/50 shrink-0">{line.time}</span>
              <p>
                <span className={`font-bold ${line.isAgent ? 'text-primary' : 'text-secondary'}`}>{line.speaker}:</span>{' '}
                {line.text}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
