'use client'
import { useState, useEffect, useRef } from 'react'

export interface ContextMemory {
  facts: string[]
  budget: string | null
  neighborhoods: string[]
  specific_needs: string[]
  suggested_tips: string[]
  transcript_highlights: string[]
}

const defaultMemory = (): ContextMemory => ({
  facts: [],
  budget: null,
  neighborhoods: [],
  specific_needs: [],
  suggested_tips: [],
  transcript_highlights: [],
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

    // Close any existing stream
    if (esRef.current) {
      esRef.current.close()
      esRef.current = null
    }

    setMemory(defaultMemory())
    setIsLive(false)

    // Initial fetch
    fetch(`/api/leads/${leadId}/memory`)
      .then((r) => r.json())
      .then((data) => {
        if (data.context_memory) {
          setMemory(data.context_memory as ContextMemory)
          setUpdatedAt(data.updated_at)
        }
      })
      .catch(() => {})

    // Open SSE stream
    const es = new EventSource(`/api/leads/${leadId}/stream`)
    esRef.current = es

    es.onopen = () => setIsLive(true)

    es.onmessage = (e) => {
      try {
        const payload = JSON.parse(e.data)
        if (payload.type === 'connected') {
          setIsLive(true)
        }
        if (payload.type === 'memory_update' && payload.context_memory) {
          setMemory(payload.context_memory as ContextMemory)
          setUpdatedAt(payload.updated_at)
        }
      } catch {}
    }

    es.onerror = () => {
      setIsLive(false)
    }

    return () => {
      es.close()
      esRef.current = null
    }
  }, [leadId])

  return { memory, updatedAt, isLive }
}
