'use client'
import { useState, useEffect } from 'react'

interface Lead {
  id: string
  name: string
  email: string
  phone: string
  createdAt: string
}

interface DuplicateGroup {
  matchType: 'name' | 'email' | 'phone'
  leads: Lead[]
}

interface MergeDuplicatesDialogProps {
  open: boolean
  onClose: () => void
}

export default function MergeDuplicatesDialog({ open, onClose }: MergeDuplicatesDialogProps) {
  const [duplicates, setDuplicates] = useState<DuplicateGroup[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedGroup, setSelectedGroup] = useState<DuplicateGroup | null>(null)
  const [keepId, setKeepId] = useState('')
  const [merging, setMerging] = useState(false)
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle')

  useEffect(() => {
    if (!open) return
    setLoading(true)
    setStatus('idle')
    fetch('/api/leads/duplicates')
      .then((r) => r.json())
      .then((d) => {
        setDuplicates(d.duplicateGroups || [])
        if (d.duplicateGroups?.length > 0) {
          setSelectedGroup(d.duplicateGroups[0])
          setKeepId(d.duplicateGroups[0].leads[0].id)
        }
      })
      .catch((err) => {
        console.error('Failed to fetch duplicates:', err)
        setStatus('error')
      })
      .finally(() => setLoading(false))
  }, [open])

  const handleMerge = async () => {
    if (!selectedGroup || !keepId) return

    setMerging(true)
    setStatus('idle')
    try {
      const mergeIds = selectedGroup.leads.filter((l) => l.id !== keepId).map((l) => l.id)
      const res = await fetch('/api/leads/merge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keepLeadId: keepId,
          mergeLeadIds: mergeIds,
        }),
      })

      if (res.ok) {
        setStatus('success')
        // Reload duplicates after successful merge
        setTimeout(() => {
          fetch('/api/leads/duplicates')
            .then((r) => r.json())
            .then((d) => {
              setDuplicates(d.duplicateGroups || [])
              if (d.duplicateGroups?.length > 0) {
                setSelectedGroup(d.duplicateGroups[0])
                setKeepId(d.duplicateGroups[0].leads[0].id)
              }
            })
        }, 500)
      } else {
        setStatus('error')
      }
    } catch (err) {
      console.error('Merge failed:', err)
      setStatus('error')
    }
    setMerging(false)
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />

      <div className="relative z-10 w-full max-w-2xl mx-4 bg-surface border border-outline-variant/20 rounded-2xl shadow-2xl overflow-hidden max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-outline-variant/10 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary">merge</span>
              <div>
                <h2 className="font-headline font-bold text-lg">Merge Duplicate Leads</h2>
                <p className="font-label text-[10px] text-slate-500 uppercase tracking-widest">
                  {duplicates.length === 0 ? 'No duplicates found' : `Found ${duplicates.length} potential duplicate group${duplicates.length !== 1 ? 's' : ''}`}
                </p>
              </div>
            </div>
            <button onClick={onClose} className="text-slate-500 hover:text-on-surface p-1 rounded-lg transition-colors">
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <span className="w-4 h-4 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
            </div>
          ) : duplicates.length === 0 ? (
            <div className="text-center py-8">
              <span className="material-symbols-outlined text-6xl text-slate-600 mb-4 block">done_all</span>
              <p className="text-sm text-slate-400">No duplicate leads detected. Your database is clean!</p>
            </div>
          ) : (
            <>
              {/* Group selector */}
              <div className="space-y-3">
                <label className="font-label text-xs uppercase tracking-[0.18em] text-slate-400">
                  Duplicate Groups
                </label>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {duplicates.map((group, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setSelectedGroup(group)
                        setKeepId(group.leads[0].id)
                      }}
                      className={`w-full p-3 rounded-lg text-left border transition-all ${
                        selectedGroup === group
                          ? 'bg-primary/10 border-primary/30'
                          : 'bg-surface-container border-outline-variant/10 hover:border-primary/20'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="material-symbols-outlined text-sm">
                          {group.matchType === 'name' ? 'person' : group.matchType === 'email' ? 'email' : 'phone'}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm truncate">
                            {group.leads.map((l) => l.name).join(' / ')}
                          </p>
                          <p className="text-xs text-slate-500">
                            Match: {group.matchType.charAt(0).toUpperCase() + group.matchType.slice(1)} ({group.leads.length} leads)
                          </p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Details */}
              {selectedGroup && (
                <div className="space-y-4 bg-surface-container rounded-lg p-4">
                  <div>
                    <p className="text-xs text-slate-500 uppercase tracking-widest mb-3">Select which lead to keep:</p>
                    <div className="space-y-2">
                      {selectedGroup.leads.map((lead) => (
                        <label
                          key={lead.id}
                          className="flex items-center gap-3 p-3 rounded-lg border border-outline-variant/10 hover:bg-surface-container-highest transition-colors cursor-pointer"
                        >
                          <input
                            type="radio"
                            name="keep-lead"
                            value={lead.id}
                            checked={keepId === lead.id}
                            onChange={() => setKeepId(lead.id)}
                            className="w-4 h-4"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-sm">{lead.name}</p>
                            <p className="text-xs text-slate-500">
                              {lead.email && <span>{lead.email} • </span>}
                              {lead.phone}
                            </p>
                          </div>
                          <span className="text-xs text-slate-600">{new Date(lead.createdAt).toLocaleDateString()}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Info */}
                  <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 flex items-start gap-2">
                    <span className="material-symbols-outlined text-blue-400 text-sm shrink-0 mt-0.5">info</span>
                    <p className="text-xs text-blue-300/80">
                      The selected lead will be kept. All notes, facts, and intelligence from the other lead(s) will be merged into it.
                      The duplicate records will be marked as "MERGED" and hidden from lists.
                    </p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 flex gap-3 border-t border-outline-variant/10 pt-4 shrink-0">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-xl font-headline font-bold text-sm bg-surface-container-highest text-slate-400 hover:text-on-surface transition-colors"
          >
            {duplicates.length === 0 ? 'Close' : 'Cancel'}
          </button>
          {duplicates.length > 0 && (
            <button
              onClick={handleMerge}
              disabled={merging || !keepId}
              className="flex-1 py-3 rounded-xl font-headline font-bold text-sm active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              style={{ background: 'linear-gradient(135deg, #10b981, #4edea3)', color: '#003824' }}
            >
              {merging ? (
                <>
                  <span className="w-3 h-3 rounded-full border-2 border-current/30 border-t-current animate-spin" />
                  Merging…
                </>
              ) : status === 'success' ? (
                <>
                  <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>
                    check_circle
                  </span>
                  Merged!
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-sm">merge</span>
                  Merge Leads
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
