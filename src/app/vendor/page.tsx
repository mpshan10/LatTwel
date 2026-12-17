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
import { OpportunityTerms } from '@/components/work/OpportunityTerms'
import {
  crochetProducts,
  deadlineIn,
  type OpportunityDraft,
} from '@/lib/domain/products'
import { Input, Select, Textarea } from '@/components/ui/input'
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

  const defaultDeadline = deadlineIn(7)
  const [materialProvider, setProvider] =
    useState<OpportunityDraft['materialProvider']>('')
  const [deliveryMethod, setMethod] =
    useState<OpportunityDraft['deliveryMethod']>('')
  const [materialNotes, setMaterials] = useState('')
  const [deliveryNotes, setDelivery] = useState('')
  const [published, setPublished] = useState('')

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
    if (busy) return
    setPublished('')

    const ok = await createOpportunity({
      title,
      description,
      materialProvider,
      deliveryMethod,
      materialNotes,
      deliveryNotes,
      quantity,
      payAmountMmk,
      dailyMinutesNeeded,
      deadlineDate,
    })

    if (ok) {
      setPublished(title)
      setProvider('')
      setMethod('')
      setMaterials('')
      setDelivery('')
      setQuantity(20)
      setPayAmountMmk(36000)
      setDailyMinutesNeeded(30)
      setDeadlineDate(defaultDeadline)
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

        <form onSubmit={handleCreate} onChange={() => setPublished('')}>
          <fieldset disabled={busy} className="min-w-0 space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#141218]">
                  အလုပ်အခွင့်အလမ်း ခေါင်းစဉ်
                </span>
                <Select
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                >
                  <option value="">ဇာထိုးပစ္စည်း ရွေးချယ်ပါ</option>
                  {crochetProducts.map((product) => (
                    <option key={product}>{product}</option>
                  ))}
                </Select>
                <span className="text-xs text-muted-foreground">
                  လိုအပ်သော ကျွမ်းကျင်မှု · ဇာထိုးခြင်း
                </span>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#141218]">
                  နောက်ဆုံးပေးပို့ရမည့်ရက်
                </span>
                <Input
                  type="date"
                  min={deadlineIn(1)}
                  required
                  value={deadlineDate}
                  onChange={(e) => setDeadlineDate(e.target.value)}
                />
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#141218]">
                အရည်အသွေး သတ်မှတ်ချက်နှင့် မှတ်ချက်များ
              </span>
              <Textarea
                maxLength={400}
                placeholder="အရောင်၊ ချည်အထူ၊ အချောသတ် လမ်းညွှန်ချက်များ..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#141218]">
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

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#141218]">
                  စုစုပေါင်း လုပ်ခ (MMK)
                </span>
                <Input
                  type="number"
                  min={1000}
                  step={500}
                  max={2147483500}
                  required
                  value={payAmountMmk}
                  onChange={(e) => setPayAmountMmk(Number(e.target.value))}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#141218]">
                  တစ်နေ့လိုအပ်ချိန် (မိနစ်)
                </span>
                <Input
                  type="number"
                  min={15}
                  max={120}
                  required
                  value={dailyMinutesNeeded}
                  onChange={(e) =>
                    setDailyMinutesNeeded(Number(e.target.value))
                  }
                />
              </label>
            </div>

            <fieldset className="min-w-0 space-y-3">
              <legend className="font-bold">ကုန်ကြမ်းများ</legend>
              <CardDescription>
                လိုအပ်သော ကုန်ကြမ်းများကို မည်သူက ပံ့ပိုးမည်နည်း။
              </CardDescription>
              <div className="grid gap-3 md:grid-cols-2">
                {(['vendor', 'worker'] as const).map((value) => (
                  <label
                    key={value}
                    className="flex items-center gap-3 rounded-2xl border border-border p-4 text-sm font-semibold cursor-pointer has-checked:border-accent has-checked:bg-accent-soft"
                  >
                    <input
                      type="radio"
                      name="materials"
                      value={value}
                      required
                      className="accent-accent"
                      checked={materialProvider === value}
                      onChange={() => setProvider(value)}
                    />
                    {value === 'vendor'
                      ? 'လုပ်ငန်းရှင်က ပံ့ပိုးမည်'
                      : 'လုပ်သားက စီစဉ်မည်'}
                  </label>
                ))}
              </div>
              {materialProvider === 'worker' && (
                <CardDescription>
                  လိုအပ်သော ကုန်ကြမ်းများကို လုပ်သားက ကိုယ်တိုင် ရယူရပါမည်။
                </CardDescription>
              )}
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold">
                  ကုန်ကြမ်းဆိုင်ရာ ညွှန်ကြားချက် (မဖြစ်မနေ မလိုအပ်ပါ)
                </span>
                <Textarea
                  maxLength={400}
                  value={materialNotes}
                  onChange={(e) => setMaterials(e.target.value)}
                  placeholder="လိုအပ်သောပစ္စည်းများနှင့် ပံ့ပိုးမည့်နည်းလမ်းကို ရေးပါ။"
                />
              </label>
            </fieldset>

            <fieldset className="min-w-0 space-y-3">
              <legend className="font-bold">
                လက်ရာ လာယူခြင်းနှင့် ပို့ဆောင်ခြင်း
              </legend>
              <CardDescription>
                ပြီးစီးသော လက်ရာများကို မည်သို့ လွှဲပြောင်းမည်နည်း။
              </CardDescription>
              <div className="grid gap-3 md:grid-cols-2">
                {(['vendor_pickup', 'worker_delivery'] as const).map(
                  (value) => (
                    <label
                      key={value}
                      className="flex items-center gap-3 rounded-2xl border border-border p-4 text-sm font-semibold cursor-pointer has-checked:border-accent has-checked:bg-accent-soft"
                    >
                      <input
                        type="radio"
                        name="delivery"
                        value={value}
                        required
                        className="accent-accent"
                        checked={deliveryMethod === value}
                        onChange={() => setMethod(value)}
                      />
                      {value === 'vendor_pickup'
                        ? 'လုပ်ငန်းရှင်က လာယူမည်'
                        : 'လုပ်သားက ပို့ဆောင်မည်'}
                    </label>
                  )
                )}
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold">
                  ပို့ဆောင်မှုဆိုင်ရာ ညွှန်ကြားချက် (မဖြစ်မနေ မလိုအပ်ပါ)
                </span>
                <Textarea
                  maxLength={400}
                  value={deliveryNotes}
                  onChange={(e) => setDelivery(e.target.value)}
                  placeholder="လွှဲပြောင်းမည့် နေရာအနီးအနားနှင့် အချိန်ကို ဖော်ပြပါ။"
                />
              </label>
              <CardDescription>
                ဤအချက်အလက်များကို အများမြင်နိုင်ပါသည်။ လိပ်စာနှင့် ဆက်သွယ်ရန် အချက်အလက်များကို တာဝန်ပေးပြီးမှ သီးသန့်ညှိနှိုင်းပါ။
              </CardDescription>
            </fieldset>

            <Button type="submit" variant="accent" disabled={busy}>
              <Plus className="h-4 w-4" />
              {busy ? 'ခဏစောင့်ပါ…' : 'အလုပ်အခွင့်အလမ်း ထုတ်ပြန်ရန်'}
            </Button>
          </fieldset>
          {published && (
            <p role="status" className="mt-4 text-sm font-semibold text-accent">
              {published} ကို ထုတ်ပြန်ပြီးပါပြီ။
            </p>
          )}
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

                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    <span className="capitalize">{opp.skill_required}</span> ·{' '}
                    {oppApps.length}{' '}
                    {oppApps.length === 1 ? 'applicant' : 'applicants'}
                  </p>
                  <OpportunityTerms
                    opportunity={opp}
                    preview={mode === 'local-preview'}
                  />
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

                            {app.status === 'submitted' && app.submission_image_url && app.submission_notes?.trim() && (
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
                        <details className="rounded-lg border border-[#e7e2ee] bg-white p-3 text-sm">
                          <summary className="cursor-pointer py-2 font-semibold text-[#5433b9]">Review Worker profile</summary>
                          <div className="mt-2 grid gap-2 text-[#453f50] sm:grid-cols-2">
                            <p><strong>Name</strong><br />{app.worker?.name || 'Worker'}</p>
                            <p><strong>{mode === 'supabase-live' ? 'Approved craft skills' : 'Demo craft skills'}</strong><br />{app.worker?.skills?.length ? app.worker.skills.join(', ') : 'None yet'}</p>
                            <p><strong>Craft interests · self-reported</strong><br />{app.worker?.craft_interests?.length ? app.worker.craft_interests.join(', ') : app.worker?.skill_goal || 'Not provided'}</p>
                            <p><strong>Availability · self-reported</strong><br />{app.worker?.daily_minutes ?? 30} min/day</p>
                            <p><strong>Experience · self-reported</strong><br />{app.worker?.experienced ? 'Prior experience reported' : 'No prior experience reported'}</p>
                            <p><strong>Completed assignments with you</strong><br />{applications.filter(previous => previous.worker_id === app.worker_id && previous.status === 'paid' && myOpportunities.some(item => item.id === previous.opportunity_id)).length}</p>
                          </div>
                          <p className="mt-3 text-xs text-[#625b6e]">{mode === 'supabase-live' ? 'Approved craft skills require administrator review.' : 'This profile uses preview data.'} Private schedules, contact details, and private learning photographs are not shown.</p>
                        </details>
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
