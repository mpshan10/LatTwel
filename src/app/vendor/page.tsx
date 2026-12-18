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
import { VendorJobReview } from '@/components/worker-job-reviews'
import { CertificateList } from '@/components/worker-certificates'
import { craftLabel } from '@/lib/data/craft-catalog'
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
  const [workerMaterialNotes, setWorkerMaterials] = useState('')
  const [deliveryNotes, setDelivery] = useState('')
  const [published, setPublished] = useState('')

  const { language, t } = useOpportunityLanguage()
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
        <Badge>{t('လုပ်ငန်းရှင် စာမျက်နှာ', 'Vendor Workspace')}</Badge>
        <CardTitle>{t('ထုတ်လုပ်မှုများ စီမံရန် လုပ်ငန်းရှင်အကောင့်သို့ ပြောင်းပါ', 'Switch to a Vendor account to manage production')}</CardTitle>
        <CardDescription>
          {t(
            'မြန်မာကျပ်ငွေ (MMK) ဖြင့် လက်မှုအလုပ်အခွင့်အလမ်းများ ထုတ်ပြန်ခြင်း၊ အလုပ်အသင့်ဖြစ်နေသော လျှောက်ထားသူများကို စစ်ဆေးခြင်းနှင့် ပြီးစီးကြောင်းတင်ပြချက်များကို အတည်ပြုနိုင်ပါသည်။',
            'Publish handmade Opportunities in MMK, review Work-Ready applicants, and approve Work Submissions.'
          )}
        </CardDescription>
        <div className="pt-2">
          <Button
            variant="accent"
            disabled={busy}
            onClick={() => switchDemoRole('vendor')}
          >
            {t('လုပ်ငန်းရှင်အဖြစ် ဝင်ရောက်ရန်', 'Enter as Vendor')}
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
      workerMaterialNotes,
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
      setWorkerMaterials('')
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
                className="rounded-xl border border-nude-hairline bg-creamy-ivory px-3 py-2 text-sm"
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
          <h1 className="font-display text-3xl font-bold tracking-tight text-espresso-ink md:text-[2.375rem] md:leading-tight">
            {t(
              'အလုပ်အခွင့်အလမ်း ထုတ်ပြန်ခြင်းနှင့် လက်ရာအတည်ပြုခြင်း',
              'Publish opportunities and review work'
            )}
          </h1>
          <p className="max-w-prose text-[15px] leading-relaxed text-warm-umber md:text-[17px] md:leading-[1.65]">
            {t(
              'အလုပ်အခွင့်အလမ်းတစ်ခုလျှင် လုပ်သားတစ်ဦးသာ တာဝန်ပေးအပ်နိုင်ပြီး၊ တာဝန်ပေးလိုက်သည်နှင့် အခြားလျှောက်လွှာများကို အလိုအလျောက် ပိတ်သိမ်းပေးပါသည်။',
              'Assigning a worker automatically closes the other applications for that opportunity.'
            )}
          </p>
        </div>

        <Link href="/impact">
          <Button variant="outline">
            <BarChart3 className="h-4 w-4" />
            {t('လုပ်ငန်းရှင် အကျိုးသက်ရောက်မှု အစီရင်ခံစာ', 'Vendor Impact Report')}
          </Button>
        </Link>
      </div>

      {/* Create Opportunity Form */}
      <section id="post-opportunity" className="scroll-mt-24">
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
                  <span className="block break-words font-normal text-warm-umber">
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
                  <span className="block break-words font-normal text-warm-umber lg:hidden">
                    {
                      selected?.products.find((p) => p.id === productId)?.[
                        language
                      ]
                    }
                  </span>
                )}
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-espresso-ink">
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
              <span className="text-xs font-semibold text-espresso-ink">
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
                <span className="text-xs font-semibold text-espresso-ink">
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
                <span className="text-xs font-semibold text-espresso-ink">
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
                <span className="text-xs font-semibold text-espresso-ink">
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
              <legend className="font-sans text-sm font-semibold text-espresso-ink">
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
                    className="flex cursor-pointer items-center gap-3 rounded-2xl border border-nude-hairline p-4 text-sm font-semibold text-espresso-ink transition-colors duration-150 has-checked:border-honey-butter has-checked:bg-petal-cream"
                  >
                    <input
                      type="radio"
                      name="materials"
                      value={value}
                      required
                      className="accent-honey-butter"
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
                    materialProvider === 'vendor' ? 'ပံ့ပိုးမည့် ပစ္စည်းနှင့် ကိရိယာများ (လိုအပ်သည်)' : 'လုပ်သား စီစဉ်ရမည့် ပစ္စည်းများ (မထည့်လည်းရသည်)',
                    materialProvider === 'vendor' ? 'Materials and tools you provide (required)' : 'Materials the Worker needs (optional)'
                  )}
                </span>
                <Textarea
                  required={materialProvider === 'vendor'}
                  maxLength={400}
                  value={materialNotes}
                  onChange={(e) => setMaterials(e.target.value)}
                  placeholder={t(
                    'လိုအပ်သောပစ္စည်းများနှင့် ပံ့ပိုးမည့်နည်းလမ်းကို ရေးပါ။',
                    'List items separated by commas, e.g. cotton yarn, 4 mm hook, stitch markers.'
                  )}
                />
              </label>
              {materialProvider === 'vendor' && (
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold">{t('လုပ်သား စီစဉ်ရမည့် အခြားပစ္စည်းများ (မထည့်လည်းရသည်)', 'Anything the Worker must bring (optional)')}</span>
                  <Textarea maxLength={400} value={workerMaterialNotes}
                    onChange={e => setWorkerMaterials(e.target.value)}
                    placeholder={t('ဥပမာ ကတ်ကြေး၊ ချုပ်အပ်', 'e.g. scissors, sewing needle')} />
                </label>
              )}
            </fieldset>

            <fieldset className="min-w-0 space-y-3">
              <legend className="font-sans text-sm font-semibold text-espresso-ink">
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
                      className="flex cursor-pointer items-center gap-3 rounded-2xl border border-nude-hairline p-4 text-sm font-semibold text-espresso-ink transition-colors duration-150 has-checked:border-honey-butter has-checked:bg-petal-cream"
                    >
                      <input
                        type="radio"
                        name="delivery"
                        value={value}
                        required
                        className="accent-honey-butter"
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
            <p role="status" className="mt-4 text-sm font-semibold text-golden-ochre">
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

      </section>
      {/* Opportunities & Applicants Management */}
      <section className="space-y-6">
        <h2 className="font-display text-2xl font-bold leading-snug tracking-tight text-espresso-ink">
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
                      <span className="text-xs leading-relaxed text-warm-umber">
                        {t('အရေအတွက်', 'Quantity')} {opp.quantity}{' '}
                        {t('ခု · တစ်နေ့', '· Daily')} {opp.daily_minutes_needed}{' '}
                        {t('မိနစ် · နောက်ဆုံးရက်', 'min · Deadline')}{' '}
                        {formatDate(opp.deadline_date, language)}
                      </span>
                    </div>
                    <h3 className="font-sans text-xl font-semibold leading-snug tracking-normal text-espresso-ink">
                      {productLabel(opp.skill_required, opp.title, language)}
                    </h3>
                  </div>

                  <p className="font-mono text-xl font-medium tabular-nums text-golden-ochre">
                    {formatMmk(opp.pay_amount_mmk, language)}
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-sm text-warm-umber">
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
                  <p className="rounded-2xl border border-nude-hairline bg-linen-canvas p-4 text-sm leading-relaxed text-warm-umber">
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
                        className="space-y-4 rounded-2xl border border-nude-hairline bg-linen-canvas p-5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-sans font-semibold leading-relaxed text-espresso-ink">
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
                            <p className="text-xs leading-relaxed text-warm-umber">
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
                          <div className="space-y-2 rounded-xl border border-honey-butter bg-petal-cream p-4 text-sm">
                            {app.worker_message && (
                              <>
                                <h4 className="font-sans text-sm font-semibold text-golden-ochre">
                                  Message from {app.worker?.name || 'Worker'}
                                </h4>
                                <p className="whitespace-pre-wrap break-words">
                                  {app.worker_message}
                                </p>
                              </>
                            )}
                            {app.deadline_confirmed && (
                              <p className="flex items-center gap-2 text-golden-ochre font-semibold">
                                <CheckCircle2 size={16} /> Deadline confirmed ·{' '}
                                {formatDate(opp.deadline_date, language)}
                              </p>
                            )}
                          </div>
                        )}
                        <details className="rounded-xl border border-nude-hairline bg-creamy-ivory p-4">
                          <summary className="cursor-pointer font-semibold text-golden-ochre">{t('လုပ်သား၏ ကိုယ်ရေးအချက်အလက်', 'Worker profile')}</summary>
                          <div className="mt-4 space-y-4 text-sm">
                            <div><h3 className="font-semibold">{t('လက်မှုပညာကျွမ်းကျင်မှု', 'Craft skills')}</h3><p className="text-warm-umber">{mode === 'local-preview' ? t('နမူနာကျွမ်းကျင်မှု', 'Demo skills') : t('တာဝန်ခံက အတည်ပြုပြီး', 'Administrator approved')} · {app.worker?.skills?.map((s) => categoryFor(s)?.[language] ?? craftLabel(s, language)).join(', ') || t('မရှိသေးပါ', 'None yet')}</p></div>
                            <div><h3 className="mb-2 font-semibold">{t('လက်မှုပညာလက်မှတ်များ', 'Craft certificates')}</h3><CertificateList workerId={app.worker_id} live={mode === 'supabase-live'} demoSkills={app.worker?.skills ?? []} /></div>
                            <div><h3 className="font-semibold">{t('ကိုယ်တိုင်ဖော်ပြထားသော အချက်အလက်များ', 'Self-reported details')}</h3><p>{t('အတွေ့အကြုံ', 'Experience')} · {app.worker?.experienced ? t('အတွေ့အကြုံရှိသည်', 'Prior experience') : t('အခြေခံမှ လေ့လာနေသည်', 'Learning the basics')}</p><p>{t('အားလပ်ချိန်', 'Availability')} · {app.worker?.daily_minutes ?? 0} {t('မိနစ်/နေ့', 'min/day')}</p><p>{t('စိတ်ဝင်စားမှုများ', 'Interests')} · {(app.worker?.craft_interests?.length ? app.worker.craft_interests : [app.worker?.skill_goal ?? '']).map((s) => categoryFor(s)?.[language] ?? craftLabel(s, language)).join(', ')}</p></div>
                            <div><h3 className="font-semibold">{t('သင်နှင့် ပြီးစီးခဲ့သော အလုပ်များ', 'Jobs completed with you')}</h3>
                            {applications.filter(a => a.worker_id === app.worker_id && a.status === 'paid' && myOpportunities.some(o => o.id === a.opportunity_id)).map(a => <p key={a.id} className="text-warm-umber">{a.opportunity && productLabel(a.opportunity.skill_required, a.opportunity.title, language)}</p>)}
                            {!applications.some(a => a.worker_id === app.worker_id && a.status === 'paid' && myOpportunities.some(o => o.id === a.opportunity_id)) && <p className="text-warm-umber">{t('သင့်လုပ်ငန်းနှင့် ပြီးစီးခဲ့သော အလုပ်မရှိသေးပါ။', 'No completed jobs with your business.')}</p>}</div>
                          </div>
                        </details>

                        {app.status === 'paid' && currentUser && <VendorJobReview
                          workerId={app.worker_id} vendorId={currentUser.id}
                          vendorName={currentUser.business_name || currentUser.name}
                          applicationId={app.id} jobTitle={productLabel(opp.skill_required, opp.title, language)} live={mode === 'supabase-live'}
                        />}
                        {(app.submission_notes || app.submission_image_url) && (
                          <div className="rounded-xl bg-creamy-ivory border border-nude-hairline p-4 space-y-3">
                            <p className="text-xs font-semibold leading-relaxed text-golden-ochre">
                              {t(
                                'စစ်ဆေးရန် တင်ပြထားသော အလုပ်လက်ရာ',
                                'Work submitted for review'
                              )}
                            </p>
                            {app.submission_image_url && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={app.submission_image_url}
                                alt={t('ပြီးစီးသော လက်ရာဓာတ်ပုံ', 'Finished work photo')}
                                className="h-44 w-full max-w-sm rounded-xl object-cover border border-nude-hairline"
                              />
                            )}
                            {app.submission_notes && (
                              <p className="text-sm leading-relaxed text-espresso-ink">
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
