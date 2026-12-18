'use client'

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { BarChart3, CheckCircle2, Store, Users, Wallet } from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { useLanguage } from '@/lib/i18n/language-context'
import { Badge } from '@/components/ui/badge'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { formatMmk } from '@/lib/utils'

export default function ImpactPage() {
  const { language, t } = useLanguage()
  const { impact, mode } = useHer()

  return (
    <div className="space-y-10 animate-fade-up">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>
            <BarChart3 className="h-3.5 w-3.5" />
            {t('LatTwel အကျိုးသက်ရောက်မှု အစီရင်ခံစာ', 'LatTwel Impact Report')}
          </Badge>
          <Badge variant={mode === 'supabase-live' ? 'success' : 'neutral'}>
            {mode === 'supabase-live'
              ? t('တိုက်ရိုက်ဒေတာ · တိုက်ရိုက်ဒေတာဘေ့စ်', 'Live data · Live Database')
              : t('နမူနာဒေတာ · အစမ်းကြည့်ရှုမှု', 'Sample data · Local Preview')}
          </Badge>
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-espresso-ink md:text-[2.375rem] md:leading-tight">
          {t('ပွင့်လင်းမြင်သာသော လူမှုအကျိုးသက်ရောက်မှု', 'Transparent Social Impact')}
        </h1>
        <p className="max-w-prose text-[15px] leading-relaxed text-warm-umber md:text-[17px] md:leading-[1.65]">
          {t(
            'အောက်ပါ ကိန်းဂဏန်းများအားလုံးကို တိုက်ရိုက်မှတ်တမ်းများမှ တွက်ချက်ထားခြင်းဖြစ်ပါသည်။ လုပ်ငန်းရှင်စာမျက်နှာတွင် အလုပ်လက်ရာတစ်ခု အတည်ပြုလိုက်သည်နှင့် ဤကိန်းဂဏန်းများ ချက်ချင်းပြောင်းလဲပါသည်။',
            'All metrics below are computed from live platform records. Whenever a Vendor approves a Work Submission, these outcomes update immediately.'
          )}
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-6 space-y-3">
          <div className="flex items-center justify-between gap-2 text-warm-umber">
            <span className="text-[13px] font-medium leading-5">
              {t('အလုပ်အသင့်ဖြစ် လုပ်သားများ', 'Work-Ready Workers')}
            </span>
            <Users className="h-4 w-4 shrink-0 text-golden-ochre" />
          </div>
          <p className="font-display text-[1.75rem] font-semibold leading-9 tabular-nums text-espresso-ink">
            {impact.work_ready_workers}
          </p>
        </Card>

        <Card className="p-6 space-y-3">
          <div className="flex items-center justify-between gap-2 text-warm-umber">
            <span className="text-[13px] font-medium leading-5">
              {t('ပြီးမြောက်ပြီး အလုပ်အခွင့်အလမ်းများ', 'Completed Opportunities')}
            </span>
            <CheckCircle2 className="h-4 w-4 shrink-0 text-golden-ochre" />
          </div>
          <p className="font-display text-[1.75rem] font-semibold leading-9 tabular-nums text-espresso-ink">
            {impact.completed_opportunities}
          </p>
        </Card>

        <Card className="p-6 space-y-3">
          <div className="flex items-center justify-between gap-2 text-warm-umber">
            <span className="text-[13px] font-medium leading-5">
              {t('ပေးချေပြီး စုစုပေါင်းလုပ်ခ', 'Total Compensation Paid')}
            </span>
            <Wallet className="h-4 w-4 shrink-0 text-golden-ochre" />
          </div>
          <p className="font-display text-[1.75rem] font-semibold leading-9 tabular-nums text-golden-ochre">
            {formatMmk(impact.total_compensation_mmk, language)}
          </p>
        </Card>

        <Card className="p-6 space-y-3">
          <div className="flex items-center justify-between gap-2 text-warm-umber">
            <span className="text-[13px] font-medium leading-5">
              {t('ပါဝင်နေသော လုပ်ငန်းရှင်များ', 'Active Vendors')}
            </span>
            <Store className="h-4 w-4 shrink-0 text-golden-ochre" />
          </div>
          <p className="font-display text-[1.75rem] font-semibold leading-9 tabular-nums text-espresso-ink">
            {impact.active_vendors}
          </p>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="space-y-5">
          <div>
            <CardTitle>{t('လုပ်ခပေးချေမှု မှတ်တမ်း (MMK)', 'Payout History (MMK)')}</CardTitle>
            <CardDescription className="mt-2.5">
              {t('ပြီးမြောက်သည့် လအလိုက် ငွေပေးချေပြီးသော လျှောက်လွှာများ။', 'Paid Applications by completion month.')}
            </CardDescription>
          </div>
          <div className="h-64 w-full">
            {impact.monthly_series.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={impact.monthly_series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ECE0CE" />
                  <XAxis dataKey="month" fontSize={12} stroke="#6B5445" />
                  <YAxis fontSize={12} stroke="#6B5445" />
                  <Tooltip
                    formatter={(value) => [formatMmk(Number(value), language), t('ပေးချေပြီးငွေ', 'Paid')]}
                  />
                  <Bar
                    dataKey="compensation_mmk"
                    fill="#8C5E2A"
                    radius={[10, 10, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-warm-umber">
                {t('အတည်ပြုပြီး ငွေပေးချေမှုများ ဤနေရာတွင် ပေါ်လာပါမည်။', 'Approved payouts will appear here.')}
              </div>
            )}
          </div>
        </Card>

        <Card className="space-y-5">
          <div>
            <CardTitle>{t('အလုပ်အသင့်ဖြစ် ကျွမ်းကျင်မှုများ', 'Work-Ready Skills')}</CardTitle>
            <CardDescription className="mt-2.5">
              {t('ကျွမ်းကျင်မှု အမျိုးအစားအလိုက် အလုပ်လက်ခံရန် အသင့်ဖြစ်နေသော လုပ်သားအရေအတွက်။', 'Number of Work-Ready Workers by skill category.')}
            </CardDescription>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={impact.skill_breakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECE0CE" />
                <XAxis dataKey="skill" fontSize={12} stroke="#6B5445" />
                <YAxis allowDecimals={false} fontSize={12} stroke="#6B5445" />
                <Tooltip />
                <Bar
                  dataKey="ready_count"
                  name={t('အလုပ်အသင့်ဖြစ် လုပ်သား', 'Work-Ready Workers')}
                  fill="#322318"
                  radius={[10, 10, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Vendor Social-Impact Report */}
      <Card className="space-y-5">
        <div>
          <CardTitle>{t('လုပ်ငန်းရှင်အလိုက် လူမှုအကျိုးသက်ရောက်မှု အစီရင်ခံစာ', 'Vendor Social-Impact Breakdown')}</CardTitle>
          <CardDescription className="mt-2.5">
            {t('ပါဝင်သော လုပ်ငန်းရှင်တစ်ဦးချင်းစီမှ ပံ့ပိုးပေးခဲ့သော လုပ်သားအရေအတွက်နှင့် ပြီးမြောက်ပြီး အလုပ်အခွင့်အလမ်းများ အကျဉ်းချုပ်။', 'Summary of Workers supported and completed Opportunities per participating Vendor.')}
          </CardDescription>
        </div>

        {impact.vendor_breakdown.length === 0 ? (
          <p className="text-sm leading-relaxed text-warm-umber">
            {t('ပြီးမြောက်ပြီး လုပ်ငန်းရှင် ငွေပေးချေမှု မှတ်တမ်း မရှိသေးပါ။', 'No completed Vendor payout records yet.')}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-nude-hairline text-xs font-semibold uppercase tracking-[0.15px] text-warm-umber">
                  <th className="py-3.5 pr-4">{t('လုပ်ငန်းရှင်', 'Vendor')}</th>
                  <th className="py-3.5 px-4">{t('ပံ့ပိုးခဲ့သော လုပ်သား', 'Workers Supported')}</th>
                  <th className="py-3.5 px-4">{t('ပြီးမြောက်ပြီး အလုပ်', 'Completed Opportunities')}</th>
                  <th className="py-3.5 pl-4 text-right">{t('စုစုပေါင်း ပေးချေငွေ (MMK)', 'Total Paid (MMK)')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-nude-hairline">
                {impact.vendor_breakdown.map((row) => (
                  <tr key={row.vendor_id}>
                    <td className="py-4 pr-4 font-bold text-espresso-ink">
                      {row.vendor_name}
                    </td>
                    <td className="py-4 px-4 font-mono tabular-nums text-warm-umber">
                      {row.workers_supported}
                    </td>
                    <td className="py-4 px-4 font-mono tabular-nums text-warm-umber">
                      {row.completed_opportunities}
                    </td>
                    <td className="py-4 pl-4 text-right font-mono font-medium tabular-nums text-golden-ochre">
                      {formatMmk(row.total_paid_mmk, language)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
