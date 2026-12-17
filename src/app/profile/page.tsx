'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { Award, Briefcase, CheckCircle2, Eye, EyeOff, Pencil, Sparkles } from 'lucide-react'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { useHer } from '@/lib/data/her-store'
import { useLanguage } from '@/lib/i18n/language-context'
import { craftCategories, craftLabel } from '@/lib/data/craft-catalog'
import { WorkerAvatar } from '@/components/worker-avatar'
import { WorkerReviews } from '@/components/worker-job-reviews'
import { CertificateList } from '@/components/worker-certificates'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import type { Profile } from '@/types/domain'

const panel = 'rounded-xl border border-[#e7e2ee] bg-white p-5 sm:p-6'

export default function ProfilePage() {
  const { t } = useLanguage()
  const { currentUser, loading } = useHer()
  if (loading) return <p role="status">{t('ကိုယ်ရေးအချက်အလက် ဖွင့်နေပါသည်…', 'Loading profile…')}</p>
  if (currentUser?.role !== 'worker') return <p>{t('သင့်ကိုယ်ရေးအချက်အလက် ကြည့်ရှုရန် လုပ်သားအဖြစ် ဝင်ရောက်ပါ။', 'Sign in as a Worker to view your profile.')}</p>
  return <WorkerProfile key={currentUser.id} worker={currentUser} />
}

function WorkerProfile({ worker }: { worker: Profile }) {
  const { language, t } = useLanguage()
  const { mode, applications, saveOnboarding, refresh, busy, error } = useHer()
  const [peerEnabled, setPeerEnabled] = useState(worker.peer_matching_enabled ?? true)
  const [peerBusy, setPeerBusy] = useState(false)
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
      <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('ကိုယ်ရေးအချက်အလက်', 'Profile')}</h1>
      <Button variant="outline" size="sm" onClick={() => { setEditing(!editing); setSaved(false) }}><Pencil size={15} />{editing ? t('မလုပ်တော့ပါ', 'Cancel') : t('ပရိုဖိုင် ပြင်ဆင်ရန်', 'Edit profile')}</Button>
    </header>
    <section className={panel + ' flex flex-col items-center gap-3 py-7 text-center'}>
      <WorkerAvatar workerId={worker.id} name={worker.name} live={mode === 'supabase-live'} />
      <div className="space-y-1">
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{worker.name}</h2>
        <p className="text-sm text-[#625b6e]">{t('လုပ်သား', 'Worker')}</p>
      </div>
      {mode === 'local-preview' && <span className="rounded-full bg-[#f3f1f6] px-3 py-1 text-xs text-[#625b6e]">{t('အစမ်းကြည့်ရှုမှု · နမူနာဒေတာ', 'Local Preview · Demo data')}</span>}
    </section>
    {saved && <p role="status" className="text-sm text-emerald-800">{t('ကိုယ်ရေးအချက်အလက် ပြင်ဆင်ပြီးပါပြီ။', 'Profile updated.')}</p>}
    {editing && <section className={panel + " mx-auto max-w-xl"}>
      <form onSubmit={save} className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight">{t('ပရိုဖိုင် ပြင်ဆင်ရန်', 'Edit profile')}</h2>
        <label className="block space-y-1 text-sm font-medium">{t('အမည်', 'Name')}<Input required maxLength={100} value={name} onChange={e => setName(e.target.value)} /></label>
        <label className="block space-y-1 text-sm font-medium">{t('အဓိက လက်မှုပညာ', 'Primary craft')}<Select value={goal} onChange={e => setGoal(e.target.value)}>{craftCategories.map(c => <option key={c.key} value={c.key}>{craftLabel(c.key, language)}</option>)}</Select></label>
        <fieldset><legend className="mb-2 text-sm font-medium">{t('စိတ်ဝင်စားသော လက်မှုပညာများ', 'Craft interests')}</legend><div className="grid gap-2 sm:grid-cols-2">{craftCategories.map(c => <label key={c.key} className="flex items-center gap-2 rounded-lg border border-[#e7e2ee] p-3 text-sm"><input type="checkbox" checked={interests.includes(c.key)} onChange={e => setInterests(old => e.target.checked ? [...old,c.key] : old.filter(s => s !== c.key))} />{craftLabel(c.key, language)}</label>)}</div></fieldset>
        <label className="block space-y-1 text-sm font-medium">{t('တစ်နေ့လျှင် အားလပ်ချိန် (မိနစ်)', 'Available minutes per day')}<Input type="number" min={10} max={480} required value={minutes} onChange={e => setMinutes(Number(e.target.value))} /></label>
        <label className="block space-y-1 text-sm font-medium">{t('ယခင်အတွေ့အကြုံ', 'Prior experience')}<Select value={experienced ? 'yes' : 'no'} onChange={e => setExperienced(e.target.value === 'yes')}><option value="no">{t('ယခင်အတွေ့အကြုံ မရှိပါ', 'No prior experience reported')}</option><option value="yes">{t('ယခင်အတွေ့အကြုံ ရှိပါသည်', 'I have prior experience')}</option></Select></label>
        {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
        <Button variant="accent" disabled={busy || !name.trim()}>{busy ? t('သိမ်းဆည်းနေပါသည်…', 'Saving…') : t('ပြောင်းလဲမှုများ သိမ်းဆည်းမည်', 'Save changes')}</Button>
      </form>
    </section>}
    <div className="grid items-start gap-5 md:grid-cols-[1.35fr_1fr]">
      <div className="space-y-5">
        <section className={panel}>
          <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold tracking-tight"><Award size={19} className="text-[#5b34b4]" />{t('အောင်လက်မှတ်များ', 'Certificates')}</h2>
          <p className="mb-4 text-sm leading-relaxed text-[#625b6e]">{t('အတည်ပြုပြီးသော လက်မှုအကဲဖြတ်ချက်များမှ ရရှိထားသည်။', 'Earned through approved craft assessments.')}</p>
          <CertificateList workerId={worker.id} live={mode === 'supabase-live'} demoSkills={worker.skills} />
        </section>
        <section className={panel}>
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold tracking-tight"><Briefcase size={19} className="text-[#5b34b4]" />{t('ပြီးမြောက်ပြီး အလုပ်များ', 'Completed jobs')}</h2>
          {jobs.length ? <ul className="divide-y divide-[#eeeaf2]">{jobs.map(job => <li key={job.id} className="py-3 text-sm font-medium">{job.opportunity?.title || t('ပြီးမြောက်ပြီး အလုပ်', 'Completed assignment')}<p className="mt-1 text-xs font-normal text-[#625b6e]">{t('ငွေပေးချေပြီး', 'Paid')}</p></li>)}</ul> : <p className="text-sm text-[#625b6e]">{t('ပြီးမြောက်ပြီး အလုပ် မရှိသေးပါ။', 'No completed jobs yet.')}</p>}
          <Link href="/assignments" className="mt-4 inline-block text-sm font-medium text-[#5433b9] hover:underline">{t('ကျွန်မ၏ အလုပ်များ ကြည့်ရန် →', 'View My Work →')}</Link>
        </section>
      </div>
      <div className="space-y-5">
        <section className={panel}>
          <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold tracking-tight"><CheckCircle2 size={19} className="text-[#5b34b4]" />{t('လက်မှုကျွမ်းကျင်မှုများ', 'Craft skills')}</h2>
          <p className="mb-4 text-sm text-[#625b6e]">{mode === 'local-preview' ? t('နမူနာ ကျွမ်းကျင်မှုများ', 'Demo skills') : t('စီမံခန့်ခွဲသူ အတည်ပြုပြီး', 'Administrator approved')}</p>
          <div className="flex flex-wrap gap-2">{worker.skills.length ? worker.skills.map(s => <span key={s} className="rounded-full bg-[#f2ecfc] px-3 py-1 text-sm font-medium text-[#4a2898]">{craftLabel(s, language)}</span>) : <p className="text-sm text-[#625b6e]">{t('အတည်ပြုပြီး ကျွမ်းကျင်မှု မရှိသေးပါ။', 'No approved skills yet.')}</p>}</div>
        </section>
        <section className={panel}>
          <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold tracking-tight"><Sparkles size={19} className="text-[#5b34b4]" />{t('သင့်လက်မှုအကြောင်း', 'About your craft')}</h2>
          <p className="mb-4 text-sm text-[#625b6e]">{t('ကိုယ်တိုင်ဖြည့်သွင်းထားသော အချက်အလက်များ', 'Self-reported details')}</p>
          <dl className="space-y-3 text-sm">
            <div><dt className="text-xs text-[#625b6e]">{t('စိတ်ဝင်စားမှုများ', 'Interests')}</dt><dd className="mt-1">{(worker.craft_interests?.length ? worker.craft_interests : [worker.skill_goal]).map((s) => craftLabel(s, language)).join(', ')}</dd></div>
            <div><dt className="text-xs text-[#625b6e]">{t('အတွေ့အကြုံ', 'Experience')}</dt><dd className="mt-1">{worker.experienced ? t('ယခင်အတွေ့အကြုံ ရှိသည်', 'Prior experience') : t('အခြေခံမှ စတင်လေ့လာနေသည်', 'Learning the basics')}</dd></div>
            <div><dt className="text-xs text-[#625b6e]">{t('အားလပ်ချိန်', 'Availability')}</dt><dd className="mt-1">{worker.daily_minutes} {t('မိနစ်/နေ့', 'min/day')}</dd></div>
          </dl>
        </section>
      </div>
    </div>
    <section className={panel}>
      <h2 className="mb-1 text-lg font-semibold tracking-tight">{t('LatTwel အသိုင်းအဝိုင်း · Learning Partner ရှာဖွေမှု', 'LatTwel Circle · Peer Matching')}</h2>
      <p className="mb-4 text-sm text-[#625b6e]">
        {t('အခြားလုပ်သားများက သင့်ကို Learning Partner အဖြစ် ရှာဖွေတွေ့ရှိနိုင်ခြင်း ရှိ/မရှိ ထိန်းချုပ်ပါ။', 'Control whether other Workers can discover you for Learning Partner recommendations.')}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e7e2ee] bg-[#faf9fb] px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-medium text-[#141218]">
          {peerEnabled ? (
            <Eye className="h-4 w-4 text-emerald-700" />
          ) : (
            <EyeOff className="h-4 w-4 text-[#625b6e]" />
          )}
          <span>{peerEnabled ? t('Peer Matching တွင် ရှာဖွေတွေ့ရှိနိုင်သည်', 'Discoverable in Peer Matching') : t('Peer Matching မှ ဝှက်ထားသည်', 'Hidden from Peer Matching')}</span>
        </div>
        <Button
          type="button"
          size="sm"
          variant={peerEnabled ? 'outline' : 'accent'}
          disabled={peerBusy}
          onClick={async () => {
            const next = !peerEnabled
            setPeerBusy(true)
            try {
              if (mode === 'supabase-live') {
                const supabase = createBrowserSupabaseClient()
                if (supabase) {
                  const { error: rpcErr } = await supabase.rpc('set_peer_matching_enabled', {
                    p_enabled: next,
                  })
                  if (!rpcErr) {
                    setPeerEnabled(next)
                    await refresh()
                  }
                }
              } else {
                setPeerEnabled(next)
              }
            } finally {
              setPeerBusy(false)
            }
          }}
        >
          {peerEnabled ? t('Peer Matching ခေတ္တရပ်မည်', 'Pause Peer Matching') : t('Peer Matching ဖွင့်မည်', 'Enable Peer Matching')}
        </Button>
      </div>
    </section>
    <section className={panel}>
      <h2 className="mb-1 text-lg font-semibold tracking-tight">{t('လုပ်ငန်းရှင် သုံးသပ်ချက်များ', 'Vendor reviews')}</h2>
      <p className="mb-4 text-sm text-[#625b6e]">{t('ပြီးမြောက်ပြီး အလုပ်များမှ သုံးသပ်ချက်များ။', 'Feedback from completed jobs.')}</p>
      <WorkerReviews workerId={worker.id} live={mode === 'supabase-live'} />
    </section>
  </div>
}
