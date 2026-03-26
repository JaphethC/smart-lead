'use client'
import { useState, useEffect, useRef } from 'react'

export interface AgentNote {
  text: string
  method: string
  timestamp: string
}

export interface TranscriptRecord {
  text: string
  timestamp: string
}

export interface StaleFact {
  fact: string
  reason: string
  confidence: 'likely-stale' | 'possibly-stale'
}

export interface LocalIntelEntry {
  category: 'dog_parks' | 'schools' | 'commute' | 'neighborhoods' | 'outdoor' | 'lifestyle' | 'market'
  title: string
  icon: string
  items: string[]
  source: string
}

export interface ContextMemory {
  facts: string[]
  budget: string | null
  neighborhoods: string[]
  specific_needs: string[]
  suggested_tips: string[]
  transcript_highlights: (string | TranscriptRecord)[]
  sentiment_label: 'High Intent' | 'Just Browsing' | 'Frustrated' | null
  strategy_tip: string | null
  memory_nuggets: string[]
  agent_notes: AgentNote[]
  intent?: string | null
  urgency?: string | null
  property_interest?: string | null
  financing_status?: string | null
  // Live call transcription fields
  call_active?: boolean
  live_transcript?: string[]
  live_call_sid?: string | null
  // Local intelligence enrichment
  stale_facts?: StaleFact[]
  local_intel?: LocalIntelEntry[]
  intel_enriched_at?: string | null
}

const defaultMemory = (): ContextMemory => ({
  facts: [],
  budget: null,
  call_active: false,
  live_transcript: [],
  neighborhoods: [],
  specific_needs: [],
  suggested_tips: [],
  transcript_highlights: [],
  sentiment_label: null,
  strategy_tip: null,
  memory_nuggets: [],
  agent_notes: [],
  stale_facts: [],
  local_intel: [],
  intel_enriched_at: null,
})

export function useLeadMemory(leadId: string | null) {
  const [memory, setMemory] = useState<ContextMemory>(defaultMemory())
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const [isLive, setIsLive] = useState(false)
  const esRef = useRef<EventSource | null>(null)

  useEffect(() => {
    if (!leadId) {
      setMemory(defaultMemory())
      return
    }

    if (esRef.current) {
      esRef.current.close()
      esRef.current = null
    }

    setMemory(defaultMemory())
    setIsLive(false)

    // Initial fetch to populate immediately
    fetch(`/api/leads/${leadId}/memory`)
      .then((r) => r.json())
      .then((data) => {
        if (data.context_memory) {
          setMemory(data.context_memory as ContextMemory)
          setUpdatedAt(data.updated_at)
        }
      })
      .catch(() => {})

    // SSE stream for real-time push updates
    const es = new EventSource(`/api/leads/${leadId}/stream`)
    esRef.current = es

    es.onopen = () => setIsLive(true)

    es.onmessage = (e) => {
      try {
        const payload = JSON.parse(e.data)
        if (payload.type === 'connected') setIsLive(true)
        if (payload.type === 'memory_update' && payload.context_memory) {
          setMemory(payload.context_memory as ContextMemory)
          setUpdatedAt(payload.updated_at)
        }
      } catch {}
    }

    es.onerror = () => setIsLive(false)

    return () => {
      es.close()
      esRef.current = null
    }
  }, [leadId])

  return { memory, updatedAt, isLive }
}

export function useAgentPhone() {
  const [agentPhone, setAgentPhone] = useState('')

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => r.json())
      .then((d) => setAgentPhone(d.agent_phone || ''))
      .catch(() => {})
  }, [])

  return agentPhone
}

export interface AppSettings {
  agent_phone: string
  critical_alerts_enabled: boolean
  critical_window_minutes: number
  twilio_phone_number?: string
}

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>({
    agent_phone: '',
    critical_alerts_enabled: true,
    critical_window_minutes: 5,
    twilio_phone_number: '',
  })

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => r.json())
      .then((d) => {
        if (!d.error) setSettings(d as AppSettings)
      })
      .catch(() => {})
  }, [])

  return settings
}
