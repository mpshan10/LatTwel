'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowLeft, MapPin, Lightbulb, ShieldCheck, Sparkles } from 'lucide-react'
import { itemRate, previewDetails } from '../summary'
import { useOpportunityLanguage } from '@/components/work/OpportunityLanguage'
import { categoryFor, productLabel } from '@/lib/domain/products'
import { useHer } from '@/lib/data/her-store'
import { useAssistant } from '@/components/assistant/assistant-store'
import { buildReadinessBridge, evaluateOpportunityMatch } from '@/lib/domain/matching'
import { Button } from '@/components/ui/button'
import { ApplicationDialog } from './ApplicationDialog'
import { formatDate, formatMmk } from '@/lib/utils'
import { CraftArt } from '../CraftArt'

export default function OpportunityDetails() {
  const { language, t } = useOpportunityLanguage()
  const { id } = useParams<{ id: string }>()
  const { mode, opportunities, currentUser, applications, modules, progress, loading } = useHer()
  const { openAssistant } = useAssistant()
  const opp = opportunities.find(item => item.id === id)
  const back = (
    <Link href="/opportunities" className="inline-flex items-center gap-2 font-semibold text-[#5b34b4]">
      <ArrowLeft size={18}/> {t('အလုပ်အခွင့်အလမ်းများသို့ ပြန်ရန်','Back to Opportunities')}
    </Link>
  )

  if (loading) return <p role="status">{t('အလုပ်အခွင့်အလမ်း ဖွင့်နေပါသည်…', 'Loading Opportunity…')}</p>
  if (!opp || opp.status !== 'open' || currentUser?.role !== 'worker') {
    return <div className="space-y-6">{back}<h1 className="text-2xl font-bold">
      {currentUser?.role !== 'worker'
        ? t('ဤအလုပ်အခွင့်အလမ်းကို ကြည့်ရှုရန် လုပ်သားအကောင့်သို့ ပြောင်းပါ။', 'Switch to Worker to view this Opportunity.')
        : t('ဤအလုပ်အခွင့်အလမ်းကို မရရှိနိုင်တော့ပါ။', 'This Opportunity is no longer available.')}
    </h1></div>
  }

  const skill = categoryFor(opp.skill_required)?.[language] ?? opp.skill_required
  const applied = applications.some(a => a.worker_id === currentUser.id && a.opportunity_id === id)
  const match = evaluateOpportunityMatch(currentUser, opp, language)
  const bridge = buildReadinessBridge(currentUser, opp, modules, progress, language)
  const vendor = opp.vendor_name || t('လုပ်ငန်းရှင်', 'Vendor')
  const example = mode === 'local-preview' ? previewDetails[id] : undefined

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap justify-between gap-2">{back}</div>
      <article className="grid gap-6 md:grid-cols-[minmax(240px,30%)_1fr] lg:gap-9">
        <aside className="flex flex-col gap-4">
          <div className="flex flex-1 flex-col justify-evenly overflow-hidden rounded-2xl border border-[#e7e2ee] bg-white">
            <div className="mx-auto max-w-72 overflow-hidden rounded-2xl"><CraftArt title={opp.title}/></div>
            <div className="space-y-3 p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#625b6e]">{t('လုပ်ငန်းရှင်', 'Vendor')}</p>
              <p className="text-lg font-bold break-words">{vendor}</p>
              <p className="flex items-center gap-2 text-sm"><MapPin size={16}/>{example?.city ?? t('မြို့နယ် မသတ်မှတ်ထားပါ', 'City not specified')}</p>
              <div className="border-t border-[#e7e2ee] pt-3 text-sm">
                {t('ခက်ခဲမှုအဆင့်', 'Difficulty')} · {example ? `${example.difficulty}/5` : t('မသတ်မှတ်ထားပါ', 'Not specified')}
                {example && <div aria-hidden="true" className="mt-2 flex gap-1">
                  {[1,2,3,4,5].map(n => <span key={n} className={`h-2 flex-1 rounded-full ${n <= example.difficulty ? 'bg-[#5b34b4]' : 'bg-[#e7e2ee]'}`}/>)}
                </div>}
              </div>
              {example && <p className="text-xs text-[#625b6e]">{t('နမူနာ မြို့နယ်နှင့် ခက်ခဲမှုအဆင့်', 'Sample city and difficulty')}</p>}
            </div>
          </div>
          <section className="space-y-2 rounded-2xl bg-[#e5f4ec] p-5 text-sm text-[#215341]">
            <h2 className="font-bold">{t('သင့်ကိုက်ညီမှု', 'Your match')}</h2>
            <p>{t('ကျွမ်းကျင်မှု', 'Skill')} · {match.skillReady ? t('အလုပ်အသင့်ဖြစ်ပြီး', 'Work-Ready') : t('လေ့ကျင့်ရန် လိုအပ်သည်', 'Practice needed')}</p>
            <p>{t('အချိန်', 'Time')} · {t(`တစ်နေ့ ${currentUser.daily_minutes} မိနစ် အားလပ်`, `${currentUser.daily_minutes} min/day available`)}</p>
            <p>{match.timeFit ? t('သင့်နေ့စဉ်အချိန်ဇယားနှင့် ကိုက်ညီပါသည်', 'Fits your daily schedule') : t(`တစ်နေ့ နောက်ထပ် ${opp.daily_minutes_needed - currentUser.daily_minutes} မိနစ် လိုအပ်သည်`, `${opp.daily_minutes_needed - currentUser.daily_minutes} more min/day needed`)}</p>
          </section>
        </aside>
        <div className="flex min-w-0 flex-col justify-between gap-4 break-words md:gap-3">
          <div className="space-y-2">
            <p className="text-sm font-semibold text-[#625b6e]">{t('တင်သည့်ရက်', 'Posted')} {formatDate(opp.created_at)}</p>
            <h1 className="text-3xl font-black tracking-normal leading-relaxed md:text-4xl">{productLabel(opp.skill_required,opp.title,language)}</h1>
            <p className="text-2xl font-bold text-[#5b34b4]">{itemRate(opp)}</p>
          </div>
          <p className="whitespace-pre-line leading-7">{opp.description}</p>
          <dl className="grid grid-cols-2 gap-4 rounded-2xl border border-[#e7e2ee] bg-white p-5">
            {[
              [t('အရေအတွက်', 'Quantity'), opp.quantity + t(' ခု', ' pieces')],
              [t('လိုအပ်သော ကျွမ်းကျင်မှု','Required skill'), skill],
              [t('နေ့စဉ်အချိန်', 'Daily time'), opp.daily_minutes_needed + t(' မိနစ်/နေ့', ' min/day')],
              [t('နောက်ဆုံးရက်', 'Deadline'), formatDate(opp.deadline_date)],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-[#625b6e]">{label}</dt>
                <dd className="font-bold">{value}</dd>
              </div>
            ))}
          </dl>
          {example && <p className="flex gap-3 rounded-2xl bg-amber-50 p-4 text-sm leading-6 text-amber-950">
            <Lightbulb className="mt-1 shrink-0" size={18}/>
            <span><strong>{t('လက်မှုအကြံပြုချက်။ ', 'Craft tip. ')}</strong>{example.tip}</span>
          </p>}
          <section className="space-y-1 text-sm leading-6">
            <h2 className="text-base font-bold">{t('လုပ်ခပေးချေပုံ', 'How payout works')}</h2>
            <p>{t(
              `ရွေးချယ်ခံရပါက ${opp.quantity} ခုလုံး ပြီးစီးအောင် ပြုလုပ်ပြီး ကျွန်မ၏ အလုပ်များမှတစ်ဆင့် ဓာတ်ပုံနှင့် မှတ်ချက် တင်ပြပါ။ လုပ်ငန်းရှင်က အတည်ပြုပြီးပါက စုစုပေါင်း ${formatMmk(opp.pay_amount_mmk, language)} ကို တစ်ကြိမ်တည်း ပေးချေပါမည်။`,
              `If selected, finish all ${opp.quantity} pieces and send a photo and completion notes through My Work. The Vendor approves your Work Submission for a single ${formatMmk(opp.pay_amount_mmk, language)} payout.`
            )}</p>
          </section>
          <div className="rounded-[32px] border border-[#e7e2ee] bg-white p-5 space-y-3">
            {!match.eligible ? (
              <>
                <h2 className="text-sm font-black text-[#141218] flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-[#5b34b4]" />
                  {t('အလုပ်အသင့်ဖြစ်မှု လမ်းကြောင်း (Readiness Bridge)', 'Readiness Bridge')}
                </h2>
                <p className="text-xs leading-relaxed text-[#625b6e]">
                  {bridge.summaryMy}
                </p>
                <Button
                  size="sm"
                  variant="accent"
                  onClick={() =>
                    openAssistant({
                      page: 'opportunity-detail',
                      opportunityId: opp.id,
                      focusTopic: 'schedule',
                      presetPrompt: t(
                        `"${opp.title}" ကို လျှောက်နိုင်ဖို့ လိုအပ်တဲ့ သင်ခန်းစာတွေကို နေ့စဉ်အစီအစဉ်ထဲ ထည့်ပေးပါ။`,
                        `Add the required Learning Modules to my Daily Plan so I can qualify for "${opp.title}".`
                      ),
                    })
                  }
                >
                  {t('နေ့စဉ်အစီအစဉ်ထဲ ထည့်မည်', 'Add to Daily Plan')}
                </Button>
              </>
            ) : (
              <>
                <h2 className="text-sm font-black text-[#141218] flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                  {t('မလျှောက်မီ ဘေးကင်းရေးနှင့် အချိန်ဇယား စစ်ဆေးချက်', 'Pre-Application Safety & Schedule Check')}
                </h2>
                <p className="text-xs leading-relaxed text-[#625b6e]">
                  {t(
                    'LatTwel ပလက်ဖောင်းအတွင်း၌သာ လက်ရာတင်ပြပြီး ငွေပေးချေမှု ရယူပါ။ ကြိုတင်စပေါ်ငွေနှင့် OTP များ မပေးပါနှင့်။',
                    'Submit finished work and receive payouts only inside LatTwel. Never share OTPs or pay upfront deposits.'
                  )}
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    openAssistant({
                      page: 'opportunity-detail',
                      opportunityId: opp.id,
                      focusTopic: 'rights',
                      presetPrompt: t(
                        `"${opp.title}" အလုပ်အတွက် ကျွန်မအိမ်မှုအချိန်ဇယားနဲ့ ကိုက်ညီမှုရှိမရှိနဲ့ ဘေးကင်းရေးအခွင့်အရေးတွေကို စစ်ဆေးပေးပါ။`,
                        `Check if "${opp.title}" fits my Household Routine and review safety rights before I apply.`
                      ),
                    })
                  }
                >
                  {t('ဘေးကင်းမှု စစ်မည်', 'Check Safety')}
                </Button>
              </>
            )}
          </div>

          <div className="space-y-3 rounded-2xl bg-[#f2ecfc] p-4">
            <h2 className="font-bold">{t('လျှောက်ထားခြင်း · လုပ်သား (၁) ဦး', 'Application · One Worker')}</h2>
            {!applied && !match.skillReady && <p>{t(`${skill} တွင် အလုပ်အသင့်ဖြစ်မှု အဆင့်ရရှိမှ လျှောက်ထားနိုင်ပါမည်။`, `Work-Ready status in ${skill} is required to apply.`)}</p>}
            {!applied && !match.timeFit && (
              <Link className="inline-block font-bold text-[#5b34b4] underline" href="/onboarding">
                {t('နေ့စဉ်အားလပ်ချိန် ပြင်ဆင်ရန်', 'Update daily availability')}
              </Link>
            )}
            <ApplicationDialog key={id} opp={opp} worker={currentUser} applied={applied} eligible={match.eligible}/>
          </div>
        </div>
      </article>
    </div>
  )
}
