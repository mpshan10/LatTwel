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
import { OpportunityTerms } from '@/components/work/OpportunityTerms'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { formatDate, formatMmk } from '@/lib/utils'

export default function OpportunitiesPage() {
  const router = useRouter()
  const {
    mode,
    currentUser,
    opportunities,
    applications,
    busy,
    switchDemoRole,
    applyToOpportunity,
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

  const openOpportunities = opportunities.filter((o) => o.status === 'open')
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
            HER Opportunities · Demand Marketplace
          </Badge>
          <h1 className="text-3xl md:text-5xl font-black tracking-tight text-[#141218]">
            Matched Opportunities
          </h1>
          <p className="text-sm md:text-base text-[#625b6e]">
            Matching checks both <strong>Work-Ready</strong> skill proof and your{' '}
            <strong>{currentUser.daily_minutes} min/day</strong> availability.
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
            production request.
          </CardDescription>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5">
          {openOpportunities.map((opp) => {
            const match = evaluateOpportunityMatch(currentUser, opp)
            const existingApp = myAppsByOpp.get(opp.id)

            return (
              <Card key={opp.id} className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-2 max-w-2xl min-w-0 [overflow-wrap:anywhere]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#5b34b4]">
                        {opp.vendor_name}
                      </span>
                      <Badge variant="neutral" className="capitalize">
                        {opp.skill_required}
                      </Badge>
                      {existingApp ? (
                        <Badge variant="default" className="capitalize">
                          Application: {existingApp.status.replace('_', ' ')}
                        </Badge>
                      ) : match.eligible ? (
                        <Badge variant="success">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Matched — Ready to Apply
                        </Badge>
                      ) : (
                        <Badge variant="warning">
                          <Lock className="h-3.5 w-3.5" />
                          Locked
                        </Badge>
                      )}
                    </div>

                    <h2 className="text-2xl font-black tracking-tight text-[#141218]">
                      {opp.title}
                    </h2>
                    {opp.description && (
                      <p className="text-sm text-[#625b6e]">{opp.description}</p>
                    )}
                  </div>

                  <div className="text-left md:text-right">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#625b6e]">
                      Total Pay
                    </p>
                    <p className="text-2xl md:text-3xl font-black tracking-tight text-[#5b34b4]">
                      {formatMmk(opp.pay_amount_mmk)}
                    </p>
                  </div>
                </div>

                <OpportunityTerms opportunity={opp} preview={mode === 'local-preview'} />

                <div className="flex flex-wrap items-center gap-5 border-y border-[#e7e2ee] py-3.5 text-xs font-medium text-[#625b6e]">
                  <span className="inline-flex items-center gap-1.5">
                    <Package className="h-4 w-4 text-[#5b34b4]" />
                    {opp.quantity} pieces
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-[#5b34b4]" />
                    {opp.daily_minutes_needed} min/day needed
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-[#5b34b4]" />
                    Due {formatDate(opp.deadline_date)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <p className="text-sm text-[#625b6e]">{match.reason}</p>

                  {existingApp ? (
                    <Link href="/assignments">
                      <Button variant="secondary">
                        View in My Work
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
                      Apply Now
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  ) : !match.skillReady ? (
                    <Link href="/learn">
                      <Button variant="outline">Complete Learning Path</Button>
                    </Link>
                  ) : (
                    <Link href="/onboarding">
                      <Button variant="outline">Update Daily Availability</Button>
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
