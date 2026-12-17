'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  CheckCircle2,
  HeartHandshake,
  Upload,
  Wallet,
} from 'lucide-react'
import { PhotoPreview, WorkSubmission } from '@/components/work/WorkSubmission'
import { useHer } from '@/lib/data/her-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Input, Textarea } from '@/components/ui/input'
import { formatDate, formatMmk } from '@/lib/utils'
import type { ApplicationStatus } from '@/types/domain'

const PIPELINE: { key: ApplicationStatus; label: string }[] = [
  { key: 'applied', label: 'Applied' },
  { key: 'assigned', label: 'Assigned' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'paid', label: 'Paid' },
]

function stageIndex(status: ApplicationStatus): number {
  return PIPELINE.findIndex((step) => step.key === status)
}

export default function AssignmentsPage() {
  const {
    currentUser,
    applications,
    busy,
    switchDemoRole,
    submitApplicationWork,
  } = useHer()

  const [sent, setSent] = useState('')
  const [sending, setSending] = useState('')
  const [notesByApp, setNotesByApp] = useState<Record<string, string>>({})
  const [filesByApp, setFilesByApp] = useState<Record<string, File | null>>({})

  if (!currentUser || currentUser.role !== 'worker') {
    return (
      <Card className="max-w-xl mx-auto text-center space-y-5 animate-fade-up">
        <Badge>My Work &amp; Applications</Badge>
        <CardTitle>Switch to the Worker role to track your work</CardTitle>
        <CardDescription>
          Submit completed work photos and track MMK payouts across your
          Applications.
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

  const myApps = applications.filter((a) => a.worker_id === currentUser.id)
  const totalEarnedMmk = myApps
    .filter((a) => a.status === 'paid')
    .reduce((sum, a) => sum + (a.opportunity?.pay_amount_mmk ?? 0), 0)

  const handleWorkSubmit = async (e: FormEvent, appId: string) => {
    e.preventDefault()
    const notes = notesByApp[appId] ?? ''
    const file = filesByApp[appId] ?? null
    setSending(appId)
    setSent('')
    const ok = await submitApplicationWork(appId, notes, file)
    setSending('')
    if (ok) {
      setSent(appId)
      setNotesByApp((prev) => ({ ...prev, [appId]: '' }))
      setFilesByApp((prev) => ({ ...prev, [appId]: null }))
    }
  }

  return (
    <div className="space-y-8 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <Badge>
            <CheckCircle2 className="h-3.5 w-3.5" />
            Work Fulfillment &amp; Payouts
          </Badge>
          <h1 className="text-3xl md:text-5xl font-black tracking-tight text-[#141218]">
            My Applications &amp; Work
          </h1>
        </div>

        <Card className="px-6 py-4 flex items-center gap-4">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f2ecfc] text-[#5b34b4]">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#625b6e]">
              Total Earned
            </p>
            <p className="text-2xl font-black tracking-tight text-[#141218]">
              {formatMmk(totalEarnedMmk)}
            </p>
          </div>
        </Card>
      </div>

      {myApps.length === 0 ? (
        <Card className="text-center space-y-4 py-12">
          <CardTitle>No Applications yet</CardTitle>
          <CardDescription>
            Explore matched Opportunities to submit your first Application.
          </CardDescription>
          <div className="pt-2">
            <Link href="/opportunities">
              <Button variant="accent">
                Browse Opportunities
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-5">
          {myApps.map((app) => {
            const currentIdx = stageIndex(app.status)
            const opp = app.opportunity
            return (
              <Card key={app.id} className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#5b34b4]">
                      {opp?.vendor_name || 'Vendor'}
                    </span>
                    <h2 className="text-2xl font-black tracking-tight text-[#141218]">
                      {opp?.title || 'Opportunity'}
                    </h2>
                    {opp && (
                      <p className="text-xs text-[#625b6e]">
                        {opp.quantity} pieces · {opp.daily_minutes_needed}{' '}
                        min/day · Due {formatDate(opp.deadline_date)}
                      </p>
                    )}
                  </div>

                  <div className="text-left md:text-right space-y-1">
                    <Badge
                      variant={
                        app.status === 'paid'
                          ? 'success'
                          : app.status === 'not_selected'
                            ? 'neutral'
                            : 'default'
                      }
                      className="capitalize"
                    >
                      {app.status.replace('_', ' ')}
                    </Badge>
                    {opp && (
                      <p className="text-xl font-black text-[#141218]">
                        {formatMmk(opp.pay_amount_mmk)}
                      </p>
                    )}
                  </div>
                </div>

                {app.status === 'not_selected' ? (
                  <p className="rounded-2xl bg-[#f3f1f6] p-4 text-sm text-[#625b6e]">
                    Another Work-Ready Worker was assigned to this Opportunity.
                    Browse open Opportunities to apply for another batch.
                  </p>
                ) : (
                  <div className="grid grid-cols-4 gap-2">
                    {PIPELINE.map((step, idx) => {
                      const reached = idx <= currentIdx
                      return (
                        <div
                          key={step.key}
                          className={`rounded-2xl px-3 py-2.5 text-center text-xs font-semibold transition-colors ${
                            reached
                              ? 'bg-[#141218] text-white'
                              : 'bg-[#f3f1f6] text-[#8c8498]'
                          }`}
                        >
                          {step.label}
                        </div>
                      )
                    })}
                  </div>
                )}

                {app.status === 'applied' && (
                  <p className="text-sm text-[#625b6e]">
                    Application sent. Switch to the <strong>Vendor</strong> role
                    in the header to review your Practice Sample and assign this
                    Opportunity.
                  </p>
                )}

                {app.status === 'assigned' && (
                  <form
                    onSubmit={(e) => handleWorkSubmit(e, app.id)}
                    className="rounded-2xl border border-[#e7e2ee] bg-[#faf9fb] p-5 space-y-4"
                  >
                    <div className="space-y-1">
                      <h3 className="text-base font-black text-[#141218] flex items-center gap-2">
                        <Upload className="h-4 w-4 text-[#5b34b4]" />
                        Upload Work Submission
                      </h3>
                      <p className="text-xs text-[#625b6e]">
                        Share a clear photo of your finished crochet pieces and
                        short completion notes for Vendor approval.
                      </p>
                    </div>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#141218]">
                        Finished pieces photo · JPEG, PNG or WebP up to 5 MB
                      </span>
                      <Input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        required
                        disabled={busy}
                        onChange={(e) =>
                          setFilesByApp((prev) => ({
                            ...prev,
                            [app.id]: e.target.files?.[0] ?? null,
                          }))
                        }
                      />
                    </label>
                    {filesByApp[app.id] && (
                      <PhotoPreview file={filesByApp[app.id]!} />
                    )}

                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#141218]">
                        Completion notes
                      </span>
                      <Textarea
                        required
                        maxLength={500}
                        disabled={busy}
                        placeholder="e.g. All 20 cotton coasters completed, steamed flat, and counted."
                        value={notesByApp[app.id] ?? ''}
                        onChange={(e) =>
                          setNotesByApp((prev) => ({
                            ...prev,
                            [app.id]: e.target.value,
                          }))
                        }
                      />
                    </label>

                    <Button type="submit" variant="accent" disabled={busy}>
                      {sending === app.id
                        ? 'Uploading finished work…'
                        : 'Submit Finished Work'}
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </form>
                )}

                {sent === app.id && (
                  <p
                    role="status"
                    className="text-sm font-semibold text-accent"
                  >
                    Finished work submitted for review.
                  </p>
                )}
                {(app.status === 'submitted' || app.status === 'paid') && (
                  <WorkSubmission app={app} />
                )}

                {app.status === 'paid' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                    <p className="text-sm font-semibold text-emerald-900">
                      Approved &amp; Paid —{' '}
                      {formatMmk(opp?.pay_amount_mmk ?? 0)} recorded in the live
                      HER Impact Report.
                    </p>
                    <div className="flex items-center gap-2">
                      <Link href="/circle">
                        <Button variant="outline" size="sm">
                          <HeartHandshake className="h-3.5 w-3.5" />
                          Share Win in Circle
                        </Button>
                      </Link>
                      <Link href="/impact">
                        <Button variant="accent" size="sm">
                          View Impact
                        </Button>
                      </Link>
                    </div>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
