'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { craftImage, craftLabel } from '@/lib/data/craft-catalog'
import { useHer } from '@/lib/data/her-store'
import { useLanguage } from '@/lib/i18n/language-context'
import { formatMmk } from '@/lib/utils'
import type { LearningModule, Profile } from '@/types/domain'
import { moduleHref, moduleTutorial } from '../module-content'
import styles from '../learn.module.css'
import { evaluateOpportunityMatch } from '@/lib/domain/matching'
import { assessmentColors, getAssessmentLabel } from '../assessment-data'
import { YouTubeVideoPlayer } from '../youtube-video-player'
import ProofOfLearning from './proof-of-learning'
import { MaterialCards } from './material-cards'
import { useAssessment } from './use-assessment'

export default function ModuleDetail({ moduleId }: { moduleId: string }) {
  const { t } = useLanguage()
  const { currentUser, loading, modules, busy, switchDemoRole, refresh } = useHer()
  const refreshed = useRef(new Set<string>())
  const syncApproval = useCallback((id: string) => {
    if (refreshed.current.has(id)) return
    refreshed.current.add(id)
    void refresh()
  },[refresh])
  if (loading) return <p role="status">{t('သင်ခန်းစာ ဖွင့်နေပါသည်...', 'Loading Learning Module...')}</p>
  if (currentUser?.role !== 'worker') {
    return <Card className="max-w-xl space-y-5">
      <Link href="/learn" className={styles.textLink}>{t('သင်ယူမှုလမ်းကြောင်းသို့ ပြန်သွားရန်', 'Back to Learning Path')}</Link>
      <h1 className="font-display text-2xl font-bold leading-snug tracking-tight">{t('လုပ်သားအဖြစ် ဆက်လက်ဝင်ရောက်ပါ', 'Continue as a Worker')}</h1>
      <Button variant="accent" disabled={busy} onClick={() => switchDemoRole('worker')}>{t('လုပ်သားအဖြစ် ဝင်ရောက်ရန်', 'Enter as Worker')}</Button>
    </Card>
  }

  const module = modules.find(item => item.id === moduleId)
  if (!module) return <Card className="space-y-4">
    <h1 className="font-display text-2xl font-bold leading-snug tracking-tight">{t('ဤသင်ခန်းစာကို မတွေ့ရှိပါ', 'Learning Module not found')}</h1>
    <Link href="/learn" className={styles.textLink}>{t('သင်ယူမှုလမ်းကြောင်းသို့ ပြန်သွားရန်', 'Back to Learning Path')}</Link>
  </Card>

  return <Lesson key={currentUser.id + ':' + moduleId} worker={currentUser} module={module} syncApproval={syncApproval} />
}

function Lesson({ worker, module, syncApproval }: { worker: Profile; module: LearningModule; syncApproval: (id: string) => void }) {
  const { language, t } = useLanguage()
  const { modules, progress, opportunities, mode } = useHer()
  const tutorial = moduleTutorial(module)
  const path = modules.filter(item => item.skill === module.skill).sort((a,b) => a.order_index - b.order_index)
  const index = path.findIndex(item => item.id === module.id)
  const previous = path[index - 1]
  const next = path[index + 1]
  const completed = new Set(progress.filter(item => item.worker_id === worker.id && item.completed).map(item => item.module_id))
  const done = completed.has(module.id)
  const pathCompleted = path.filter(item => completed.has(item.id)).length
  const verifiedTechniques = liveTechniques(path,completed)
  const remainingMinutes = path.reduce((total, item) => total + (completed.has(item.id) ? 0 : item.duration_minutes), 0)
  const related = mode === 'local-preview' ? [] : opportunities.filter(item => item.status === 'open' && item.skill_required.trim().toLowerCase() === module.skill.trim().toLowerCase()).slice(0, 3)

  const live = mode === 'supabase-live'
  const { checked, attempts, loading, saving, toggle, error, reload } = useAssessment(worker.id,module.id,live)
  const latest = attempts[0]
  useEffect(() => {
    if (latest?.status === 'approved' && !done) syncApproval(latest.id)
  },[latest,done,syncApproval])
  const checklistCount = module.steps.length
  const checklistComplete = module.steps.every((_,i) => checked.includes(i))
  const canComplete = checklistComplete && !loading && !saving && !error
  const status = done
    ? t('ပြီးမြောက်ပြီး', 'Completed')
    : latest
      ? getAssessmentLabel(latest.status, language)
      : checked.length
        ? t('လေ့လာနေဆဲ', 'In Progress')
        : t('မစတင်ရသေးပါ', 'Not Started')
  const statusColor = done ? assessmentColors.approved : latest ? assessmentColors[latest.status] : checked.length ? 'bg-petal-cream text-golden-ochre' : 'bg-sandstone-band text-warm-umber'

  const nav = <>
    <div className="flex items-center justify-between gap-2 text-sm font-semibold">
      <span>{t('သင်ယူမှု တိုးတက်မှု', 'Learning progress')}</span><span>{pathCompleted}/{path.length}</span>
    </div>
    <progress className={styles.courseProgress} value={pathCompleted} max={path.length} aria-label={t('သင်ယူမှု တိုးတက်မှု', 'Learning progress')} />
    <ul className={styles.moduleNav}>
      {path.map(item => <li key={item.id}>
        <Link href={moduleHref(item.id)} aria-current={item.id === module.id ? 'page' : undefined}>
          {completed.has(item.id) ? <CheckCircle2 size={16} aria-label={t('ပြီးမြောက်ပြီး', 'Completed')} /> : <span aria-hidden="true">{item.order_index}</span>}
          {item.title}
        </Link>
      </li>)}
    </ul>
    <p className="text-sm text-warm-umber">{t(`ကျန်ရှိချိန် ${remainingMinutes} မိနစ်`, `${remainingMinutes} min remaining`)}</p>
    <span className={styles.status + " " + statusColor}>{status}</span>
    <Badge variant={worker.is_work_ready && worker.skills.includes(module.skill) ? "success" : "neutral"}>{worker.is_work_ready && worker.skills.includes(module.skill) ? craftLabel(module.skill, language) + t(' အလုပ်အသင့်ဖြစ်ပြီး', ' Work-Ready') : t('အလုပ်အသင့်ဖြစ်ရန် ကျန်ရှိသည်', 'Not yet Work-Ready')}</Badge>
    {live && !!verifiedTechniques.length && <div className="flex flex-wrap gap-2">{verifiedTechniques.map(skill => <Badge key={skill} variant="success"><CheckCircle2 size={13} /> {skill}</Badge>)}</div>}
  </>
  const steps = tutorial?.steps ?? module.steps.map((step, i): [string,string] => [t('လေ့ကျင့်ခန်း ' + (i + 1), 'Step ' + (i + 1)), step])
  const checklist = tutorial?.checklist ?? module.steps
  const video = tutorial?.video

  return <div className={styles.lesson}>
    <header className={styles.lessonHeader}>
      <div className={styles.headerNavigation}>
        <Link href="/learn" className={styles.outlineLink}><ArrowLeft size={15} /> {t('သင်ယူမှုလမ်းကြောင်းသို့ ပြန်သွားရန်', 'Back to Learning Path')}</Link>
      </div>
      <h1 className={styles.pageTitle}>{module.title}</h1>
      <div className={styles.headerMeta}>
        <Badge variant="neutral">{t(`သင်ခန်းစာ ${module.order_index}`, `Module ${module.order_index}`)}</Badge><Badge variant="neutral">{module.duration_minutes} {t('မိနစ်', 'min')}</Badge>
        <Badge variant="neutral">{tutorial?.difficulty ?? t('အဆင့် မသတ်မှတ်ထားပါ', 'Level not specified')}</Badge>
        <span className={styles.status + " " + statusColor}>{status}</span>
      </div>
    </header>
    <details className={styles.mobileNav}>
      <summary>{t('သင်ယူမှုလမ်းကြောင်း', 'Learning Path')} · {pathCompleted}/{path.length} {t('ပြီးမြောက်ပြီး', 'completed')}</summary>
      <div className={styles.pathContent}>{nav}</div>
    </details>
    <div className={styles.detailGrid}>
      <div className={styles.detailContent}>
        <section className={styles.lessonSection}><h2>{t('ရရှိမည့် ကျွမ်းကျင်မှုများ', 'Skills covered')}</h2>
          <div className={styles.skillList}><Badge className={styles.skillBadge}>{craftLabel(module.skill, language)}</Badge>{tutorial?.skills.map(skill => <Badge key={skill} className={styles.skillBadge} variant={done && live && module.requires_practice_sample ? "success" : "neutral"}>{done && live && module.requires_practice_sample && <CheckCircle2 size={13} aria-label={t('အတည်ပြုပြီး', 'Verified')} />}{skill}</Badge>)}</div>
        </section>

        <section className={styles.lessonSection}><h2>{t('ဗီဒီယို သင်ခန်းစာ', 'Video lesson')}</h2>
          {video ? <YouTubeVideoPlayer key={video.url} video={video} /> : <p>{t('ဤသင်ခန်းစာအတွက် ဗီဒီယို မထည့်သွင်းရသေးပါ။ အောက်ပါ အဆင့်ဆင့် လမ်းညွှန်ချက်အတိုင်း လေ့ကျင့်ပါ။', 'No video is attached to this Learning Module yet. Follow the step-by-step instructions below.')}</p>}
        </section>

        <section className={styles.lessonSection + " " + styles.about}><h2>{t('သင်ခန်းစာ အကြောင်း', 'About this module')}</h2>
          {(tutorial?.about ?? [module.summary]).map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        </section>

        {tutorial && <MaterialCards materials={tutorial.materials} />}

        <section className={styles.lessonSection}><h2>{t('အဆင့်ဆင့် လမ်းညွှန်ချက်များ', 'Step-by-step instructions')}</h2>
          <ol className={styles.instructions}>{steps.map(([title, instruction]) => <li key={title}><h3>{title}</h3><p>{instruction}</p></li>)}</ol>
        </section>

        <section className={styles.lessonSection}><h2>{t('လေ့ကျင့်မှု စစ်ဆေးရန်စာရင်း', 'Practice checklist')}</h2>
          <p role="status">{t(`လေ့ကျင့်ခန်း ${checklist.length} ခုအနက် ${checklist.filter((_, i) => checked.includes(i)).length} ခု ပြီးမြောက်ပြီး`, `${checklist.filter((_, i) => checked.includes(i)).length} of ${checklist.length} steps completed`)}</p>
          <progress className={styles.courseProgress} value={checklist.filter((_,i) => checked.includes(i)).length} max={checklistCount || 1} aria-label={t('လေ့ကျင့်မှု စစ်ဆေးရန်စာရင်း တိုးတက်မှု', 'Practice checklist progress')} />
          <ul className={styles.checklist}>{checklist.map((item, i) => <li key={item} data-checked={checked.includes(i)}><label><input type="checkbox" disabled={loading || saving || latest?.status === "pending" || done} checked={checked.includes(i)} onChange={() => toggle(i)} /> <span>{item}</span></label></li>)}</ul>
        </section>

        {tutorial && <section className={styles.lessonSection}><h2>{t('သင်ယူမှု ရလဒ်များ', 'Learning outcomes')}</h2>
          <ul className={styles.materials}>{tutorial.outcomes.map(item => <li key={item}><CheckCircle2 size={15} aria-hidden="true" /> {item}</li>)}</ul>
        </section>}

        {<ProofOfLearning moduleId={module.id} craft={module.skill} sample={tutorial?.sample ?? { description:module.summary, quality:module.steps }} attempts={attempts} canSubmit={canComplete} live={live} reload={reload} />}

        <section className={styles.lessonSection}><h2>{t('ဆက်စပ် အလုပ်အခွင့်အလမ်းများ', 'Related Opportunities')}</h2>
          {related.length ? related.map(item => { const match = evaluateOpportunityMatch(worker,item,language); return <div className={styles.related} key={item.id}>
            <div className={styles.jobImage} style={{ backgroundImage: craftImage(module.skill) ? "url(" + craftImage(module.skill) + ")" : undefined }} aria-hidden="true" />
            <div className="space-y-2.5">
            <h3>{item.title}</h3><p>{item.vendor_name ?? t('လုပ်ငန်းရှင်', 'Vendor')} · {t(`တစ်နေ့ ${item.daily_minutes_needed} မိနစ်`, `${item.daily_minutes_needed} min/day`)} · <strong className="font-mono tabular-nums text-golden-ochre">{formatMmk(item.pay_amount_mmk, language)}</strong></p>
            <Badge className="capitalize" variant="neutral">{craftLabel(item.skill_required, language)}</Badge>
            <p>{item.material_availability === "provided" ? t('ကုန်ကြမ်း ထောက်ပံ့ပေးသည်', 'Materials provided') : item.material_availability === "available" ? t('ကုန်ကြမ်း ရရှိနိုင်သည်', 'Materials available') : item.material_availability === "awaiting" ? t('ကုန်ကြမ်း စောင့်ဆိုင်းဆဲ', 'Awaiting materials') : t('ကုန်ကြမ်းအခြေအနေ အတည်မပြုရသေးပါ', 'Material status not specified')}</p>
            <p>{match.eligible ? t('လျှောက်ထားနိုင်သည်', 'Ready to apply') : match.reason} {!match.skillReady && path.some(item => item.requires_practice_sample) && <Link className={styles.textLink} href={moduleHref((path.find(item => !completed.has(item.id)) ?? module).id)}> {t('သင်ခန်းစာ လိုအပ်ချက်များ ကြည့်ရန်', 'View Learning Module requirements')}</Link>}</p>
            <Link href={{ pathname: '/opportunities', hash: 'opportunity-' + item.id }} className={styles.outlineLink}>{t('အလုပ်အခွင့်အလမ်း ကြည့်ရန်', 'View Opportunity')} <ArrowRight size={15} /></Link>
          </div></div> }) : <p>{t('ဤကျွမ်းကျင်မှုနှင့် ကိုက်ညီသော ဖွင့်လှစ်ထားသည့် အလုပ်အခွင့်အလမ်း လောလောဆယ် မရှိသေးပါ။', 'No open Opportunities match this skill right now.')}</p>}
        </section>

        {(error) && <p role="alert" className="text-sm font-medium text-brick-error">{error}</p>}
        <nav className={styles.lessonFooter} aria-label={t('သင်ခန်းစာ လမ်းညွှန်', 'Lesson navigation')}>
          {previous && <Link className={styles.outlineLink} href={moduleHref(previous.id)}><ArrowLeft size={16} /> {t('ယခင်သင်ခန်းစာ', 'Previous module')}</Link>}
          {done ? <Badge variant="success">{t('ပြီးမြောက်ပြီး', 'Completed')}</Badge> : <a className={styles.primary} href="#practice-sample">{latest?.status === 'pending' ? t('စစ်ဆေးမှု အခြေအနေ ကြည့်ရန်', 'View review status') : t('သင်ယူမှု အထောက်အထား တင်ပြရန်', 'Submit Practice Sample')}</a>}
          {next && <Link className={styles.outlineLink} href={moduleHref(next.id)}>{t('နောက်သင်ခန်းစာ', 'Next module')} <ArrowRight size={16} /></Link>}
        </nav>
      </div>
      <aside className={styles.desktopNav} aria-label={t('သင်ယူမှု လမ်းညွှန်', 'Learning Path')}><div className={styles.pathContent}>{nav}</div></aside>
    </div>
  </div>
}


function liveTechniques(path: LearningModule[], completed: ReadonlySet<string>) {
  return [...new Set(path.filter(module => module.requires_practice_sample && completed.has(module.id)).flatMap(module => moduleTutorial(module)?.skills ?? []))]
}
