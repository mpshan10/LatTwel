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
import { useOpportunityLanguage } from '@/components/work/OpportunityLanguage'
import { useHer } from '@/lib/data/her-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { OpportunityTerms } from '@/components/work/OpportunityTerms'
import {
  productCategories,
  categoryFor,
  productLabel,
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

  const { language, t, switchLanguage } = useOpportunityLanguage()
  const [category, setCategory] = useState('')
  const [productId, setProductId] = useState('')
  const selected = categoryFor(category)
  const [description, setDescription] = useState('')
  const [quantity, setQuantity] = useState(20)
  const [payAmountMmk, setPayAmountMmk] = useState(36000)
  const [dailyMinutesNeeded, setDailyMinutesNeeded] = useState(30)
  const [deadlineDate, setDeadlineDate] = useState(defaultDeadline)

  const oppStatusLabel: Record<string, string> = {
    open: t('ဖွင့်လှစ်ထားသည်', 'Open'),
    assigned: t('တာဝန်ပေးပြီး', 'Assigned'),
    completed: t('ပြီးမြောက်ပြီး', 'Completed'),
  }

  const appStatusLabel: Record<string, string> = {
    applied: t('လျှောက်ထားပြီး', 'Applied'),
    assigned: t('တာဝန်ပေးပြီး', 'Assigned'),
    submitted: t('တင်ပြပြီး', 'Submitted'),
    paid: t('ငွေပေးချေပြီး', 'Paid'),
    not_selected: t('ရွေးချယ်မခံရပါ', 'Not selected'),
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
      category,
      productId,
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
      setPublished(productId)
      setProvider('')
      setMethod('')
      setMaterials('')
      setDelivery('')
      setQuantity(20)
      setPayAmountMmk(36000)
      setDailyMinutesNeeded(30)
      setDeadlineDate(defaultDeadline)
      setCategory('')
      setProductId('')
      setDescription('')
    }
  }

  return (
    <div lang={language} className="space-y-10 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-3">
          <Badge>
            <Store className="h-3.5 w-3.5" />
            {t('လုပ်ငန်းရှင် စာမျက်နှာ', 'Vendor portal')} ·{' '}
            {currentUser.business_name || currentUser.name}
          </Badge>
          {mode === 'local-preview' && (
            <label className="flex flex-wrap items-center gap-2 text-sm font-semibold leading-relaxed">
              {t('လုပ်ငန်းရှင်အဖြစ် အစမ်းကြည့်ရန်', 'Preview as vendor')}
              <select
                className="rounded-xl border border-[#e7e2ee] bg-white px-3 py-2 text-sm"
                value={currentUser.id}
                disabled={busy}
                onChange={(event) =>
                  switchDemoRole('vendor', event.target.value)
                }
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
            {t(
              'အလုပ်အခွင့်အလမ်း ထုတ်ပြန်ခြင်းနှင့် လက်ရာအတည်ပြုခြင်း',
              'Publish opportunities and review work'
            )}
          </h1>
          <p className="text-sm md:text-base leading-[1.85] text-[#625b6e]">
            {t(
              'အလုပ်အခွင့်အလမ်းတစ်ခုလျှင် လုပ်သားတစ်ဦးသာ တာဝန်ပေးအပ်နိုင်ပြီး၊ တာဝန်ပေးလိုက်သည်နှင့် အခြားလျှောက်လွှာများကို အလိုအလျောက် ပိတ်သိမ်းပေးပါသည်။',
              'Assigning a worker automatically closes the other applications for that opportunity.'
            )}
          </p>
        </div>

        {switchLanguage}
        <Link href="/impact">
          <Button variant="outline">
            <BarChart3 className="h-4 w-4" />
            {t('လုပ်ငန်းရှင် အကျိုးသက်ရောက်မှု အစီရင်ခံစာ', 'Vendor Impact Report')}
          </Button>
        </Link>
      </div>

      {/* Create Opportunity Form */}
      <Card className="space-y-6">
        <div className="space-y-2">
          <CardTitle>
            {t('လက်မှုအလုပ်အခွင့်အလမ်း အသစ်ထုတ်ပြန်ရန်', 'Publish a handmade opportunity')}
          </CardTitle>
          <CardDescription>
            {t(
              'နေ့စဉ်အားလပ်ချိန် ကိုက်ညီသော အလုပ်အသင့်ဖြစ်နေသည့် လုပ်သားများထံ ချက်ချင်းမြင်တွေ့ရပါမည်။',
              'Workers can see this opportunity as soon as you publish it.'
            )}
          </CardDescription>
        </div>

        <form onSubmit={handleCreate} onChange={() => setPublished('')}>
          <fieldset disabled={busy} className="min-w-0 space-y-5 leading-loose">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <label className="min-w-0 space-y-2 text-xs font-semibold leading-loose">
                {t('လက်မှုပညာအမျိုးအစား', 'Product Category')}
                <Select
                  required
                  name="category"
                  className="min-w-0 font-normal leading-loose"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value)
                    setProductId('')
                  }}
                >
                  <option value="">
                    {t('လက်မှုပညာ ရွေးချယ်ပါ', 'Select a category')}
                  </option>
                  {productCategories.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c[language]}
                    </option>
                  ))}
                </Select>
                {selected && (
                  <span className="block break-words font-normal text-muted-foreground">
                    {t('လိုအပ်သော ကျွမ်းကျင်မှု', 'Required skill')} ·{' '}
                    {selected[language]}
                  </span>
                )}
              </label>
              <label className="min-w-0 space-y-2 text-xs font-semibold leading-loose">
                {t('ထုတ်ကုန်အမျိုးအစား', 'Product Type')}
                <Select
                  required
                  name="product"
                  disabled={!selected}
                  className="min-w-0 font-normal leading-loose disabled:opacity-60"
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                >
                  <option value="">
                    {t('ထုတ်ကုန် ရွေးချယ်ပါ', 'Select a product')}
                  </option>
                  {selected?.products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p[language]}
                    </option>
                  ))}
                </Select>
                {productId && (
                  <span className="block break-words font-normal text-muted-foreground lg:hidden">
                    {
                      selected?.products.find((p) => p.id === productId)?.[
                        language
                      ]
                    }
                  </span>
                )}
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#141218]">
                  {t('အပြီးသတ်ရမည့်ရက်', 'Deadline')}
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
                {t('ထပ်ဆောင်းလိုအပ်ချက်များ', 'Additional Requirements')}
              </span>
              <Textarea
                maxLength={400}
                placeholder={t(
                  'အရောင်၊ အရွယ်အစား၊ အချောသတ် လမ်းညွှန်ချက်များ...',
                  'Colour, dimensions, finish and other requirements…'
                )}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#141218]">
                  {t('အရေအတွက်', 'Quantity')}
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
                  {t('စုစုပေါင်းလုပ်အားခ (MMK)', 'Total Compensation (MMK)')}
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
                  {t('တစ်နေ့လိုအပ်ချိန် (မိနစ်)', 'Daily time needed (minutes)')}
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
              <legend className="font-bold">
                {t('ကုန်ကြမ်းပံ့ပိုးသူ', 'Raw Material Provider')}
              </legend>
              <CardDescription>
                {t(
                  'လိုအပ်သော ကုန်ကြမ်းများကို မည်သူက ပံ့ပိုးမည်နည်း။',
                  'Who provides the materials?'
                )}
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
                      ? t('လုပ်ငန်းရှင်က ပံ့ပိုးမည်', 'Vendor provides materials')
                      : t('လုပ်သားက စီစဉ်မည်', 'Worker provides materials')}
                  </label>
                ))}
              </div>
              {materialProvider === 'worker' && (
                <CardDescription>
                  {t(
                    'လိုအပ်သော ကုန်ကြမ်းများကို လုပ်သားက ကိုယ်တိုင် ရယူရပါမည်။',
                    'The worker must obtain the materials.'
                  )}
                </CardDescription>
              )}
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold">
                  {t(
                    'ကုန်ကြမ်းဆိုင်ရာ ညွှန်ကြားချက် (မဖြစ်မနေ မလိုအပ်ပါ)',
                    'Material instructions (optional)'
                  )}
                </span>
                <Textarea
                  maxLength={400}
                  value={materialNotes}
                  onChange={(e) => setMaterials(e.target.value)}
                  placeholder={t(
                    'လိုအပ်သောပစ္စည်းများနှင့် ပံ့ပိုးမည့်နည်းလမ်းကို ရေးပါ။',
                    'List materials and how they will be supplied.'
                  )}
                />
              </label>
            </fieldset>

            <fieldset className="min-w-0 space-y-3">
              <legend className="font-bold">
                {t('ပစ္စည်းလက်ခံယူမည့်နည်းလမ်း', 'Collection Method')}
              </legend>
              <CardDescription>
                {t(
                  'ပြီးစီးသော လက်ရာများကို မည်သို့ လွှဲပြောင်းမည်နည်း။',
                  'How will finished products be collected?'
                )}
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
                        ? t('လုပ်ငန်းရှင်က လာယူမည်', 'Vendor pickup')
                        : t('လုပ်သားက ပို့ဆောင်မည်', 'Worker delivery')}
                    </label>
                  )
                )}
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold">
                  {t(
                    'ပို့ဆောင်မှုဆိုင်ရာ ညွှန်ကြားချက် (မဖြစ်မနေ မလိုအပ်ပါ)',
                    'Collection or delivery instructions (optional)'
                  )}
                </span>
                <Textarea
                  maxLength={400}
                  value={deliveryNotes}
                  onChange={(e) => setDelivery(e.target.value)}
                  placeholder={t(
                    'လွှဲပြောင်းမည့် နေရာအနီးအနားနှင့် အချိန်ကို ဖော်ပြပါ။',
                    'General area and timing for handover.'
                  )}
                />
              </label>
              <CardDescription>
                {t(
                  'ဤအချက်အလက်များကို အများမြင်နိုင်ပါသည်။ လိပ်စာနှင့် ဆက်သွယ်ရန် အချက်အလက်များကို တာဝန်ပေးပြီးမှ သီးသန့်ညှိနှိုင်းပါ။',
                  'Instructions are public. Agree on exact addresses and contact details privately after assignment.'
                )}
              </CardDescription>
            </fieldset>

            <Button type="submit" variant="accent" disabled={busy}>
              <Plus className="h-4 w-4" />
              {busy
                ? t('ခဏစောင့်ပါ…', 'Publishing…')
                : t('အလုပ်အခွင့်အလမ်းတင်ရန်', 'Publish Opportunity')}
            </Button>
          </fieldset>
          {published && (
            <p role="status" className="mt-4 text-sm font-semibold text-accent">
              {
                productCategories
                  .flatMap((c) => c.products)
                  .find((p) => p.id === published)?.[language]
              }{' '}
              {t('ကို ထုတ်ပြန်ပြီးပါပြီ။', 'published successfully.')}
            </p>
          )}
        </form>
      </Card>

      {/* Opportunities & Applicants Management */}
      <section className="space-y-6">
        <h2 className="text-2xl font-black tracking-normal leading-[1.45] text-[#141218]">
          {t(
            'သင်၏ အလုပ်အခွင့်အလမ်းများနှင့် လျှောက်လွှာများ',
            'Your opportunities and applications'
          )}{' '}
          ({myOpportunities.length})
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
                        {t('အရေအတွက်', 'Quantity')} {opp.quantity}{' '}
                        {t('ခု · တစ်နေ့', '· Daily')} {opp.daily_minutes_needed}{' '}
                        {t('မိနစ် · နောက်ဆုံးရက်', 'min · Deadline')}{' '}
                        {formatDate(opp.deadline_date)}
                      </span>
                    </div>
                    <h3 className="text-xl font-black tracking-normal leading-[1.45] text-[#141218]">
                      {productLabel(opp.skill_required, opp.title, language)}
                    </h3>
                  </div>

                  <p className="text-2xl font-black text-[#5b34b4]">
                    {formatMmk(opp.pay_amount_mmk)}
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    <span className="capitalize">
                      {categoryFor(opp.skill_required)?.[language] ??
                        opp.skill_required}
                    </span>{' '}
                    · {oppApps.length}{' '}
                    {oppApps.length === 1 ? 'applicant' : 'applicants'}
                  </p>
                  <OpportunityTerms
                    language={language}
                    opportunity={opp}
                    preview={mode === 'local-preview'}
                  />
                </div>

                {oppApps.length === 0 ? (
                  <p className="rounded-2xl bg-[#faf9fb] p-4 text-sm leading-[1.85] text-[#625b6e]">
                    {t(
                      'အလုပ်အသင့်ဖြစ်နေသော လုပ်သားများ လျှောက်ထားလာမှုကို စောင့်ဆိုင်းနေပါသည်။',
                      'Waiting for work-ready applicants.'
                    )}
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
                                {app.worker?.name || t('လုပ်သား', 'Worker')}
                              </span>
                              {app.worker?.is_work_ready && (
                                <Badge variant="success">
                                  <ShieldCheck className="h-3 w-3" />
                                  {t('အလုပ်အသင့်ဖြစ်ပြီး', 'Work-ready')}
                                </Badge>
                              )}
                              <Badge variant="neutral">
                                {appStatusLabel[app.status] ?? app.status}
                              </Badge>
                            </div>
                            <p className="text-xs leading-relaxed text-[#625b6e]">
                              {t('နေ့စဉ်အားလပ်ချိန် -', 'Availability ·')}{' '}
                              {app.worker?.daily_minutes ?? 30}{' '}
                              {t('မိနစ်/နေ့', 'min/day')}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            {app.status === 'applied' &&
                              opp.status === 'open' && (
                                <Button
                                  variant="accent"
                                  size="sm"
                                  disabled={busy}
                                  onClick={() => assignApplication(app.id)}
                                >
                                  {t('လုပ်သား တာဝန်ပေးရန်', 'Assign worker')}
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </Button>
                              )}

                            {app.status === 'submitted' &&
                              app.submission_image_url &&
                              app.submission_notes?.trim() && (
                                <Button
                                  variant="accent"
                                  size="sm"
                                  disabled={busy}
                                  onClick={() =>
                                    approveApplicationPayout(app.id)
                                  }
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  {t('အတည်ပြုပြီး ငွေပေးချေရန်', 'Approve and pay')}
                                </Button>
                              )}
                          </div>
                        </div>

                        {(app.worker_message || app.deadline_confirmed) && (
                          <div className="rounded-xl bg-[#f2ecfc] p-4 text-sm space-y-2">
                            {app.worker_message && (
                              <>
                                <h4 className="font-bold text-[#5b34b4]">
                                  Message from {app.worker?.name || 'Worker'}
                                </h4>
                                <p className="whitespace-pre-wrap break-words">
                                  {app.worker_message}
                                </p>
                              </>
                            )}
                            {app.deadline_confirmed && (
                              <p className="flex items-center gap-2 text-emerald-800 font-semibold">
                                <CheckCircle2 size={16} /> Deadline confirmed ·{' '}
                                {formatDate(opp.deadline_date)}
                              </p>
                            )}
                          </div>
                        )}
                        <details className="rounded-lg border border-[#e7e2ee] bg-white p-3 text-sm">
                          <summary className="cursor-pointer py-2 font-semibold text-[#5433b9]">
                            Review Worker profile
                          </summary>
                          <div className="mt-2 grid gap-2 text-[#453f50] sm:grid-cols-2">
                            <p>
                              <strong>Name</strong>
                              <br />
                              {app.worker?.name || 'Worker'}
                            </p>
                            <p>
                              <strong>
                                {mode === 'supabase-live'
                                  ? 'Approved craft skills'
                                  : 'Demo craft skills'}
                              </strong>
                              <br />
                              {app.worker?.skills?.length
                                ? app.worker.skills.join(', ')
                                : 'None yet'}
                            </p>
                            <p>
                              <strong>Craft interests · self-reported</strong>
                              <br />
                              {app.worker?.craft_interests?.length
                                ? app.worker.craft_interests.join(', ')
                                : app.worker?.skill_goal || 'Not provided'}
                            </p>
                            <p>
                              <strong>Availability · self-reported</strong>
                              <br />
                              {app.worker?.daily_minutes ?? 30} min/day
                            </p>
                            <p>
                              <strong>Experience · self-reported</strong>
                              <br />
                              {app.worker?.experienced
                                ? 'Prior experience reported'
                                : 'No prior experience reported'}
                            </p>
                            <p>
                              <strong>Completed assignments with you</strong>
                              <br />
                              {
                                applications.filter(
                                  (previous) =>
                                    previous.worker_id === app.worker_id &&
                                    previous.status === 'paid' &&
                                    myOpportunities.some(
                                      (item) =>
                                        item.id === previous.opportunity_id
                                    )
                                ).length
                              }
                            </p>
                          </div>
                          <p className="mt-3 text-xs text-[#625b6e]">
                            {mode === 'supabase-live'
                              ? 'Approved craft skills require administrator review.'
                              : 'This profile uses preview data.'}{' '}
                            Private schedules, contact details, and private
                            learning photographs are not shown.
                          </p>
                        </details>
                        {app.worker?.practice_sample_url &&
                          app.status === 'applied' && (
                            <div className="space-y-2">
                              <p className="text-xs font-semibold leading-relaxed text-[#625b6e]">
                                {t(
                                  'လေ့ကျင့်နမူနာ လက်ရာအထောက်အထား',
                                  'Practice sample'
                                )}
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
                              {t(
                                'စစ်ဆေးရန် တင်ပြထားသော အလုပ်လက်ရာ',
                                'Work submitted for review'
                              )}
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
