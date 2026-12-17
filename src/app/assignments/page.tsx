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
import { useHer } from '@/lib/data/her-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Input, Textarea } from '@/components/ui/input'
import { formatDate, formatMmk } from '@/lib/utils'
import type { ApplicationStatus } from '@/types/domain'
import { itemRate } from '../opportunities/summary'

const sections = ['In progress', 'Awaiting review', 'Applications', 'History'] as const
type Section = typeof sections[number]
const sectionFor: Record<ApplicationStatus, Section> = {
  assigned: 'In progress', submitted: 'Awaiting review', applied: 'Applications',
  paid: 'History', not_selected: 'History',
}
const emptyMessage: Record<Section, string> = {
  'In progress': 'When a Vendor selects you, your unfinished work will appear here.',
  'Awaiting review': 'No Work Submissions are waiting for Vendor approval.',
  Applications: 'No Applications are awaiting a Vendor decision.',
  History: 'Paid and unselected Applications will appear here.',
}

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
    error,
    loading,
    mode,
    busy,
    switchDemoRole,
    submitApplicationWork,
  } = useHer()

  const [notesByApp, setNotesByApp] = useState<Record<string, string>>({})
  const [filesByApp, setFilesByApp] = useState<Record<string, File | null>>({})
  const [section, setSection] = useState<Section | null>(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('view') === 'applications'
      ? 'Applications' : null
  )
  if (loading) return <p role="status">Loading My Work…</p>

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
  const active = section ?? sections.find(s => myApps.some(a => sectionFor[a.status] === s)) ?? 'In progress'
  const visible = myApps.filter(a => sectionFor[a.status] === active)
    .sort((a, b) => active === 'In progress'
      ? (a.opportunity?.deadline_date ?? '').localeCompare(b.opportunity?.deadline_date ?? '')
      : b.updated_at.localeCompare(a.updated_at))
  const totalEarnedMmk = myApps
    .filter((a) => a.status === 'paid')
    .reduce((sum, a) => sum + (a.opportunity?.pay_amount_mmk ?? 0), 0)

  const handleWorkSubmit = async (e: FormEvent, appId: string) => {
    e.preventDefault()
    const notes = notesByApp[appId] ?? ''
    const file = filesByApp[appId] ?? null
    const ok = await submitApplicationWork(appId, notes, file)
    if (ok) {
      setSection('Awaiting review')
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
            My Work
          </h1>
        </div>

        <Card className="px-6 py-4 flex items-center gap-4 md:py-3 md:translate-y-3">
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

      <div role="group" aria-label="Filter My Work" className="flex flex-wrap gap-2">
        {sections.map(s => (
          <Button key={s} variant={active === s ? 'accent' : 'outline'}
            aria-pressed={active === s} disabled={busy} onClick={() => setSection(s)}>
            {s} <span className="rounded-full bg-black/10 px-2">{myApps.filter(a => sectionFor[a.status] === s).length}</span>
          </Button>
        ))}
      </div>
      {visible.length === 0 ? (
        <Card className="text-center space-y-4 py-12">
          <CardTitle>{active}</CardTitle>
          <CardDescription>
            {emptyMessage[active]}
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
          {visible.map((app) => {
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
                        {opp.quantity} pieces · {opp.daily_minutes_needed} min/day
                        · Due {formatDate(opp.deadline_date)}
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
                        {itemRate(opp)}
                        <span className="block text-sm font-medium text-[#625b6e]">{formatMmk(opp.pay_amount_mmk)} payout</span>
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
                    Application sent. Waiting for the Vendor to select a Worker.
                  </p>
                )}

                {app.status === 'submitted' && (
                  <p role="status" className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-950">
                    Work Submission sent. Waiting for Vendor approval before payout.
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
                        Submit finished work
                      </h3>
                      <p className="text-xs text-[#625b6e]">
                        {opp?.description}
                      </p>
                    </div>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#141218]">
                        Finished pieces photo (required)
                      </span>
                      <Input
                        type="file"
                        required
                        accept="image/*"
                        onChange={(e) =>
                          setFilesByApp((prev) => ({
                            ...prev,
                            [app.id]: e.target.files?.[0] ?? null,
                          }))
                        }
                      />
                      {filesByApp[app.id] && (
                        <span className="block text-sm text-[#625b6e]">Selected: {filesByApp[app.id]?.name}</span>
                      )}
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#141218]">
                        Completion notes (required)
                      </span>
                      <Textarea
                        required
                        maxLength={500}
                        placeholder="How many pieces did you finish? What did you check?"
                        value={notesByApp[app.id] ?? ''}
                        onChange={(e) =>
                          setNotesByApp((prev) => ({
                            ...prev,
                            [app.id]: e.target.value,
                          }))
                        }
                      />
                    </label>

                    {mode === 'local-preview' && <p className="text-xs text-[#625b6e]">Local Preview · Use a sample photo. It stays in this browser session.</p>}
                    {error && <p role="alert" className="text-red-700">{error}</p>}
                    <Button type="submit" variant="accent" disabled={busy || !filesByApp[app.id] || !notesByApp[app.id]?.trim()}>
                      {busy ? 'Sending…' : 'Submit for review'}
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </form>
                )}

                {(app.submission_notes || app.submission_image_url) && (
                  <div className="rounded-2xl border border-[#e7e2ee] bg-[#faf9fb] p-4 space-y-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#5b34b4]">
                      Work Submission
                    </p>
                    {app.submission_image_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={app.submission_image_url}
                        alt="Submitted crochet work"
                        className="h-48 w-full max-w-sm rounded-2xl object-cover border border-[#e7e2ee]"
                      />
                    )}
                    {app.submission_notes && (
                      <p className="text-sm text-[#141218]">
                        {app.submission_notes}
                      </p>
                    )}
                  </div>
                )}

                {app.status === 'paid' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                    <p className="text-sm font-semibold text-emerald-900">
                      Approved &amp; Paid — {formatMmk(opp?.pay_amount_mmk ?? 0)}{' '}
                      recorded in the live HER Impact Report.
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
