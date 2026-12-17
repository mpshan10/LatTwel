'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Plus,
  ShieldCheck,
  Store,
} from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Input, Textarea } from '@/components/ui/input'
import { formatDate, formatMmk } from '@/lib/utils'

export default function VendorPortalPage() {
  const {
    currentUser,
    mode,
    profiles,
    opportunities,
    applications,
    busy,
    switchDemoRole,
    createOpportunity,
    assignApplication,
    approveApplicationPayout,
  } = useHer()

  const defaultDeadline = new Date(Date.now() + 7 * 86400000)
    .toISOString()
    .slice(0, 10)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [quantity, setQuantity] = useState(20)
  const [payAmountMmk, setPayAmountMmk] = useState(36000)
  const [dailyMinutesNeeded, setDailyMinutesNeeded] = useState(30)
  const [deadlineDate, setDeadlineDate] = useState(defaultDeadline)

  if (!currentUser || currentUser.role !== 'vendor') {
    return (
      <Card className="max-w-xl mx-auto text-center space-y-5 animate-fade-up">
        <Badge>Vendor Portal</Badge>
        <CardTitle>Switch to the Vendor role to manage production</CardTitle>
        <CardDescription>
          Publish crochet Opportunities in MMK, review Work-Ready applicants,
          and approve Work Submissions.
        </CardDescription>
        <div className="pt-2">
          <Button
            variant="accent"
            disabled={busy}
            onClick={() => switchDemoRole('vendor')}
          >
            Continue as Vendor
          </Button>
        </div>
      </Card>
    )
  }

  const myOpportunities = opportunities.filter(
    (o) => o.vendor_id === currentUser.id
  )

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return

    const ok = await createOpportunity({
      title,
      description,
      skillRequired: 'crochet',
      quantity,
      payAmountMmk,
      dailyMinutesNeeded,
      deadlineDate,
    })

    if (ok) {
      setTitle('')
      setDescription('')
    }
  }

  return (
    <div className="space-y-10 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <Badge>
            <Store className="h-3.5 w-3.5" />
            Vendor Portal · {currentUser.business_name || currentUser.name}
          </Badge>
          {mode === 'local-preview' && (
            <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              Preview as Vendor
              <select className="rounded-xl border border-[#e7e2ee] bg-white px-3 py-2"
                value={currentUser.id} disabled={busy}
                onChange={event => switchDemoRole('vendor', event.target.value)}>
                {profiles.filter(p => p.role === 'vendor').map(p => (
                  <option key={p.id} value={p.id}>{p.business_name || p.name}</option>
                ))}
              </select>
            </label>
          )}
          <h1 className="text-3xl md:text-5xl font-black tracking-tight text-[#141218]">
            Publish Demand &amp; Approve Work
          </h1>
          <p className="text-sm md:text-base text-[#625b6e]">
            Each Opportunity is single-assignee: assigning one Work-Ready Worker
            automatically closes competing Applications.
          </p>
        </div>

        <Link href="/impact">
          <Button variant="outline">
            <BarChart3 className="h-4 w-4" />
            Vendor Impact Report
          </Button>
        </Link>
      </div>

      {/* Create Opportunity Form */}
      <Card className="space-y-6">
        <div className="space-y-1">
          <CardTitle>Publish a new Crochet Opportunity</CardTitle>
          <CardDescription>
            Visible immediately to Work-Ready Workers whose daily availability
            fits your requirement.
          </CardDescription>
        </div>

        <form onSubmit={handleCreate} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#141218]">
                Opportunity title
              </span>
              <Input
                required
                maxLength={80}
                placeholder="e.g. 25 Cotton Crochet Coasters"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#141218]">
                Target deadline
              </span>
              <Input
                type="date"
                required
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#141218]">
              Quality notes &amp; specifications
            </span>
            <Textarea
              maxLength={400}
              placeholder="Color, yarn thickness, finishing instructions..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#141218]">
                Quantity (pieces)
              </span>
              <Input
                type="number"
                min={1}
                max={999}
                required
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#141218]">
                Total compensation (MMK)
              </span>
              <Input
                type="number"
                min={1000}
                step={500}
                required
                value={payAmountMmk}
                onChange={(e) => setPayAmountMmk(Number(e.target.value))}
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#141218]">
                Daily time needed (min)
              </span>
              <Input
                type="number"
                min={15}
                max={120}
                required
                value={dailyMinutesNeeded}
                onChange={(e) => setDailyMinutesNeeded(Number(e.target.value))}
              />
            </label>
          </div>

          <Button type="submit" variant="accent" disabled={busy}>
            <Plus className="h-4 w-4" />
            Publish Opportunity
          </Button>
        </form>
      </Card>

      {/* Opportunities & Applicants Management */}
      <section className="space-y-5">
        <h2 className="text-2xl font-black tracking-tight text-[#141218]">
          Your Opportunities &amp; Applications ({myOpportunities.length})
        </h2>

        <div className="space-y-5">
          {myOpportunities.map((opp) => {
            const oppApps = applications.filter(
              (a) => a.opportunity_id === opp.id
            )
            return (
              <Card key={opp.id} className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          opp.status === 'completed'
                            ? 'success'
                            : opp.status === 'assigned'
                              ? 'default'
                              : 'neutral'
                        }
                        className="capitalize"
                      >
                        {opp.status}
                      </Badge>
                      <span className="text-xs text-[#625b6e]">
                        {opp.quantity} pieces · {opp.daily_minutes_needed}{' '}
                        min/day · Due {formatDate(opp.deadline_date)}
                      </span>
                    </div>
                    <h3 className="text-xl font-black tracking-tight text-[#141218]">
                      {opp.title}
                    </h3>
                  </div>

                  <p className="text-2xl font-black text-[#5b34b4]">
                    {formatMmk(opp.pay_amount_mmk)}
                  </p>
                </div>

                {oppApps.length === 0 ? (
                  <p className="rounded-2xl bg-[#faf9fb] p-4 text-sm text-[#625b6e]">
                    Waiting for Work-Ready Workers to apply.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {oppApps.map((app) => (
                      <div
                        key={app.id}
                        className="rounded-2xl border border-[#e7e2ee] bg-[#faf9fb] p-5 space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-[#141218]">
                                {app.worker?.name || 'Worker'}
                              </span>
                              {app.worker?.is_work_ready && (
                                <Badge variant="success">
                                  <ShieldCheck className="h-3 w-3" />
                                  Work-Ready
                                </Badge>
                              )}
                              <Badge variant="neutral" className="capitalize">
                                {app.status.replace('_', ' ')}
                              </Badge>
                            </div>
                            <p className="text-xs text-[#625b6e]">
                              Availability: {app.worker?.daily_minutes ?? 30}{' '}
                              min/day
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            {app.status === 'applied' && opp.status === 'open' && (
                              <Button
                                variant="accent"
                                size="sm"
                                disabled={busy}
                                onClick={() => assignApplication(app.id)}
                              >
                                Assign Worker
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Button>
                            )}

                            {app.status === 'submitted' && (
                              <Button
                                variant="accent"
                                size="sm"
                                disabled={busy}
                                onClick={() => approveApplicationPayout(app.id)}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Approve &amp; Mark Paid
                              </Button>
                            )}
                          </div>
                        </div>

                        {(app.worker_message || app.deadline_confirmed) && (
                          <div className="rounded-xl bg-[#f2ecfc] p-4 text-sm space-y-2">
                            {app.worker_message && <>
                              <h4 className="font-bold text-[#5b34b4]">Message from {app.worker?.name || 'Worker'}</h4>
                              <p className="whitespace-pre-wrap break-words">{app.worker_message}</p>
                            </>}
                            {app.deadline_confirmed && (
                              <p className="flex items-center gap-2 text-emerald-800 font-semibold">
                                <CheckCircle2 size={16}/> Deadline confirmed · {formatDate(opp.deadline_date)}
                              </p>
                            )}
                          </div>
                        )}
                        {app.worker?.practice_sample_url &&
                          app.status === 'applied' && (
                            <div className="space-y-1.5">
                              <p className="text-xs font-semibold text-[#625b6e]">
                                Practice Sample portfolio proof
                              </p>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={app.worker.practice_sample_url}
                                alt="Worker practice sample"
                                className="h-32 w-48 rounded-xl object-cover border border-[#e7e2ee]"
                              />
                            </div>
                          )}

                        {(app.submission_notes || app.submission_image_url) && (
                          <div className="rounded-xl bg-white border border-[#e7e2ee] p-4 space-y-2.5">
                            <p className="text-xs font-bold uppercase tracking-wider text-[#5b34b4]">
                              Work Submission for Review
                            </p>
                            {app.submission_image_url && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={app.submission_image_url}
                                alt="Finished work submission"
                                className="h-44 w-full max-w-sm rounded-xl object-cover border border-[#e7e2ee]"
                              />
                            )}
                            {app.submission_notes && (
                              <p className="text-sm text-[#141218]">
                                {app.submission_notes}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      </section>
    </div>
  )
}
