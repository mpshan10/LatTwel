'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { craftImage, craftLabel } from '@/lib/data/craft-catalog'
import { useHer } from '@/lib/data/her-store'
import { formatMmk } from '@/lib/utils'
import type { LearningModule, Profile } from '@/types/domain'
import { moduleHref, moduleTutorial } from '../module-content'
import styles from '../learn.module.css'
import { evaluateOpportunityMatch } from '@/lib/domain/matching'
import { assessmentColors, assessmentLabels } from '../assessment-data'
import { YouTubeVideoPlayer } from '../youtube-video-player'
import ProofOfLearning from './proof-of-learning'
import { MaterialCards } from './material-cards'
import { useAssessment } from './use-assessment'

export default function ModuleDetail({ moduleId }: { moduleId: string }) {
  const { currentUser, loading, modules, busy, switchDemoRole, refresh } = useHer()
  const refreshed = useRef(new Set<string>())
  const syncApproval = useCallback((id: string) => {
    if (refreshed.current.has(id)) return
    refreshed.current.add(id)
    void refresh()
  },[refresh])
  if (loading) return <p role="status">သင်ခန်းစာ ဖွင့်နေပါသည်...</p>
  if (currentUser?.role !== 'worker') {
    return <Card className="max-w-xl space-y-5">
      <Link href="/learn" className={styles.textLink}>သင်ယူမှုလမ်းကြောင်းသို့ ပြန်သွားရန်</Link>
      <h1 className="text-2xl font-bold leading-[1.45]">လုပ်သားအဖြစ် ဆက်လက်ဝင်ရောက်ပါ</h1>
      <Button variant="accent" disabled={busy} onClick={() => switchDemoRole('worker')}>လုပ်သားအဖြစ် ဝင်ရောက်ရန်</Button>
    </Card>
  }

  const module = modules.find(item => item.id === moduleId)
  if (!module) return <Card className="space-y-4">
    <h1 className="text-2xl font-bold leading-[1.45]">ဤသင်ခန်းစာကို မတွေ့ရှိပါ</h1>
    <Link href="/learn" className={styles.textLink}>သင်ယူမှုလမ်းကြောင်းသို့ ပြန်သွားရန်</Link>
  </Card>

  return <Lesson key={currentUser.id + ':' + moduleId} worker={currentUser} module={module} syncApproval={syncApproval} />
}

function Lesson({ worker, module, syncApproval }: { worker: Profile; module: LearningModule; syncApproval: (id: string) => void }) {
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
  const status = done ? 'ပြီးမြောက်ပြီး' : latest ? assessmentLabels[latest.status] : checked.length ? 'လေ့လာနေဆဲ' : 'မစတင်ရသေးပါ'
  const statusColor = done ? assessmentColors.approved : latest ? assessmentColors[latest.status] : checked.length ? 'bg-[#f2ecfc] text-[#4a2898]' : 'bg-[#f3f1f6] text-[#625b6e]'

  const nav = <>
    <div className="flex items-center justify-between gap-2 text-sm font-semibold">
      <span>သင်ယူမှု တိုးတက်မှု</span><span>{pathCompleted}/{path.length}</span>
    </div>
    <progress className={styles.courseProgress} value={pathCompleted} max={path.length} aria-label="သင်ယူမှု တိုးတက်မှု" />
    <ul className={styles.moduleNav}>
      {path.map(item => <li key={item.id}>
        <Link href={moduleHref(item.id)} aria-current={item.id === module.id ? 'page' : undefined}>
          {completed.has(item.id) ? <CheckCircle2 size={16} aria-label="ပြီးမြောက်ပြီး" /> : <span aria-hidden="true">{item.order_index}</span>}
          {item.title}
        </Link>
      </li>)}
    </ul>
    <p className="text-sm text-[#625b6e]">ကျန်ရှိချိန် {remainingMinutes} မိနစ်</p>
    <span className={styles.status + " " + statusColor}>{status}</span>
    <Badge variant={worker.is_work_ready && worker.skills.includes(module.skill) ? "success" : "neutral"}>{worker.is_work_ready && worker.skills.includes(module.skill) ? craftLabel(module.skill) + " အလုပ်အသင့်ဖြစ်ပြီး" : "အလုပ်အသင့်ဖြစ်ရန် ကျန်ရှိသည်"}</Badge>
    {live && !!verifiedTechniques.length && <div className="flex flex-wrap gap-2">{verifiedTechniques.map(skill => <Badge key={skill} variant="success"><CheckCircle2 size={13} /> {skill}</Badge>)}</div>}
  </>
  const steps = tutorial?.steps ?? module.steps.map((step, i): [string,string] => ['လေ့ကျင့်ခန်း ' + (i + 1), step])
  const checklist = tutorial?.checklist ?? module.steps
  const video = tutorial?.video

  return <div className={styles.lesson}>
    <header className={styles.lessonHeader}>
      <div className={styles.headerNavigation}>
        <Link href="/learn" className={styles.outlineLink}><ArrowLeft size={15} /> သင်ယူမှုလမ်းကြောင်းသို့ ပြန်သွားရန်</Link>
      </div>
      <h1 className={styles.pageTitle}>{module.title}</h1>
      <div className={styles.headerMeta}>
        <Badge variant="neutral">သင်ခန်းစာ {module.order_index}</Badge><Badge variant="neutral">{module.duration_minutes} မိနစ်</Badge>
        <Badge variant="neutral">{tutorial?.difficulty ?? 'အဆင့် မသတ်မှတ်ထားပါ'}</Badge>
        <span className={styles.status + " " + statusColor}>{status}</span>
      </div>
    </header>
    <details className={styles.mobileNav}>
      <summary>သင်ယူမှုလမ်းကြောင်း · {pathCompleted}/{path.length} ပြီးမြောက်ပြီး</summary>
      <div className={styles.pathContent}>{nav}</div>
    </details>
    <div className={styles.detailGrid}>
      <div className={styles.detailContent}>
        <section className={styles.lessonSection}><h2>ရရှိမည့် ကျွမ်းကျင်မှုများ</h2>
          <div className={styles.skillList}><Badge className={styles.skillBadge}>{craftLabel(module.skill)}</Badge>{tutorial?.skills.map(skill => <Badge key={skill} className={styles.skillBadge} variant={done && live && module.requires_practice_sample ? "success" : "neutral"}>{done && live && module.requires_practice_sample && <CheckCircle2 size={13} aria-label="အတည်ပြုပြီး" />}{skill}</Badge>)}</div>
        </section>

        <section className={styles.lessonSection}><h2>ဗီဒီယို သင်ခန်းစာ</h2>
          {video ? <YouTubeVideoPlayer key={video.url} video={video} /> : <p>ဤသင်ခန်းစာအတွက် ဗီဒီယို မထည့်သွင်းရသေးပါ။ အောက်ပါ အဆင့်ဆင့် လမ်းညွှန်ချက်အတိုင်း လေ့ကျင့်ပါ။</p>}
        </section>

        <section className={styles.lessonSection + " " + styles.about}><h2>သင်ခန်းစာ အကြောင်း</h2>
          {(tutorial?.about ?? [module.summary]).map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        </section>

        {tutorial && <MaterialCards materials={tutorial.materials} />}

        <section className={styles.lessonSection}><h2>အဆင့်ဆင့် လမ်းညွှန်ချက်များ</h2>
          <ol className={styles.instructions}>{steps.map(([title, instruction]) => <li key={title}><h3>{title}</h3><p>{instruction}</p></li>)}</ol>
        </section>

        <section className={styles.lessonSection}><h2>လေ့ကျင့်မှု စစ်ဆေးရန်စာရင်း</h2>
          <p role="status">လေ့ကျင့်ခန်း {checklist.length} ခုအနက် {checklist.filter((_, i) => checked.includes(i)).length} ခု ပြီးမြောက်ပြီး</p>
          <progress className={styles.courseProgress} value={checklist.filter((_,i) => checked.includes(i)).length} max={checklistCount || 1} aria-label="လေ့ကျင့်မှု စစ်ဆေးရန်စာရင်း တိုးတက်မှု" />
          <ul className={styles.checklist}>{checklist.map((item, i) => <li key={item} data-checked={checked.includes(i)}><label><input type="checkbox" disabled={loading || saving || latest?.status === "pending" || done} checked={checked.includes(i)} onChange={() => toggle(i)} /> <span>{item}</span></label></li>)}</ul>
        </section>

        {tutorial && <section className={styles.lessonSection}><h2>သင်ယူမှု ရလဒ်များ</h2>
          <ul className={styles.materials}>{tutorial.outcomes.map(item => <li key={item}><CheckCircle2 size={15} aria-hidden="true" /> {item}</li>)}</ul>
        </section>}

        {<ProofOfLearning moduleId={module.id} craft={module.skill} sample={tutorial?.sample ?? { description:module.summary, quality:module.steps }} attempts={attempts} canSubmit={canComplete} live={live} reload={reload} />}

        <section className={styles.lessonSection}><h2>ဆက်စပ် အလုပ်အခွင့်အလမ်းများ</h2>
          {related.length ? related.map(item => { const match = evaluateOpportunityMatch(worker,item); return <div className={styles.related} key={item.id}>
            <div className={styles.jobImage} style={{ backgroundImage: craftImage(module.skill) ? "url(" + craftImage(module.skill) + ")" : undefined }} aria-hidden="true" />
            <div className="space-y-2.5">
            <h3>{item.title}</h3><p>{item.vendor_name ?? "လုပ်ငန်းရှင်"} · တစ်နေ့ {item.daily_minutes_needed} မိနစ် · <strong>{formatMmk(item.pay_amount_mmk)}</strong></p>
            <Badge className="capitalize" variant="neutral">{item.skill_required}</Badge>
            <p>{item.material_availability === "provided" ? "ကုန်ကြမ်း ထောက်ပံ့ပေးသည်" : item.material_availability === "available" ? "ကုန်ကြမ်း ရရှိနိုင်သည်" : item.material_availability === "awaiting" ? "ကုန်ကြမ်း စောင့်ဆိုင်းဆဲ" : "ကုန်ကြမ်းအခြေအနေ အတည်မပြုရသေးပါ"}</p>
            <p>{match.eligible ? "လျှောက်ထားနိုင်သည်" : match.reason} {!match.skillReady && path.some(item => item.requires_practice_sample) && <Link className={styles.textLink} href={moduleHref((path.find(item => !completed.has(item.id)) ?? module).id)}> သင်ခန်းစာ လိုအပ်ချက်များ ကြည့်ရန်</Link>}</p>
            <Link href={{ pathname: '/opportunities', hash: 'opportunity-' + item.id }} className={styles.outlineLink}>အလုပ်အခွင့်အလမ်း ကြည့်ရန် <ArrowRight size={15} /></Link>
          </div></div> }) : <p>ဤကျွမ်းကျင်မှုနှင့် ကိုက်ညီသော ဖွင့်လှစ်ထားသည့် အလုပ်အခွင့်အလမ်း လောလောဆယ် မရှိသေးပါ။</p>}
        </section>

        {(error) && <p role="alert" className="text-sm font-medium text-red-800">{error}</p>}
        <nav className={styles.lessonFooter} aria-label="သင်ခန်းစာ လမ်းညွှန်">
          {previous && <Link className={styles.outlineLink} href={moduleHref(previous.id)}><ArrowLeft size={16} /> ယခင်သင်ခန်းစာ</Link>}
          {done ? <Badge variant="success">ပြီးမြောက်ပြီး</Badge> : <a className={styles.primary} href="#practice-sample">{latest?.status === 'pending' ? 'စစ်ဆေးမှု အခြေအနေ ကြည့်ရန်' : 'သင်ယူမှု အထောက်အထား တင်ပြရန်'}</a>}
          {next && <Link className={styles.outlineLink} href={moduleHref(next.id)}>နောက်သင်ခန်းစာ <ArrowRight size={16} /></Link>}
        </nav>
      </div>
      <aside className={styles.desktopNav} aria-label="သင်ယူမှု လမ်းညွှန်"><div className={styles.pathContent}>{nav}</div></aside>
    </div>
  </div>
}


function liveTechniques(path: LearningModule[], completed: ReadonlySet<string>) {
  return [...new Set(path.filter(module => module.requires_practice_sample && completed.has(module.id)).flatMap(module => moduleTutorial(module)?.skills ?? []))]
}
