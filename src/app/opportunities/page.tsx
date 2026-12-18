'use client'

import { useState } from 'react'
import { Select } from '@/components/ui/input'
import { useOpportunityLanguage } from '@/components/work/OpportunityLanguage'
import {
  categoryFor,
  productCategories,
  productDescription,
  productLabel,
} from '@/lib/domain/products'
import type { Route } from 'next'
import Link from 'next/link'
import { OpportunityPhoto } from './OpportunityPhoto'
import { ArrowRight, Briefcase, Clock, Lock } from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { useAssistant } from '@/components/assistant/assistant-store'
import { evaluateOpportunityMatch } from '@/lib/domain/matching'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { itemRate, rankOpenOpportunities } from './summary'

export default function OpportunitiesPage() {
  const [category, setCategory] = useState('')
  const { language, t } = useOpportunityLanguage()
  const {
    mode,
    currentUser,
    opportunities,
    applications,
    busy,
    switchDemoRole,
  } = useHer()
  const { openAssistant } = useAssistant()

  if (!currentUser || currentUser.role !== 'worker') {
    return (
      <Card className="max-w-xl mx-auto text-center space-y-5 animate-fade-up">
        <Badge>{t('LatTwel အလုပ်အခွင့်အလမ်းများ', 'LatTwel Opportunities')}</Badge>
        <CardTitle>{t('ကိုက်ညီသော အလုပ်များကြည့်ရှုရန် လုပ်သားအကောင့်သို့ ပြောင်းပါ', 'Switch to a Worker account to browse Opportunities')}</CardTitle>
        <CardDescription>
          {t(
            'အလုပ်အခွင့်အလမ်းများကို သင့်အလုပ်အသင့်ဖြစ်မှုနှင့် နေ့စဉ်အားလပ်ချိန်ပေါ် မူတည်၍ ကိုက်ညီမှုစစ်ဆေးပေးပါသည်။',
            'Opportunities are matched based on your Work-Ready status and daily available minutes.'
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

  const openOpportunities = rankOpenOpportunities(
    category
      ? opportunities.filter(
          (o) => categoryFor(o.skill_required)?.key === category
        )
      : opportunities,
    currentUser.skills,
    currentUser.daily_minutes
  )
  const myAppsByOpp = new Map(
    applications
      .filter((a) => a.worker_id === currentUser.id)
      .map((a) => [a.opportunity_id, a])
  )

  const lockedCount = openOpportunities.filter(
    ({ opp }) => !evaluateOpportunityMatch(currentUser, opp, language).eligible
  ).length

  return (
    <div lang={language} className="space-y-9 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-3">
          <Badge>
            <Briefcase className="h-3.5 w-3.5" />
            {t(
              'LatTwel အလုပ်အခွင့်အလမ်းများ · လက်မှုအလုပ်ဈေးကွက်',
              'LatTwel Opportunities · Handmade marketplace'
            )}
          </Badge>
          <h1 className="font-display text-3xl font-bold tracking-tight text-espresso-ink md:text-[2.375rem] md:leading-tight">
            {t('ဖွင့်လှစ်ထားသော အလုပ်အခွင့်အလမ်းများ', 'Open opportunities')}
          </h1>
          <p className="max-w-prose text-[15px] leading-relaxed text-warm-umber md:text-[17px] md:leading-[1.65]">
            {openOpportunities.some((item) => item.recommended)
              ? t(
                  'သင့်ကျွမ်းကျင်မှုနှင့် ကိုက်ညီသော အလုပ်များကို ဦးစားပေးပြသထားပြီး၊ သင့်နေ့စဉ်အချိန်ဇယားနှင့် ကိုက်ညီမှုအရှိဆုံး အလုပ်များကို အပေါ်ဆုံးတွင် ဖော်ပြထားပါသည်။',
                  'Jobs that match your skills and available time appear first.'
                )
              : currentUser.skills.length
                ? t(
                    'သင့်ကျွမ်းကျင်မှုနှင့် ကိုက်ညီသော အလုပ် မရှိသေးပါ။ အောက်ပါ ဖွင့်လှစ်ထားသော အလုပ်အခွင့်အလမ်းအားလုံးကို ကြည့်ရှုနိုင်ပါသည်။',
                    'No matching skills yet. Browse available work below.'
                  )
                : t(
                    'သင့်နှင့်ကိုက်ညီသော အလုပ်အခွင့်အလမ်းများကို ဦးစားပေးမြင်တွေ့ရန် သင့်လုပ်သားပရိုဖိုင်တွင် ကျွမ်းကျင်မှုများ ထည့်သွင်းပါ။',
                    'Add skills to your profile to see matching jobs first.'
                  )}
          </p>
        </div>

        <Link href="/assignments">
          <Button variant="outline">
            {t('ကျွန်မ၏ အလုပ်များကြည့်ရန်', 'View My Work')}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      {lockedCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-nude-hairline bg-creamy-ivory px-6 py-4 shadow-ambient">
          <p className="text-sm font-semibold text-espresso-ink flex items-center gap-2">
            <Lock className="h-4 w-4 text-golden-ochre" />
            {t(
              `လော့ခ်ကျနေသော အလုပ် ${lockedCount} ခုကို ဖွင့်နိုင်ရန် လိုအပ်သည့် သင်ခန်းစာများကို နေ့စဉ်အစီအစဉ်ထဲ ထည့်နိုင်ပါသည်။`,
              `Add required Learning Modules to your Daily Plan to unlock ${lockedCount} locked Opportunities.`
            )}
          </p>
          <Button
            variant="accent"
            size="sm"
            onClick={() =>
              openAssistant({
                page: 'opportunities',
                focusTopic: 'matching',
                presetPrompt: t(
                  'ကျွန်မနဲ့ ကိုက်ညီတဲ့ အလုပ်တွေနဲ့ လော့ခ်ဖွင့်ဖို့ လိုအပ်တဲ့ သင်ခန်းစာတွေကို စစ်ဆေးပေးပါ။',
                  'Check which Opportunities match me and what Learning Modules I need to unlock them.'
                ),
              })
            }
          >
            {t('အဆင်သင့်ဖြစ်မှု စစ်မည်', 'Check Readiness')}
          </Button>
        </div>
      )}

      <label className="block w-full max-w-sm space-y-1 text-xs font-medium tracking-[0.25px] text-warm-umber">
        {t('လက်မှုပညာအမျိုးအစား', 'Product Category')}
        <Select
          name="categoryFilter"
          className="mt-1 text-[15px] font-normal"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">{t('အမျိုးအစားအားလုံး', 'All categories')}</option>
          {productCategories.map((c) => (
            <option key={c.key} value={c.key}>
              {c[language]}
            </option>
          ))}
        </Select>
      </label>
      {openOpportunities.length === 0 ? (
        <Card className="text-center space-y-4 py-12">
          <CardTitle>
            {t(
              'လက်ရှိတွင် ဖွင့်လှစ်ထားသော အလုပ်အခွင့်အလမ်း မရှိသေးပါ',
              'No open opportunities found'
            )}
          </CardTitle>
          <CardDescription>
            {t(
              'အပေါ်ဘားရှိ လုပ်ငန်းရှင်အကောင့်သို့ ပြောင်း၍ လက်မှုအလုပ်အခွင့်အလမ်းအသစ် ထုတ်ပြန်နိုင်ပါသည်။',
              'Switch to a vendor account to publish a new opportunity.'
            )}
          </CardDescription>
        </Card>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2 lg:grid-cols-3">
          {openOpportunities.map(({ opp, recommended }) => {
            const applied = myAppsByOpp.has(opp.id)
            return (
              <Link
                key={opp.id}
                href={`/opportunities/${encodeURIComponent(opp.id)}` as Route}
                className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-nude-hairline bg-creamy-ivory transition-colors hover:border-honey-butter-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-honey-butter"
              >
                <div className="relative h-40 overflow-hidden bg-petal-cream">
                  <OpportunityPhoto skill={opp.skill_required} title={opp.title} />
                  {(applied || recommended) && (
                    <span
                      className={`absolute top-3 left-3 inline-flex items-center rounded-full px-3 py-1 text-xs font-medium leading-snug ${
                        applied
                          ? 'bg-almond-beige text-deep-cocoa'
                          : 'bg-petal-cream text-espresso-on-honey'
                      }`}
                    >
                      {applied
                        ? t('လျှောက်ထားပြီး', 'Applied')
                        : t('သင့်အတွက် အကြံပြုထားသည်', 'Recommended for you')}
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
                  <p className="flex items-center gap-1.5 truncate text-[13px] leading-5 text-warm-umber">
                    <span className="truncate font-medium text-espresso-ink">
                      {opp.vendor_name || t('လုပ်ငန်းရှင်', 'Vendor')}
                    </span>
                    <span aria-hidden="true" className="text-taupe-border">·</span>
                    <span className="inline-flex shrink-0 items-center gap-1">
                      <Clock size={13} />
                      <span className="tabular-nums">
                        {opp.daily_minutes_needed} {t('မိနစ်/နေ့', 'min/day')}
                      </span>
                    </span>
                  </p>
                  <h2 className="break-words font-sans text-lg font-semibold leading-snug text-espresso-ink transition-colors group-hover:text-golden-ochre">
                    {productLabel(opp.skill_required, opp.title, language)}
                  </h2>
                  <p className="line-clamp-2 text-[13px] leading-5 text-warm-umber">
                    {productDescription(opp.skill_required, opp.title, opp.description, language)}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-nude-hairline pt-3">
                    <strong className="font-mono text-sm font-medium leading-5 tabular-nums text-golden-ochre">
                      {itemRate(opp, language).replace('/ item', t('/ ခု', '/ item'))}
                    </strong>
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-golden-ochre">
                      {t('အသေးစိတ်ကြည့်ရန်', 'View details')} <ArrowRight size={15} />
                    </span>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
