'use client'
import { useState, useEffect, useRef } from 'react'
import MergeDuplicatesDialog from './MergeDuplicatesDialog'

interface SettingsDialogProps {
  open: boolean
  onClose: () => void
}

export default function SettingsDialog({ open, onClose }: SettingsDialogProps) {
  const [phone, setPhone] = useState('')
  const [criticalEnabled, setCriticalEnabled] = useState(true)
  const [criticalWindowMins, setCriticalWindowMins] = useState(5)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<'idle' | 'saved' | 'error'>('idle')
  const [mergeDialogOpen, setMergeDialogOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    fetch('/api/settings')
      .then((r) => r.json())
      .then((d) => {
        setPhone(d.agent_phone || '')
        setCriticalEnabled(d.critical_alerts_enabled !== false)
        setCriticalWindowMins(d.critical_window_minutes ?? 5)
      })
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
        body: JSON.stringify({
          agent_phone: phone,
          critical_alerts_enabled: criticalEnabled,
          critical_window_minutes: criticalWindowMins,
        }),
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
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      <div className="relative z-10 w-full max-w-md mx-4 bg-surface border border-outline-variant/20 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-outline-variant/10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary">settings</span>
              <div>
                <h2 className="font-headline font-bold text-lg">Smart Lead Settings</h2>
                <p className="font-label text-[10px] text-slate-500 uppercase tracking-widest">
                  Agent Configuration
                </p>
              </div>
            </div>
            <button onClick={onClose} className="text-slate-500 hover:text-on-surface p-1 rounded-lg transition-colors">
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">

          {/* Agent Phone */}
          <div className="space-y-2">
            <label className="font-label text-xs uppercase tracking-[0.18em] text-primary flex items-center gap-2">
              <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>add_call</span>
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
            <p className="text-[10px] text-slate-600 font-label">Format: +1XXXXXXXXXX — include country code</p>
          </div>

          {/* Divider */}
          <div className="border-t border-outline-variant/10" />

          {/* Speed to Lead Settings */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-red-400 text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>alarm</span>
              <h3 className="font-label text-xs uppercase tracking-[0.18em] text-red-400">Speed-to-Lead Alerts</h3>
            </div>

            {/* Toggle */}
            <div className="flex items-center justify-between p-4 rounded-xl bg-surface-container-highest border border-outline-variant/10">
              <div>
                <p className="text-sm font-semibold text-on-surface">Critical Alert Mode</p>
                <p className="text-xs text-slate-500 mt-0.5">Flash new uncontacted leads with a CRITICAL warning</p>
              </div>
              <button
                onClick={() => setCriticalEnabled(!criticalEnabled)}
                className={`relative w-12 h-6 rounded-full transition-colors duration-200 focus:outline-none ${
                  criticalEnabled ? 'bg-red-500' : 'bg-slate-700'
                }`}
                role="switch"
                aria-checked={criticalEnabled}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${
                    criticalEnabled ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Window input */}
            <div className={`space-y-2 transition-opacity duration-200 ${!criticalEnabled ? 'opacity-40 pointer-events-none' : ''}`}>
              <label className="font-label text-xs uppercase tracking-[0.18em] text-slate-400 flex items-center gap-2">
                <span className="material-symbols-outlined text-sm">timer</span>
                Response Window
              </label>
              <p className="text-xs text-slate-500">
                A lead is marked CRITICAL if not contacted within this many minutes.
              </p>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={criticalWindowMins}
                  onChange={(e) => setCriticalWindowMins(Math.max(1, Math.min(120, parseInt(e.target.value) || 5)))}
                  className="w-24 bg-surface-container-highest border border-outline-variant/20 rounded-xl px-4 py-3 text-on-surface font-label text-sm text-center focus:outline-none focus:border-red-500/50 focus:ring-1 focus:ring-red-500/30 transition-all"
                />
                <span className="text-sm text-slate-400 font-label">minutes</span>
                <div className="flex gap-2 ml-auto">
                  {[5, 10, 15, 30].map((preset) => (
                    <button
                      key={preset}
                      onClick={() => setCriticalWindowMins(preset)}
                      className={`px-3 py-1.5 rounded-lg font-label text-xs transition-colors ${
                        criticalWindowMins === preset
                          ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                          : 'bg-surface-container text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      {preset}m
                    </button>
                  ))}
                </div>
              </div>

              {/* Visual indicator */}
              <div className="bg-red-950/30 border border-red-500/20 rounded-lg p-3 flex items-center gap-2">
                <span className="material-symbols-outlined text-red-400 text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>info</span>
                <p className="text-xs text-red-300/80">
                  Industry standard is <strong className="text-red-300">5 minutes</strong> — 78% of leads go to the first responder.
                </p>
              </div>
            </div>
          </div>

          {/* Call Bridge info */}
          <div className="bg-primary/5 border border-primary/10 rounded-xl p-4 space-y-2">
            <p className="font-label text-[10px] text-primary uppercase tracking-widest">Outbound — You Call the Lead</p>
            <ol className="space-y-1.5 text-xs text-slate-400 list-decimal list-inside">
              <li>Tap Call in Smart Lead — Twilio dials <span className="text-primary">your phone</span> first</li>
              <li>You hear: <em>&ldquo;Smart Lead connecting to [Lead Name]&rdquo;</em></li>
              <li>Lead&apos;s phone rings and joins the call</li>
              <li>Call is recorded + transcribed to Gemini AI</li>
              <li>Intelligence Panel updates <span className="text-primary">automatically</span></li>
            </ol>
          </div>

          {/* Data Management */}
          <div className="border-t border-outline-variant/10 pt-6" />
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-slate-400 text-sm">storage</span>
              <h3 className="font-label text-xs uppercase tracking-[0.18em] text-slate-400">Data Management</h3>
            </div>
            <button
              onClick={() => setMergeDialogOpen(true)}
              className="w-full p-4 rounded-xl bg-surface-container-highest border border-outline-variant/10 hover:border-primary/20 transition-all text-left space-y-1.5 active:scale-95"
            >
              <p className="font-semibold text-sm text-on-surface flex items-center gap-2">
                <span className="material-symbols-outlined text-sm">merge</span>
                Merge Duplicate Leads
              </p>
              <p className="text-xs text-slate-500">Find and combine duplicate lead records (same name, email, or phone)</p>
            </button>
          </div>

          {/* Inbound call info */}
          <div className="border-t border-outline-variant/10 pt-6" />
          <div className="bg-blue-500/5 border border-blue-500/10 rounded-xl p-4 space-y-2">
            <p className="font-label text-[10px] text-blue-400 uppercase tracking-widest">Inbound — Lead Calls You</p>
            <ol className="space-y-1.5 text-xs text-slate-400 list-decimal list-inside">
              <li>Lead calls your Twilio number directly</li>
              <li><span className="text-blue-300">Your phone rings</span> — Smart Lead bridges them to you</li>
              <li>You hear: <em>&ldquo;Incoming call from [Lead Name]&rdquo;</em></li>
              <li>Call is recorded + transcribed the same way</li>
              <li>Lead is matched by caller ID automatically</li>
            </ol>
            <p className="text-[10px] text-slate-600 pt-1">
              Configure in Twilio console: set the Voice webhook for your number to{' '}
              <span className="text-blue-400/80 break-all">[your-app-url]/api/voice/inbound</span>
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 flex gap-3 border-t border-outline-variant/10 pt-4">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-xl font-headline font-bold text-sm bg-surface-container-highest text-slate-400 hover:text-on-surface transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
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

      {/* Merge Duplicates Dialog */}
      <MergeDuplicatesDialog open={mergeDialogOpen} onClose={() => setMergeDialogOpen(false)} />
    </div>
  )
}
