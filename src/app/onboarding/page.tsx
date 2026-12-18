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
  return <section className="min-w-0 rounded-2xl border border-nude-hairline bg-creamy-ivory p-5 shadow-ambient sm:p-6">
    <div className="mb-5 flex items-start gap-3 border-b border-nude-hairline pb-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-petal-cream text-golden-ochre">{icon}</span>
      <div><h2 className="font-sans text-lg font-semibold leading-relaxed text-espresso-ink">{title}</h2>
        <p className="mt-0.5 text-sm font-normal leading-6 text-warm-umber">{description}</p></div>
    </div>
    {children}
  </section>
}

export default function OnboardingPage() {
  const { currentUser, busy, switchDemoRole } = useHer()
  const { t } = useLanguage()
  if (!currentUser || currentUser.role !== 'worker') return (
    <div className="mx-auto max-w-xl rounded-2xl border border-nude-hairline bg-creamy-ivory p-6 text-center shadow-ambient">
      <h1 className="font-display text-2xl font-bold tracking-tight text-espresso-ink">{t('လုပ်သားအကောင့် လိုအပ်ပါသည်', 'Worker onboarding')}</h1>
      <p className="my-4 text-sm text-warm-umber">{t('လုပ်သားအကောင့်ဖြင့် ဆက်လုပ်ပါ။', 'Use a Worker account to set up your plan.')}</p>
      <Button variant="accent" disabled={busy} onClick={() => switchDemoRole('worker')}>{t('လုပ်သားအဖြစ် ဝင်ရောက်ရန်', 'Enter as Worker')}</Button>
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

  const choice = 'rounded-full border px-4 py-2.5 text-sm font-medium leading-6 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-honey-butter cursor-pointer'
  const selected = 'border-honey-butter bg-honey-butter text-espresso-on-honey'
  const idle = 'border-nude-hairline bg-creamy-ivory text-warm-umber hover:bg-oatmeal-fill hover:text-golden-ochre'
  const label = 'flex min-w-0 flex-col gap-1.5 text-sm font-medium leading-6 text-espresso-ink'
  const legend = 'mb-2 block text-sm font-semibold leading-6 text-espresso-ink'
  return <div className="mx-auto max-w-5xl space-y-6 pb-4">
    <header className="space-y-2">
      <h1 className="text-balance font-display text-2xl font-bold leading-snug tracking-tight text-espresso-ink sm:text-3xl">{t('သင့်နေ့စဉ်အစီအစဉ် ပြင်ဆင်ပါ', 'Set up your daily plan')}</h1>
      <p className="text-[15px] leading-relaxed text-warm-umber">{t('သင့်အချိန်နှင့် လက်မှုပညာအလိုက် အစီအစဉ်ကို ပြင်ဆင်ပါ။', 'Tell us about your schedule and craft goals to personalize your learning.')}</p>
    </header>
    <form onSubmit={handleSubmit} className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-6">
      <div className="min-w-0 space-y-5">
        <Section icon={<UserRound size={20}/>} title={t('အခြေခံအချက်အလက်', 'Your details')}
          description={t('သင့်အမည်နှင့် တည်နေရာကို ဖော်ပြပါ။', 'Your name and general location help personalize your profile.')}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={label}>{t('အမည်', 'Name')}
              <Input className="min-w-0" required maxLength={40} value={name} onChange={e => setName(e.target.value)} /></label>
            <label className={label}>{t('မြို့နယ် / တည်နေရာ', 'City / Location')}
              <Select className="min-w-0" value={location} onChange={e => setLocation(e.target.value)}>
                {[...new Set(['Yangon', 'Mandalay', 'Bago', 'Naypyitaw', 'Other', location])].map(city => <option key={city} value={city}>{city}</option>)}
              </Select></label>
          </div>
        </Section>
        <Section icon={<BookOpen size={20}/>} title={t('လက်မှုပညာ ရည်မှန်းချက်', 'Craft goals')}
          description={t('လေ့လာလိုသော ပညာနှင့် အတွေ့အကြုံကို ရွေးပါ။', 'Choose a craft and your current experience level.')}>
          <fieldset className="space-y-3">
            <legend className={legend}>{t('လေ့လာလိုသော ကျွမ်းကျင်မှု', 'Target skill')}</legend>
            <div className="flex flex-wrap gap-2">
              {productCategories.filter(c => learningSkills.includes(c.key)).map(c =>
                <button key={c.key} type="button" aria-pressed={skillGoal === c.key} onClick={() => setSkillGoal(c.key)}
                  className={cn(choice, skillGoal === c.key ? selected : idle)}>{t(c.my, c.en)}</button>)}
            </div>
          </fieldset>
          <fieldset className="mt-5 space-y-2">
            <legend className={legend}>{t('လက်ရှိ အတွေ့အကြုံ', 'Experience level')}</legend>
            {([false, true] as const).map(value => <label key={String(value)}
              className={cn('flex cursor-pointer items-center gap-3', choice, experienced === value ? selected : idle)}>
              <input type="radio" name="experience" checked={experienced === value} onChange={() => setExperienced(value)} className="accent-golden-ochre"/>
              {value ? t('အခြေခံအတွေ့အကြုံရှိသည်', 'I have basic craft experience') : t('အခြေခံမှ စတင်မည်', 'Starting from basics')}
            </label>)}
          </fieldset>
          {experienced && <label className={cn(label, 'mt-5')}>
            <span className="flex items-center gap-2"><Upload size={16}/> {t('လေ့ကျင့်နမူနာ ဓာတ်ပုံ (မဖြစ်မနေမလို)', 'Practice sample photo (optional)')}</span>
            <Input className="min-w-0" type="file" accept="image/*" onChange={e => setSampleFile(e.target.files?.[0] ?? null)}/>
          </label>}
        </Section>
        <Section icon={<CalendarClock size={20}/>} title={t('အချိန်ဇယား', 'Your schedule')}
          description={t('နေ့စဉ်အားလပ်ချိန်နှင့် အလုပ်များချိန်ကို သတ်မှတ်ပါ။', 'Choose your daily learning time and add hours to avoid.')}>
          <fieldset>
            <legend className={legend}>{t('တစ်နေ့လျှင် အားလပ်ချိန်', 'Daily available minutes')}</legend>
            <div className="flex flex-wrap gap-2">{[...new Set([15, 20, 30, 45, 60, dailyMinutes])].sort((a,b) => a-b).map(n =>
              <button key={n} type="button" aria-pressed={dailyMinutes === n} onClick={() => setDailyMinutes(n)}
                className={cn(choice, dailyMinutes === n ? selected : idle)}>{n} {t('မိနစ်', 'min')}</button>)}</div>
          </fieldset>
          <div className="mt-5 space-y-3 rounded-xl border border-nude-hairline bg-linen-canvas p-4">
            <p className="text-sm font-medium text-espresso-ink">{t('အလုပ်များချိန် ထည့်ရန်', 'Add busy hours')}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={cn(label, 'text-warm-umber')}>{t('စချိန်', 'Start time')}<Input type="time" className="min-w-0" value={start} onChange={e => setStart(e.target.value)}/></label>
              <label className={cn(label, 'text-warm-umber')}>{t('ဆုံးချိန်', 'End time')}<Input type="time" className="min-w-0" value={end} onChange={e => setEnd(e.target.value)}/></label>
            </div>
            <label className={cn(label, 'text-warm-umber')}>{t('လုပ်ဆောင်ချက် (မဖြစ်မနေမလို)', 'Activity (optional)')}
              <Input className="min-w-0" value={activity} maxLength={80} onChange={e => setActivity(e.target.value)} placeholder={t('ဥပမာ - ကျောင်းပို့ချိန်', 'e.g. school drop-off')}/></label>
            <Button type="button" variant="outline" className="self-start" onClick={addTime}><Plus size={15}/>{t('အချိန်ထည့်ရန်', 'Add time')}</Button>
            {timeError && <p role="alert" className="text-sm font-medium text-brick-error">{timeError}</p>}
          </div>
          <label className={cn(label, 'mt-4')}>{t('ရှောင်ရမည့် အချိန်များ', 'Busy household & caregiving hours')}
            <Input className="min-w-0" required maxLength={200} value={busyHours} onChange={e => setBusyHours(e.target.value)}
              placeholder={t('ဥပမာ - 07:00–09:00 ကျောင်းပို့ချိန်', 'e.g. 07:00–09:00 school drop-off')}/>
            <span className="block text-xs font-normal text-warm-umber">{t('အချိန်များကို ပြင်ဆင်နိုင်ပါသည်။', 'You can edit the time ranges directly.')}</span>
          </label>
        </Section>
        <Section icon={<MapPin size={20}/>} title={t('အလုပ်လုပ်ပုံ', 'Work preferences')}
          description={t('နှစ်သက်သော အလုပ်လုပ်ပုံကို ရွေးပါ။', 'Select how you prefer to work.')}>
          <fieldset className="space-y-2">
            <legend className="sr-only">{t('အလုပ်ပုံစံ', 'Work mode')}</legend>
            {([['remote', t('အိမ်မှလုပ်ခြင်း', 'Remote (work from home)')],
              ['hybrid', t('အိမ်မှလုပ် + ပို့ဆောင်ခြင်း', 'Hybrid (home + delivery)')],
              ['pickup', t('ပစ္စည်းလာယူခြင်း', 'Pickup / Collection')]] as const).map(([value, modeLabel]) =>
              <label key={value} className={cn('flex cursor-pointer items-center gap-3', choice, workMode === value ? selected : idle)}>
                <input type="radio" name="workMode" checked={workMode === value} onChange={() => setWorkMode(value)} className="accent-golden-ochre"/>{modeLabel}
              </label>)}
          </fieldset>
        </Section>
      </div>
      <aside className="space-y-4 lg:sticky lg:top-24">
        <div className="rounded-2xl border border-nude-hairline bg-creamy-ivory p-5 shadow-ambient">
          <h2 className="font-sans text-base font-semibold leading-6 text-espresso-ink">{t('အစီအစဉ် အနှစ်ချုပ်', 'Plan summary')}</h2>
          <dl className="mt-3 space-y-2.5 text-sm leading-6">
            {[[t('ပညာ', 'Craft'), (() => { const craft = productCategories.find(c => c.key === skillGoal); return craft ? t(craft.my, craft.en) : skillGoal })()],
              [t('နေ့စဉ်အချိန်', 'Daily time'), dailyMinutes + ' ' + t('မိနစ်', 'min')],
              [t('တည်နေရာ', 'Location'), location]].map(([itemLabel, value]) =>
              <div key={itemLabel} className="flex justify-between gap-3"><dt className="text-warm-umber">{itemLabel}</dt><dd className="text-right font-medium text-espresso-ink">{value}</dd></div>)}
          </dl>
          <Button type="submit" variant="accent" disabled={busy} className="mt-5 w-full whitespace-normal px-4 text-center">
            <span className="min-w-0 break-words">
              {busy ? t('ဖန်တီးနေပါသည်…', 'Generating…') : t('သိမ်းပြီး အစီအစဉ်ဖန်တီးမည်', 'Save & Generate Plan')}
            </span>
            <ArrowRight size={16} className="shrink-0" aria-hidden="true" />
          </Button>
        </div>
        <p className="flex gap-2 px-1 text-xs leading-relaxed text-warm-umber"><Clock3 size={16} className="shrink-0"/>{t('နောက်မှ အချက်အလက်များကို ပြန်ပြင်နိုင်ပါသည်။', 'You can update your preferences later.')}</p>
      </aside>
    </form>
  </div>
}
