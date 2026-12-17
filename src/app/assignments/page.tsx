'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  CheckCircle2,
  HeartHandshake,
  Upload,
  Wallet,
} from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Input, Textarea } from '@/components/ui/input'
import { formatDate, formatMmk } from '@/lib/utils'
import type { ApplicationStatus } from '@/types/domain'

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
    busy,
    switchDemoRole,
    submitApplicationWork,
  } = useHer()

  const [notesByApp, setNotesByApp] = useState<Record<string, string>>({})
  const [filesByApp, setFilesByApp] = useState<Record<string, File | null>>({})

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
  const totalEarnedMmk = myApps
    .filter((a) => a.status === 'paid')
    .reduce((sum, a) => sum + (a.opportunity?.pay_amount_mmk ?? 0), 0)

  const handleWorkSubmit = async (e: FormEvent, appId: string) => {
    e.preventDefault()
    const notes = notesByApp[appId] ?? ''
    const file = filesByApp[appId] ?? null
    const ok = await submitApplicationWork(appId, notes, file)
    if (ok) {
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

        <Card className="px-6 py-4 flex items-center gap-4">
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

      {myApps.length === 0 ? (
        <Card className="text-center space-y-4 py-12">
          <CardTitle>လျှောက်ထားထားသော အလုပ် မရှိသေးပါ</CardTitle>
          <CardDescription>
            သင့်နှင့် ကိုက်ညီသော အလုပ်အခွင့်အလမ်းများကို ရှာဖွေ၍ ပထမဆုံး လျှောက်လွှာတင်လိုက်ပါ။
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
          {myApps.map((app) => {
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
                        {formatMmk(opp.pay_amount_mmk)}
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
                    လျှောက်လွှာပေးပို့ပြီးပါပြီ။ အပေါ်ဘားရှိ <strong>လုပ်ငန်းရှင်</strong> အကောင့်သို့ ပြောင်း၍
                    သင့်လေ့ကျင့်နမူနာကို စစ်ဆေးပြီး ဤအလုပ်ကို တာဝန်ပေးအပ်နိုင်ပါသည်။
                  </p>
                )}

                {app.status === 'assigned' && (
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
                        လုပ်ငန်းရှင် အတည်ပြုနိုင်ရန် ပြီးစီးသွားသော လက်မှုလက်ရာ ဓာတ်ပုံကြည်လင်စွာနှင့်
                        မှတ်ချက်အတိုချုပ် ထည့်သွင်းပေးပို့ပါ။
                      </p>
                    </div>

                    <label className="block space-y-2">
                      <span className="text-xs font-semibold leading-relaxed text-[#141218]">
                        ပြီးစီးသွားသော လက်ရာဓာတ်ပုံ
                      </span>
                      <Input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          setFilesByApp((prev) => ({
                            ...prev,
                            [app.id]: e.target.files?.[0] ?? null,
                          }))
                        }
                      />
                    </label>

                    <label className="block space-y-2">
                      <span className="text-xs font-semibold leading-relaxed text-[#141218]">
                        ပြီးစီးမှု မှတ်ချက်
                      </span>
                      <Textarea
                        required
                        maxLength={500}
                        placeholder="ဥပမာ - ချည်သားခွက်အောက်ခံ ၂၀ ခုလုံး ပြီးစီး၍ သေသပ်စွာ ရေတွက်ထုပ်ပိုးပြီးပါပြီ။"
                        value={notesByApp[app.id] ?? ''}
                        onChange={(e) =>
                          setNotesByApp((prev) => ({
                            ...prev,
                            [app.id]: e.target.value,
                          }))
                        }
                      />
                    </label>

                    <Button type="submit" variant="accent" disabled={busy}>
                      ပြီးစီးသော အလုပ်တင်ပြရန်
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </form>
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
