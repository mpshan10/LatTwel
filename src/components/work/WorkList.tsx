'use client'

import { productLabel, categoryFor } from '@/lib/domain/products'

import { useState } from 'react'
import Link from 'next/link'
import { Users, ArrowLeftRight } from 'lucide-react'
import { WorkSubmission } from './WorkSubmission'
import { OpportunityTerms } from './OpportunityTerms'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useHer } from '@/lib/data/her-store'
import { useLanguage } from '@/lib/i18n/language-context'
import { craftLabel } from '@/lib/data/craft-catalog'
import { formatMmk, formatDate } from '@/lib/utils'
import type { Application, Opportunity } from '@/types/domain'

type RecordWithOpportunity = Application & { opportunity: Opportunity }
const decision = (a: Application) =>
  a.status === 'applied'
    ? 'Pending'
    : a.status === 'not_selected'
      ? 'Rejected'
      : 'Accepted'
const stage = (a: Application) =>
  a.status === 'paid'
    ? 'Completed'
    : a.status === 'submitted'
      ? 'Submitted'
      : 'In Progress'

export function WorkList({
  view,
}: {
  view: 'applicants' | 'vendor' | 'worker'
}) {
  const { language, t } = useLanguage()
  const {
    currentUser,
    opportunities,
    applications,
    loading,
    mode,
    busy,
    assignApplication,
    rejectApplication,
    approveApplicationPayout,
  } = useHer()
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')
  const [opportunity, setOpportunity] = useState('')
  const [message, setMessage] = useState('')
  const hiring = view === 'applicants'
  const worker = view === 'worker'
  const Icon = hiring ? Users : ArrowLeftRight
  if (loading) return <p role="status">{t('မှတ်တမ်းများ ဖွင့်နေပါသည်…', 'Loading records…')}</p>
  if (currentUser?.role !== (worker ? 'worker' : 'vendor'))
    return (
      <Card>
        <CardTitle>
          {worker
            ? t('ဤစာမျက်နှာကို ကြည့်ရှုရန် လုပ်သားအကောင့်သို့ ပြောင်းပါ။', 'Switch to the Worker role to view this page.')
            : t('ဤစာမျက်နှာကို ကြည့်ရှုရန် လုပ်ငန်းရှင်အကောင့်သို့ ပြောင်းပါ။', 'Switch to the Vendor role to view this page.')}
        </CardTitle>
      </Card>
    )
  const owned = opportunities.filter((o) => o.vendor_id === currentUser.id)
  const records = applications
    .filter(
      (a): a is RecordWithOpportunity =>
        !!a.opportunity &&
        (worker
          ? a.worker_id === currentUser.id
          : a.opportunity.vendor_id === currentUser.id) &&
        (hiring || decision(a) === 'Accepted')
    )
    .sort(
      (a, b) =>
        Date.parse(hiring ? b.created_at : b.updated_at) -
        Date.parse(hiring ? a.created_at : a.updated_at)
    )
  const count = (label: string) =>
    records.filter((a) => (hiring ? decision(a) : stage(a)) === label).length
  const paid = records.reduce(
    (total, a) =>
      total + (a.status === 'paid' ? a.opportunity.pay_amount_mmk : 0),
    0
  )
  const summary = hiring
    ? [
        [t('စုစုပေါင်း လျှောက်ထားသူများ', 'Total applicants'), records.length],
        [t('စောင့်ဆိုင်းဆဲ', 'Pending'), count('Pending')],
        [t('လက်ခံပြီး', 'Accepted'), count('Accepted')],
        [t('ငြင်းပယ်ပြီး', 'Rejected'), count('Rejected')],
      ]
    : [
        [worker ? t('လုပ်ဆောင်နေဆဲ အလုပ်', 'Active Work') : t('တာဝန်ပေးထားသော အလုပ်', 'Assigned Work'), count('In Progress')],
        [worker ? t('တင်ပြပြီး အလုပ်', 'Submitted Work') : t('စစ်ဆေးရန် စောင့်ဆိုင်းဆဲ', 'Awaiting Review'), count('Submitted')],
        [t('ပြီးမြောက်ပြီး အလုပ်', 'Completed Work'), count('Completed')],
        [worker ? t('စုစုပေါင်း ရရှိငွေ', 'Total Earnings') : t('စုစုပေါင်း ပေးချေငွေ', 'Total Paid'), formatMmk(paid, language)],
      ]
  const filters = hiring
    ? ['All', 'Pending', 'Accepted', 'Rejected']
    : ['All', 'Pending', 'In Progress', 'Submitted', 'Completed', 'Paid']
  const filterLabel = (f: string) => {
    if (language === 'en') return f
    const map: Record<string, string> = {
      All: 'အားလုံး',
      Pending: 'စောင့်ဆိုင်းဆဲ',
      Accepted: 'လက်ခံပြီး',
      Rejected: 'ငြင်းပယ်ပြီး',
      'In Progress': 'လုပ်ဆောင်နေဆဲ',
      Submitted: 'တင်ပြပြီး',
      Completed: 'ပြီးမြောက်ပြီး',
      Paid: 'ငွေပေးချေပြီး',
    }
    return map[f] ?? f
  }
  const visible = records.filter((a) => {
    const label = hiring ? decision(a) : stage(a)
    const matches =
      filter === 'All' ||
      filter === label ||
      (!hiring &&
        ((filter === 'Pending' && a.status !== 'paid') ||
          (filter === 'Paid' && a.status === 'paid')))
    const names = [
      a.opportunity.title,
          productLabel(a.opportunity.skill_required, a.opportunity.title, language),
      worker ? a.opportunity.vendor_name : a.worker?.name,
    ]
    return (
      matches &&
      (!opportunity || a.opportunity_id === opportunity) &&
      names.join(' ').toLowerCase().includes(search.trim().toLowerCase())
    )
  })
  async function act(
    a: RecordWithOpportunity,
    action: 'accept' | 'reject' | 'pay'
  ) {
    const name = a.worker?.name || t('ဤလုပ်သား', 'this worker')
    const title = productLabel(a.opportunity.skill_required, a.opportunity.title, language)
    const prompt =
      action === 'accept'
        ? t(`“${title}” ကို ${name} အား တာဝန်ပေးမည်လား? ကျန်လျှောက်ထားသူများကို ရွေးချယ်မခံရဟု မှတ်သားပါမည်။`, `Assign “${title}” to ${name}? All other pending applicants will be marked not selected.`)
        : action === 'reject'
          ? t(`“${title}” အတွက် ${name} ကို ငြင်းပယ်မည်လား? ဤလျှောက်လွှာကို ပိတ်ပါမည်။`, `Reject ${name} for “${title}”? This application will be closed.`)
          : t(`“${title}” ကို အတည်ပြုပြီး ${name} အား ${formatMmk(a.opportunity.pay_amount_mmk, language)} ပေးချေပြီးဟု မှတ်သားမည်လား?`, `Approve “${title}” and record ${formatMmk(a.opportunity.pay_amount_mmk, language)} as paid to ${name}? No money will be transferred.`)
    if (!window.confirm(prompt)) return
    setMessage('')
    const run =
      action === 'accept'
        ? assignApplication
        : action === 'reject'
          ? rejectApplication
          : approveApplicationPayout
    if (await run(a.id))
      setMessage(
        action === 'accept'
          ? t('လုပ်သားအား တာဝန်ပေးပြီးပါပြီ။ အလုပ်နှင့် ငွေစာရင်းတွင် ကြည့်ရှုနိုင်ပါသည်။', 'Worker assigned. View the work in Transactions.')
          : action === 'reject'
            ? t('လျှောက်လွှာကို ငြင်းပယ်ပြီးပါပြီ။', 'Application rejected.')
            : t('လက်ရာကို အတည်ပြုပြီး ငွေပေးချေမှု မှတ်တမ်းတင်ပြီးပါပြီ။', 'Work approved and payment recorded.')
      )
  }
  return (
    <div className="space-y-10 animate-fade-up">
      <div className="space-y-2">
        <Badge>
          <Icon className="h-3.5 w-3.5" />
          {worker ? t('လုပ်သား', 'Worker') : t('လုပ်ငန်းရှင်', 'Vendor')}
        </Badge>
        <h1 className="font-display text-3xl font-bold tracking-tight text-espresso-ink md:text-[2.75rem] md:leading-tight">
          {hiring ? t('လျှောက်ထားသူများ', 'Applicants') : t('အလုပ်နှင့် ငွေစာရင်း', 'Transactions')}
        </h1>
        <p className="max-w-prose text-[15px] leading-relaxed text-warm-umber md:text-[17px] md:leading-[1.65]">
          {hiring
            ? t('လျှောက်လွှာများကို စစ်ဆေးပြီး အလုပ်အသင့်ဖြစ်နေသော လုပ်သားများနှင့် ချိတ်ဆက်ပါ။', 'Review applications and connect with Work-Ready workers.')
            : worker
              ? t('သင့်အလုပ်များ၊ တင်ပြချက်များနှင့် ငွေပေးချေမှု မှတ်တမ်းများကို ကြည့်ရှုပါ။', 'Follow your assigned work, submissions, and payment history.')
              : t('တာဝန်ပေးထားသော အလုပ်များ၊ တင်ပြချက်များနှင့် ငွေပေးချေမှု မှတ်တမ်းများကို စီမံပါ။', 'Track assigned work, review submissions, and manage payment records.')}
        </p>
      </div>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {summary.map(([label, value]) => (
            <Card key={label} className="p-5 md:p-5">
              <CardDescription>{label}</CardDescription>
              <div className="mt-1.5 break-words font-display text-2xl font-semibold leading-8 tracking-tight tabular-nums">
                {value}
              </div>
            </Card>
          ))}
        </div>
        {!hiring && (
          <CardDescription>
            {t(
              'စောင့်ဆိုင်းဆဲ အလုပ်များတွင် လုပ်ဆောင်နေဆဲနှင့် စစ်ဆေးရန်စောင့်ဆိုင်းဆဲ တင်ပြချက်များ ပါဝင်ပါသည်။ အတည်ပြုပြီးပါက ငွေပေးချေပြီးဟု မှတ်တမ်းတင်ပါမည်။',
              'Pending work includes work in progress and submissions awaiting review. Approval records completed work as paid.'
            )}
          </CardDescription>
        )}
        {mode === 'local-preview' && (
          <Badge variant="neutral">{t('အစမ်းကြည့်ရှုမှု · နမူနာမှတ်တမ်းများ', 'Local Preview · Sample records')}</Badge>
        )}
      </div>
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            type="search"
            aria-label={t('မှတ်တမ်းများ ရှာဖွေရန်', 'Search records')}
            placeholder={
              worker
                ? t('လုပ်ငန်းရှင် သို့မဟုတ် အလုပ်အမည် ရှာဖွေရန်', 'Search vendor or opportunity')
                : t('လျှောက်ထားသူ သို့မဟုတ် အလုပ်အမည် ရှာဖွေရန်', 'Search applicant or opportunity')
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            aria-label={t('အလုပ်အခွင့်အလမ်း', 'Opportunity')}
            className="min-w-0 rounded-xl border border-nude-hairline bg-linen-canvas px-4 py-3 text-[15px] text-espresso-ink transition-colors duration-150 focus:border-honey-butter focus:outline-none focus:ring-2 focus:ring-honey-butter"
            value={opportunity}
            onChange={(e) => setOpportunity(e.target.value)}
          >
            <option value="">{t('အလုပ်အခွင့်အလမ်းအားလုံး', 'All opportunities')}</option>
            {(worker ? records.map((a) => a.opportunity) : owned).map((o) => (
              <option key={o.id} value={o.id}>
                {productLabel(o.skill_required, o.title, language)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          {filters.map((f) => (
            <Button
              size="sm"
              key={f}
              aria-pressed={filter === f}
              variant={filter === f ? 'accent' : 'outline'}
              onClick={() => setFilter(f)}
            >
              {filterLabel(f)}
            </Button>
          ))}
        </div>
        {message && (
          <p role="status" className="rounded-xl border border-honey-butter bg-petal-cream px-4 py-3 text-sm font-medium text-espresso-on-honey">
            {message}
          </p>
        )}
        {!visible.length && (
          <Card>
            <CardTitle>
              {records.length
                ? t('ကိုက်ညီသော မှတ်တမ်း မတွေ့ပါ', 'No matching records')
                : hiring
                  ? t('လျှောက်လွှာ မရှိသေးပါ', 'No applications yet')
                  : t('တာဝန်ပေးထားသော အလုပ် မရှိသေးပါ', 'No assigned work yet')}
            </CardTitle>
            <CardDescription>
              {records.length
                ? t('အခြားစစ်ထုတ်မှု သို့မဟုတ် ရှာဖွေမှုကို စမ်းကြည့်ပါ။', 'Try another filter or search.')
                : hiring
                  ? t('သင့်အလုပ်အခွင့်အလမ်းများအတွက် လျှောက်လွှာများ ဤနေရာတွင် ပေါ်လာပါမည်။', 'Applications for your opportunities will appear here.')
                  : t('လက်ခံထားသော လျှောက်လွှာများ ဤနေရာတွင် ပေါ်လာပါမည်။', 'Accepted applications will appear here.')}
            </CardDescription>
          </Card>
        )}
        {visible.map((a) => {
          const o = a.opportunity
          const photo = hiring
            ? a.worker?.practice_sample_url
            : a.submission_image_url
          const review = !worker && !hiring && a.status === 'submitted'
          return (
            <Card key={a.id} className="space-y-5 [overflow-wrap:anywhere]">
              <div className="flex flex-wrap justify-between items-start gap-3">
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-2">
                    {hiring && a.worker?.name && (
                      <span
                        aria-hidden="true"
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-petal-cream text-sm font-bold text-golden-ochre"
                      >
                        {a.worker.name
                          .trim()
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((part) => part[0])
                          .join('')
                          .toUpperCase()}
                      </span>
                    )}
                    {hiring ? a.worker?.name || t('လုပ်သား', 'Worker') : productLabel(o.skill_required, o.title, language)}
                  </CardTitle>
                  <CardDescription>
                    {hiring
                      ? productLabel(o.skill_required, o.title, language)
                      : worker
                        ? o.vendor_name
                        : a.worker?.name || t('လုပ်သား', 'Worker')}
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  {hiring && a.worker?.is_work_ready && (
                    <Badge variant="success">{t('အလုပ်အသင့်ဖြစ်ပြီး', 'Work-Ready')}</Badge>
                  )}
                  <Badge
                    variant={
                      a.status === 'paid'
                        ? 'success'
                        : a.status === 'not_selected'
                          ? 'neutral'
                          : 'default'
                    }
                  >
                    {filterLabel(hiring ? decision(a) : stage(a))}
                  </Badge>
                  {!hiring && (
                    <Badge
                      variant={a.status === 'paid' ? 'success' : 'warning'}
                    >
                      {a.status === 'paid' ? t('ငွေပေးချေပြီး', 'Paid') : t('ငွေပေးချေရန် စောင့်ဆိုင်းဆဲ', 'Payment pending')}
                    </Badge>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] leading-5 text-warm-umber">
                <span className="capitalize">{categoryFor(o.skill_required)?.[language] ?? craftLabel(o.skill_required, language)}</span>
                {hiring ? (
                  <>
                    {a.worker && <span>{a.worker.daily_minutes} {t('မိနစ်/နေ့', 'min/day')}</span>}
                    <span>{t('လျှောက်ထားသည့်ရက်', 'Applied')} {formatDate(a.created_at, language)}</span>
                  </>
                ) : (
                  <>
                    <span>{o.quantity} {t('ခု', 'pieces')}</span>
                    <span>{t('နောက်ဆုံးရက်', 'Due')} {formatDate(o.deadline_date, language)}</span>
                    <strong className="font-mono font-medium tabular-nums text-golden-ochre">
                      {formatMmk(o.pay_amount_mmk, language)}
                    </strong>
                  </>
                )}
              </div>
              <details className="rounded-2xl border border-nude-hairline bg-sandstone-band p-4 text-sm">
                <summary className="cursor-pointer font-semibold text-golden-ochre">
                  {review ? t('တင်ပြချက် စစ်ဆေးရန်', 'Review Submission') : t('အသေးစိတ် ကြည့်ရန်', 'View Details')}
                </summary>
                <div className="mt-4 space-y-3">
                  {!worker && (a.worker?.bio || a.worker?.previewBio) && (
                    <p>{a.worker.bio || a.worker.previewBio}</p>
                  )}
                  {!hiring && !worker && a.worker && (
                    <p>
                      {a.worker.name} · {a.worker.daily_minutes} {t('မိနစ်/နေ့', 'min/day')} ·{' '}
                      {a.worker.skills.map(s => craftLabel(s, language)).join(', ')}
                    </p>
                  )}
                  <p>{o.description}</p>
                  <OpportunityTerms
                    opportunity={o}
                    preview={mode === 'local-preview'}
                    language={language}
                  />
                  {hiring ? (
                    <>
                      <p>
                        {t('ကျွမ်းကျင်မှုများ', 'Skills')} · {a.worker?.skills.map(s => craftLabel(s, language)).join(', ') || t('မဖော်ပြထားပါ', 'None listed')}
                      </p>
                      <p>
                        {o.quantity} {t('ခု', 'pieces')} · {formatMmk(o.pay_amount_mmk, language)} ·{' '}
                        {t('နောက်ဆုံးရက်', 'Due')} {formatDate(o.deadline_date, language)}
                      </p>
                    </>
                  ) : (
                    <p>{t('ပြင်ဆင်သည့်ရက်', 'Updated')} {formatDate(a.updated_at, language)}</p>
                  )}
                  {hiring && photo && (
                    <figure>
                      <figcaption className="mb-2 font-semibold">
                        {t('လေ့ကျင့်နမူနာ', 'Practice Sample')}
                      </figcaption>
                      <img
                        className="max-h-96 rounded-xl object-contain"
                        src={photo}
                        alt="Applicant practice sample"
                      />
                    </figure>
                  )}
                  {!hiring && (
                    <WorkSubmission
                      app={a}
                      busy={busy}
                      approve={review ? () => act(a, 'pay') : undefined}
                    />
                  )}
                </div>
              </details>
              {hiring && a.status === 'applied' && o.status === 'open' && (
                <div className="flex flex-wrap gap-3">
                  <Button
                    disabled={busy}
                    variant="accent"
                    onClick={() => act(a, 'accept')}
                  >
                    {t('လျှောက်ထားသူကို လက်ခံမည်', 'Accept Applicant')}
                  </Button>
                  <Button
                    disabled={busy}
                    variant="outline"
                    onClick={() => act(a, 'reject')}
                  >
                    {t('ငြင်းပယ်မည်', 'Reject Applicant')}
                  </Button>
                </div>
              )}
              {worker && a.status === 'assigned' && (
                <Link
                  href="/assignments"
                  className="inline-block text-sm font-semibold text-golden-ochre hover:underline"
                >
                  {t('ကျွန်မ၏ အလုပ်များတွင် တင်ပြရန် →', 'Submit in My Work →')}
                </Link>
              )}
            </Card>
          )
        })}
      </div>
    </div>
  )
}
