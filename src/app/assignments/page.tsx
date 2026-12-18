'use client'

import { productLabel } from '@/lib/domain/products'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  HeartHandshake,
  Upload,
  Wallet,
} from 'lucide-react'
import { PhotoPreview, WorkSubmission } from '@/components/work/WorkSubmission'
import { useHer } from '@/lib/data/her-store'
import { useLanguage } from '@/lib/i18n/language-context'
import { useAssistant } from '@/components/assistant/assistant-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Input, Textarea } from '@/components/ui/input'
import { formatDate as englishDate, formatMmk } from '@/lib/utils'
import type { ApplicationStatus } from '@/types/domain'
import { formatDate as myanmarDate, itemRate } from '../opportunities/summary'

const sections = ['In progress', 'Awaiting review', 'Applications', 'History'] as const
type Section = typeof sections[number]
const sectionLabels: Record<Section, { my: string; en: string }> = {
  'In progress': { my: 'လုပ်ဆောင်နေဆဲ', en: 'In progress' },
  'Awaiting review': { my: 'စစ်ဆေးရန် စောင့်ဆိုင်းဆဲ', en: 'Awaiting review' },
  Applications: { my: 'လျှောက်ထားပြီး', en: 'Applications' },
  History: { my: 'မှတ်တမ်း', en: 'History' },
}
const sectionFor: Record<ApplicationStatus, Section> = {
  assigned: 'In progress', submitted: 'Awaiting review', applied: 'Applications',
  paid: 'History', not_selected: 'History',
}
const emptyMessage: Record<Section, { my: string; en: string }> = {
  'In progress': {
    my: 'လုပ်ငန်းရှင်က သင့်ကို ရွေးချယ်တာဝန်ပေးလိုက်သည်နှင့် လုပ်ဆောင်ရမည့်အလုပ်များ ဤနေရာတွင် ပေါ်လာပါမည်။',
    en: 'Assigned Opportunities appear here as soon as a Vendor selects you.',
  },
  'Awaiting review': {
    my: 'လုပ်ငန်းရှင် အတည်ပြုချက်စောင့်ဆိုင်းနေသော တင်ပြချက် မရှိသေးပါ။',
    en: 'No Work Submissions are awaiting Vendor approval.',
  },
  Applications: {
    my: 'လုပ်ငန်းရှင် ဆုံးဖြတ်ချက်စောင့်ဆိုင်းနေသော လျှောက်လွှာ မရှိသေးပါ။',
    en: 'No pending Applications awaiting a Vendor decision.',
  },
  History: {
    my: 'ငွေပေးချေပြီးသော အလုပ်များနှင့် ရွေးချယ်မခံရသော လျှောက်လွှာများ ဤနေရာတွင် ပေါ်လာပါမည်။',
    en: 'Paid Opportunities and non-selected Applications appear here.',
  },
}

const PIPELINE: { key: ApplicationStatus; my: string; en: string }[] = [
  { key: 'applied', my: 'လျှောက်ထားပြီး', en: 'Applied' },
  { key: 'assigned', my: 'တာဝန်ပေးပြီး', en: 'Assigned' },
  { key: 'submitted', my: 'တင်ပြပြီး', en: 'Submitted' },
  { key: 'paid', my: 'ငွေပေးချေပြီး', en: 'Paid' },
]

const STATUS_LABEL: Record<ApplicationStatus, { my: string; en: string }> = {
  applied: { my: 'လျှောက်ထားပြီး', en: 'Applied' },
  assigned: { my: 'တာဝန်ပေးပြီး', en: 'Assigned' },
  submitted: { my: 'တင်ပြပြီး', en: 'Submitted' },
  paid: { my: 'ငွေပေးချေပြီး', en: 'Paid' },
  not_selected: { my: 'ရွေးချယ်မခံရပါ', en: 'Not selected' },
}

function stageIndex(status: ApplicationStatus): number {
  return PIPELINE.findIndex((step) => step.key === status)
}

export default function AssignmentsPage() {
  const { language, t } = useLanguage()
  const formatDate = language === 'my' ? myanmarDate : englishDate
  const {
    currentUser,
    applications,
    error,
    loading,
    mode,
    busy,
    switchDemoRole,
    submitApplicationWork,
  } = useHer()
  const { openAssistant } = useAssistant()

  const [sent, setSent] = useState('')
  const [sending, setSending] = useState('')
  const [notesByApp, setNotesByApp] = useState<Record<string, string>>({})
  const [filesByApp, setFilesByApp] = useState<Record<string, File | null>>({})
  const [section, setSection] = useState<Section | null>(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('view') === 'applications'
      ? 'Applications' : null
  )
  if (loading) return <p role="status">{t('ကျွန်မ၏ အလုပ်များကို ဖွင့်နေပါသည်...', 'Loading My Work...')}</p>

  if (!currentUser || currentUser.role !== 'worker') {
    return (
      <Card className="max-w-xl mx-auto text-center space-y-5 animate-fade-up">
        <Badge>{t('ကျွန်မ၏ အလုပ်များနှင့် လျှောက်လွှာများ', 'My Work & Applications')}</Badge>
        <CardTitle>{t('သင့်အလုပ်များကို စစ်ဆေးရန် လုပ်သားအကောင့်သို့ ပြောင်းပါ', 'Switch to a Worker account to view your work')}</CardTitle>
        <CardDescription>
          {t(
            'ပြီးစီးသွားသော လက်မှုလက်ရာ ဓာတ်ပုံများတင်ပြပြီး MMK လုပ်ခပေးချေမှု အခြေအနေများကို ကြည့်ရှုနိုင်ပါသည်။',
            'Upload finished Work Submissions and track your MMK payouts.'
          )}
        </CardDescription>
        <div className="pt-2">
          <Button
            variant="accent"
            disabled={busy}
            onClick={() => switchDemoRole('worker')}
          >
            {t('လုပ်သားအဖြစ် ဝင်ရောက်ရန်', 'Enter as Worker')}
          </Button>
        </div>
      </Card>
    )
  }

  const myApps = applications.filter((a) => a.worker_id === currentUser.id)
  const active = section ?? sections.find(s => myApps.some(a => sectionFor[a.status] === s)) ?? 'In progress'
  const visible = myApps.filter(a => sectionFor[a.status] === active)
    .sort((a, b) => active === 'In progress'
      ? (a.opportunity?.deadline_date ?? '').localeCompare(b.opportunity?.deadline_date ?? '')
      : b.updated_at.localeCompare(a.updated_at))
  const totalEarnedMmk = myApps
    .filter((a) => a.status === 'paid')
    .reduce((sum, a) => sum + (a.opportunity?.pay_amount_mmk ?? 0), 0)

  const handleWorkSubmit = async (e: FormEvent, appId: string) => {
    e.preventDefault()
    const notes = notesByApp[appId] ?? ''
    const file = filesByApp[appId] ?? null
    setSending(appId)
    setSent('')
    const ok = await submitApplicationWork(appId, notes, file)
    setSending('')
    if (ok) {
      setSent(appId)
      setSection('Awaiting review')
      setNotesByApp((prev) => ({ ...prev, [appId]: '' }))
      setFilesByApp((prev) => ({ ...prev, [appId]: null }))
    }
  }

  return (
    <div className="space-y-9 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-3">
          <Badge>
            <CheckCircle2 className="h-3.5 w-3.5" />
            {t('အလုပ်ပြီးမြောက်မှုနှင့် လုပ်ခပေးချေမှု', 'Work Submission & Payouts')}
          </Badge>
          <h1 className="font-display text-3xl font-bold tracking-tight text-espresso-ink md:text-[2.375rem] md:leading-tight">
            {t('ကျွန်မ၏ လျှောက်လွှာများနှင့် အလုပ်များ', 'My Applications & Work')}
          </h1>
        </div>

        <Card className="px-6 py-4 flex items-center gap-4 md:py-3 md:translate-y-3">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-petal-cream text-golden-ochre">
            <Wallet className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold leading-relaxed text-warm-umber">
              {t('စုစုပေါင်း ရရှိငွေ', 'Total Earned')}
            </p>
            <p className="font-display text-[1.75rem] font-semibold leading-9 tabular-nums text-espresso-ink">
              {formatMmk(totalEarnedMmk, language)}
            </p>
          </div>
        </Card>
      </div>

      <div role="group" aria-label={t('ကျွန်မ၏ အလုပ်များ စစ်ထုတ်ရန်', 'Filter My Work')} className="grid auto-rows-fr grid-cols-2 gap-2 md:grid-cols-4">
        {sections.map(s => (
          <Button key={s} variant={active === s ? 'accent' : 'outline'}
            className="w-full justify-between gap-1.5 rounded-xl px-2.5 text-start text-xs sm:px-3"
            aria-pressed={active === s} disabled={busy} onClick={() => setSection(s)}>
            <span className="min-w-0">{sectionLabels[s][language]}</span>
            <span className="grid min-h-5 min-w-5 shrink-0 place-items-center rounded-full bg-warm-bisque px-1 tabular-nums text-espresso-on-honey">
              {myApps.filter(a => sectionFor[a.status] === s).length}
            </span>
          </Button>
        ))}
      </div>
      {visible.length === 0 ? (
        <Card className="text-center space-y-4 py-12">
          <CardTitle>{sectionLabels[active][language]}</CardTitle>
          <CardDescription>
            {emptyMessage[active][language]}
          </CardDescription>
          <div className="pt-2">
            <Link href="/opportunities">
              <Button variant="accent">
                {t('အလုပ်အခွင့်အလမ်းများ ကြည့်ရန်', 'Browse Opportunities')}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-6">
          {visible.map((app) => {
            const currentIdx = stageIndex(app.status)
            const opp = app.opportunity
            return (
              <Card key={app.id} className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-2.5">
                    <span className="font-sans text-sm font-semibold text-golden-ochre">
                      {opp?.vendor_name || t('လုပ်ငန်းရှင်', 'Vendor')}
                    </span>
                    <h2 className="font-display text-2xl font-bold leading-snug tracking-tight text-espresso-ink">
                      {opp ? productLabel(opp.skill_required, opp.title, language) : t('အလုပ်အခွင့်အလမ်း', 'Opportunity')}
                    </h2>
                    {opp && (
                      <p className="text-xs leading-relaxed text-warm-umber">
                        {t(`အရေအတွက် ${opp.quantity} ခု · တစ်နေ့ ${opp.daily_minutes_needed} မိနစ် · နောက်ဆုံးရက် ${formatDate(opp.deadline_date, language)}`, `${opp.quantity} pieces · ${opp.daily_minutes_needed} min/day · Due ${formatDate(opp.deadline_date, language)}`)}
                      </p>
                    )}
                  </div>

                  <div className="text-left md:text-right space-y-2">
                    <Badge
                      variant={
                        app.status === 'paid'
                          ? 'success'
                          : app.status === 'not_selected'
                            ? 'neutral'
                            : 'default'
                      }
                    >
                      {STATUS_LABEL[app.status][language]}
                    </Badge>
                    {opp && (
                      <p className="font-mono text-xl font-semibold tabular-nums text-espresso-ink">
                        {itemRate(opp, language)}
                        <span className="block text-sm font-medium text-warm-umber">{formatMmk(opp.pay_amount_mmk, language)} {t('လုပ်ခ', 'payout')}</span>
                      </p>
                    )}
                  </div>
                </div>

                {app.status === 'not_selected' ? (
                  <p className="rounded-2xl border border-nude-hairline bg-sandstone-band p-4 text-sm leading-relaxed text-warm-umber">
                    {t(
                      'ဤအလုပ်အခွင့်အလမ်းအတွက် အခြားအလုပ်အသင့်ဖြစ်နေသော လုပ်သားတစ်ဦးကို တာဝန်ပေးပြီးဖြစ်ပါသည်။ အခြားဖွင့်လှစ်ထားသော အလုပ်အခွင့်အလမ်းများတွင် ထပ်မံလျှောက်ထားနိုင်ပါသည်။',
                      'Another Work-Ready Worker was assigned to this Opportunity. You can apply to other open Opportunities anytime.'
                    )}
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {PIPELINE.map((step, idx) => {
                      const reached = idx <= currentIdx
                      return (
                        <div
                          key={step.key}
                          className={`rounded-2xl px-3 py-3 text-center text-xs font-semibold leading-snug transition-colors ${
                            reached
                              ? 'bg-honey-butter text-espresso-on-honey'
                              : 'bg-sandstone-band text-warm-umber'
                          }`}
                        >
                          {step[language]}
                        </div>
                      )
                    })}
                  </div>
                )}

                {app.status === 'applied' && (
                  <p className="text-sm leading-[1.85] text-warm-umber">
                    {t(
                      'လျှောက်လွှာပေးပို့ပြီးပါပြီ။ လုပ်ငန်းရှင်မှ လုပ်သားရွေးချယ်မှုကို စောင့်ဆိုင်းနေပါသည်။',
                      'Application sent. Waiting for the Vendor to select a Worker.'
                    )}
                  </p>
                )}

                {app.status === 'submitted' && (
                  <p role="status" className="rounded-2xl border border-honey-butter bg-petal-cream p-4 text-sm leading-relaxed text-espresso-on-honey">
                    {t(
                      'ပြီးစီးကြောင်း တင်ပြပြီးပါပြီ။ ငွေပေးချေမှုမတိုင်မီ လုပ်ငန်းရှင်၏ အတည်ပြုချက်ကို စောင့်ဆိုင်းနေပါသည်။',
                      'Work Submission sent. Waiting for Vendor approval before payout.'
                    )}
                  </p>
                )}
                {app.status === 'assigned' && (
                  <>
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-nude-hairline bg-creamy-ivory px-4 py-3">
                    <p className="text-xs leading-relaxed text-warm-umber flex items-center gap-1.5">
                      <CalendarClock className="h-3.5 w-3.5 shrink-0 text-golden-ochre" />
                      {opp
                        ? t(
                            `နောက်ဆုံးရက် ${formatDate(opp.deadline_date, language)} အမီ တစ်နေ့ ${opp.daily_minutes_needed} မိနစ်နှုန်းဖြင့် လုပ်ဆောင်ရန်`,
                            `Work ${opp.daily_minutes_needed} min/day to finish by ${formatDate(opp.deadline_date, language)}`
                          )
                        : t('အိမ်မှုအချိန်ဇယားနှင့် ဟန်ချက်ညီအောင် ချိန်ညှိနိုင်ပါသည်', 'Coordinate this work around your Household Routine')}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        openAssistant({
                          page: 'assignments',
                          applicationId: app.id,
                          opportunityId: opp?.id,
                          focusTopic: 'household',
                          presetPrompt: opp
                            ? t(
                                `"${opp.title}" အလုပ်နောက်ဆုံးရက် (${opp.deadline_date}) အမီ ပြီးအောင် ကျွန်မရဲ့ အိမ်မှုအချိန်ဇယားနဲ့ ဘယ်လိုခွဲလုပ်ရမလဲ စီစဉ်ပေးပါ။`,
                                `Help me fit "${opp.title}" around my Household Routine so I finish by ${opp.deadline_date}.`
                              )
                            : t('လက်ရှိအလုပ်အတွက် အချိန်ဇယားညှိပေးပါ။', 'Help me schedule time for this assignment.'),
                        })
                      }
                    >
                      {t('အချိန်ညှိမည်', 'Adjust Schedule')}
                    </Button>
                  </div>
                  <form
                    onSubmit={(e) => handleWorkSubmit(e, app.id)}
                    className="rounded-2xl border border-nude-hairline bg-linen-canvas p-5 space-y-5"
                  >
                    <div className="space-y-2">
                      <h3 className="text-base font-bold leading-[1.5] text-espresso-ink flex items-center gap-2">
                        <Upload className="h-4 w-4 text-golden-ochre" />
                        {t('ပြီးစီးကြောင်း အလုပ်တင်ပြရန်', 'Submit Finished Work')}
                      </h3>
                      <p className="text-xs leading-[1.8] text-warm-umber">
                        {opp?.description || t('လုပ်ငန်းရှင် အတည်ပြုနိုင်ရန် ပြီးစီးသွားသော လက်မှုလက်ရာ ဓာတ်ပုံကြည်လင်စွာနှင့် မှတ်ချက်အတိုချုပ် ထည့်သွင်းပေးပို့ပါ။', 'Upload a clear photo of your finished goods and short completion notes for Vendor approval.')}
                      </p>
                    </div>

                    <label className="block space-y-2">
                      <span className="text-xs font-semibold leading-relaxed text-espresso-ink">
                        {t('ပြီးစီးသွားသော လက်ရာဓာတ်ပုံ (မဖြစ်မနေ လိုအပ်သည်) · JPEG, PNG, WebP (၅ MB အထိ)', 'Finished work photo (required) · JPEG, PNG, WebP (up to 5 MB)')}
                      </span>
                      <Input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        required
                        disabled={busy}
                        onChange={(e) =>
                          setFilesByApp((prev) => ({
                            ...prev,
                            [app.id]: e.target.files?.[0] ?? null,
                          }))
                        }
                      />
                      {filesByApp[app.id] && (
                        <span className="block text-sm leading-relaxed text-warm-umber">{t('ရွေးချယ်ထားသည် - ', 'Selected: ')}{filesByApp[app.id]?.name}</span>
                      )}
                    </label>
                    {filesByApp[app.id] && (
                      <PhotoPreview file={filesByApp[app.id]!} />
                    )}

                    <label className="block space-y-2">
                      <span className="text-xs font-semibold leading-relaxed text-espresso-ink">
                        {t('ပြီးစီးမှု မှတ်ချက် (မဖြစ်မနေ လိုအပ်သည်)', 'Completion notes (required)')}
                      </span>
                      <Textarea
                        required
                        maxLength={500}
                        disabled={busy}
                        placeholder={t('အရေအတွက် ဘယ်နှခု ပြီးစီးပါသလဲ။ အရည်အသွေး စစ်ဆေးထားသည်များကို ရေးသားပါ...', 'How many pieces are finished? Note any quality checks...')}
                        value={notesByApp[app.id] ?? ''}
                        onChange={(e) =>
                          setNotesByApp((prev) => ({
                            ...prev,
                            [app.id]: e.target.value,
                          }))
                        }
                      />
                    </label>

                    {mode === 'local-preview' && <p className="text-xs leading-relaxed text-warm-umber">{t('အစမ်းကြည့်ရှုမှု · နမူနာဓာတ်ပုံ တစ်ပုံသုံးနိုင်ပါသည်။ ဤဘရောက်ဆာအတွင်း၌သာ သိမ်းဆည်းပါမည်။', 'Local Preview · Stored in this browser only.')}</p>}
                    {error && <p role="alert" className="text-sm text-brick-error">{error}</p>}
                    <Button type="submit" variant="accent" disabled={busy || !filesByApp[app.id] || !notesByApp[app.id]?.trim()}>
                      {sending === app.id ? t('ပေးပို့နေပါသည်...', 'Submitting...') : t('စစ်ဆေးရန် တင်ပြရန်', 'Submit for Review')}
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </form>
                  </>
                )}

                {sent === app.id && (
                  <p
                    role="status"
                    className="text-sm font-semibold text-golden-ochre"
                  >
                    {t('ပြီးစီးသော လက်ရာကို စစ်ဆေးရန် တင်ပြပြီးပါပြီ။', 'Work Submission sent for Vendor review.')}
                  </p>
                )}
                {(app.status === 'submitted' || app.status === 'paid') && (
                  <WorkSubmission app={app} />
                )}

                {app.status === 'paid' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-honey-butter bg-petal-cream p-4">
                    <p className="text-sm font-semibold leading-[1.8] text-golden-ochre">
                      {t(
                        `အတည်ပြုပြီး ငွေပေးချေပြီးပါပြီ — ${formatMmk(opp?.pay_amount_mmk ?? 0, language)} ကို LatTwel အကျိုးသက်ရောက်မှု အစီရင်ခံစာတွင် မှတ်တမ်းတင်ပြီးဖြစ်ပါသည်။`,
                        `Approved & Paid — ${formatMmk(opp?.pay_amount_mmk ?? 0, language)} recorded in the LatTwel Impact Report.`
                      )}
                    </p>
                    <div className="flex items-center gap-2">
                      <Link href="/circle">
                        <Button variant="outline" size="sm">
                          <HeartHandshake className="h-3.5 w-3.5" />
                          {t('အသိုင်းအဝိုင်းတွင် မျှဝေရန်', 'Share in Circle')}
                        </Button>
                      </Link>
                      <Link href="/impact">
                        <Button variant="accent" size="sm">
                          {t('အကျိုးသက်ရောက်မှု ကြည့်ရန်', 'View Impact')}
                        </Button>
                      </Link>
                    </div>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
