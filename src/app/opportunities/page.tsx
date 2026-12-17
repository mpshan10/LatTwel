'use client'

import type { Route } from 'next'
import Link from 'next/link'
import { CraftArt } from './CraftArt'
import { ArrowRight, Briefcase, Clock, Sparkles } from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { useAssistant } from '@/components/assistant/assistant-store'
import { evaluateOpportunityMatch } from '@/lib/domain/matching'
import { OpportunityTerms } from '@/components/work/OpportunityTerms'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { itemRate, rankOpenOpportunities } from './summary'

export default function OpportunitiesPage() {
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
        <Badge>LatTwel အလုပ်အခွင့်အလမ်းများ</Badge>
        <CardTitle>ကိုက်ညီသော အလုပ်များကြည့်ရှုရန် လုပ်သားအကောင့်သို့ ပြောင်းပါ</CardTitle>
        <CardDescription>
          အလုပ်အခွင့်အလမ်းများကို သင့်အလုပ်အသင့်ဖြစ်မှုနှင့် နေ့စဉ်အားလပ်ချိန်ပေါ် မူတည်၍ ကိုက်ညီမှုစစ်ဆေးပေးပါသည်။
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

  const openOpportunities = rankOpenOpportunities(
    opportunities,
    currentUser.skills,
    currentUser.daily_minutes
  )
  const myAppsByOpp = new Map(
    applications
      .filter((a) => a.worker_id === currentUser.id)
      .map((a) => [a.opportunity_id, a])
  )

  const lockedCount = openOpportunities.filter(
    ({ opp }) => !evaluateOpportunityMatch(currentUser, opp).eligible
  ).length

  return (
    <div className="space-y-9 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-3">
          <Badge>
            <Briefcase className="h-3.5 w-3.5" />
            LatTwel အလုပ်အခွင့်အလမ်းများ · လက်မှုအလုပ်ဈေးကွက်
          </Badge>
          <h1 className="text-3xl md:text-4xl font-black tracking-normal leading-[1.45] text-[#141218]">
            ဖွင့်လှစ်ထားသော အလုပ်အခွင့်အလမ်းများ
          </h1>
          <p className="text-sm md:text-base leading-[1.85] text-[#625b6e]">
            {openOpportunities.some((item) => item.recommended)
              ? 'သင့်ကျွမ်းကျင်မှုနှင့် ကိုက်ညီသော အလုပ်များကို ဦးစားပေးပြသထားပြီး၊ သင့်နေ့စဉ်အချိန်ဇယားနှင့် ကိုက်ညီမှုအရှိဆုံး အလုပ်များကို အပေါ်ဆုံးတွင် ဖော်ပြထားပါသည်။'
              : currentUser.skills.length
                ? 'သင့်ကျွမ်းကျင်မှုနှင့် ကိုက်ညီသော အလုပ် မရှိသေးပါ။ အောက်ပါ ဖွင့်လှစ်ထားသော အလုပ်အခွင့်အလမ်းအားလုံးကို ကြည့်ရှုနိုင်ပါသည်။'
                : 'သင့်နှင့်ကိုက်ညီသော အလုပ်အခွင့်အလမ်းများကို ဦးစားပေးမြင်တွေ့ရန် သင့်လုပ်သားပရိုဖိုင်တွင် ကျွမ်းကျင်မှုများ ထည့်သွင်းပါ။'}
          </p>
        </div>

        <Link href="/assignments">
          <Button variant="outline">
            ကျွန်မ၏ အလုပ်များကြည့်ရန်
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      {lockedCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[32px] border border-[#e7e2ee] bg-white px-6 py-4">
          <p className="text-sm font-semibold text-[#141218] flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#5b34b4]" />
            လော့ခ်ကျနေသော အလုပ် {lockedCount} ခုကို ဖွင့်နိုင်ရန် လိုအပ်သည့် သင်ခန်းစာများကို နေ့စဉ်အစီအစဉ်ထဲ ထည့်နိုင်ပါသည်။
          </p>
          <Button
            variant="accent"
            size="sm"
            onClick={() =>
              openAssistant({
                page: 'opportunities',
                focusTopic: 'matching',
                presetPrompt:
                  'ကျွန်မနဲ့ ကိုက်ညီတဲ့ အလုပ်တွေနဲ့ လော့ခ်ဖွင့်ဖို့ လိုအပ်တဲ့ သင်ခန်းစာတွေကို စစ်ဆေးပေးပါ။',
              })
            }
          >
            အဆင်သင့်ဖြစ်မှု စစ်မည်
          </Button>
        </div>
      )}

      {openOpportunities.length === 0 ? (
        <Card className="text-center space-y-4 py-12">
          <CardTitle>လက်ရှိတွင် ဖွင့်လှစ်ထားသော အလုပ်အခွင့်အလမ်း မရှိသေးပါ</CardTitle>
          <CardDescription>
            အပေါ်ဘားရှိ လုပ်ငန်းရှင်အကောင့်သို့ ပြောင်း၍ လက်မှုအလုပ်အခွင့်အလမ်းအသစ် ထုတ်ပြန်နိုင်ပါသည်။
          </CardDescription>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:auto-rows-fr md:grid-cols-2 md:gap-8 lg:grid-cols-3">
          {openOpportunities.map(({ opp, recommended }) => {
            const applied = myAppsByOpp.has(opp.id)
            return (
              <Link
                key={opp.id}
                href={`/opportunities/${encodeURIComponent(opp.id)}` as Route}
                className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#e7e2ee] bg-white transition hover:border-purple-300 hover:shadow-md focus-visible:outline-purple-700"
              >
                <div className="relative h-32">
                  <CraftArt title={opp.title} />
                  {(applied || recommended) && (
                    <span className="absolute top-2.5 left-2.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold leading-snug text-emerald-800 shadow-xs">
                      {applied ? 'လျှောက်ထားပြီး' : 'သင့်အတွက် အကြံပြုထားသည်'}
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-2.5 px-5 py-4">
                  <p className="truncate text-xs font-semibold leading-relaxed text-[#625b6e]">
                    {opp.vendor_name || 'လုပ်ငန်းရှင်'}
                  </p>
                  <h2 className="line-clamp-2 text-lg leading-[1.5] font-bold tracking-normal group-hover:text-[#5b34b4] md:min-h-[3em]">
                    {opp.title}
                  </h2>
                  <p className="truncate text-sm leading-[1.8] text-[#625b6e]">
                    {opp.description}
                  </p>
                  <OpportunityTerms opportunity={opp} preview={mode === 'local-preview'} />
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                    <strong className="text-[#5b34b4]">{itemRate(opp)}</strong>
                    <span className="flex items-center gap-1 text-xs leading-relaxed text-[#625b6e]">
                      <Clock size={14} />
                      တစ်နေ့ {opp.daily_minutes_needed} မိနစ်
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
