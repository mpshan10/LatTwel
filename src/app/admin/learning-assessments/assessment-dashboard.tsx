'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input, Select } from '@/components/ui/input'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import type { LearningModule, Profile } from '@/types/domain'
import { assessmentColors, assessmentLabels, type Assessment } from '@/app/learn/assessment-data'
import { moduleTutorial } from '@/app/learn/module-content'

type Worker = Pick<Profile,'id' | 'name' | 'skills' | 'daily_minutes' | 'is_work_ready'>
const statusText = { ...assessmentLabels, approved:'Approved' }

export default function AssessmentDashboard({ assessments, modules, workers }: {
  assessments: Assessment[]; modules: LearningModule[]; workers: Worker[]
}) {
  const router = useRouter()
  const client = useMemo(createBrowserSupabaseClient,[])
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
    setPhotoMessage('Loading private photographs…')
    void client.storage.from('learning-evidence').createSignedUrls(attempt.photographs, 300)
      .then(({ data,error }) => {
        if (!active) return
        const urls = (data ?? []).flatMap(item => item.signedUrl ? [item.signedUrl] : [])
        setPhotos(urls)
        setPhotoMessage(error || urls.length !== attempt.photographs.length ? 'Some photos could not be loaded. Reopen this review to retry.' : '')
      })
    return () => { active = false }
  },[attempt,client])

  async function review(decision: 'approved' | 'revision') {
    if (!attempt || !client) return
    if (decision === 'revision' && !feedback.trim()) { setError('Explain which requirement needs revision and how to address it.'); return }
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
    <h1 className="text-3xl font-semibold tracking-tight">Learning Assessments</h1>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {[
        ['Pending Reviews',assessments.filter(item => item.status === 'pending').length],
        ['Approved Submissions',assessments.filter(item => item.status === 'approved').length],
        ['Revision Required',assessments.filter(item => item.status === 'revision').length],
        ['Total Assessments',assessments.length],
      ].map(([label,value]) => <Card key={label} className="space-y-1"><p className="text-xl font-semibold">{value}</p><p className="text-sm text-[#625b6e]">{label}</p></Card>)}
    </div>
    <Card className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">Search learners or modules<Input value={query} onChange={event => setQuery(event.target.value)} /></label>
        <label className="space-y-1 text-sm">Status<Select value={filter} onChange={event => setFilter(event.target.value)}><option value="all">All statuses</option>{Object.entries(statusText).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</Select></label>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[650px] text-left text-sm">
          <thead><tr>{['Learner','Course','Module','Skill','Submitted','Status','Review'].map(label => <th key={label} className="border-b border-[#e7e2ee] p-2 font-medium" scope="col">{label}</th>)}</tr></thead>
          <tbody>{visible.map(item => {
            const learner = workers.find(worker => worker.id === item.worker_id)
            const lesson = modules.find(module => module.id === item.module_id)
            return <tr key={item.id} className="border-b border-[#e7e2ee]">
              <td className="p-2">{learner?.name ?? 'Worker'}</td><td className="p-2 capitalize">{lesson?.skill} Learning Path</td>
              <td className="p-2">{lesson?.title}</td><td className="p-2 capitalize">{lesson?.skill}</td>
              <td className="p-2">{new Date(item.submitted_at).toLocaleDateString()}</td>
              <td className="p-2"><Badge className={assessmentColors[item.status]}>{statusText[item.status]}</Badge></td>
              <td className="p-2"><Button size="sm" variant="outline" aria-expanded={selected === item.id} aria-controls="assessment-review" onClick={() => { setSelected(item.id); setFeedback(''); setError('') }}>Review</Button></td>
            </tr>
          })}</tbody>
        </table>
        {!visible.length && <p className="py-4 text-sm text-[#625b6e]">No assessments match these filters.</p>}
      </div>
    </Card>
    {attempt && <Card id="assessment-review" className="space-y-4">
      <div className="flex flex-wrap justify-between gap-3"><h2 className="text-xl font-semibold">{module?.title}</h2><Button variant="ghost" size="sm" onClick={() => setSelected('')}>Close review</Button></div>
      <p>{worker?.name} · {worker?.daily_minutes} min/day · {worker?.is_work_ready ? 'Work-Ready' : 'Work-Ready pending'}{worker?.skills.length ? ' · ' + worker.skills.join(', ') : ''}</p>
      {photoMessage && <p role="status">{photoMessage}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{photos.map((url,i) => <a key={url} href={url} target="_blank" rel="noreferrer" aria-label={'Open full-size photograph ' + (i + 1)}><img src={url} alt={'Submitted photograph ' + (i + 1)} className="aspect-square w-full rounded-lg object-contain bg-[#faf9fb]" /></a>)}</div>
      <div><h3 className="font-medium">Practice Checklist</h3><ul className="list-disc pl-5">{attempt.checked.map(i => <li key={i}>{tutorial?.checklist[i] ?? module?.steps[i] ?? 'Practice activity ' + (i + 1)}</li>)}</ul></div>
      {tutorial?.sample && <div><h3 className="font-medium">Practical activity</h3><p>{tutorial.sample.description}</p></div>}
      {tutorial && <details><summary>Materials and instructions</summary><p>{tutorial.materials.join(', ')}</p><ol className="list-decimal pl-5">{tutorial.steps.map(([title, instruction]) => <li key={title}><strong>{title}</strong> · {instruction}</li>)}</ol></details>}
      <div><h3 className="font-medium">Assessment criteria</h3><ul className="list-disc pl-5">{(tutorial?.sample?.quality ?? module?.steps ?? []).map(item => <li key={item}>{item}</li>)}</ul></div>
      <div><h3 className="font-medium">Worker notes</h3><p className="whitespace-pre-wrap">{attempt.notes || 'No notes submitted.'}</p></div>
      {history.length > 0 && <div><h3 className="font-medium">Previous submissions</h3><ul>{history.map(item => <li key={item.id} className="py-1"><button className="underline text-[#5b34b4]" onClick={() => setSelected(item.id)}>{new Date(item.submitted_at).toLocaleDateString()} · {statusText[item.status]}</button>{item.feedback && <p>{item.feedback}</p>}</li>)}</ul></div>}
      {attempt.status === 'pending' ? <>
        <label className="block space-y-2"><span className="text-sm font-medium">Reviewer feedback · required for revisions</span><textarea value={feedback} onChange={event => setFeedback(event.target.value)} rows={3} maxLength={2000} className="block w-full rounded-lg border border-[#e7e2ee] p-3" /></label>
        <div className="flex flex-wrap gap-2"><Button disabled={busy || photos.length !== attempt.photographs.length} variant="accent" onClick={() => review('approved')}>Approve Submission</Button><Button disabled={busy} variant="outline" onClick={() => review('revision')}>Request Revision</Button></div>
      </> : <p>{statusText[attempt.status]}{attempt.feedback && ' · ' + attempt.feedback}</p>}
      {error && <p role="alert" className="text-red-800">{error}</p>}
    </Card>}
  </div>
}
