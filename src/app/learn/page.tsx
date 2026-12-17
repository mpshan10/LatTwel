'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowRight, Clock, RefreshCw, Search } from 'lucide-react'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { craftCategories, craftImage, craftLabel } from '@/lib/data/craft-catalog'
import { useHer } from '@/lib/data/her-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Input, Select } from '@/components/ui/input'
import type { Assessment } from './assessment-data'
import { defaultFilters, filterModules, learningStatus, learningStatuses, statusColors } from './catalog-filters'
import { moduleHref, moduleTutorial } from './module-content'
import styles from './learn.module.css'

type Activity = Assessment['status'] | 'practice'

export default function LearnPage() {
  const { currentUser, modules, progress, mode, busy, switchDemoRole, regenerateDailyPlan } = useHer()
  const worker = currentUser?.role === 'worker' ? currentUser : null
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
            const saved: unknown = JSON.parse(localStorage.getItem('her-practice:' + id + ':' + module.id) ?? '[]')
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
        <div className="space-y-2">
          <h1 className={styles.pageTitle}>Learn &amp; Plan</h1>
          <p>Build practical skills in six handmade crafts and submit practical work for review in every module.</p>
        </div>
        {worker ? <div className="flex flex-wrap items-center gap-2">
          <Badge variant="neutral">{completedCount}/{ordered.length} modules complete</Badge>
          <a className={styles.outlineLink} href="#daily-plan">View Daily Plan <ArrowRight size={15} /></a>
        </div> : <Button variant="accent" disabled={busy} onClick={() => switchDemoRole('worker')}>Continue as Worker</Button>}
      </header>

      <section className="space-y-4" aria-label="Learning modules">
        <div className={styles.catalogControls}>
          <label className={styles.catalogSearch}>
            <Search size={18} aria-hidden="true" />
            <Input type="search" aria-label="Search craft modules" placeholder="Search crafts, skills, or modules" value={filters.query} onChange={event => setFilters({...filters,query:event.target.value})} />
          </label>
          <fieldset className={styles.categories}>
            <legend className="sr-only">Craft category</legend>
            {[{key:'',label:'All'},...craftCategories].map(category => <button key={category.key} type="button" aria-pressed={filters.category === category.key} onClick={() => setFilters({...filters,category:category.key})}>{category.label}</button>)}
          </fieldset>
          <div className={styles.facets}>
            <label>Difficulty<Select aria-label="Difficulty" value={filters.difficulty} onChange={event => setFilters({...filters,difficulty:event.target.value})}>
              <option value="">Any difficulty</option>{['Beginner','Intermediate','Advanced'].map(value => <option key={value}>{value}</option>)}
            </Select></label>
            <label>Learning status<Select aria-label="Learning status" value={filters.status} onChange={event => setFilters({...filters,status:event.target.value})}>
              <option value="">Any status</option>{learningStatuses.map(value => <option key={value}>{value}</option>)}
            </Select></label>
            <label>Duration<Select aria-label="Duration" value={filters.duration} onChange={event => setFilters({...filters,duration:event.target.value})}>
              <option value="">Any duration</option><option value="short">Under 30 minutes</option><option value="medium">30–60 minutes</option><option value="long">Over 60 minutes</option>
            </Select></label>
            <Button variant="ghost" size="sm" type="button" onClick={() => setFilters(defaultFilters)}>Clear All</Button>
          </div>
        </div>
        <p className={styles.resultCount} role="status">{visible.length} {visible.length === 1 ? 'module' : 'modules'} found</p>

        {!visible.length ? <Card className={styles.emptyCatalog}>
          <CardTitle className={styles.overviewTitle}>No matching modules</CardTitle>
          <CardDescription>Try a different skill or clear your filters to see all craft modules.</CardDescription>
        </Card> : <div className={styles.modules}>
          {visible.map(module => {
            const tutorial = moduleTutorial(module)
            const status = statuses[module.id]
            const image = craftImage(module.skill)
            return <Link key={module.id} href={moduleHref(module.id)} className={styles.courseLink}>
              <Card className={styles.module}>
                {image && <img className={styles.craftThumbnail} src={image} alt="" loading="lazy" />}
                <div className={styles.moduleBody}>
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2"><Badge variant="neutral">Module {module.order_index}</Badge><Badge>{craftLabel(module.skill)}</Badge></div>
                    <h3 className={styles.courseTitle}>{module.title}</h3>
                    <p className="line-clamp-2 text-sm leading-relaxed text-[#625b6e]">{module.summary}</p>
                    <p className="flex items-center gap-2 text-xs text-[#625b6e]"><Clock size={14} aria-hidden="true" />{module.duration_minutes} min · {tutorial?.difficulty ?? 'Difficulty unlisted'}</p>
                    <div className="flex flex-wrap gap-1.5">{tutorial?.skills.slice(0,3).map(skill => <Badge key={skill} variant="neutral" className="font-medium">{skill}</Badge>)}</div>
                  </div>
                  <div className={styles.courseFooter}>
                    <span className={styles.status + ' ' + statusColors[status]}>{status}</span>
                    <span className={styles.cardAction}>{status === 'Completed' || status === 'Pending Review' ? 'Review Module' : status === 'Not Started' ? 'Start Learning' : 'Continue Learning'} <ArrowRight size={15} aria-hidden="true" /></span>
                  </div>
                </div>
              </Card>
            </Link>
          })}
        </div>}
      </section>

      {worker && <section id="daily-plan" className={styles.anchor} aria-labelledby="plan-heading">
        <Card className="space-y-4 !rounded-xl !p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <CardTitle id="plan-heading" className={styles.overviewTitle}>Daily Plan · {craftLabel(worker.skill_goal)}</CardTitle>
              <CardDescription>{plan?.summary || 'Build a daily practice schedule around your available time.'}</CardDescription>
              <Link href="/onboarding" className={styles.textLink}>Edit routine and craft goal</Link>
            </div>
            <Button variant="outline" size="sm" disabled={busy} onClick={() => regenerateDailyPlan()}><RefreshCw size={14} className={busy ? 'animate-spin' : ''} />{plan ? 'Regenerate Plan' : 'Generate Daily Plan'}</Button>
          </div>
          {plan?.sessions.length ? <div className="grid gap-3 md:grid-cols-2">
            {plan.sessions.map((session,index) => <div key={index} className={styles.notice}>
              <p className="text-xs text-[#625b6e]">Day {session.day} · {session.timeWindow} · {session.durationMinutes} min</p>
              <p className="mt-1 text-sm font-medium">{session.title}</p>
              <p className="text-sm text-[#625b6e]">{session.focus}</p>
            </div>)}
          </div> : plan ? <p className="text-sm text-[#625b6e]">There are no sessions in this Daily Plan.</p> : null}
        </Card>
      </section>}
    </div>
  )
}
