'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowRight,
  BarChart3,
  Store,
  UserRound,
} from 'lucide-react'
import { BrandLogo } from '@/components/layout/BrandLogo'
import { useHer } from '@/lib/data/her-store'
import { useLanguage } from '@/lib/i18n/language-context'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatMmk } from '@/lib/utils'

export default function LandingPage() {
  const router = useRouter()
  const { language, t } = useLanguage()
  const { mode, switchDemoRole, busy, impact, opportunities } = useHer()

  const openOpportunitiesCount = opportunities.filter(
    (o) => o.status === 'open'
  ).length

  const enterAsWorker = async () => {
    if (mode === 'supabase-live') { router.push('/sign-in?role=worker'); return }
    const ok = await switchDemoRole('worker')
    if (ok) router.push('/onboarding')
  }

  const enterAsVendor = async () => {
    if (mode === 'supabase-live') { router.push('/sign-in?role=vendor'); return }
    const ok = await switchDemoRole('vendor')
    if (ok) router.push('/vendor')
  }

  return (
    <div className="space-y-16 animate-fade-up">
      <section className="rounded-2xl border border-nude-hairline bg-creamy-ivory p-8 shadow-ambient md:p-14">
        <div className="max-w-3xl space-y-7">
          <div className="flex flex-wrap items-center gap-4">
            <BrandLogo size="lg" />
            <Badge>
              {t(
                'လိုအပ်ချက်အခြေပြု အချိန်ညှိလုပ်ငန်း · လက်မှုပညာ ပလက်ဖောင်း',
                'Demand-driven flexible work · Handmade craft platform'
              )}
            </Badge>
          </div>

          <h1 className="text-balance font-display text-[2rem] font-bold leading-[1.5] tracking-[-0.5px] text-espresso-ink md:text-[3.5rem] md:leading-[1.25] md:tracking-[-0.75px]">
            {t(
              'သင့်နေ့စဉ်အချိန်နှင့် ကိုက်ညီစွာ အလားအလာမှ ဝင်ငွေရ အခွင့်အလမ်းဆီသို့။',
              'From potential to paid Opportunity—built around your daily schedule.'
            )}
          </h1>

          <p className="max-w-prose text-[17px] leading-[1.85] text-warm-umber">
            {t(
              'LatTwel သည် လက်မှုထုတ်ကုန်များ လိုအပ်နေသော ပြည်တွင်းလုပ်ငန်းရှင်များနှင့် မိသားစုတာဝန်များကြားမှ အချိန်တိုအတွင်း ကျွမ်းကျင်မှုလေ့လာနေသူများကို ပွင့်လင်းမြင်သာသော မြန်မာကျပ်ငွေ (MMK) လုပ်ခလစာဖြင့် တိုက်ရိုက်ချိတ်ဆက်ပေးပါသည်။',
              'LatTwel directly connects local Vendors who need handmade production with Workers building marketable craft skills around caregiving schedules—with transparent MMK compensation.'
            )}
          </p>

          <div className="flex flex-wrap items-center gap-3.5 pt-3">
            <Button
              variant="accent"
              size="lg"
              disabled={busy}
              onClick={enterAsWorker}
            >
              <UserRound className="h-4 w-4" />
              {t('လုပ်သားအဖြစ် ဝင်ရောက်ရန်', 'Enter as Worker')}
              <ArrowRight className="h-4 w-4" />
            </Button>

            <Button
              variant="outline"
              size="lg"
              disabled={busy}
              onClick={enterAsVendor}
            >
              <Store className="h-4 w-4" />
              {t('လုပ်ငန်းရှင်အဖြစ် ဝင်ရောက်ရန်', 'Enter as Vendor')}
            </Button>

            <Link
              href="/impact"
              className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-semibold text-golden-ochre hover:underline"
            >
              <BarChart3 className="h-4 w-4" />
              {t('တိုက်ရိုက် အကျိုးသက်ရောက်မှု ကြည့်ရန်', 'View live Impact Report')}
            </Link>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 border-t border-nude-hairline pt-9 sm:grid-cols-3">
          <div>
            <p className="text-[13px] font-medium leading-5 text-warm-umber">
              {t('အလုပ်အသင့်ဖြစ်နေသော လုပ်သားများ', 'Work-Ready Workers')}
            </p>
            <p className="mt-2 font-display text-[1.75rem] font-semibold leading-9 tabular-nums text-espresso-ink">
              {impact.work_ready_workers}
            </p>
          </div>
          <div>
            <p className="text-[13px] font-medium leading-5 text-warm-umber">
              {t('ဖွင့်လှစ်ထားသော အလုပ်အခွင့်အလမ်းများ', 'Open Opportunities')}
            </p>
            <p className="mt-2 font-display text-[1.75rem] font-semibold leading-9 tabular-nums text-espresso-ink">
              {openOpportunitiesCount}
            </p>
          </div>
          <div>
            <p className="text-[13px] font-medium leading-5 text-warm-umber">
              {t('ပေးချေပြီးသော စုစုပေါင်းလုပ်ခ', 'Total Compensation Paid')}
            </p>
            <p className="mt-2 font-display text-[1.75rem] font-semibold leading-9 tabular-nums text-golden-ochre">
              {formatMmk(impact.total_compensation_mmk, language)}
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-balance font-display text-[1.75rem] font-bold leading-[1.5] tracking-[-0.25px] text-espresso-ink md:text-[2.375rem] md:leading-[1.3] md:tracking-[-0.5px]">
            {t(
              'လေ့ကျင့်မှုမှ တရားမျှတသော ဝင်ငွေဆီသို့ အဆင့် (၃) ဆင့်',
              'Three steps from training to fair income'
            )}
          </h2>
          <p className="max-w-md text-[13px] leading-5 text-warm-umber">
            {t(
              'အပေါ်ဘားရှိ လုပ်သား / လုပ်ငန်းရှင် ခလုတ်ဖြင့် အချိန်မရွေး ပြောင်းလဲကြည့်ရှုနိုင်ပါသည်။',
              'Switch between Worker and Vendor anytime using the header controls.'
            )}
          </p>
        </div>

        <ol className="grid gap-px overflow-hidden rounded-2xl border border-nude-hairline bg-nude-hairline md:grid-cols-3">
          <li className="bg-creamy-ivory p-6 md:p-8">
            <span className="font-display text-[2rem] font-bold leading-none text-golden-ochre">
              01
            </span>
            <h3 className="mt-4 font-sans text-xl font-semibold leading-[1.4] text-espresso-ink">
              {t('ကိုယ်ပိုင် နေ့စဉ်အစီအစဉ်', 'Personalized Daily Plan')}
            </h3>
            <p className="mt-2.5 text-[15px] leading-[1.6] text-warm-umber">
              {t(
                'သင့်အိမ်မှုကိစ္စ အလုပ်များသောအချိန်နှင့် နေ့စဉ်အားလပ်ချိန်ကို ထည့်သွင်းပါ။ LatTwel မှ လက်တွေ့ကျသော သင်ယူမှုလမ်းကြောင်းနှင့် လေ့ကျင့်နမူနာ အဆင့်များကို စီစဉ်ပေးပါမည်။',
                'Enter your busy caregiving hours and daily available minutes. LatTwel builds a practical Learning Path and Practice Sample plan around your schedule.'
              )}
            </p>
          </li>

          <li className="bg-creamy-ivory p-6 md:p-8">
            <span className="font-display text-[2rem] font-bold leading-none text-golden-ochre">
              02
            </span>
            <h3 className="mt-4 font-sans text-xl font-semibold leading-[1.4] text-espresso-ink">
              {t('ကျွမ်းကျင်မှုနှင့် အချိန် ကိုက်ညီမှု', 'Skill & Schedule Matching')}
            </h3>
            <p className="mt-2.5 text-[15px] leading-[1.6] text-warm-umber">
              {t(
                'အလုပ်အသင့်ဖြစ်သည်နှင့် သင့်ကျွမ်းကျင်မှုနှင့် နေ့စဉ်အားလပ်ချိန် နှစ်မျိုးလုံးကိုက်ညီသော လုပ်ငန်းရှင်အလုပ်အခွင့်အလမ်းများကို လျှောက်ထားပြီး ပြီးစီးကြောင်း တင်ပြနိုင်ပါသည်။',
                'Once Work-Ready, apply to Vendor Opportunities that match both your verified skill and daily available minutes, then submit finished goods.'
              )}
            </p>
          </li>

          <li className="bg-creamy-ivory p-6 md:p-8">
            <span className="font-display text-[2rem] font-bold leading-none text-golden-ochre">
              03
            </span>
            <h3 className="mt-4 font-sans text-xl font-semibold leading-[1.4] text-espresso-ink">
              {t('ပွင့်လင်းမြင်သာသော အကျိုးသက်ရောက်မှု', 'Transparent Impact')}
            </h3>
            <p className="mt-2.5 text-[15px] leading-[1.6] text-warm-umber">
              {t(
                'လုပ်ငန်းရှင်က အတည်ပြုပေးသည့် လုပ်ခတိုင်းကို တိုက်ရိုက် အကျိုးသက်ရောက်မှု အစီရင်ခံစာတွင် မှတ်တမ်းတင်ပြီး လုပ်သားအချင်းချင်း အားပေးရာ LatTwel အသိုင်းအဝိုင်းကို အားဖြည့်ပေးပါသည်။',
                'Every Vendor-approved payout is recorded in the live Impact Report and strengthens the Worker-only LatTwel Circle community.'
              )}
            </p>
          </li>
        </ol>
      </section>
    </div>
  )
}
