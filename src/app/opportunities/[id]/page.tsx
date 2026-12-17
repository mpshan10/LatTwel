'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, MapPin, Lightbulb } from 'lucide-react'
import { itemRate, previewDetails, skillName, formatDate } from '../summary'
import { useHer } from '@/lib/data/her-store'
import { evaluateOpportunityMatch } from '@/lib/domain/matching'
import { ApplicationDialog } from './ApplicationDialog'
import { formatMmk } from '@/lib/utils'
import { CraftArt } from '../CraftArt'

export default function OpportunityDetails() {
  const { id } = useParams<{ id: string }>()
  const { mode, opportunities, currentUser, applications, loading } = useHer()
  const opp = opportunities.find(item => item.id === id)
  const back = (
    <Link href="/opportunities" className="inline-flex items-center gap-2 font-semibold text-[#5b34b4]">
      <ArrowLeft size={18}/> အလုပ်အခွင့်အလမ်းများသို့ ပြန်သွားရန်
    </Link>
  )

  if (loading) return <p role="status">အလုပ်အသေးစိတ်ကို ဖွင့်နေပါသည်…</p>
  if (!opp || opp.status !== 'open' || currentUser?.role !== 'worker') {
    return <div className="space-y-6">{back}<h1 className="text-2xl font-bold">
      {currentUser?.role !== 'worker' ? 'ဤအလုပ်ကို ကြည့်ရန် လုပ်သားအဖြစ် ဝင်ရောက်ပါ။' : 'ဤအလုပ်ကို လျှောက်ထား၍ မရတော့ပါ။'}
    </h1></div>
  }

  const applied = applications.some(a => a.worker_id === currentUser.id && a.opportunity_id === id)
  const match = evaluateOpportunityMatch(currentUser, opp)
  const vendor = opp.vendor_name || 'လုပ်ငန်းရှင်'
  const example = mode === 'local-preview' ? previewDetails[id] : undefined

  return (
    <div className="space-y-6 leading-loose animate-fade-up">
      {back}
      <article className="grid gap-6 md:grid-cols-[minmax(240px,30%)_1fr] lg:gap-9">
        <aside className="flex flex-col gap-4">
          <div className="flex flex-1 flex-col justify-evenly overflow-hidden rounded-2xl border border-[#e7e2ee] bg-white">
            <div className="mx-auto max-w-72 overflow-hidden rounded-2xl"><CraftArt title={opp.title}/></div>
            <div className="space-y-3 p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#625b6e]">လုပ်ငန်းရှင်</p>
              <p className="text-lg font-bold break-words">{vendor}</p>
              <p className="flex items-center gap-2 text-sm"><MapPin size={16}/>{example?.city ?? 'မြို့အမည် မဖော်ပြထားပါ'}</p>
              <div className="border-t border-[#e7e2ee] pt-3 text-sm">
                ခက်ခဲမှုအဆင့် · {example ? `${example.difficulty}/5` : 'မဖော်ပြထားပါ'}
                {example && <div aria-hidden="true" className="mt-2 flex gap-1">
                  {[1,2,3,4,5].map(n => <span key={n} className={`h-2 flex-1 rounded-full ${n <= example.difficulty ? 'bg-[#5b34b4]' : 'bg-[#e7e2ee]'}`}/>)}
                </div>}
              </div>
              {example && <p className="text-xs text-[#625b6e]">မြို့နှင့် ခက်ခဲမှုအဆင့်သည် နမူနာသာဖြစ်သည်။</p>}
            </div>
          </div>
          <section className="space-y-2 rounded-2xl bg-[#e5f4ec] p-5 text-sm text-[#215341]">
            <h2 className="font-bold">သင်နှင့် ကိုက်ညီမှု</h2>
            <p>ကျွမ်းကျင်မှု · {match.skillReady ? 'အလုပ်လုပ်ရန် အသင့်ဖြစ်ပါပြီ' : 'လေ့ကျင့်ရန် လိုသေးသည်'}</p>
            <p>တစ်ရက်လျှင် မိနစ် {currentUser.daily_minutes} အားလပ်သည်။</p>
            <p>{match.timeFit ? 'သင့်အားလပ်ချိန်နှင့် ကိုက်ညီသည်။' : `${opp.daily_minutes_needed - currentUser.daily_minutes} မိနစ် ထပ်လိုသည်။`}</p>
          </section>
        </aside>
        <div className="flex min-w-0 flex-col justify-between gap-4 break-words md:gap-3">
          <div className="space-y-2">
            <p className="text-sm font-semibold text-[#625b6e]">တင်သည့်ရက် · {formatDate(opp.created_at)}</p>
            <h1 className="text-3xl font-black leading-relaxed md:text-4xl">{opp.title}</h1>
            <p className="text-2xl font-bold text-[#5b34b4]">{itemRate(opp)}</p>
          </div>
          <p className="whitespace-pre-line leading-7">{opp.description}</p>
          <dl className="grid grid-cols-2 gap-4 rounded-2xl border border-[#e7e2ee] bg-white p-5">
            {[
              ['အရေအတွက်', opp.quantity + ' ခု'],
              ['လိုအပ်သော ကျွမ်းကျင်မှု', skillName(opp.skill_required)],
              ['တစ်ရက်လျှင် ကြာချိန်', opp.daily_minutes_needed + ' မိနစ်'],
              ['နောက်ဆုံးရက်', formatDate(opp.deadline_date)],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm leading-7 text-[#625b6e]">{label}</dt>
                <dd className="font-bold">{value}</dd>
              </div>
            ))}
          </dl>
          {example && <p className="flex gap-3 rounded-2xl bg-amber-50 p-4 text-sm leading-7 text-amber-950">
            <Lightbulb className="mt-1 shrink-0" size={18}/>
            <span><strong>လက်မှုအကြံပြုချက် </strong>{example.tip}</span>
          </p>}
          <section className="space-y-1 text-sm leading-7">
            <h2 className="text-base font-bold">လုပ်ခရယူပုံ</h2>
            <p>ရွေးချယ်ခံရပါက လက်ရာ {opp.quantity} ခုလုံး ပြီးစီးချိန်တွင် “ကျွန်မ၏ အလုပ်များ” မှတစ်ဆင့် ဓာတ်ပုံနှင့် မှတ်ချက်ကို ပေးပို့ပါ။ လုပ်ငန်းရှင်က အတည်ပြုပြီးလျှင် လုပ်ခ {formatMmk(opp.pay_amount_mmk)} ကို တစ်ကြိမ်တည်း ရရှိပါမည်။</p>
          </section>
          <div className="space-y-3 rounded-2xl bg-[#f2ecfc] p-4">
            <h2 className="font-bold">အလုပ်လျှောက်ရန် · လုပ်သားတစ်ဦးသာ ရွေးချယ်မည်</h2>
            {!applied && !match.skillReady && <p>လျှောက်ထားရန် {skillName(opp.skill_required)} အတွက် အလုပ်လုပ်ရန် အသင့်ဖြစ်ကြောင်း အတည်ပြုချက် လိုအပ်ပါသည်။</p>}
            {!applied && !match.timeFit && (
              <Link className="inline-block font-bold text-[#5b34b4] underline" href="/onboarding">
                နေ့စဉ်အားလပ်ချိန် ပြင်ဆင်ရန်
              </Link>
            )}
            <ApplicationDialog key={id} opp={opp} worker={currentUser} applied={applied} eligible={match.eligible}/>
          </div>
        </div>
      </article>
    </div>
  )
}
