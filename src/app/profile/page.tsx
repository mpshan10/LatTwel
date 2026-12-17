'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { Award, Briefcase, CheckCircle2, Pencil, Sparkles } from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { craftCategories, craftLabel } from '@/lib/data/craft-catalog'
import { WorkerAvatar } from '@/components/worker-avatar'
import { WorkerReviews } from '@/components/worker-job-reviews'
import { CertificateList } from '@/components/worker-certificates'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import type { Profile } from '@/types/domain'

const panel = 'rounded-xl border border-[#e7e2ee] bg-white p-5 sm:p-6'

export default function ProfilePage() {
  const { currentUser, loading } = useHer()
  if (loading) return <p role="status">Loading profile…</p>
  if (currentUser?.role !== 'worker') return <p>Sign in as a Worker to view your profile.</p>
  return <WorkerProfile key={currentUser.id} worker={currentUser} />
}

function WorkerProfile({ worker }: { worker: Profile }) {
  const { mode, applications, saveOnboarding, busy, error } = useHer()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(worker.name)
  const [goal, setGoal] = useState(worker.skill_goal)
  const [minutes, setMinutes] = useState(worker.daily_minutes)
  const [experienced, setExperienced] = useState(worker.experienced)
  const [interests, setInterests] = useState(worker.craft_interests?.length ? worker.craft_interests : [worker.skill_goal])
  const [saved, setSaved] = useState(false)
  const jobs = applications.filter(app => app.worker_id === worker.id && app.status === 'paid')
  async function save(event: FormEvent) {
    event.preventDefault()
    const result = await saveOnboarding({ name: name.trim(), skillGoal: goal, dailyMinutes: minutes, experienced, craftInterests: interests, busyHours: worker.busy_hours })
    if (result) { setEditing(false); setSaved(true) }
  }
  return <div className="mx-auto max-w-4xl space-y-5 font-sans text-[#201b28] antialiased">
    <header className="flex items-center justify-between">
      <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Profile</h1>
      <Button variant="outline" size="sm" onClick={() => { setEditing(!editing); setSaved(false) }}><Pencil size={15} />{editing ? 'Cancel' : 'Edit profile'}</Button>
    </header>
    <section className={panel + ' flex flex-col items-center gap-3 py-7 text-center'}>
      <WorkerAvatar workerId={worker.id} name={worker.name} live={mode === 'supabase-live'} />
      <div className="space-y-1">
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{worker.name}</h2>
        <p className="text-sm text-[#625b6e]">Worker</p>
      </div>
      {mode === 'local-preview' && <span className="rounded-full bg-[#f3f1f6] px-3 py-1 text-xs text-[#625b6e]">Local Preview · Demo data</span>}
    </section>
    {saved && <p role="status" className="text-sm text-emerald-800">Profile updated.</p>}
    {editing && <section className={panel + " mx-auto max-w-xl"}>
      <form onSubmit={save} className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight">Edit profile</h2>
        <label className="block space-y-1 text-sm font-medium">Name<Input required maxLength={100} value={name} onChange={e => setName(e.target.value)} /></label>
        <label className="block space-y-1 text-sm font-medium">Primary craft<Select value={goal} onChange={e => setGoal(e.target.value)}>{craftCategories.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}</Select></label>
        <fieldset><legend className="mb-2 text-sm font-medium">Craft interests</legend><div className="grid gap-2 sm:grid-cols-2">{craftCategories.map(c => <label key={c.key} className="flex items-center gap-2 rounded-lg border border-[#e7e2ee] p-3 text-sm"><input type="checkbox" checked={interests.includes(c.key)} onChange={e => setInterests(old => e.target.checked ? [...old,c.key] : old.filter(s => s !== c.key))} />{c.label}</label>)}</div></fieldset>
        <label className="block space-y-1 text-sm font-medium">Available minutes per day<Input type="number" min={10} max={480} required value={minutes} onChange={e => setMinutes(Number(e.target.value))} /></label>
        <label className="block space-y-1 text-sm font-medium">Prior experience<Select value={experienced ? 'yes' : 'no'} onChange={e => setExperienced(e.target.value === 'yes')}><option value="no">No prior experience reported</option><option value="yes">I have prior experience</option></Select></label>
        {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
        <Button variant="accent" disabled={busy || !name.trim()}>{busy ? 'Saving…' : 'Save changes'}</Button>
      </form>
    </section>}
    <div className="grid items-start gap-5 md:grid-cols-[1.35fr_1fr]">
      <div className="space-y-5">
        <section className={panel}>
          <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold tracking-tight"><Award size={19} className="text-[#5b34b4]" />Certificates</h2>
          <p className="mb-4 text-sm leading-relaxed text-[#625b6e]">Earned through approved craft assessments.</p>
          <CertificateList workerId={worker.id} live={mode === 'supabase-live'} demoSkills={worker.skills} />
        </section>
        <section className={panel}>
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold tracking-tight"><Briefcase size={19} className="text-[#5b34b4]" />Completed jobs</h2>
          {jobs.length ? <ul className="divide-y divide-[#eeeaf2]">{jobs.map(job => <li key={job.id} className="py-3 text-sm font-medium">{job.opportunity?.title || 'Completed assignment'}<p className="mt-1 text-xs font-normal text-[#625b6e]">Paid</p></li>)}</ul> : <p className="text-sm text-[#625b6e]">No completed jobs yet.</p>}
          <Link href="/assignments" className="mt-4 inline-block text-sm font-medium text-[#5433b9] hover:underline">View My Work →</Link>
        </section>
      </div>
      <div className="space-y-5">
        <section className={panel}>
          <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold tracking-tight"><CheckCircle2 size={19} className="text-[#5b34b4]" />Craft skills</h2>
          <p className="mb-4 text-sm text-[#625b6e]">{mode === 'local-preview' ? 'Demo skills' : 'Administrator approved'}</p>
          <div className="flex flex-wrap gap-2">{worker.skills.length ? worker.skills.map(s => <span key={s} className="rounded-full bg-[#f2ecfc] px-3 py-1 text-sm font-medium text-[#4a2898]">{craftLabel(s)}</span>) : <p className="text-sm text-[#625b6e]">No approved skills yet.</p>}</div>
        </section>
        <section className={panel}>
          <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold tracking-tight"><Sparkles size={19} className="text-[#5b34b4]" />About your craft</h2>
          <p className="mb-4 text-sm text-[#625b6e]">Self-reported details</p>
          <dl className="space-y-3 text-sm">
            <div><dt className="text-xs text-[#625b6e]">Interests</dt><dd className="mt-1">{(worker.craft_interests?.length ? worker.craft_interests : [worker.skill_goal]).map(craftLabel).join(', ')}</dd></div>
            <div><dt className="text-xs text-[#625b6e]">Experience</dt><dd className="mt-1">{worker.experienced ? 'Prior experience' : 'Learning the basics'}</dd></div>
            <div><dt className="text-xs text-[#625b6e]">Availability</dt><dd className="mt-1">{worker.daily_minutes} min/day</dd></div>
          </dl>
        </section>
      </div>
    </div>
    <section className={panel}>
      <h2 className="mb-1 text-lg font-semibold tracking-tight">Vendor reviews</h2>
      <p className="mb-4 text-sm text-[#625b6e]">Feedback from completed jobs.</p>
      <WorkerReviews workerId={worker.id} live={mode === 'supabase-live'} />
    </section>
  </div>
}
