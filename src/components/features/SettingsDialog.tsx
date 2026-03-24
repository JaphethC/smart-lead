'use client'
import { useState, useEffect, useRef } from 'react'

interface SettingsDialogProps {
  open: boolean
  onClose: () => void
}

export default function SettingsDialog({ open, onClose }: SettingsDialogProps) {
  const [phone, setPhone] = useState('')
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<'idle' | 'saved' | 'error'>('idle')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    fetch('/api/settings')
      .then((r) => r.json())
      .then((d) => setPhone(d.agent_phone || ''))
      .catch(() => {})
    setTimeout(() => inputRef.current?.focus(), 80)
  }, [open])

  const handleSave = async () => {
    setSaving(true)
    setStatus('idle')
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agent_phone: phone }),
      })
      if (res.ok) {
        setStatus('saved')
        setTimeout(onClose, 900)
      } else {
        setStatus('error')
      }
    } catch {
      setStatus('error')
    }
    setSaving(false)
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="relative z-10 w-full max-w-md mx-4 bg-surface border border-outline-variant/20 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-outline-variant/10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary">settings</span>
              <div>
                <h2 className="font-headline font-bold text-lg">War Room Settings</h2>
                <p className="font-label text-[10px] text-slate-500 uppercase tracking-widest">
                  Agent Configuration
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-slate-500 hover:text-on-surface p-1 rounded-lg transition-colors"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          {/* Agent Phone */}
          <div className="space-y-2">
            <label className="font-label text-xs uppercase tracking-[0.18em] text-primary flex items-center gap-2">
              <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>
                add_call
              </span>
              Active Agent Phone
            </label>
            <p className="text-xs text-slate-500 leading-relaxed">
              Judges: enter your phone number here. The Call Bridge will dial{' '}
              <span className="text-primary font-medium">you first</span>, then bridge you to the lead.
            </p>
            <div className="relative">
              <input
                ref={inputRef}
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSave()}
                placeholder="+1 417 555 0100"
                className="w-full bg-surface-container-highest border border-outline-variant/20 rounded-xl px-4 py-3 text-on-surface font-label text-sm placeholder:text-slate-600 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 material-symbols-outlined text-slate-600 text-sm">
                smartphone
              </span>
            </div>
            <p className="text-[10px] text-slate-600 font-label">
              Format: +1XXXXXXXXXX — include country code
            </p>
          </div>

          {/* Info box */}
          <div className="bg-primary/5 border border-primary/10 rounded-xl p-4 space-y-2">
            <p className="font-label text-[10px] text-primary uppercase tracking-widest">How the Call Bridge Works</p>
            <ol className="space-y-1.5 text-xs text-slate-400 list-decimal list-inside">
              <li>Twilio dials <span className="text-primary">your phone</span> first</li>
              <li>You hear: <em>&ldquo;War Room connecting to [Lead Name]&rdquo;</em></li>
              <li>Lead&apos;s phone rings and joins the conference</li>
              <li>Call is recorded + transcribed live to Gemini AI</li>
              <li>Intelligence Panel updates <span className="text-primary">in real time</span></li>
            </ol>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-xl font-headline font-bold text-sm bg-surface-container-highest text-slate-400 hover:text-on-surface transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !phone.trim()}
            className="flex-1 py-3 rounded-xl font-headline font-bold text-sm active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            style={{ background: 'linear-gradient(135deg, #10b981, #4edea3)', color: '#003824' }}
          >
            {saving ? (
              <>
                <span className="w-3 h-3 rounded-full border-2 border-current/30 border-t-current animate-spin" />
                Saving…
              </>
            ) : status === 'saved' ? (
              <>
                <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                Saved!
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-sm">save</span>
                Save & Close
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
