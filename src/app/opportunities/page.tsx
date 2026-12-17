'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowRight,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Lock,
  Package,
} from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { evaluateOpportunityMatch } from '@/lib/domain/matching'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { formatDate, formatMmk } from '@/lib/utils'

export default function OpportunitiesPage() {
  const router = useRouter()
  const {
    currentUser,
    opportunities,
    applications,
    busy,
    switchDemoRole,
    applyToOpportunity,
  } = useHer()

  const statusLabel: Record<string, string> = {
    applied: 'လျှောက်ထားပြီး',
    assigned: 'တာဝန်ပေးပြီး',
    submitted: 'တင်ပြပြီး',
    paid: 'ငွေပေးချေပြီး',
    not_selected: 'ရွေးချယ်မခံရပါ',
  }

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

  const openOpportunities = opportunities.filter((o) => o.status === 'open')
  const myAppsByOpp = new Map(
    applications
      .filter((a) => a.worker_id === currentUser.id)
      .map((a) => [a.opportunity_id, a])
  )

  return (
    <div className="space-y-9 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-3">
          <Badge>
            <Briefcase className="h-3.5 w-3.5" />
            LatTwel အလုပ်အခွင့်အလမ်းများ · လက်မှုအလုပ်ဈေးကွက်
          </Badge>
          <h1 className="text-3xl md:text-4xl font-black tracking-normal leading-[1.45] text-[#141218]">
            ကိုက်ညီသော အလုပ်အခွင့်အလမ်းများ
          </h1>
          <p className="text-sm md:text-base leading-[1.85] text-[#625b6e]">
            <strong>အလုပ်အသင့်ဖြစ်မှု (Work-Ready)</strong> အထောက်အထားနှင့် သင့်နေ့စဉ်အားလပ်ချိန်{' '}
            <strong>{currentUser.daily_minutes} မိနစ်/နေ့</strong> နှစ်မျိုးလုံးဖြင့် တိုက်ဆိုင်စစ်ဆေးပေးပါသည်။
          </p>
        </div>

        <Link href="/assignments">
          <Button variant="outline">
            ကျွန်မ၏ အလုပ်များကြည့်ရန်
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      {openOpportunities.length === 0 ? (
        <Card className="text-center space-y-4 py-12">
          <CardTitle>လက်ရှိတွင် ဖွင့်လှစ်ထားသော အလုပ်အခွင့်အလမ်း မရှိသေးပါ</CardTitle>
          <CardDescription>
            အပေါ်ဘားရှိ လုပ်ငန်းရှင်အကောင့်သို့ ပြောင်း၍ လက်မှုအလုပ်အခွင့်အလမ်းအသစ် ထုတ်ပြန်နိုင်ပါသည်။
          </CardDescription>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {openOpportunities.map((opp) => {
            const match = evaluateOpportunityMatch(currentUser, opp)
            const existingApp = myAppsByOpp.get(opp.id)

            return (
              <Card key={opp.id} id={`opportunity-${opp.id}`} className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-3 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold leading-relaxed text-[#5b34b4]">
                        {opp.vendor_name}
                      </span>
                      <Badge variant="neutral" className="capitalize">
                        {opp.skill_required}
                      </Badge>
                      {existingApp ? (
                        <Badge variant="default">
                          လျှောက်လွှာအခြေအနေ - {statusLabel[existingApp.status] ?? existingApp.status}
                        </Badge>
                      ) : match.eligible ? (
                        <Badge variant="success">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          ကိုက်ညီသည် — လျှောက်ထားနိုင်သည်
                        </Badge>
                      ) : (
                        <Badge variant="warning">
                          <Lock className="h-3.5 w-3.5" />
                          လျှောက်ထားရန် မပြည့်စုံသေးပါ
                        </Badge>
                      )}
                    </div>

                    <h2 className="text-2xl font-black tracking-normal leading-[1.45] text-[#141218]">
                      {opp.title}
                    </h2>
                    {opp.description && (
                      <p className="text-sm leading-[1.85] text-[#625b6e]">{opp.description}</p>
                    )}
                  </div>

                  <div className="text-left md:text-right space-y-1">
                    <p className="text-xs font-semibold leading-relaxed text-[#625b6e]">
                      စုစုပေါင်း လုပ်ခ
                    </p>
                    <p className="text-2xl md:text-3xl font-black tracking-normal text-[#5b34b4]">
                      {formatMmk(opp.pay_amount_mmk)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-5 border-y border-[#e7e2ee] py-4 text-xs font-medium leading-relaxed text-[#625b6e]">
                  <span className="inline-flex items-center gap-1.5">
                    <Package className="h-4 w-4 text-[#5b34b4]" />
                    အရေအတွက် {opp.quantity} ခု
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-[#5b34b4]" />
                    တစ်နေ့ {opp.daily_minutes_needed} မိနစ် လိုအပ်သည်
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-[#5b34b4]" />
                    နောက်ဆုံးရက် {formatDate(opp.deadline_date)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <p className="text-sm leading-[1.8] text-[#625b6e]">{match.reason}</p>

                  {existingApp ? (
                    <Link href="/assignments">
                      <Button variant="secondary">
                        ကျွန်မ၏ အလုပ်များတွင် ကြည့်ရန်
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                  ) : match.eligible ? (
                    <Button
                      variant="accent"
                      disabled={busy}
                      onClick={async () => {
                        const ok = await applyToOpportunity(opp.id)
                        if (ok) router.push('/assignments')
                      }}
                    >
                      ယခု လျှောက်ထားရန်
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  ) : !match.skillReady ? (
                    <Link href="/learn">
                      <Button variant="outline">သင်ယူမှုလမ်းကြောင်း ပြီးမြောက်အောင်လုပ်ရန်</Button>
                    </Link>
                  ) : (
                    <Link href="/onboarding">
                      <Button variant="outline">နေ့စဉ်အားလပ်ချိန် ပြင်ဆင်ရန်</Button>
                    </Link>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
