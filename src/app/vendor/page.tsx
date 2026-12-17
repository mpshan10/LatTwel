'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Plus,
  ShieldCheck,
  Store,
} from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Input, Textarea } from '@/components/ui/input'
import { formatDate, formatMmk } from '@/lib/utils'

export default function VendorPortalPage() {
  const {
    currentUser,
    mode,
    profiles,
    opportunities,
    applications,
    busy,
    switchDemoRole,
    createOpportunity,
    assignApplication,
    approveApplicationPayout,
  } = useHer()

  const defaultDeadline = new Date(Date.now() + 7 * 86400000)
    .toISOString()
    .slice(0, 10)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [quantity, setQuantity] = useState(20)
  const [payAmountMmk, setPayAmountMmk] = useState(36000)
  const [dailyMinutesNeeded, setDailyMinutesNeeded] = useState(30)
  const [deadlineDate, setDeadlineDate] = useState(defaultDeadline)

  const oppStatusLabel: Record<string, string> = {
    open: 'ဖွင့်လှစ်ထားသည်',
    assigned: 'တာဝန်ပေးပြီး',
    completed: 'ပြီးမြောက်ပြီး',
  }

  const appStatusLabel: Record<string, string> = {
    applied: 'လျှောက်ထားပြီး',
    assigned: 'တာဝန်ပေးပြီး',
    submitted: 'တင်ပြပြီး',
    paid: 'ငွေပေးချေပြီး',
    not_selected: 'ရွေးချယ်မခံရပါ',
  }

  if (!currentUser || currentUser.role !== 'vendor') {
    return (
      <Card className="max-w-xl mx-auto text-center space-y-5 animate-fade-up">
        <Badge>လုပ်ငန်းရှင် စာမျက်နှာ</Badge>
        <CardTitle>ထုတ်လုပ်မှုများ စီမံရန် လုပ်ငန်းရှင်အကောင့်သို့ ပြောင်းပါ</CardTitle>
        <CardDescription>
          မြန်မာကျပ်ငွေ (MMK) ဖြင့် လက်မှုအလုပ်အခွင့်အလမ်းများ ထုတ်ပြန်ခြင်း၊ အလုပ်အသင့်ဖြစ်နေသော
          လျှောက်ထားသူများကို စစ်ဆေးခြင်းနှင့် ပြီးစီးကြောင်းတင်ပြချက်များကို အတည်ပြုနိုင်ပါသည်။
        </CardDescription>
        <div className="pt-2">
          <Button
            variant="accent"
            disabled={busy}
            onClick={() => switchDemoRole('vendor')}
          >
            လုပ်ငန်းရှင်အဖြစ် ဝင်ရောက်ရန်
          </Button>
        </div>
      </Card>
    )
  }

  const myOpportunities = opportunities.filter(
    (o) => o.vendor_id === currentUser.id
  )

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return

    const ok = await createOpportunity({
      title,
      description,
      skillRequired: 'crochet',
      quantity,
      payAmountMmk,
      dailyMinutesNeeded,
      deadlineDate,
    })

    if (ok) {
      setTitle('')
      setDescription('')
    }
  }

  return (
    <div className="space-y-10 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-3">
          <Badge>
            <Store className="h-3.5 w-3.5" />
            လုပ်ငန်းရှင် စာမျက်နှာ · {currentUser.business_name || currentUser.name}
          </Badge>
          {mode === 'local-preview' && (
            <label className="flex flex-wrap items-center gap-2 text-sm font-semibold leading-relaxed">
              လုပ်ငန်းရှင်အဖြစ် အစမ်းကြည့်ရန်
              <select
                className="rounded-xl border border-[#e7e2ee] bg-white px-3 py-2 text-sm"
                value={currentUser.id}
                disabled={busy}
                onChange={(event) => switchDemoRole('vendor', event.target.value)}
              >
                {profiles
                  .filter((p) => p.role === 'vendor')
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.business_name || p.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <h1 className="text-3xl md:text-4xl font-black tracking-normal leading-[1.45] text-[#141218]">
            အလုပ်အခွင့်အလမ်း ထုတ်ပြန်ခြင်းနှင့် လက်ရာအတည်ပြုခြင်း
          </h1>
          <p className="text-sm md:text-base leading-[1.85] text-[#625b6e]">
            အလုပ်အခွင့်အလမ်းတစ်ခုလျှင် လုပ်သားတစ်ဦးသာ တာဝန်ပေးအပ်နိုင်ပြီး၊ တာဝန်ပေးလိုက်သည်နှင့်
            အခြားလျှောက်လွှာများကို အလိုအလျောက် ပိတ်သိမ်းပေးပါသည်။
          </p>
        </div>

        <Link href="/impact">
          <Button variant="outline">
            <BarChart3 className="h-4 w-4" />
            လုပ်ငန်းရှင် အကျိုးသက်ရောက်မှု အစီရင်ခံစာ
          </Button>
        </Link>
      </div>

      {/* Create Opportunity Form */}
      <Card className="space-y-6">
        <div className="space-y-2">
          <CardTitle>ဇာထိုးအလုပ်အခွင့်အလမ်း အသစ်ထုတ်ပြန်ရန်</CardTitle>
          <CardDescription>
            နေ့စဉ်အားလပ်ချိန် ကိုက်ညီသော အလုပ်အသင့်ဖြစ်နေသည့် လုပ်သားများထံ ချက်ချင်းမြင်တွေ့ရပါမည်။
          </CardDescription>
        </div>

        <form onSubmit={handleCreate} className="space-y-6">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <label className="block space-y-2">
              <span className="text-xs font-semibold leading-relaxed text-[#141218]">
                အလုပ်အခွင့်အလမ်း ခေါင်းစဉ်
              </span>
              <Input
                required
                maxLength={80}
                placeholder="ဥပမာ - ချည်သား ဇာထိုးခွက်အောက်ခံ ၂၅ ခု"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>

            <label className="block space-y-2">
              <span className="text-xs font-semibold leading-relaxed text-[#141218]">
                နောက်ဆုံးပေးပို့ရမည့်ရက်
              </span>
              <Input
                type="date"
                required
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
              />
            </label>
          </div>

          <label className="block space-y-2">
            <span className="text-xs font-semibold leading-relaxed text-[#141218]">
              အရည်အသွေး သတ်မှတ်ချက်နှင့် မှတ်ချက်များ
            </span>
            <Textarea
              maxLength={400}
              placeholder="အရောင်၊ ချည်အထူ၊ အချောသတ် လမ်းညွှန်ချက်များ..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <label className="block space-y-2">
              <span className="text-xs font-semibold leading-relaxed text-[#141218]">
                အရေအတွက် (ခု)
              </span>
              <Input
                type="number"
                min={1}
                max={999}
                required
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
              />
            </label>

            <label className="block space-y-2">
              <span className="text-xs font-semibold leading-relaxed text-[#141218]">
                စုစုပေါင်း လုပ်ခ (MMK)
              </span>
              <Input
                type="number"
                min={1000}
                step={500}
                required
                value={payAmountMmk}
                onChange={(e) => setPayAmountMmk(Number(e.target.value))}
              />
            </label>

            <label className="block space-y-2">
              <span className="text-xs font-semibold leading-relaxed text-[#141218]">
                တစ်နေ့လိုအပ်ချိန် (မိနစ်)
              </span>
              <Input
                type="number"
                min={15}
                max={120}
                required
                value={dailyMinutesNeeded}
                onChange={(e) => setDailyMinutesNeeded(Number(e.target.value))}
              />
            </label>
          </div>

          <Button type="submit" variant="accent" disabled={busy}>
            <Plus className="h-4 w-4" />
            အလုပ်အခွင့်အလမ်း ထုတ်ပြန်ရန်
          </Button>
        </form>
      </Card>

      {/* Opportunities & Applicants Management */}
      <section className="space-y-6">
        <h2 className="text-2xl font-black tracking-normal leading-[1.45] text-[#141218]">
          သင်၏ အလုပ်အခွင့်အလမ်းများနှင့် လျှောက်လွှာများ ({myOpportunities.length})
        </h2>

        <div className="space-y-6">
          {myOpportunities.map((opp) => {
            const oppApps = applications.filter(
              (a) => a.opportunity_id === opp.id
            )
            return (
              <Card key={opp.id} className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          opp.status === 'completed'
                            ? 'success'
                            : opp.status === 'assigned'
                              ? 'default'
                              : 'neutral'
                        }
                      >
                        {oppStatusLabel[opp.status] ?? opp.status}
                      </Badge>
                      <span className="text-xs leading-relaxed text-[#625b6e]">
                        အရေအတွက် {opp.quantity} ခု · တစ်နေ့ {opp.daily_minutes_needed}{' '}
                        မိနစ် · နောက်ဆုံးရက် {formatDate(opp.deadline_date)}
                      </span>
                    </div>
                    <h3 className="text-xl font-black tracking-normal leading-[1.45] text-[#141218]">
                      {opp.title}
                    </h3>
                  </div>

                  <p className="text-2xl font-black text-[#5b34b4]">
                    {formatMmk(opp.pay_amount_mmk)}
                  </p>
                </div>

                {oppApps.length === 0 ? (
                  <p className="rounded-2xl bg-[#faf9fb] p-4 text-sm leading-[1.85] text-[#625b6e]">
                    အလုပ်အသင့်ဖြစ်နေသော လုပ်သားများ လျှောက်ထားလာမှုကို စောင့်ဆိုင်းနေပါသည်။
                  </p>
                ) : (
                  <div className="space-y-3.5">
                    {oppApps.map((app) => (
                      <div
                        key={app.id}
                        className="rounded-2xl border border-[#e7e2ee] bg-[#faf9fb] p-5 space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold leading-relaxed text-[#141218]">
                                {app.worker?.name || 'လုပ်သား'}
                              </span>
                              {app.worker?.is_work_ready && (
                                <Badge variant="success">
                                  <ShieldCheck className="h-3 w-3" />
                                  အလုပ်အသင့်ဖြစ်ပြီး
                                </Badge>
                              )}
                              <Badge variant="neutral">
                                {appStatusLabel[app.status] ?? app.status}
                              </Badge>
                            </div>
                            <p className="text-xs leading-relaxed text-[#625b6e]">
                              နေ့စဉ်အားလပ်ချိန် - {app.worker?.daily_minutes ?? 30}{' '}
                              မိနစ်/နေ့
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            {app.status === 'applied' && opp.status === 'open' && (
                              <Button
                                variant="accent"
                                size="sm"
                                disabled={busy}
                                onClick={() => assignApplication(app.id)}
                              >
                                လုပ်သား တာဝန်ပေးရန်
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Button>
                            )}

                            {app.status === 'submitted' && (
                              <Button
                                variant="accent"
                                size="sm"
                                disabled={busy}
                                onClick={() => approveApplicationPayout(app.id)}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                အတည်ပြုပြီး ငွေပေးချေရန်
                              </Button>
                            )}
                          </div>
                        </div>

                        {(app.worker_message || app.deadline_confirmed) && (
                          <div className="rounded-xl bg-[#f2ecfc] p-4 text-sm space-y-2">
                            {app.worker_message && <>
                              <h4 className="font-bold text-[#5b34b4]">Message from {app.worker?.name || 'Worker'}</h4>
                              <p className="whitespace-pre-wrap break-words">{app.worker_message}</p>
                            </>}
                            {app.deadline_confirmed && (
                              <p className="flex items-center gap-2 text-emerald-800 font-semibold">
                                <CheckCircle2 size={16}/> Deadline confirmed · {formatDate(opp.deadline_date)}
                              </p>
                            )}
                          </div>
                        )}
                        {app.worker?.practice_sample_url &&
                          app.status === 'applied' && (
                            <div className="space-y-2">
                              <p className="text-xs font-semibold leading-relaxed text-[#625b6e]">
                                လေ့ကျင့်နမူနာ လက်ရာအထောက်အထား
                              </p>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={app.worker.practice_sample_url}
                                alt="လုပ်သား၏ လေ့ကျင့်နမူနာ"
                                className="h-32 w-48 rounded-xl object-cover border border-[#e7e2ee]"
                              />
                            </div>
                          )}

                        {(app.submission_notes || app.submission_image_url) && (
                          <div className="rounded-xl bg-white border border-[#e7e2ee] p-4 space-y-3">
                            <p className="text-xs font-bold leading-relaxed text-[#5b34b4]">
                              စစ်ဆေးရန် တင်ပြထားသော အလုပ်လက်ရာ
                            </p>
                            {app.submission_image_url && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={app.submission_image_url}
                                alt="ပြီးစီးသော လက်ရာဓာတ်ပုံ"
                                className="h-44 w-full max-w-sm rounded-xl object-cover border border-[#e7e2ee]"
                              />
                            )}
                            {app.submission_notes && (
                              <p className="text-sm leading-[1.85] text-[#141218]">
                                {app.submission_notes}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      </section>
    </div>
  )
}
