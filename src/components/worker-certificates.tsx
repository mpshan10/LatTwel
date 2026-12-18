'use client'

import { useEffect, useState } from 'react'
import { Award } from 'lucide-react'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { craftLabel } from '@/lib/data/craft-catalog'
import { useLanguage } from '@/lib/i18n/language-context'

type Certificate = { skill: string; earned_at: string | null }

export function useWorkerCertificates(workerId: string, live: boolean, demoSkills: string[]) {
  const [certificates, setCertificates] = useState<Certificate[]>([])
  const [error, setError] = useState(false)
  const [loading, setLoading] = useState(live)
  const demoKey = JSON.stringify(demoSkills)
  useEffect(() => {
    let active = true
    setCertificates([])
    setError(false)
    if (!live) {
      setCertificates((JSON.parse(demoKey) as string[]).map(skill => ({ skill, earned_at: null })))
      setLoading(false)
      return
    }
    setLoading(true)
    const client = createBrowserSupabaseClient()
    if (!client) { setError(true); setLoading(false); return }
    void client.rpc('worker_craft_certificates', { target_worker: workerId }).then(({ data, error }) => {
      if (!active) return
      setCertificates((data ?? []) as Certificate[])
      setError(Boolean(error))
      setLoading(false)
    })
    return () => { active = false }
  }, [workerId, live, demoKey])
  return { certificates, error, loading }
}

export function CertificateList({ workerId, live, demoSkills }: { workerId: string; live: boolean; demoSkills: string[] }) {
  const { language, t } = useLanguage()
  const { certificates, error, loading } = useWorkerCertificates(workerId, live, demoSkills)
  if (loading) return <p className="text-sm text-warm-umber">{t('အောင်လက်မှတ်များ ဖွင့်နေပါသည်…', 'Loading certificates…')}</p>
  if (error) return <p role="alert" className="text-sm text-warm-umber">{t('အောင်လက်မှတ်များ ဖွင့်၍မရပါ။', 'Certificates could not be loaded.')}</p>
  if (!certificates.length) return <p className="text-sm text-warm-umber">{t('လက်မှုအောင်လက်မှတ် မရရှိသေးပါ။', 'No craft certificates earned yet.')}</p>
  return <div className="divide-y divide-oatmeal-fill">
    {certificates.map(cert => <div key={cert.skill} className="flex items-center gap-3 py-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-petal-cream text-golden-ochre"><Award size={18} /></span>
      <div>
      <p className="text-sm font-medium text-espresso-ink">{craftLabel(cert.skill, language)} · {t('လက်မှုပညာ ပြီးမြောက်မှု', 'Craft completion')}</p>
      <p className="text-xs text-warm-umber">{live ? t('စီမံခန့်ခွဲသူ အတည်ပြုပြီး', 'Admin approved') : t('အစမ်း အောင်လက်မှတ်', 'Demo certificate')}{cert.earned_at ? ' · ' + new Date(cert.earned_at).toLocaleDateString() : ''}</p>
      </div>
    </div>)}
  </div>
}
