'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Briefcase,
  Sparkles,
  Store,
  UserRound,
} from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { Badge } from '@/components/ui/badge'
import { authDestination } from '@/lib/auth-destination'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { formatMmk } from '@/lib/utils'

export default function LandingPage() {
  const router = useRouter()
  const { mode, switchDemoRole, busy, loading, currentUser, impact, opportunities } = useHer()

  const openOpportunitiesCount = opportunities.filter(
    (o) => o.status === 'open'
  ).length

  const enter = async (role: 'worker' | 'vendor') => {
    if (mode === 'supabase-live') {
      router.push(currentUser ? authDestination(currentUser.role) : `/sign-in?role=${role}`)
      return
    }
    if (await switchDemoRole(role)) router.push(authDestination(role, true))
  }

  return (
    <div className="space-y-14 animate-fade-up">
      <section className="rounded-[32px] border border-[#e7e2ee] bg-white p-8 md:p-14 shadow-[0_1px_2px_rgba(20,18,24,0.03)]">
        <div className="max-w-3xl space-y-7">
          <Badge>
            <Sparkles className="h-3.5 w-3.5" />
            လိုအပ်ချက်အခြေပြု အချိန်ညှိလုပ်ငန်း · လက်မှုပညာ ပလက်ဖောင်း
          </Badge>

          <h1 className="text-3xl md:text-5xl font-black tracking-normal leading-[1.45] text-[#141218]">
            သင့်နေ့စဉ်အချိန်နှင့် ကိုက်ညီစွာ အလားအလာမှ ဝင်ငွေရ အခွင့်အလမ်းဆီသို့။
          </h1>

          <p className="text-base md:text-lg leading-[1.9] text-[#625b6e] max-w-2xl">
            LatTwel သည် လက်မှုထုတ်ကုန်များ လိုအပ်နေသော ပြည်တွင်းလုပ်ငန်းရှင်များနှင့်
            မိသားစုတာဝန်များကြားမှ အချိန်တိုအတွင်း ကျွမ်းကျင်မှုလေ့လာနေသူများကို
            ပွင့်လင်းမြင်သာသော မြန်မာကျပ်ငွေ (MMK) လုပ်ခလစာဖြင့် တိုက်ရိုက်ချိတ်ဆက်ပေးပါသည်။
          </p>

          <div className="flex flex-wrap items-center gap-3.5 pt-3">
            <Button
              variant="accent"
              size="lg"
              disabled={busy || (mode === 'supabase-live' && loading)}
              onClick={() => enter('worker')}
            >
              <UserRound className="h-4 w-4" />
              လုပ်သားအဖြစ် ဝင်ရောက်ရန်
              <ArrowRight className="h-4 w-4" />
            </Button>

            <Button
              variant="outline"
              size="lg"
              disabled={busy || (mode === 'supabase-live' && loading)}
              onClick={() => enter('vendor')}
            >
              <Store className="h-4 w-4" />
              လုပ်ငန်းရှင်အဖြစ် ဝင်ရောက်ရန်
            </Button>

            <Link
              href="/impact"
              className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-semibold text-[#5b34b4] hover:underline"
            >
              <BarChart3 className="h-4 w-4" />
              တိုက်ရိုက် အကျိုးသက်ရောက်မှု ကြည့်ရန်
            </Link>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 border-t border-[#e7e2ee] pt-9 sm:grid-cols-3">
          <div>
            <p className="text-xs font-semibold leading-relaxed text-[#625b6e]">
              အလုပ်အသင့်ဖြစ်နေသော လုပ်သားများ
            </p>
            <p className="mt-2.5 text-3xl font-black tracking-normal text-[#141218]">
              {impact.work_ready_workers}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold leading-relaxed text-[#625b6e]">
              ဖွင့်လှစ်ထားသော အလုပ်အခွင့်အလမ်းများ
            </p>
            <p className="mt-2.5 text-3xl font-black tracking-normal text-[#141218]">
              {openOpportunitiesCount}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold leading-relaxed text-[#625b6e]">
              ပေးချေပြီးသော စုစုပေါင်းလုပ်ခ
            </p>
            <p className="mt-2.5 text-3xl font-black tracking-normal text-[#5b34b4]">
              {formatMmk(impact.total_compensation_mmk)}
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2.5">
            <p className="text-xs font-bold leading-relaxed text-[#5b34b4]">
              LatTwel လုပ်ဆောင်ပုံ
            </p>
            <h2 className="text-2xl md:text-3xl font-black tracking-normal leading-[1.45] text-[#141218]">
              လေ့ကျင့်မှုမှ တရားမျှတသော ဝင်ငွေဆီသို့ အဆင့် (၃) ဆင့်
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-[#625b6e]">
            အပေါ်ဘားရှိ လုပ်သား / လုပ်ငန်းရှင် ခလုတ်ဖြင့် အချိန်မရွေး ပြောင်းလဲကြည့်ရှုနိုင်ပါသည်။
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <Card className="hover:border-[#cbb8ea]">
            <div className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f2ecfc] text-[#5b34b4]">
              <BookOpen className="h-5 w-5" />
            </div>
            <CardTitle>၀၁။ ကိုယ်ပိုင် နေ့စဉ်အစီအစဉ်</CardTitle>
            <CardDescription className="mt-3.5">
              သင့်အိမ်မှုကိစ္စ အလုပ်များသောအချိန်နှင့် နေ့စဉ်အားလပ်ချိန်ကို ထည့်သွင်းပါ။
              LatTwel မှ လက်တွေ့ကျသော သင်ယူမှုလမ်းကြောင်းနှင့် လေ့ကျင့်နမူနာ အဆင့်များကို စီစဉ်ပေးပါမည်။
            </CardDescription>
          </Card>

          <Card className="hover:border-[#cbb8ea]">
            <div className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f2ecfc] text-[#5b34b4]">
              <Briefcase className="h-5 w-5" />
            </div>
            <CardTitle>၀၂။ ကျွမ်းကျင်မှုနှင့် အချိန် ကိုက်ညီမှု</CardTitle>
            <CardDescription className="mt-3.5">
              အလုပ်အသင့်ဖြစ်သည်နှင့် သင့်ကျွမ်းကျင်မှုနှင့် နေ့စဉ်အားလပ်ချိန် နှစ်မျိုးလုံးကိုက်ညီသော
              လုပ်ငန်းရှင်အလုပ်အခွင့်အလမ်းများကို လျှောက်ထားပြီး ပြီးစီးကြောင်း တင်ပြနိုင်ပါသည်။
            </CardDescription>
          </Card>

          <Card className="hover:border-[#cbb8ea]">
            <div className="mb-5 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f2ecfc] text-[#5b34b4]">
              <BarChart3 className="h-5 w-5" />
            </div>
            <CardTitle>၀၃။ ပွင့်လင်းမြင်သာသော အကျိုးသက်ရောက်မှု</CardTitle>
            <CardDescription className="mt-3.5">
              လုပ်ငန်းရှင်က အတည်ပြုပေးသည့် လုပ်ခတိုင်းကို တိုက်ရိုက် အကျိုးသက်ရောက်မှု
              အစီရင်ခံစာတွင် မှတ်တမ်းတင်ပြီး လုပ်သားအချင်းချင်း အားပေးရာ LatTwel အသိုင်းအဝိုင်းကို အားဖြည့်ပေးပါသည်။
            </CardDescription>
          </Card>
        </div>
      </section>
    </div>
  )
}
