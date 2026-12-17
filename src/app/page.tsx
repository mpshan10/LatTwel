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
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { formatMmk } from '@/lib/utils'

export default function LandingPage() {
  const router = useRouter()
  const { switchDemoRole, busy, impact, opportunities } = useHer()

  const openOpportunitiesCount = opportunities.filter(
    (o) => o.status === 'open'
  ).length

  const enterAsWorker = async () => {
    const ok = await switchDemoRole('worker')
    if (ok) router.push('/onboarding')
  }

  const enterAsVendor = async () => {
    const ok = await switchDemoRole('vendor')
    if (ok) router.push('/vendor')
  }

  return (
    <div className="space-y-12 animate-fade-up">
      <section className="rounded-[32px] border border-[#e7e2ee] bg-white p-8 md:p-14 shadow-[0_1px_2px_rgba(20,18,24,0.03)]">
        <div className="max-w-3xl space-y-6">
          <Badge>
            <Sparkles className="h-3.5 w-3.5" />
            Demand-Driven Flexible Work · Crochet MVP
          </Badge>

          <h1 className="text-4xl md:text-6xl font-black tracking-tight leading-[1.03] text-[#141218]">
            From potential to paid opportunity, built around your day.
          </h1>

          <p className="text-base md:text-lg leading-relaxed text-[#625b6e] max-w-2xl">
            HER connects local Vendors who need handmade production with women
            and mothers developing marketable skills in short, caregiving-friendly
            sessions — with transparent MMK compensation upfront.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              variant="accent"
              size="lg"
              disabled={busy}
              onClick={enterAsWorker}
            >
              <UserRound className="h-4 w-4" />
              Continue as Worker
              <ArrowRight className="h-4 w-4" />
            </Button>

            <Button
              variant="outline"
              size="lg"
              disabled={busy}
              onClick={enterAsVendor}
            >
              <Store className="h-4 w-4" />
              Continue as Vendor
            </Button>

            <Link
              href="/impact"
              className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-semibold text-[#5b34b4] hover:underline"
            >
              <BarChart3 className="h-4 w-4" />
              View Live Impact Report
            </Link>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 border-t border-[#e7e2ee] pt-8 sm:grid-cols-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#625b6e]">
              Work-Ready Workers
            </p>
            <p className="mt-1 text-3xl font-black tracking-tight text-[#141218]">
              {impact.work_ready_workers}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#625b6e]">
              Open Opportunities
            </p>
            <p className="mt-1 text-3xl font-black tracking-tight text-[#141218]">
              {openOpportunitiesCount}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#625b6e]">
              Compensation Paid
            </p>
            <p className="mt-1 text-3xl font-black tracking-tight text-[#5b34b4]">
              {formatMmk(impact.total_compensation_mmk)}
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#5b34b4]">
              How HER Works
            </p>
            <h2 className="mt-1 text-2xl md:text-3xl font-black tracking-tight text-[#141218]">
              Three steps from practice to fair income
            </h2>
          </div>
          <p className="text-sm text-[#625b6e]">
            Switch roles anytime using the Worker / Vendor toggle in the header.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <Card className="hover:border-[#cbb8ea]">
            <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f2ecfc] text-[#5b34b4]">
              <BookOpen className="h-5 w-5" />
            </div>
            <CardTitle>01. Personalized Daily Plan</CardTitle>
            <CardDescription className="mt-2">
              Share your busy household hours and free daily minutes. HER
              Intelligence builds a realistic Crochet Learning Path and Practice
              Sample milestone.
            </CardDescription>
          </Card>

          <Card className="hover:border-[#cbb8ea]">
            <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f2ecfc] text-[#5b34b4]">
              <Briefcase className="h-5 w-5" />
            </div>
            <CardTitle>02. Skill &amp; Time Matching</CardTitle>
            <CardDescription className="mt-2">
              Once Work-Ready, unlock Vendor Opportunities that fit both your
              verified skill and daily availability — then apply and upload your
              Work Submission.
            </CardDescription>
          </Card>

          <Card className="hover:border-[#cbb8ea]">
            <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f2ecfc] text-[#5b34b4]">
              <BarChart3 className="h-5 w-5" />
            </div>
            <CardTitle>03. Transparent Impact</CardTitle>
            <CardDescription className="mt-2">
              Every Vendor approval records MMK compensation directly in the live
              HER Impact Report and strengthens the Worker-only HER Circle
              community.
            </CardDescription>
          </Card>
        </div>
      </section>
    </div>
  )
}
