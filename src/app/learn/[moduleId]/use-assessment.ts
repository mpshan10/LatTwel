'use client'
import { useEffect, useMemo, useState } from 'react'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import type { Assessment } from '../assessment-data'

export function useAssessment(workerId: string, moduleId: string, live: boolean) {
  const key = 'lattwel-practice:' + workerId + ':' + moduleId
  const client = useMemo(() => live ? createBrowserSupabaseClient() : null,[live])
  const [checked,setChecked] = useState<number[]>([])
  const [attempts,setAttempts] = useState<Assessment[]>([])
  const [loading,setLoading] = useState(true)
  const [saving,setSaving] = useState(false)
  const [error,setError] = useState('')
  const [revision,setRevision] = useState(0)

  useEffect(() => {
    let active = true
    async function load() {
      if (!client) {
        try {
          const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
          if (Array.isArray(stored)) setChecked(stored.filter(Number.isInteger))
        } catch {}
        setLoading(false)
        return
      }
      const [checklist, history] = await Promise.all([
        client.from('learning_checklists').select('checked').eq('worker_id',workerId).eq('module_id',moduleId).maybeSingle(),
        client.from('learning_assessments').select('*').eq('worker_id',workerId).eq('module_id',moduleId).order('submitted_at',{ascending:false}),
      ])
      if (!active) return
      if (checklist.error || history.error) setError('Could not load assessment progress. Refresh to try again.')
      else {
        setChecked(checklist.data?.checked ?? [])
        setAttempts(history.data ?? [])
      }
      setLoading(false)
    }
    void load()
    window.addEventListener('focus',load)
    return () => { active = false; window.removeEventListener('focus',load) }
  }, [client,key,moduleId,workerId,revision])

  async function toggle(index: number) {
    const updated = checked.includes(index) ? checked.filter(value => value !== index) : [...checked,index]
    setError('')
    if (client) {
      setSaving(true)
      const { error } = await client.from('learning_checklists').upsert({ worker_id:workerId,module_id:moduleId,checked:updated })
      setSaving(false)
      if (error) { setError('Could not save this activity. Try again.'); return }
    } else {
      try { localStorage.setItem(key,JSON.stringify(updated)) } catch {}
    }
    setChecked(updated)
  }

  return { checked, attempts, loading, saving, toggle, error, reload: () => { setLoading(true); setRevision(value => value + 1) } }
}
