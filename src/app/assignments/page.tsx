'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  CheckCircle2,
  HeartHandshake,
  Sparkles,
  Upload,
  Wallet,
} from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { useAssistant } from '@/components/assistant/assistant-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Input, Textarea } from '@/components/ui/input'
import { formatDate, formatMmk } from '@/lib/utils'
import type { ApplicationStatus } from '@/types/domain'
import { itemRate } from '../opportunities/summary'

const sections = ['In progress', 'Awaiting review', 'Applications', 'History'] as const
type Section = typeof sections[number]
const sectionLabels: Record<Section, string> = {
  'In progress': 'လုပ်ဆောင်နေဆဲ',
  'Awaiting review': 'စစ်ဆေးရန် စောင့်ဆိုင်းဆဲ',
  Applications: 'လျှောက်ထားပြီး',
  History: 'မှတ်တမ်း',
}
const sectionFor: Record<ApplicationStatus, Section> = {
  assigned: 'In progress', submitted: 'Awaiting review', applied: 'Applications',
  paid: 'History', not_selected: 'History',
}
const emptyMessage: Record<Section, string> = {
  'In progress': 'လုပ်ငန်းရှင်က သင့်ကို ရွေးချယ်တာဝန်ပေးလိုက်သည်နှင့် လုပ်ဆောင်ရမည့်အလုပ်များ ဤနေရာတွင် ပေါ်လာပါမည်။',
  'Awaiting review': 'လုပ်ငန်းရှင် အတည်ပြုချက်စောင့်ဆိုင်းနေသော တင်ပြချက် မရှိသေးပါ။',
  Applications: 'လုပ်ငန်းရှင် ဆုံးဖြတ်ချက်စောင့်ဆိုင်းနေသော လျှောက်လွှာ မရှိသေးပါ။',
  History: 'ငွေပေးချေပြီးသော အလုပ်များနှင့် ရွေးချယ်မခံရသော လျှောက်လွှာများ ဤနေရာတွင် ပေါ်လာပါမည်။',
}

const PIPELINE: { key: ApplicationStatus; label: string }[] = [
  { key: 'applied', label: 'လျှောက်ထားပြီး' },
  { key: 'assigned', label: 'တာဝန်ပေးပြီး' },
  { key: 'submitted', label: 'တင်ပြပြီး' },
  { key: 'paid', label: 'ငွေပေးချေပြီး' },
]

const STATUS_LABEL: Record<ApplicationStatus, string> = {
  applied: 'လျှောက်ထားပြီး',
  assigned: 'တာဝန်ပေးပြီး',
  submitted: 'တင်ပြပြီး',
  paid: 'ငွေပေးချေပြီး',
  not_selected: 'ရွေးချယ်မခံရပါ',
}

function stageIndex(status: ApplicationStatus): number {
  return PIPELINE.findIndex((step) => step.key === status)
}

export default function AssignmentsPage() {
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

  const [notesByApp, setNotesByApp] = useState<Record<string, string>>({})
  const [filesByApp, setFilesByApp] = useState<Record<string, File | null>>({})
  const [section, setSection] = useState<Section | null>(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('view') === 'applications'
      ? 'Applications' : null
  )
  if (loading) return <p role="status">ကျွန်မ၏ အလုပ်များကို ဖွင့်နေပါသည်...</p>

  if (!currentUser || currentUser.role !== 'worker') {
    return (
      <Card className="max-w-xl mx-auto text-center space-y-5 animate-fade-up">
        <Badge>ကျွန်မ၏ အလုပ်များနှင့် လျှောက်လွှာများ</Badge>
        <CardTitle>သင့်အလုပ်များကို စစ်ဆေးရန် လုပ်သားအကောင့်သို့ ပြောင်းပါ</CardTitle>
        <CardDescription>
          ပြီးစီးသွားသော လက်မှုလက်ရာ ဓာတ်ပုံများတင်ပြပြီး MMK လုပ်ခပေးချေမှု အခြေအနေများကို ကြည့်ရှုနိုင်ပါသည်။
        </CardDescription>
        <div className="pt-2">
          <Button
            variant="accent"
            disabled={busy}
            onClick={() => switchDemoRole('worker')}
          >
            လုပ်သားအဖြစ် ဝင်ရောက်ရန်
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
    const ok = await submitApplicationWork(appId, notes, file)
    if (ok) {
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
            အလုပ်ပြီးမြောက်မှုနှင့် လုပ်ခပေးချေမှု
          </Badge>
          <h1 className="text-3xl md:text-4xl font-black tracking-normal leading-[1.45] text-[#141218]">
            ကျွန်မ၏ လျှောက်လွှာများနှင့် အလုပ်များ
          </h1>
        </div>

        <Card className="px-6 py-4 flex items-center gap-4 md:py-3 md:translate-y-3">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f2ecfc] text-[#5b34b4]">
            <Wallet className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold leading-relaxed text-[#625b6e]">
              စုစုပေါင်း ရရှိငွေ
            </p>
            <p className="text-2xl font-black tracking-normal text-[#141218]">
              {formatMmk(totalEarnedMmk)}
            </p>
          </div>
        </Card>
      </div>

      <div role="group" aria-label="ကျွန်မ၏ အလုပ်များ စစ်ထုတ်ရန်" className="flex flex-wrap gap-2">
        {sections.map(s => (
          <Button key={s} variant={active === s ? 'accent' : 'outline'}
            aria-pressed={active === s} disabled={busy} onClick={() => setSection(s)}>
            {sectionLabels[s]} <span className="rounded-full bg-black/10 px-2">{myApps.filter(a => sectionFor[a.status] === s).length}</span>
          </Button>
        ))}
      </div>
      {visible.length === 0 ? (
        <Card className="text-center space-y-4 py-12">
          <CardTitle>{sectionLabels[active]}</CardTitle>
          <CardDescription>
            {emptyMessage[active]}
          </CardDescription>
          <div className="pt-2">
            <Link href="/opportunities">
              <Button variant="accent">
                အလုပ်အခွင့်အလမ်းများ ကြည့်ရန်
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
                    <span className="text-xs font-bold leading-relaxed text-[#5b34b4]">
                      {opp?.vendor_name || 'လုပ်ငန်းရှင်'}
                    </span>
                    <h2 className="text-2xl font-black tracking-normal leading-[1.45] text-[#141218]">
                      {opp?.title || 'အလုပ်အခွင့်အလမ်း'}
                    </h2>
                    {opp && (
                      <p className="text-xs leading-relaxed text-[#625b6e]">
                        အရေအတွက် {opp.quantity} ခု · တစ်နေ့ {opp.daily_minutes_needed} မိနစ်
                        · နောက်ဆုံးရက် {formatDate(opp.deadline_date)}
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
                      {STATUS_LABEL[app.status]}
                    </Badge>
                    {opp && (
                      <p className="text-xl font-black text-[#141218]">
                        {itemRate(opp)}
                        <span className="block text-sm font-medium text-[#625b6e]">{formatMmk(opp.pay_amount_mmk)} payout</span>
                      </p>
                    )}
                  </div>
                </div>

                {app.status === 'not_selected' ? (
                  <p className="rounded-2xl bg-[#f3f1f6] p-4 text-sm leading-[1.85] text-[#625b6e]">
                    ဤအလုပ်အခွင့်အလမ်းအတွက် အခြားအလုပ်အသင့်ဖြစ်နေသော လုပ်သားတစ်ဦးကို တာဝန်ပေးပြီးဖြစ်ပါသည်။
                    အခြားဖွင့်လှစ်ထားသော အလုပ်အခွင့်အလမ်းများတွင် ထပ်မံလျှောက်ထားနိုင်ပါသည်။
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
                              ? 'bg-[#141218] text-white'
                              : 'bg-[#f3f1f6] text-[#8c8498]'
                          }`}
                        >
                          {step.label}
                        </div>
                      )
                    })}
                  </div>
                )}

                {app.status === 'applied' && (
                  <p className="text-sm leading-[1.85] text-[#625b6e]">
                    လျှောက်လွှာပေးပို့ပြီးပါပြီ။ လုပ်ငန်းရှင်မှ လုပ်သားရွေးချယ်မှုကို စောင့်ဆိုင်းနေပါသည်။
                  </p>
                )}

                {app.status === 'submitted' && (
                  <p role="status" className="rounded-2xl bg-amber-50 p-4 text-sm leading-[1.85] text-amber-950">
                    ပြီးစီးကြောင်း တင်ပြပြီးပါပြီ။ ငွေပေးချေမှုမတိုင်မီ လုပ်ငန်းရှင်၏ အတည်ပြုချက်ကို စောင့်ဆိုင်းနေပါသည်။
                  </p>
                )}
                {app.status === 'assigned' && (
                  <>
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e7e2ee] bg-white px-4 py-3">
                    <p className="text-xs leading-relaxed text-[#625b6e] flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#5b34b4]" />
                      {opp
                        ? `နောက်ဆုံးရက် ${formatDate(opp.deadline_date)} အမီ တစ်နေ့ ${opp.daily_minutes_needed} မိနစ်နှုန်းဖြင့် လုပ်ဆောင်ရန်`
                        : 'အိမ်မှုအချိန်ဇယားနှင့် ဟန်ချက်ညီအောင် ချိန်ညှိနိုင်ပါသည်'}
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
                            ? `"${opp.title}" အလုပ်နောက်ဆုံးရက် (${opp.deadline_date}) အမီ ပြီးအောင် ကျွန်မရဲ့ အိမ်မှုအချိန်ဇယားနဲ့ ဘယ်လိုခွဲလုပ်ရမလဲ စီစဉ်ပေးပါ။`
                            : 'လက်ရှိအလုပ်အတွက် အချိန်ဇယားညှိပေးပါ။',
                        })
                      }
                    >
                      အချိန်ညှိမည်
                    </Button>
                  </div>
                  <form
                    onSubmit={(e) => handleWorkSubmit(e, app.id)}
                    className="rounded-2xl border border-[#e7e2ee] bg-[#faf9fb] p-5 space-y-5"
                  >
                    <div className="space-y-2">
                      <h3 className="text-base font-black leading-[1.5] text-[#141218] flex items-center gap-2">
                        <Upload className="h-4 w-4 text-[#5b34b4]" />
                        ပြီးစီးကြောင်း အလုပ်တင်ပြရန်
                      </h3>
                      <p className="text-xs leading-[1.8] text-[#625b6e]">
                        {opp?.description || 'လုပ်ငန်းရှင် အတည်ပြုနိုင်ရန် ပြီးစီးသွားသော လက်မှုလက်ရာ ဓာတ်ပုံကြည်လင်စွာနှင့် မှတ်ချက်အတိုချုပ် ထည့်သွင်းပေးပို့ပါ။'}
                      </p>
                    </div>

                    <label className="block space-y-2">
                      <span className="text-xs font-semibold leading-relaxed text-[#141218]">
                        ပြီးစီးသွားသော လက်ရာဓာတ်ပုံ (မဖြစ်မနေ လိုအပ်သည်)
                      </span>
                      <Input
                        type="file"
                        required
                        accept="image/*"
                        onChange={(e) =>
                          setFilesByApp((prev) => ({
                            ...prev,
                            [app.id]: e.target.files?.[0] ?? null,
                          }))
                        }
                      />
                      {filesByApp[app.id] && (
                        <span className="block text-sm leading-relaxed text-[#625b6e]">ရွေးချယ်ထားသည် - {filesByApp[app.id]?.name}</span>
                      )}
                    </label>

                    <label className="block space-y-2">
                      <span className="text-xs font-semibold leading-relaxed text-[#141218]">
                        ပြီးစီးမှု မှတ်ချက် (မဖြစ်မနေ လိုအပ်သည်)
                      </span>
                      <Textarea
                        required
                        maxLength={500}
                        placeholder="အရေအတွက် ဘယ်နှခု ပြီးစီးပါသလဲ။ အရည်အသွေး စစ်ဆေးထားသည်များကို ရေးသားပါ..."
                        value={notesByApp[app.id] ?? ''}
                        onChange={(e) =>
                          setNotesByApp((prev) => ({
                            ...prev,
                            [app.id]: e.target.value,
                          }))
                        }
                      />
                    </label>

                    {mode === 'local-preview' && <p className="text-xs leading-relaxed text-[#625b6e]">အစမ်းကြည့်ရှုမှု · နမူနာဓာတ်ပုံ တစ်ပုံသုံးနိုင်ပါသည်။ ဤဘရောက်ဆာအတွင်း၌သာ သိမ်းဆည်းပါမည်။</p>}
                    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
                    <Button type="submit" variant="accent" disabled={busy || !filesByApp[app.id] || !notesByApp[app.id]?.trim()}>
                      {busy ? 'ပေးပို့နေပါသည်...' : 'စစ်ဆေးရန် တင်ပြရန်'}
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </form>
                  </>
                )}

                {(app.submission_notes || app.submission_image_url) && (
                  <div className="rounded-2xl border border-[#e7e2ee] bg-[#faf9fb] p-4 space-y-3">
                    <p className="text-xs font-bold leading-relaxed text-[#5b34b4]">
                      တင်ပြထားသော အလုပ်လက်ရာ
                    </p>
                    {app.submission_image_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={app.submission_image_url}
                        alt="တင်ပြထားသော လက်မှုလက်ရာ"
                        className="h-48 w-full max-w-sm rounded-2xl object-cover border border-[#e7e2ee]"
                      />
                    )}
                    {app.submission_notes && (
                      <p className="text-sm leading-[1.85] text-[#141218]">
                        {app.submission_notes}
                      </p>
                    )}
                  </div>
                )}

                {app.status === 'paid' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                    <p className="text-sm font-semibold leading-[1.8] text-emerald-900">
                      အတည်ပြုပြီး ငွေပေးချေပြီးပါပြီ — {formatMmk(opp?.pay_amount_mmk ?? 0)}{' '}
                      ကို HER အကျိုးသက်ရောက်မှု အစီရင်ခံစာတွင် မှတ်တမ်းတင်ပြီးဖြစ်ပါသည်။
                    </p>
                    <div className="flex items-center gap-2">
                      <Link href="/circle">
                        <Button variant="outline" size="sm">
                          <HeartHandshake className="h-3.5 w-3.5" />
                          အသိုင်းအဝိုင်းတွင် မျှဝေရန်
                        </Button>
                      </Link>
                      <Link href="/impact">
                        <Button variant="accent" size="sm">
                          အကျိုးသက်ရောက်မှု ကြည့်ရန်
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
