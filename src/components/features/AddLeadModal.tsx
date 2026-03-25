'use client'
import { useState } from 'react'
import { Lead } from '@/lib/leads'

interface AddLeadModalProps {
  open: boolean
  onClose: () => void
  onSuccess: (lead: Lead) => void
}

export default function AddLeadModal({ open, onClose, onSuccess }: AddLeadModalProps) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    type: 'Inbound Lead',
    location: '',
    budget: '',
    status: 'NEW' as 'HOT' | 'WARM' | 'NEW',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!formData.name.trim() || !formData.email.trim() || !formData.phone.trim()) {
      setError('Name, email, and phone are required')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/leads/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })
      const data = await res.json()

      if (res.ok) {
        onSuccess(data.lead)
        setFormData({
          name: '',
          email: '',
          phone: '',
          type: 'Inbound Lead',
          location: '',
          budget: '',
          status: 'NEW',
        })
        onClose()
      } else {
        setError(data.error || 'Failed to create lead')
      }
    } catch {
      setError('Failed to create lead')
    }
    setLoading(false)
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-surface rounded-2xl shadow-2xl border border-outline-variant/10 w-full max-w-md mx-4 overflow-hidden">
        <div className="px-6 py-5 border-b border-outline-variant/10">
          <h2 className="font-headline text-xl font-bold">Add New Lead</h2>
          <p className="text-xs text-slate-500 mt-1">Manually create a lead to track</p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="bg-red-950/50 border border-red-500/30 text-red-300 text-sm px-3 py-2 rounded-lg">
              {error}
            </div>
          )}

          <div>
            <label className="font-label text-xs uppercase tracking-widest text-slate-400 block mb-2">
              Name *
            </label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="Full name"
              className="w-full bg-surface-container-highest border border-outline-variant/20 rounded-lg px-3 py-2.5 text-on-surface text-sm placeholder:text-slate-600 focus:outline-none focus:border-primary/40"
            />
          </div>

          <div>
            <label className="font-label text-xs uppercase tracking-widest text-slate-400 block mb-2">
              Email *
            </label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="email@example.com"
              className="w-full bg-surface-container-highest border border-outline-variant/20 rounded-lg px-3 py-2.5 text-on-surface text-sm placeholder:text-slate-600 focus:outline-none focus:border-primary/40"
            />
          </div>

          <div>
            <label className="font-label text-xs uppercase tracking-widest text-slate-400 block mb-2">
              Phone *
            </label>
            <input
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="+1 (555) 000-0000"
              className="w-full bg-surface-container-highest border border-outline-variant/20 rounded-lg px-3 py-2.5 text-on-surface text-sm placeholder:text-slate-600 focus:outline-none focus:border-primary/40"
            />
          </div>

          <div>
            <label className="font-label text-xs uppercase tracking-widest text-slate-400 block mb-2">
              Type
            </label>
            <input
              type="text"
              name="type"
              value={formData.type}
              onChange={handleChange}
              placeholder="e.g., Residential Buyer"
              className="w-full bg-surface-container-highest border border-outline-variant/20 rounded-lg px-3 py-2.5 text-on-surface text-sm placeholder:text-slate-600 focus:outline-none focus:border-primary/40"
            />
          </div>

          <div>
            <label className="font-label text-xs uppercase tracking-widest text-slate-400 block mb-2">
              Location
            </label>
            <input
              type="text"
              name="location"
              value={formData.location}
              onChange={handleChange}
              placeholder="e.g., Springfield, MO"
              className="w-full bg-surface-container-highest border border-outline-variant/20 rounded-lg px-3 py-2.5 text-on-surface text-sm placeholder:text-slate-600 focus:outline-none focus:border-primary/40"
            />
          </div>

          <div>
            <label className="font-label text-xs uppercase tracking-widest text-slate-400 block mb-2">
              Budget
            </label>
            <input
              type="text"
              name="budget"
              value={formData.budget}
              onChange={handleChange}
              placeholder="e.g., $500K – $750K"
              className="w-full bg-surface-container-highest border border-outline-variant/20 rounded-lg px-3 py-2.5 text-on-surface text-sm placeholder:text-slate-600 focus:outline-none focus:border-primary/40"
            />
          </div>

          <div>
            <label className="font-label text-xs uppercase tracking-widest text-slate-400 block mb-2">
              Status
            </label>
            <select
              name="status"
              value={formData.status}
              onChange={handleChange}
              className="w-full bg-surface-container-highest border border-outline-variant/20 rounded-lg px-3 py-2.5 text-on-surface text-sm focus:outline-none focus:border-primary/40"
            >
              <option value="NEW">New</option>
              <option value="WARM">Warm</option>
              <option value="HOT">Hot</option>
            </select>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex-1 px-4 py-2.5 rounded-lg font-headline text-sm bg-surface-container-highest text-on-surface hover:bg-surface-container-high transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2.5 rounded-lg font-headline text-sm bg-primary text-on-primary hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <span className="w-3 h-3 rounded-full border-2 border-current/30 border-t-current animate-spin" />
                  Creating…
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-sm">add</span>
                  Create Lead
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
