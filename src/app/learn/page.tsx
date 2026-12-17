'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowRight, Clock, RefreshCw, Search, Sparkles } from 'lucide-react'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { craftCategories, craftImage, craftLabel } from '@/lib/data/craft-catalog'
import { useHer } from '@/lib/data/her-store'
import { useAssistant } from '@/components/assistant/assistant-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Input, Select } from '@/components/ui/input'
import type { Assessment } from './assessment-data'
import { defaultFilters, difficultyLabels, filterModules, learningStatus, learningStatuses, learningStatusLabels, statusColors } from './catalog-filters'
import { moduleHref, moduleTutorial } from './module-content'
import styles from './learn.module.css'

type Activity = Assessment['status'] | 'practice'

export default function LearnPage() {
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
          <h1 className={styles.pageTitle}>သင်ယူမှုနှင့် နေ့စဉ်အစီအစဉ်</h1>
          <p>လက်မှုပညာ (၆) မျိုးတွင် လက်တွေ့ကျွမ်းကျင်မှုများ လေ့လာပြီး သင်ခန်းစာတိုင်းအတွက် လက်တွေ့လက်ရာကို စစ်ဆေးမှုခံယူပါ။</p>
        </div>
        {worker ? <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="neutral">သင်ခန်းစာ {completedCount}/{ordered.length} ပြီးမြောက်ပြီး</Badge>
          <a className={styles.outlineLink} href="#daily-plan">နေ့စဉ်အစီအစဉ် ကြည့်ရန် <ArrowRight size={15} /></a>
        </div> : <Button variant="accent" disabled={busy} onClick={() => switchDemoRole('worker')}>လုပ်သားအဖြစ် ဝင်ရောက်ရန်</Button>}
      </header>

      {worker && (
        <Card className="rounded-[32px] border border-[#e7e2ee] bg-white p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setBriefingOpen((prev) => !prev)}
              className="text-left space-y-1 cursor-pointer"
            >
              <p className="text-xs font-bold text-[#5b34b4] flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                ယနေ့ LatTwel နေ့စဉ်အကျဉ်းချုပ်
              </p>
              <h2 className="text-lg font-black tracking-normal text-[#141218]">
                {plan?.sessions[0]
                  ? `နောက်တစ်ပိုင်း — ${plan.sessions[0].title}`
                  : 'သင့်အိမ်မှုအချိန်ဇယားနှင့် ကိုက်ညီသော သင်ယူမှုအပိုင်း စီစဉ်ပါ'}
              </h2>
            </button>
            <Button
              variant="accent"
              size="sm"
              onClick={() =>
                openAssistant({
                  page: 'learn',
                  focusTopic: 'schedule',
                  presetPrompt:
                    'ယနေ့ အိမ်မှုကိစ္စတွေနဲ့ မထပ်အောင် ကျွန်မရဲ့ နေ့စဉ်သင်ယူမှုအစီအစဉ်ကို ညှိပေးပါ။',
                })
              }
            >
              အစီအစဉ် ညှိမည်
            </Button>
          </div>
          {briefingOpen && (
            <p className="text-xs leading-relaxed text-[#625b6e]">
              အိမ်မှုလုပ်ငန်းစဉ် {householdItems.filter((i) => !i.done).length} ခု ကျန်ရှိ ·{' '}
              {plan?.sessions[0]
                ? `${plan.sessions[0].timeWindow} (${plan.sessions[0].durationMinutes} မိနစ်)`
                : `တစ်နေ့ ${worker.daily_minutes} မိနစ် အားလပ်ချိန်`}
            </p>
          )}
        </Card>
      )}

      <section className="space-y-5" aria-label="သင်ယူမှု သင်ခန်းစာများ">
        <div className={styles.catalogControls}>
          <label className={styles.catalogSearch}>
            <Search size={18} aria-hidden="true" />
            <Input type="search" aria-label="လက်မှုသင်ခန်းစာများ ရှာဖွေရန်" placeholder="လက်မှုပညာ၊ ကျွမ်းကျင်မှု သို့မဟုတ် သင်ခန်းစာ ရှာဖွေပါ" value={filters.query} onChange={event => setFilters({...filters,query:event.target.value})} />
          </label>
          <fieldset className={styles.categories}>
            <legend className="sr-only">လက်မှုအမျိုးအစား</legend>
            {[{key:'',label:'အားလုံး'},...craftCategories].map(category => <button key={category.key} type="button" aria-pressed={filters.category === category.key} onClick={() => setFilters({...filters,category:category.key})}>{category.label}</button>)}
          </fieldset>
          <div className={styles.facets}>
            <label>အဆင့်<Select aria-label="အဆင့်" value={filters.difficulty} onChange={event => setFilters({...filters,difficulty:event.target.value})}>
              <option value="">အဆင့်အားလုံး</option>{['Beginner','Intermediate','Advanced'].map(value => <option key={value} value={value}>{difficultyLabels[value] ?? value}</option>)}
            </Select></label>
            <label>သင်ယူမှု အခြေအနေ<Select aria-label="သင်ယူမှု အခြေအနေ" value={filters.status} onChange={event => setFilters({...filters,status:event.target.value})}>
              <option value="">အခြေအနေအားလုံး</option>{learningStatuses.map(value => <option key={value} value={value}>{learningStatusLabels[value]}</option>)}
            </Select></label>
            <label>ကြာချိန်<Select aria-label="ကြာချိန်" value={filters.duration} onChange={event => setFilters({...filters,duration:event.target.value})}>
              <option value="">ကြာချိန်အားလုံး</option><option value="short">မိနစ် ၃၀ အောက်</option><option value="medium">၃၀–၆၀ မိနစ်</option><option value="long">မိနစ် ၆၀ အထက်</option>
            </Select></label>
            <Button variant="ghost" size="sm" type="button" onClick={() => setFilters(defaultFilters)}>အားလုံးရှင်းရန်</Button>
          </div>
        </div>
        <p className={styles.resultCount} role="status">သင်ခန်းစာ {visible.length} ခု တွေ့ရှိသည်</p>

        {!visible.length ? <Card className={styles.emptyCatalog}>
          <CardTitle className={styles.overviewTitle}>ကိုက်ညီသော သင်ခန်းစာ မတွေ့ပါ</CardTitle>
          <CardDescription>အခြားကျွမ်းကျင်မှုတစ်ခုကို စမ်းကြည့်ပါ သို့မဟုတ် စစ်ထုတ်မှုများကို ရှင်းလင်း၍ သင်ခန်းစာအားလုံး ကြည့်ရှုပါ။</CardDescription>
        </Card> : <div className={styles.modules}>
          {visible.map(module => {
            const tutorial = moduleTutorial(module)
            const status = statuses[module.id]
            const image = craftImage(module.skill)
            return <Link key={module.id} href={moduleHref(module.id)} className={styles.courseLink}>
              <Card className={styles.module}>
                {image && <img className={styles.craftThumbnail} src={image} alt="" loading="lazy" />}
                <div className={styles.moduleBody}>
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2"><Badge variant="neutral">သင်ခန်းစာ {module.order_index}</Badge><Badge>{craftLabel(module.skill)}</Badge></div>
                    <h3 className={styles.courseTitle}>{module.title}</h3>
                    <p className="line-clamp-2 text-sm leading-[1.8] text-[#625b6e]">{module.summary}</p>
                    <p className="flex items-center gap-2 text-xs leading-relaxed text-[#625b6e]"><Clock size={14} aria-hidden="true" />{module.duration_minutes} မိနစ် · {tutorial?.difficulty ? (difficultyLabels[tutorial.difficulty] ?? tutorial.difficulty) : 'အဆင့် မသတ်မှတ်ထားပါ'}</p>
                    <div className="flex flex-wrap gap-1.5">{tutorial?.skills.slice(0,3).map(skill => <Badge key={skill} variant="neutral" className="font-medium">{skill}</Badge>)}</div>
                  </div>
                  <div className={styles.courseFooter}>
                    <span className={styles.status + ' ' + statusColors[status]}>{learningStatusLabels[status]}</span>
                    <span className={styles.cardAction}>{status === 'Completed' || status === 'Pending Review' ? 'သင်ခန်းစာ ပြန်ကြည့်ရန်' : status === 'Not Started' ? 'စတင်လေ့လာရန်' : 'ဆက်လက်လေ့လာရန်'} <ArrowRight size={15} aria-hidden="true" /></span>
                  </div>
                </div>
              </Card>
            </Link>
          })}
        </div>}
      </section>

      {worker && <section id="daily-plan" className={styles.anchor} aria-labelledby="plan-heading">
        <Card className="space-y-5 !rounded-2xl !p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-2.5">
              <CardTitle id="plan-heading" className={styles.overviewTitle}>နေ့စဉ်အစီအစဉ် · {craftLabel(worker.skill_goal)}</CardTitle>
              <CardDescription>{plan?.summary || 'သင့်အားလပ်ချိန်နှင့် ကိုက်ညီသော နေ့စဉ်လေ့ကျင့်မှု အစီအစဉ်ကို ဖန်တီးပါ။'}</CardDescription>
              <Link href="/onboarding" className={styles.textLink}>အချိန်ဇယားနှင့် လက်မှုရည်မှန်းချက် ပြင်ဆင်ရန်</Link>
            </div>
            <Button variant="outline" size="sm" disabled={busy} onClick={() => regenerateDailyPlan()}><RefreshCw size={14} className={busy ? 'animate-spin' : ''} />{plan ? 'အစီအစဉ် အသစ်ပြန်ထုတ်ရန်' : 'နေ့စဉ်အစီအစဉ် ဖန်တီးရန်'}</Button>
          </div>
          {plan?.sessions.length ? <div className="grid gap-3.5 md:grid-cols-2">
            {plan.sessions.map((session,index) => <div key={index} className={styles.notice}>
              <p className="text-xs leading-relaxed text-[#625b6e]">နေ့ {session.day} · {session.timeWindow} · {session.durationMinutes} မိနစ်</p>
              <p className="mt-1 text-sm font-semibold leading-relaxed">{session.title}</p>
              <p className="text-sm leading-[1.8] text-[#625b6e]">{session.focus}</p>
            </div>)}
          </div> : plan ? <p className="text-sm leading-relaxed text-[#625b6e]">ဤနေ့စဉ်အစီအစဉ်တွင် သင်ခန်းစာအပိုင်းများ မရှိသေးပါ။</p> : null}
        </Card>
      </section>}
    </div>
  )
}
