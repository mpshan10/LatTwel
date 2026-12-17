'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input, Select } from '@/components/ui/input'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { useLanguage } from '@/lib/i18n/language-context'
import type { LearningModule, Profile } from '@/types/domain'
import { assessmentColors, getAssessmentLabel, type Assessment } from '@/app/learn/assessment-data'
import { moduleTutorial } from '@/app/learn/module-content'

type Worker = Pick<Profile,'id' | 'name' | 'skills' | 'daily_minutes' | 'is_work_ready'>

export default function AssessmentDashboard({ assessments, modules, workers }: {
  assessments: Assessment[]; modules: LearningModule[]; workers: Worker[]
}) {
  const router = useRouter()
  const { language, t } = useLanguage()
  const client = useMemo(createBrowserSupabaseClient,[])
  const statusLabel = (status: Assessment['status']) =>
    status === 'approved' ? t('အတည်ပြုပြီး', 'Approved') : getAssessmentLabel(status, language)
  const [query,setQuery] = useState('')
  const [filter,setFilter] = useState('all')
  const [selected,setSelected] = useState('')
  const [feedback,setFeedback] = useState('')
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [photos,setPhotos] = useState<string[]>([])
  const [photoMessage,setPhotoMessage] = useState('')
  const attempt = assessments.find(item => item.id === selected)
  const module = modules.find(item => item.id === attempt?.module_id)
  const worker = workers.find(item => item.id === attempt?.worker_id)
  const tutorial = module && moduleTutorial(module)
  const history = attempt ? assessments.filter(item => item.worker_id === attempt.worker_id && item.module_id === attempt.module_id && item.id !== attempt.id && item.submitted_at <= attempt.submitted_at) : []
  const visible = assessments.filter(item => {
    const learner = workers.find(worker => worker.id === item.worker_id)
    const lesson = modules.find(module => module.id === item.module_id)
    return (filter === 'all' || item.status === filter) && [learner?.name,lesson?.title,lesson?.skill].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  })

  useEffect(() => {
    if (!attempt || !client) return
    let active = true
    setPhotos([])
    setPhotoMessage(t('ကိုယ်ပိုင် ဓာတ်ပုံများ ဖွင့်နေပါသည်…', 'Loading private photographs…'))
    void client.storage.from('learning-evidence').createSignedUrls(attempt.photographs, 300)
      .then(({ data,error }) => {
        if (!active) return
        const urls = (data ?? []).flatMap(item => item.signedUrl ? [item.signedUrl] : [])
        setPhotos(urls)
        setPhotoMessage(error || urls.length !== attempt.photographs.length ? t('ဓာတ်ပုံအချို့ ဖွင့်၍မရပါ။ ထပ်မံကြိုးစားရန် ဤစစ်ဆေးမှုကို ပြန်ဖွင့်ပါ။', 'Some photos could not be loaded. Reopen this review to retry.') : '')
      })
    return () => { active = false }
  },[attempt,client,t])

  async function review(decision: 'approved' | 'revision') {
    if (!attempt || !client) return
    if (decision === 'revision' && !feedback.trim()) { setError(t('မည်သည့်အချက်ကို ပြန်လည်ပြင်ဆင်ရန် လိုအပ်ကြောင်း ရှင်းပြပါ။', 'Explain which requirement needs revision and how to address it.')); return }
    setBusy(true)
    setError('')
    const { error } = await client.rpc('review_learning_assessment',{ attempt_id:attempt.id,decision,review_feedback:feedback })
    setBusy(false)
    if (error) { setError(error.message); return }
    setSelected('')
    setFeedback('')
    router.refresh()
  }

  return <div className="space-y-6">
    <h1 className="text-3xl font-semibold tracking-normal leading-[1.45]">{t('သင်ယူမှု အကဲဖြတ်စစ်ဆေးခြင်း', 'Learning Assessment Review')}</h1>
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {[
        [t('စစ်ဆေးရန် ကျန်ရှိသည်', 'Pending review'),assessments.filter(item => item.status === 'pending').length],
        [t('အတည်ပြုပြီး တင်ပြချက်များ', 'Approved submissions'),assessments.filter(item => item.status === 'approved').length],
        [t('ပြန်လည်ပြင်ဆင်ရန် လိုအပ်သည်', 'Revision requested'),assessments.filter(item => item.status === 'revision').length],
        [t('စုစုပေါင်း စစ်ဆေးမှုများ', 'Total assessments'),assessments.length],
      ].map(([label,value]) => <Card key={label} className="space-y-2"><p className="text-xl font-semibold">{value}</p><p className="text-sm leading-relaxed text-[#625b6e]">{label}</p></Card>)}
    </div>
    <Card className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-2 text-sm">{t('လုပ်သား သို့မဟုတ် သင်ခန်းစာ ရှာဖွေရန်', 'Search Worker or module')}<Input value={query} onChange={event => setQuery(event.target.value)} /></label>
        <label className="space-y-2 text-sm">{t('အခြေအနေ', 'Status')}<Select value={filter} onChange={event => setFilter(event.target.value)}><option value="all">{t('အခြေအနေအားလုံး', 'All statuses')}</option>{(['pending', 'approved', 'revision'] as const).map(key => <option key={key} value={key}>{statusLabel(key)}</option>)}</Select></label>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[650px] text-left text-sm">
          <thead><tr>{[t('လုပ်သား', 'Worker'),t('သင်ယူမှုလမ်းကြောင်း', 'Learning Path'),t('သင်ခန်းစာ', 'Module'),t('ကျွမ်းကျင်မှု', 'Skill'),t('တင်ပြသည့်ရက်', 'Submitted'),t('အခြေအနေ', 'Status'),t('စစ်ဆေးရန်', 'Action')].map(label => <th key={label} className="border-b border-[#e7e2ee] p-3 font-medium" scope="col">{label}</th>)}</tr></thead>
          <tbody>{visible.map(item => {
            const learner = workers.find(worker => worker.id === item.worker_id)
            const lesson = modules.find(module => module.id === item.module_id)
            return <tr key={item.id} className="border-b border-[#e7e2ee]">
              <td className="p-3">{learner?.name ?? t('လုပ်သား', 'Worker')}</td><td className="p-3 capitalize">{lesson?.skill}</td>
              <td className="p-3">{lesson?.title}</td><td className="p-3 capitalize">{lesson?.skill}</td>
              <td className="p-3">{new Date(item.submitted_at).toLocaleDateString()}</td>
              <td className="p-3"><Badge className={assessmentColors[item.status]}>{statusLabel(item.status)}</Badge></td>
              <td className="p-3"><Button size="sm" variant="outline" aria-expanded={selected === item.id} aria-controls="assessment-review" onClick={() => { setSelected(item.id); setFeedback(''); setError('') }}>{t('စစ်ဆေးရန်', 'Review')}</Button></td>
            </tr>
          })}</tbody>
        </table>
        {!visible.length && <p className="py-4 text-sm text-[#625b6e]">{t('ကိုက်ညီသော စစ်ဆေးမှု မတွေ့ပါ။', 'No matching assessments found.')}</p>}
      </div>
    </Card>
    {attempt && <Card id="assessment-review" className="space-y-5">
      <div className="flex flex-wrap justify-between gap-3"><h2 className="text-xl font-semibold leading-[1.45]">{module?.title}</h2><Button variant="ghost" size="sm" onClick={() => setSelected('')}>{t('ပိတ်ရန်', 'Close')}</Button></div>
      <p className="leading-relaxed">{worker?.name} · {t(`တစ်နေ့ ${worker?.daily_minutes} မိနစ်`, `${worker?.daily_minutes} min/day`)} · {worker?.is_work_ready ? t('အလုပ်အသင့်ဖြစ်ပြီး', 'Work-Ready') : t('အလုပ်အသင့်ဖြစ်ရန် ကျန်ရှိသည်', 'Not yet Work-Ready')}{worker?.skills.length ? ' · ' + worker.skills.join(', ') : ''}</p>
      {photoMessage && <p role="status">{photoMessage}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{photos.map((url,i) => <a key={url} href={url} target="_blank" rel="noreferrer" aria-label={t('ဓာတ်ပုံအပြည့်ကြည့်ရန် ', 'View full photo ') + (i + 1)}><img src={url} alt={t('တင်ပြထားသော ဓာတ်ပုံ ', 'Submitted photo ') + (i + 1)} className="aspect-square w-full rounded-lg object-contain bg-[#faf9fb]" /></a>)}</div>
      <div className="space-y-2"><h3 className="font-medium">{t('လေ့ကျင့်မှု စစ်ဆေးရန်စာရင်း', 'Practice checklist')}</h3><ul className="list-disc pl-5 space-y-1">{attempt.checked.map(i => <li key={i}>{tutorial?.checklist[i] ?? module?.steps[i] ?? t('လေ့ကျင့်ခန်း ', 'Step ') + (i + 1)}</li>)}</ul></div>
      {tutorial?.sample && <div className="space-y-2"><h3 className="font-medium">{t('လက်တွေ့လေ့ကျင့်ခန်း', 'Practice Sample')}</h3><p>{tutorial.sample.description}</p></div>}
      {tutorial && <details><summary>{t('ပစ္စည်းများနှင့် လမ်းညွှန်ချက်များ', 'Materials & instructions')}</summary><p>{tutorial.materials.join(', ')}</p><ol className="list-decimal pl-5 space-y-1">{tutorial.steps.map(([title, instruction]) => <li key={title}><strong>{title}</strong> · {instruction}</li>)}</ol></details>}
      <div className="space-y-2"><h3 className="font-medium">{t('အကဲဖြတ် စံနှုန်းများ', 'Assessment criteria')}</h3><ul className="list-disc pl-5 space-y-1">{(tutorial?.sample?.quality ?? module?.steps ?? []).map(item => <li key={item}>{item}</li>)}</ul></div>
      <div className="space-y-2"><h3 className="font-medium">{t('လုပ်သား၏ မှတ်ချက်', 'Worker notes')}</h3><p className="whitespace-pre-wrap">{attempt.notes || t('မှတ်ချက် မထည့်ထားပါ။', 'No notes provided.')}</p></div>
      {history.length > 0 && <div className="space-y-2"><h3 className="font-medium">{t('ယခင် တင်ပြချက်များ', 'Previous submissions')}</h3><ul>{history.map(item => <li key={item.id} className="py-1"><button className="underline text-[#5b34b4]" onClick={() => setSelected(item.id)}>{new Date(item.submitted_at).toLocaleDateString()} · {statusLabel(item.status)}</button>{item.feedback && <p>{item.feedback}</p>}</li>)}</ul></div>}
      {attempt.status === 'pending' ? <>
        <label className="block space-y-2"><span className="text-sm font-medium">{t('စစ်ဆေးသူ၏ မှတ်ချက် · ပြန်လည်ပြင်ဆင်ခိုင်းပါက မဖြစ်မနေ ထည့်သွင်းရမည်', 'Reviewer feedback · required when requesting revision')}</span><textarea value={feedback} onChange={event => setFeedback(event.target.value)} rows={3} maxLength={2000} className="block w-full rounded-lg border border-[#e7e2ee] p-3" /></label>
        <div className="flex flex-wrap gap-2"><Button disabled={busy || photos.length !== attempt.photographs.length} variant="accent" onClick={() => review('approved')}>{t('အတည်ပြုရန်', 'Approve')}</Button><Button disabled={busy} variant="outline" onClick={() => review('revision')}>{t('ပြန်လည်ပြင်ဆင်ရန် တောင်းဆိုရန်', 'Request revision')}</Button></div>
      </> : <p>{statusLabel(attempt.status)}{attempt.feedback && ' · ' + attempt.feedback}</p>}
      {error && <p role="alert" className="text-red-800">{error}</p>}
    </Card>}
  </div>
}
