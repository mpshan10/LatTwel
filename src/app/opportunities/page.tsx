'use client'

import Link from 'next/link'
import { CraftArt } from './CraftArt'
import {
  ArrowRight,
  Briefcase,
  Clock,
} from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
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

  if (!currentUser || currentUser.role !== 'worker') {
    return (
      <Card className="max-w-xl mx-auto text-center space-y-5 animate-fade-up">
        <Badge>HER Opportunities</Badge>
        <CardTitle>Switch to the Worker role to browse matching work</CardTitle>
        <CardDescription>
          Opportunities match against both your Work-Ready status and daily time
          availability.
        </CardDescription>
        <div className="pt-2">
          <Button
            variant="accent"
            disabled={busy}
            onClick={() => switchDemoRole('worker')}
          >
            Continue as Worker
          </Button>
        </div>
      </Card>
    )
  }

  const openOpportunities = rankOpenOpportunities(opportunities, currentUser.skills, currentUser.daily_minutes)
  const myAppsByOpp = new Map(
    applications
      .filter((a) => a.worker_id === currentUser.id)
      .map((a) => [a.opportunity_id, a])
  )

  return (
    <div className="space-y-8 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <Badge>
            <Briefcase className="h-3.5 w-3.5" />
            Worker marketplace
          </Badge>
          <h1 className="text-3xl md:text-5xl font-black tracking-tight text-[#141218]">
            Open Opportunities
          </h1>
          <p className="text-sm md:text-base text-[#625b6e]">
            {openOpportunities.some(item => item.recommended)
              ? 'Your skills come first. Among those matches, we show Opportunities that fit your daily schedule first.'
              : currentUser.skills.length
                ? 'No matches for your skills yet. Browse all open Opportunities below.'
                : 'Add skills to your Worker profile to see matching Opportunities first.'}
          </p>
        </div>

        <Link href="/assignments">
          <Button variant="outline">
            Track My Work
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      {openOpportunities.length === 0 ? (
        <Card className="text-center space-y-3 py-12">
          <CardTitle>No open Opportunities right now</CardTitle>
          <CardDescription>
            Switch to the Vendor role in the header to publish a new crochet
            Opportunity.
          </CardDescription>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:auto-rows-fr md:grid-cols-2 md:gap-8 lg:grid-cols-3">
          {openOpportunities.map(({opp, recommended}) => {
            const applied = myAppsByOpp.has(opp.id)
            return (
              <Link
                key={opp.id}
                href={{ pathname: `/opportunities/${encodeURIComponent(opp.id)}` }}
                className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#e7e2ee] bg-white transition hover:border-purple-300 hover:shadow-md focus-visible:outline-purple-700"
              >
                <div className="relative h-32">
                  <CraftArt title={opp.title} />
                  {(applied || recommended) && (
                    <span className="absolute top-2 left-2 rounded-full bg-white px-3 py-1 text-xs font-semibold text-emerald-800">
                      {applied ? 'Applied' : 'Recommended for you'}
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col gap-1 px-4 py-3">
                  <p className="truncate text-xs font-semibold text-[#625b6e]">{opp.vendor_name || 'Vendor'}</p>
                  <h2 className="line-clamp-2 text-lg leading-tight font-bold group-hover:text-[#5b34b4] md:min-h-[2.5em]">{opp.title}</h2>
                  <p className="truncate text-sm text-[#625b6e]">{opp.description}</p>
                  <OpportunityTerms opportunity={opp} preview={mode === 'local-preview'} />
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-1 pt-2">
                    <strong className="text-[#5b34b4]">{itemRate(opp)}</strong>
                    <span className="flex items-center gap-1 text-xs"><Clock size={14}/>{opp.daily_minutes_needed} min/day</span>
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
