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
import { Badge } from '@/components/ui/badge'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { formatMmk } from '@/lib/utils'

export default function ImpactPage() {
  const { impact, mode } = useHer()

  return (
    <div className="space-y-10 animate-fade-up">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge>
            <BarChart3 className="h-3.5 w-3.5" />
            HER Impact Report
          </Badge>
          <Badge variant={mode === 'supabase-live' ? 'success' : 'neutral'}>
            {mode === 'supabase-live'
              ? 'Demo Dataset · Live DB'
              : 'Demo Dataset · Local Preview'}
          </Badge>
        </div>
        <h1 className="text-3xl md:text-5xl font-black tracking-tight text-[#141218]">
          Transparent Social Impact
        </h1>
        <p className="text-sm md:text-base text-[#625b6e] max-w-2xl">
          Every figure below is computed directly from live records — no
          hardcoded baseline offsets. Approving a Work Submission in the Vendor
          Portal updates these metrics immediately.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-6 space-y-2">
          <div className="flex items-center justify-between text-[#625b6e]">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Work-Ready Workers
            </span>
            <Users className="h-4 w-4 text-[#5b34b4]" />
          </div>
          <p className="text-3xl font-black tracking-tight text-[#141218]">
            {impact.work_ready_workers}
          </p>
        </Card>

        <Card className="p-6 space-y-2">
          <div className="flex items-center justify-between text-[#625b6e]">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Completed Opportunities
            </span>
            <CheckCircle2 className="h-4 w-4 text-[#5b34b4]" />
          </div>
          <p className="text-3xl font-black tracking-tight text-[#141218]">
            {impact.completed_opportunities}
          </p>
        </Card>

        <Card className="p-6 space-y-2">
          <div className="flex items-center justify-between text-[#625b6e]">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Compensation Paid
            </span>
            <Wallet className="h-4 w-4 text-[#5b34b4]" />
          </div>
          <p className="text-2xl xl:text-3xl font-black tracking-tight text-[#5b34b4]">
            {formatMmk(impact.total_compensation_mmk)}
          </p>
        </Card>

        <Card className="p-6 space-y-2">
          <div className="flex items-center justify-between text-[#625b6e]">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Active Vendors
            </span>
            <Store className="h-4 w-4 text-[#5b34b4]" />
          </div>
          <p className="text-3xl font-black tracking-tight text-[#141218]">
            {impact.active_vendors}
          </p>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <div>
            <CardTitle>Compensation Distributed (MMK)</CardTitle>
            <CardDescription className="mt-1">
              Paid Applications grouped by completion month.
            </CardDescription>
          </div>
          <div className="h-64 w-full">
            {impact.monthly_series.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={impact.monthly_series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ece7f2" />
                  <XAxis dataKey="month" fontSize={12} stroke="#625b6e" />
                  <YAxis fontSize={12} stroke="#625b6e" />
                  <Tooltip
                    formatter={(value) => [formatMmk(Number(value)), 'Paid']}
                  />
                  <Bar
                    dataKey="compensation_mmk"
                    fill="#5b34b4"
                    radius={[10, 10, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-[#625b6e]">
                Approved payouts will appear here.
              </div>
            )}
          </div>
        </Card>

        <Card className="space-y-4">
          <div>
            <CardTitle>Work-Ready Skills</CardTitle>
            <CardDescription className="mt-1">
              Verified Workers ready to match by skill category.
            </CardDescription>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={impact.skill_breakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ece7f2" />
                <XAxis dataKey="skill" fontSize={12} stroke="#625b6e" />
                <YAxis allowDecimals={false} fontSize={12} stroke="#625b6e" />
                <Tooltip />
                <Bar
                  dataKey="ready_count"
                  name="Work-Ready Workers"
                  fill="#141218"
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
          <CardTitle>Vendor Social-Impact Report</CardTitle>
          <CardDescription className="mt-1">
            Transparent summary of completed Opportunities and Workers supported
            by each participating Vendor.
          </CardDescription>
        </div>

        {impact.vendor_breakdown.length === 0 ? (
          <p className="text-sm text-[#625b6e]">
            No completed Vendor payouts recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#e7e2ee] text-xs font-bold uppercase tracking-wider text-[#625b6e]">
                  <th className="py-3 pr-4">Vendor</th>
                  <th className="py-3 px-4">Workers Supported</th>
                  <th className="py-3 px-4">Completed Opportunities</th>
                  <th className="py-3 pl-4 text-right">Total Paid (MMK)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e7e2ee]">
                {impact.vendor_breakdown.map((row) => (
                  <tr key={row.vendor_id}>
                    <td className="py-4 pr-4 font-bold text-[#141218]">
                      {row.vendor_name}
                    </td>
                    <td className="py-4 px-4 text-[#625b6e]">
                      {row.workers_supported}
                    </td>
                    <td className="py-4 px-4 text-[#625b6e]">
                      {row.completed_opportunities}
                    </td>
                    <td className="py-4 pl-4 text-right font-black text-[#5b34b4]">
                      {formatMmk(row.total_paid_mmk)}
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
