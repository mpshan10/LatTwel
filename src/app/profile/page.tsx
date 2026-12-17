'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { craftCategories } from '@/lib/data/craft-catalog'
import { useHer } from '@/lib/data/her-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input, Select } from '@/components/ui/input'
import type { Profile } from '@/types/domain'

export default function WorkerProfilePage() {
  const { currentUser, loading } = useHer()
  if (loading) return <p role="status">Loading profile…</p>
  if (currentUser?.role !== 'worker') return <Card className="max-w-xl space-y-3"><h1 className="text-2xl font-semibold">Worker profile</h1><p>Sign in as a Worker to view your profile.</p><Link href="/onboarding" className="text-[#5433b9] underline">Go to onboarding</Link></Card>
  return <ProfileForm key={currentUser.id} worker={currentUser} />
}

function ProfileForm({ worker }: { worker: Profile }) {
  const { saveOnboarding, busy, error, mode } = useHer()
  const [name,setName] = useState(worker.name)
  const [skillGoal,setSkillGoal] = useState(worker.skill_goal)
  const [craftInterests,setCraftInterests] = useState(worker.craft_interests?.length ? worker.craft_interests : [worker.skill_goal])
  const [dailyMinutes,setDailyMinutes] = useState(worker.daily_minutes)
  const [experienced,setExperienced] = useState(worker.experienced)
  const [saved,setSaved] = useState(false)
  async function submit(event: FormEvent) {
    event.preventDefault()
    setSaved(false)
    const result = await saveOnboarding({ name:name.trim(), skillGoal, craftInterests, dailyMinutes, experienced, busyHours:worker.busy_hours })
    if (result) setSaved(true)
  }
  return <div className="mx-auto max-w-2xl space-y-5">
    <header className="space-y-2"><h1 className="text-3xl font-semibold">Your Worker profile</h1><p className="text-[#625b6e]">Vendors see these details after you apply to their Opportunity.</p>{mode === 'local-preview' && <Badge variant="neutral">Demo profile · Local Preview</Badge>}</header>
    <Card className="space-y-4">
      <div><h2 className="text-lg font-semibold">Approved craft skills</h2><p className="text-sm text-[#625b6e]">Added after administrator approval of all modules in a craft path.</p><div className="mt-2 flex flex-wrap gap-2">{worker.skills.length ? worker.skills.map(skill => <Badge key={skill} variant={mode === 'supabase-live' ? 'success' : 'neutral'}>{skill}</Badge>) : <span className="text-sm text-[#625b6e]">No approved skills yet</span>}</div></div>
    </Card>
    <Card><form onSubmit={submit} className="space-y-4">
      <h2 className="text-lg font-semibold">Details you provide</h2><p className="text-sm text-[#625b6e]">Your experience and availability are self-reported.</p>
      <label className="block space-y-1 text-sm font-medium">Name<Input value={name} maxLength={100} required onChange={event => setName(event.target.value)} /></label>
      <label className="block space-y-1 text-sm font-medium">Craft interest<Select value={skillGoal} onChange={event => setSkillGoal(event.target.value)}>{craftCategories.map(category => <option key={category.key} value={category.key}>{category.label}</option>)}</Select></label>
      <fieldset className="space-y-2"><legend className="text-sm font-medium">Craft interests</legend><div className="grid gap-2 sm:grid-cols-2">{craftCategories.map(category => <label key={category.key} className="flex min-h-11 items-center gap-2 rounded-lg border border-[#e7e2ee] p-2 text-sm"><input type="checkbox" checked={craftInterests.includes(category.key)} onChange={event => setCraftInterests(previous => event.target.checked ? [...previous,category.key] : previous.filter(item => item !== category.key))} />{category.label}</label>)}</div></fieldset>
      <label className="block space-y-1 text-sm font-medium">Available minutes per day<Input type="number" min={10} max={480} required value={dailyMinutes} onChange={event => setDailyMinutes(Number(event.target.value))} /></label>
      <label className="block space-y-1 text-sm font-medium">Prior craft experience<Select value={experienced ? 'yes':'no'} onChange={event => setExperienced(event.target.value === 'yes')}><option value="no">No prior experience reported</option><option value="yes">I have prior experience</option></Select></label>
      <p className="text-xs text-[#625b6e]">Your private schedule and practice photos are not shown to Vendors.</p>
      <Button variant="accent" disabled={busy || !name.trim() || dailyMinutes < 10 || dailyMinutes > 480}>{busy ? 'Saving…' : 'Save profile'}</Button>
      {saved && <p role="status" className="text-emerald-800">Profile saved.</p>}{error && <p role="alert" className="text-red-800">{error}</p>}
    </form></Card>
  </div>
}
