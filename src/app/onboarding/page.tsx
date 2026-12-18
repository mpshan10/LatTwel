'use client'

import { useState, type FormEvent, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Clock3, MapPin, BookOpen, Upload, CalendarClock, Plus, UserRound } from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { useLanguage } from '@/lib/i18n/language-context'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import { productCategories } from '@/lib/domain/products'
import { cn } from '@/lib/utils'
import type { WorkMode } from '@/types/domain'

const learningSkills = ['crochet', 'tatting', 'needle felting', 'pipe cleaner crafts', 'embroidery', 'flower boutique']

function Section({ icon, title, description, children }: {
  icon: ReactNode; title: string; description: string; children: ReactNode
}) {
  return <section className="min-w-0 rounded-xl border border-[#e8ddd0] bg-white p-4 sm:p-5 lg:p-6">
    <div className="mb-5 flex items-start gap-3 border-b border-[#eee5da] pb-4">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#f9eed7] text-[#8c5e2a]">{icon}</span>
      <div><h2 className="text-base font-semibold leading-relaxed text-[#241a15] sm:text-lg">{title}</h2>
        <p className="mt-0.5 text-sm font-normal leading-6 text-[#765f4e]">{description}</p></div>
    </div>
    {children}
  </section>
}

export default function OnboardingPage() {
  const { currentUser, busy, switchDemoRole } = useHer()
  const { t } = useLanguage()
  if (!currentUser || currentUser.role !== 'worker') return (
    <div className="mx-auto max-w-xl rounded-2xl border border-[#e8ddd0] bg-white p-6 text-center">
      <h1 className="text-xl font-semibold">{t('လုပ်သားအကောင့် လိုအပ်ပါသည်', 'Worker onboarding')}</h1>
      <p className="my-4 text-sm text-[#765f4e]">{t('လုပ်သားအကောင့်ဖြင့် ဆက်လုပ်ပါ။', 'Use a Worker account to set up your plan.')}</p>
      <Button variant="accent" className="bg-honey-butter text-espresso-on-honey hover:bg-honey-butter-hover focus-visible:outline-[#8c5e2a]" disabled={busy} onClick={() => switchDemoRole('worker')}>{t('လုပ်သားအဖြစ် ဝင်ရောက်ရန်', 'Enter as Worker')}</Button>
    </div>
  )
  return <OnboardingForm key={currentUser.id} />
}

function OnboardingForm() {
  const router = useRouter()
  const { t } = useLanguage()
  const { currentUser, busy, saveOnboarding } = useHer()
  const [name, setName] = useState(currentUser?.name ?? '')
  const [busyHours, setBusyHours] = useState(currentUser?.busy_hours ?? '')
  const [dailyMinutes, setDailyMinutes] = useState(currentUser?.daily_minutes || 30)
  const [skillGoal, setSkillGoal] = useState(currentUser?.skill_goal || 'crochet')
  const [location, setLocation] = useState(currentUser?.location || 'Yangon')
  const [workMode, setWorkMode] = useState<WorkMode>(currentUser?.work_mode || 'remote')
  const [experienced, setExperienced] = useState(Boolean(currentUser?.experienced))
  const [sampleFile, setSampleFile] = useState<File | null>(null)
  const [start, setStart] = useState('07:00')
  const [end, setEnd] = useState('09:00')
  const [activity, setActivity] = useState('')
  const [timeError, setTimeError] = useState('')

  const addTime = () => {
    if (!start || !end || start === end) {
      setTimeError(t('အချိန်နှစ်ခုကို ရွေးပါ။', 'Choose different start and end times.'))
      return
    }
    const entry = start + '–' + end + (activity.trim() ? ' ' + activity.trim() : '')
    const next = busyHours.trim() ? busyHours.trim() + '; ' + entry : entry
    if (next.length > 200) {
      setTimeError(t('စာသားကို အတိုချုံ့ပါ။', 'Keep busy hours within 200 characters.'))
      return
    }
    setBusyHours(next); setActivity(''); setTimeError('')
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const plan = await saveOnboarding({ name, busyHours, dailyMinutes, skillGoal, experienced,
      location, workMode, practiceSampleFile: sampleFile })
    if (plan) router.push('/learn')
  }

  const choice = 'rounded-lg border px-3 py-2 text-sm font-medium leading-6 transition-colors focus-visible:outline-2 focus-visible:outline-[#8c5e2a]'
  const field = 'min-w-0 rounded-lg border-[#e8ddd0] bg-white px-3 py-2.5 text-sm font-normal leading-6 focus:border-[#c58e52] focus:ring-[#f2e0c6]'
  const selected = 'border-[#c58e52] bg-[#f9eed7] text-[#6f4822]'
  const idle = 'border-[#e8ddd0] bg-white text-[#5c4738] hover:border-[#d2ad80]'
  return <div className="mx-auto max-w-5xl space-y-5 pb-4 sm:space-y-6">
    <header className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#8c5e2a]">{t('လုပ်သား စတင်သတ်မှတ်ခြင်း', 'Worker onboarding')}</p>
      <h1 className="text-2xl font-semibold leading-relaxed text-[#241a15] sm:text-3xl">{t('သင့်နေ့စဉ်အစီအစဉ် ပြင်ဆင်ပါ', 'Set up your daily plan')}</h1>
      <p className="text-sm leading-relaxed text-[#765f4e]">{t('သင့်အချိန်နှင့် လက်မှုပညာအလိုက် အစီအစဉ်ကို ပြင်ဆင်ပါ။', 'Tell us about your schedule and craft goals to personalize your learning.')}</p>
    </header>
    <form onSubmit={handleSubmit} className="grid min-w-0 items-start gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_240px] lg:gap-6">
      <div className="min-w-0 space-y-4">
        <Section icon={<UserRound size={20}/>} title={t('အခြေခံအချက်အလက်', 'Your details')}
          description={t('သင့်အမည်နှင့် တည်နေရာကို ဖော်ပြပါ။', 'Your name and general location help personalize your profile.')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium leading-6">{t('အမည်', 'Name')}
              <Input className={field} required maxLength={40} value={name} onChange={e => setName(e.target.value)} /></label>
            <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium leading-6">{t('မြို့နယ် / တည်နေရာ', 'City / Location')}
              <Select className={field} value={location} onChange={e => setLocation(e.target.value)}>
                {[...new Set(['Yangon', 'Mandalay', 'Bago', 'Naypyitaw', 'Other', location])].map(city => <option key={city} value={city}>{city}</option>)}
              </Select></label>
          </div>
        </Section>
        <Section icon={<BookOpen size={20}/>} title={t('လက်မှုပညာ ရည်မှန်းချက်', 'Craft goals')}
          description={t('လေ့လာလိုသော ပညာနှင့် အတွေ့အကြုံကို ရွေးပါ။', 'Choose a craft and your current experience level.')}>
          <fieldset className="space-y-3">
            <legend className="mb-2 text-sm font-semibold leading-6 text-[#5c4738]">{t('လေ့လာလိုသော ကျွမ်းကျင်မှု', 'Target skill')}</legend>
            <div className="flex flex-wrap gap-2">
              {productCategories.filter(c => learningSkills.includes(c.key)).map(c =>
                <button key={c.key} type="button" aria-pressed={skillGoal === c.key} onClick={() => setSkillGoal(c.key)}
                  className={cn(choice, skillGoal === c.key ? selected : idle)}>{t(c.my, c.en)}</button>)}
            </div>
          </fieldset>
          <fieldset className="mt-5 space-y-2">
            <legend className="mb-2 text-sm font-semibold leading-6 text-[#5c4738]">{t('လက်ရှိ အတွေ့အကြုံ', 'Experience level')}</legend>
            {([false, true] as const).map(value => <label key={String(value)}
              className={cn('flex cursor-pointer items-center gap-3', choice, experienced === value ? selected : idle)}>
              <input type="radio" name="experience" checked={experienced === value} onChange={() => setExperienced(value)} className="accent-[#8c5e2a]"/>
              {value ? t('အခြေခံအတွေ့အကြုံရှိသည်', 'I have basic craft experience') : t('အခြေခံမှ စတင်မည်', 'Starting from basics')}
            </label>)}
          </fieldset>
          {experienced && <label className="mt-5 block space-y-2 text-sm font-medium">
            <span className="flex items-center gap-2"><Upload size={16}/> {t('လေ့ကျင့်နမူနာ ဓာတ်ပုံ (မဖြစ်မနေမလို)', 'Practice sample photo (optional)')}</span>
            <Input className={field} type="file" accept="image/*" onChange={e => setSampleFile(e.target.files?.[0] ?? null)}/>
          </label>}
        </Section>
        <Section icon={<CalendarClock size={20}/>} title={t('အချိန်ဇယား', 'Your schedule')}
          description={t('နေ့စဉ်အားလပ်ချိန်နှင့် အလုပ်များချိန်ကို သတ်မှတ်ပါ။', 'Choose your daily learning time and add hours to avoid.')}>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold leading-6 text-[#5c4738]">{t('တစ်နေ့လျှင် အားလပ်ချိန်', 'Daily available minutes')}</legend>
            <div className="flex flex-wrap gap-2">{[...new Set([15, 20, 30, 45, 60, dailyMinutes])].sort((a,b) => a-b).map(n =>
              <button key={n} type="button" aria-pressed={dailyMinutes === n} onClick={() => setDailyMinutes(n)}
                className={cn(choice, dailyMinutes === n ? selected : idle)}>{n} {t('မိနစ်', 'min')}</button>)}</div>
          </fieldset>
          <div className="mt-5 space-y-3 rounded-lg border border-[#e8ddd0] bg-[#fcf8f2] p-3 sm:p-4">
            <p className="text-sm font-medium">{t('အလုပ်များချိန် ထည့်ရန်', 'Add busy hours')}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium leading-6 text-[#765f4e]">{t('စချိန်', 'Start time')}<Input type="time" className={field} value={start} onChange={e => setStart(e.target.value)}/></label>
              <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium leading-6 text-[#765f4e]">{t('ဆုံးချိန်', 'End time')}<Input type="time" className={field} value={end} onChange={e => setEnd(e.target.value)}/></label>
            </div>
            <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium leading-6 text-[#765f4e]">{t('လုပ်ဆောင်ချက် (မဖြစ်မနေမလို)', 'Activity (optional)')}
              <Input className={field} value={activity} maxLength={80} onChange={e => setActivity(e.target.value)} placeholder={t('ဥပမာ - ကျောင်းပို့ချိန်', 'e.g. school drop-off')}/></label>
            <Button type="button" variant="outline" className="border-[#e8ddd0] bg-white text-[#8c5e2a] hover:bg-[#f9eed7] focus-visible:outline-[#8c5e2a]" onClick={addTime}><Plus size={15}/>{t('အချိန်ထည့်ရန်', 'Add time')}</Button>
            {timeError && <p role="alert" className="text-sm text-red-700">{timeError}</p>}
          </div>
          <label className="mt-4 flex min-w-0 flex-col gap-1.5 text-sm font-medium leading-6">{t('ရှောင်ရမည့် အချိန်များ', 'Busy household & caregiving hours')}
            <Input className={field} required maxLength={200} value={busyHours} onChange={e => setBusyHours(e.target.value)}
              placeholder={t('ဥပမာ - 07:00–09:00 ကျောင်းပို့ချိန်', 'e.g. 07:00–09:00 school drop-off')}/>
            <span className="block text-xs font-normal text-[#765f4e]">{t('အချိန်များကို ပြင်ဆင်နိုင်ပါသည်။', 'You can edit the time ranges directly.')}</span>
          </label>
        </Section>
        <Section icon={<MapPin size={20}/>} title={t('အလုပ်လုပ်ပုံ', 'Work preferences')}
          description={t('နှစ်သက်သော အလုပ်လုပ်ပုံကို ရွေးပါ။', 'Select how you prefer to work.')}>
          <fieldset className="space-y-2">
            <legend className="sr-only">{t('အလုပ်ပုံစံ', 'Work mode')}</legend>
            {([['remote', t('အိမ်မှလုပ်ခြင်း', 'Remote (work from home)')],
              ['hybrid', t('အိမ်မှလုပ် + ပို့ဆောင်ခြင်း', 'Hybrid (home + delivery)')],
              ['pickup', t('ပစ္စည်းလာယူခြင်း', 'Pickup / Collection')]] as const).map(([value, label]) =>
              <label key={value} className={cn('flex cursor-pointer items-center gap-3', choice, workMode === value ? selected : idle)}>
                <input type="radio" name="workMode" checked={workMode === value} onChange={() => setWorkMode(value)} className="accent-[#8c5e2a]"/>{label}
              </label>)}
          </fieldset>
        </Section>
      </div>
      <aside className="space-y-4 lg:sticky lg:top-24">
        <div className="rounded-xl border border-[#e8ddd0] bg-white p-4 sm:p-5">
          <h2 className="text-base font-semibold leading-6 text-[#241a15]">{t('အစီအစဉ် အနှစ်ချုပ်', 'Plan summary')}</h2>
          <dl className="mt-3 space-y-2.5 text-sm leading-6">
            {[[t('ပညာ', 'Craft'), (() => { const craft = productCategories.find(c => c.key === skillGoal); return craft ? t(craft.my, craft.en) : skillGoal })()],
              [t('နေ့စဉ်အချိန်', 'Daily time'), dailyMinutes + ' ' + t('မိနစ်', 'min')],
              [t('တည်နေရာ', 'Location'), location]].map(([label, value]) =>
              <div key={label} className="flex justify-between gap-3"><dt className="text-[#765f4e]">{label}</dt><dd className="text-right font-medium">{value}</dd></div>)}
          </dl>
          <Button type="submit" variant="accent" size="sm" disabled={busy} className="mt-4 w-fit max-w-full rounded-xl whitespace-normal px-3 text-center focus-visible:outline-[#8c5e2a]">
            <span className="min-w-0 break-words">
              {busy ? t('ဖန်တီးနေပါသည်…', 'Generating…') : t('သိမ်းပြီး အစီအစဉ်ဖန်တီးမည်', 'Save & Generate Plan')}
            </span>
            <ArrowRight size={14} className="shrink-0" aria-hidden="true" />
          </Button>
        </div>
        <p className="flex gap-2 px-1 text-xs leading-relaxed text-[#765f4e]"><Clock3 size={16} className="shrink-0"/>{t('နောက်မှ အချက်အလက်များကို ပြန်ပြင်နိုင်ပါသည်။', 'You can update your preferences later.')}</p>
      </aside>
    </form>
  </div>
}
