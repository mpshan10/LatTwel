'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowRight, BookOpen, Clock, RefreshCw, Search } from 'lucide-react'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { craftCategories, craftImage, craftLabel } from '@/lib/data/craft-catalog'
import { useHer } from '@/lib/data/her-store'
import { useLanguage } from '@/lib/i18n/language-context'
import { useAssistant } from '@/components/assistant/assistant-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Input, Select } from '@/components/ui/input'
import type { Assessment } from './assessment-data'
import {
  defaultFilters,
  filterModules,
  getDifficultyLabel,
  getLearningStatusLabel,
  learningStatus,
  learningStatuses,
  statusColors,
} from './catalog-filters'
import { moduleHref, moduleTutorial } from './module-content'
import { ModuleThumbnail } from './module-thumbnail'
import styles from './learn.module.css'

type Activity = Assessment['status'] | 'practice'

export default function LearnPage() {
  const { language, t } = useLanguage()
  const { currentUser, householdItems, modules, progress, mode, busy, switchDemoRole, regenerateDailyPlan } = useHer()
  const { openAssistant } = useAssistant()
  const worker = currentUser?.role === 'worker' ? currentUser : null
  const [briefingOpen, setBriefingOpen] = useState(true)
  const workerId = worker?.id
  const [filters,setFilters] = useState(defaultFilters)
  const [activity,setActivity] = useState<{ workerId: string; byId: Record<string,Activity> } | null>(null)

  useEffect(() => {
    if (!workerId) return
    let active = true
    const client = mode === 'supabase-live' ? createBrowserSupabaseClient() : null
    const id = workerId
    async function load() {
      const byId: Record<string,Activity> = {}
      if (client) {
        const [checklists,attempts] = await Promise.all([
          client.from('learning_checklists').select('module_id,checked').eq('worker_id',id),
          client.from('learning_assessments').select('module_id,status').eq('worker_id',id).order('submitted_at',{ascending:true}),
        ])
        checklists.data?.forEach(row => { if (row.checked?.length) byId[row.module_id] = 'practice' })
        attempts.data?.forEach(row => { byId[row.module_id] = row.status })
      } else {
        for (const module of modules) {
          try {
            const saved: unknown = JSON.parse(localStorage.getItem('lattwel-practice:' + id + ':' + module.id) ?? '[]')
            if (Array.isArray(saved) && saved.length) byId[module.id] = 'practice'
          } catch {}
        }
      }
      if (active) setActivity({workerId:id,byId})
    }
    void load()
    window.addEventListener('focus',load)
    return () => { active = false; window.removeEventListener('focus',load) }
  },[workerId,mode,modules])

  const completed = new Set(progress.filter(row => row.worker_id === workerId && row.completed).map(row => row.module_id))
  const knownActivity = activity && activity.workerId === workerId ? activity.byId : {}
  const ordered = craftCategories.flatMap(category =>
    modules.filter(module => module.skill === category.key).sort((a,b) => a.order_index - b.order_index))
  const statuses = Object.fromEntries(ordered.map(module => [module.id,learningStatus(completed.has(module.id),knownActivity[module.id])]))
  const visible = filterModules(ordered,filters,statuses)
  const savedPlan = worker?.daily_plan_json
  const activeIds = new Set(ordered.map(module => module.id))
  const plan = savedPlan?.sessions.some(session => session.moduleId && !activeIds.has(session.moduleId)) ? null : savedPlan
  const completedCount = ordered.filter(module => statuses[module.id] === 'Completed').length

  return (
    <div className={styles.page}>
      <header className={styles.catalogHeader}>
        <div className="space-y-3">
          <h1 className={styles.pageTitle}>{t('သင်ယူမှုနှင့် နေ့စဉ်အစီအစဉ်', 'Learning & Daily Plan')}</h1>
          <p>{t('လက်မှုပညာ (၆) မျိုးတွင် လက်တွေ့ကျွမ်းကျင်မှုများ လေ့လာပြီး သင်ခန်းစာတိုင်းအတွက် လက်တွေ့လက်ရာကို စစ်ဆေးမှုခံယူပါ။', 'Build hands-on skills across 6 craft paths and submit Practice Samples for verification.')}</p>
        </div>
        {worker ? <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="neutral">{t(`သင်ခန်းစာ ${completedCount}/${ordered.length} ပြီးမြောက်ပြီး`, `${completedCount}/${ordered.length} Learning Modules completed`)}</Badge>
          <a className={styles.outlineLink} href="#daily-plan">{t('နေ့စဉ်အစီအစဉ် ကြည့်ရန်', 'View Daily Plan')} <ArrowRight size={15} /></a>
        </div> : <Button variant="accent" disabled={busy} onClick={() => switchDemoRole('worker')}>{t('လုပ်သားအဖြစ် ဝင်ရောက်ရန်', 'Enter as Worker')}</Button>}
      </header>

      {worker && (
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setBriefingOpen((prev) => !prev)}
              className="text-left space-y-1 cursor-pointer"
            >
              <p className="flex items-center gap-1.5 font-sans text-xs font-semibold text-golden-ochre">
                <BookOpen className="h-3.5 w-3.5" />
                {t('ယနေ့ LatTwel နေ့စဉ်အကျဉ်းချုပ်', "Today's LatTwel Daily Briefing")}
              </p>
              <h2 className="font-display text-xl font-bold tracking-tight text-espresso-ink">
                {plan?.sessions[0]
                  ? t(`နောက်တစ်ပိုင်း — ${plan.sessions[0].title}`, `Next session — ${plan.sessions[0].title}`)
                  : t('သင့်အိမ်မှုအချိန်ဇယားနှင့် ကိုက်ညီသော သင်ယူမှုအပိုင်း စီစဉ်ပါ', 'Schedule a learning session around your Household Routine')}
              </h2>
            </button>
            <Button
              variant="accent"
              size="sm"
              onClick={() =>
                openAssistant({
                  page: 'learn',
                  focusTopic: 'schedule',
                  presetPrompt: t(
                    'ယနေ့ အိမ်မှုကိစ္စတွေနဲ့ မထပ်အောင် ကျွန်မရဲ့ နေ့စဉ်သင်ယူမှုအစီအစဉ်ကို ညှိပေးပါ။',
                    'Adjust my Daily Plan so it does not overlap with today’s Household Routine.'
                  ),
                })
              }
            >
              {t('အစီအစဉ် ညှိမည်', 'Adjust Plan')}
            </Button>
          </div>
          {briefingOpen && (
            <p className="text-xs leading-relaxed text-warm-umber">
              {t(`အိမ်မှုလုပ်ငန်းစဉ် ${householdItems.filter((i) => !i.done).length} ခု ကျန်ရှိ`, `${householdItems.filter((i) => !i.done).length} pending Household Routine items`)} ·{' '}
              {plan?.sessions[0]
                ? `${plan.sessions[0].timeWindow} (${plan.sessions[0].durationMinutes} ${t('မိနစ်', 'min')})`
                : t(`တစ်နေ့ ${worker.daily_minutes} မိနစ် အားလပ်ချိန်`, `${worker.daily_minutes} min/day available`)}
            </p>
          )}
        </Card>
      )}

      <section className="space-y-5" aria-label={t('သင်ယူမှု သင်ခန်းစာများ', 'Learning Modules')}>
        <div className={styles.catalogControls}>
          <label className={styles.catalogSearch}>
            <Search size={18} aria-hidden="true" />
            <Input type="search" aria-label={t('လက်မှုသင်ခန်းစာများ ရှာဖွေရန်', 'Search craft Learning Modules')} placeholder={t('လက်မှုပညာ၊ ကျွမ်းကျင်မှု သို့မဟုတ် သင်ခန်းစာ ရှာဖွေပါ', 'Search craft, skill, or Learning Module')} value={filters.query} onChange={event => setFilters({...filters,query:event.target.value})} />
          </label>
          <fieldset className={styles.categories}>
            <legend className="sr-only">{t('လက်မှုအမျိုးအစား', 'Craft category')}</legend>
            {[{key:'',label:t('အားလုံး', 'All')},...craftCategories.map(c => ({ key: c.key, label: craftLabel(c.key, language) }))].map(category => <button key={category.key} type="button" aria-pressed={filters.category === category.key} onClick={() => setFilters({...filters,category:category.key})}>{category.label}</button>)}
          </fieldset>
          <div className={styles.facets}>
            <label>{t('အဆင့်', 'Difficulty')}<Select aria-label={t('အဆင့်', 'Difficulty')} value={filters.difficulty} onChange={event => setFilters({...filters,difficulty:event.target.value})}>
              <option value="">{t('အဆင့်အားလုံး', 'All levels')}</option>{['Beginner','Intermediate','Advanced'].map(value => <option key={value} value={value}>{getDifficultyLabel(value, language)}</option>)}
            </Select></label>
            <label>{t('သင်ယူမှု အခြေအနေ', 'Learning status')}<Select aria-label={t('သင်ယူမှု အခြေအနေ', 'Learning status')} value={filters.status} onChange={event => setFilters({...filters,status:event.target.value})}>
              <option value="">{t('အခြေအနေအားလုံး', 'All statuses')}</option>{learningStatuses.map(value => <option key={value} value={value}>{getLearningStatusLabel(value, language)}</option>)}
            </Select></label>
            <label>{t('ကြာချိန်', 'Duration')}<Select aria-label={t('ကြာချိန်', 'Duration')} value={filters.duration} onChange={event => setFilters({...filters,duration:event.target.value})}>
              <option value="">{t('ကြာချိန်အားလုံး', 'Any duration')}</option><option value="short">{t('မိနစ် ၃၀ အောက်', 'Under 30 min')}</option><option value="medium">{t('၃၀–၆၀ မိနစ်', '30–60 min')}</option><option value="long">{t('မိနစ် ၆၀ အထက်', 'Over 60 min')}</option>
            </Select></label>
            <Button variant="ghost" size="sm" type="button" onClick={() => setFilters(defaultFilters)}>{t('အားလုံးရှင်းရန်', 'Clear all')}</Button>
          </div>
        </div>
        <p className={styles.resultCount} role="status">{t(`သင်ခန်းစာ ${visible.length} ခု တွေ့ရှိသည်`, `${visible.length} Learning Modules found`)}</p>

        {!visible.length ? <Card className={styles.emptyCatalog}>
          <CardTitle className={styles.overviewTitle}>{t('ကိုက်ညီသော သင်ခန်းစာ မတွေ့ပါ', 'No matching Learning Modules')}</CardTitle>
          <CardDescription>{t('အခြားကျွမ်းကျင်မှုတစ်ခုကို စမ်းကြည့်ပါ သို့မဟုတ် စစ်ထုတ်မှုများကို ရှင်းလင်း၍ သင်ခန်းစာအားလုံး ကြည့်ရှုပါ။', 'Try another skill or clear filters to browse all Learning Modules.')}</CardDescription>
        </Card> : <div className={styles.modules}>
          {visible.map(module => {
            const tutorial = moduleTutorial(module)
            const status = statuses[module.id]
            const image = craftImage(module.skill)
            return <Link key={module.id} href={moduleHref(module.id)} className={styles.courseLink}>
              <Card className={styles.module}>
                <ModuleThumbnail videoUrl={tutorial?.video?.url} fallback={image} />
                <div className={styles.moduleBody}>
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2"><Badge variant="neutral">{t(`သင်ခန်းစာ ${module.order_index}`, `Module ${module.order_index}`)}</Badge><Badge>{craftLabel(module.skill, language)}</Badge></div>
                    <h3 className={styles.courseTitle}>{module.title}</h3>
                    <p className="line-clamp-2 text-sm leading-relaxed text-warm-umber">{module.summary}</p>
                    <p className="flex items-center gap-2 text-xs leading-relaxed text-warm-umber"><Clock size={14} aria-hidden="true" />{module.duration_minutes} {t('မိနစ်', 'min')} · {tutorial?.difficulty ? getDifficultyLabel(tutorial.difficulty, language) : t('အဆင့် မသတ်မှတ်ထားပါ', 'Level not specified')}</p>
                    <div className="flex flex-wrap gap-1.5">{tutorial?.skills.slice(0,3).map(skill => <Badge key={skill} variant="neutral" className="font-medium">{skill}</Badge>)}</div>
                  </div>
                  <div className={styles.courseFooter}>
                    <span className={styles.status + ' ' + statusColors[status]}>{getLearningStatusLabel(status, language)}</span>
                    <span className={styles.cardAction}>{status === 'Completed' || status === 'Pending Review' ? t('သင်ခန်းစာ ပြန်ကြည့်ရန်', 'Review Module') : status === 'Not Started' ? t('စတင်လေ့လာရန်', 'Start Module') : t('ဆက်လက်လေ့လာရန်', 'Continue')} <ArrowRight size={15} aria-hidden="true" /></span>
                  </div>
                </div>
              </Card>
            </Link>
          })}
        </div>}
      </section>

      {worker && <section id="daily-plan" className={styles.anchor} aria-labelledby="plan-heading">
        <Card className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-2.5">
              <CardTitle id="plan-heading" className={styles.overviewTitle}>{t('နေ့စဉ်အစီအစဉ်', 'Daily Plan')} · {craftLabel(worker.skill_goal, language)}</CardTitle>
              <CardDescription>{plan?.summary || t('သင့်အားလပ်ချိန်နှင့် ကိုက်ညီသော နေ့စဉ်လေ့ကျင့်မှု အစီအစဉ်ကို ဖန်တီးပါ။', 'Generate a Daily Plan tailored to your available time.')}</CardDescription>
              <Link href="/onboarding" className={styles.textLink}>{t('အချိန်ဇယားနှင့် လက်မှုရည်မှန်းချက် ပြင်ဆင်ရန်', 'Update schedule & skill goal')}</Link>
            </div>
            <Button variant="outline" size="sm" disabled={busy} onClick={() => regenerateDailyPlan()}><RefreshCw size={14} className={busy ? 'animate-spin' : ''} />{plan ? t('အစီအစဉ် အသစ်ပြန်ထုတ်ရန်', 'Regenerate Plan') : t('နေ့စဉ်အစီအစဉ် ဖန်တီးရန်', 'Generate Daily Plan')}</Button>
          </div>
          {plan?.sessions.length ? <div className="grid gap-3.5 md:grid-cols-2">
            {plan.sessions.map((session,index) => <div key={index} className={styles.notice}>
              <p className="text-xs leading-relaxed text-warm-umber">{t(`နေ့ ${session.day}`, `Day ${session.day}`)} · {session.timeWindow} · {session.durationMinutes} {t('မိနစ်', 'min')}</p>
              <p className="mt-1 text-sm font-semibold leading-relaxed">{session.title}</p>
              <p className="text-sm leading-relaxed text-warm-umber">{session.focus}</p>
            </div>)}
          </div> : plan ? <p className="text-sm leading-relaxed text-warm-umber">{t('ဤနေ့စဉ်အစီအစဉ်တွင် သင်ခန်းစာအပိုင်းများ မရှိသေးပါ။', 'No sessions in this Daily Plan yet.')}</p> : null}
        </Card>
      </section>}
    </div>
  )
}
