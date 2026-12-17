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
import { OpportunityTerms } from '@/components/work/OpportunityTerms'
import {
  crochetProducts,
  deadlineIn,
  type OpportunityDraft,
} from '@/lib/domain/products'
import { Input, Select, Textarea } from '@/components/ui/input'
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

  const defaultDeadline = deadlineIn(7)
  const [materialProvider, setProvider] =
    useState<OpportunityDraft['materialProvider']>('')
  const [deliveryMethod, setMethod] =
    useState<OpportunityDraft['deliveryMethod']>('')
  const [materialNotes, setMaterials] = useState('')
  const [deliveryNotes, setDelivery] = useState('')
  const [published, setPublished] = useState('')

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
    if (busy) return
    setPublished('')

    const ok = await createOpportunity({
      title,
      description,
      materialProvider,
      deliveryMethod,
      materialNotes,
      deliveryNotes,
      quantity,
      payAmountMmk,
      dailyMinutesNeeded,
      deadlineDate,
    })

    if (ok) {
      setPublished(title)
      setProvider('')
      setMethod('')
      setMaterials('')
      setDelivery('')
      setQuantity(20)
      setPayAmountMmk(36000)
      setDailyMinutesNeeded(30)
      setDeadlineDate(defaultDeadline)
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

        <form onSubmit={handleCreate} onChange={() => setPublished('')}>
          <fieldset disabled={busy} className="min-w-0 space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#141218]">
                  Product
                </span>
                <Select
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                >
                  <option value="">Select a crochet product</option>
                  {crochetProducts.map((product) => (
                    <option key={product}>{product}</option>
                  ))}
                </Select>
                <span className="text-xs text-muted-foreground">
                  Required skill · Crochet
                </span>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#141218]">
                  Target deadline
                </span>
                <Input
                  type="date"
                  min={deadlineIn(1)}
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
                  max={2147483500}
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
                  onChange={(e) =>
                    setDailyMinutesNeeded(Number(e.target.value))
                  }
                />
              </label>
            </div>

            <fieldset className="min-w-0 space-y-3">
              <legend className="font-bold">Raw Materials</legend>
              <CardDescription>
                Who will provide the raw materials required for this order?
              </CardDescription>
              <div className="grid gap-3 md:grid-cols-2">
                {(['vendor', 'worker'] as const).map((value) => (
                  <label
                    key={value}
                    className="flex items-center gap-3 rounded-2xl border border-border p-4 text-sm font-semibold cursor-pointer has-checked:border-accent has-checked:bg-accent-soft"
                  >
                    <input
                      type="radio"
                      name="materials"
                      value={value}
                      required
                      className="accent-accent"
                      checked={materialProvider === value}
                      onChange={() => setProvider(value)}
                    />
                    {value === 'vendor'
                      ? 'Vendor Provides Materials'
                      : 'Worker Provides Materials'}
                  </label>
                ))}
              </div>
              {materialProvider === 'worker' && (
                <CardDescription>
                  The worker must obtain the materials needed for this order.
                </CardDescription>
              )}
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold">
                  Material instructions (optional)
                </span>
                <Textarea
                  maxLength={400}
                  value={materialNotes}
                  onChange={(e) => setMaterials(e.target.value)}
                  placeholder="List required materials and how they will be supplied."
                />
              </label>
            </fieldset>

            <fieldset className="min-w-0 space-y-3">
              <legend className="font-bold">
                Product Collection &amp; Delivery
              </legend>
              <CardDescription>
                How will the completed products be collected?
              </CardDescription>
              <div className="grid gap-3 md:grid-cols-2">
                {(['vendor_pickup', 'worker_delivery'] as const).map(
                  (value) => (
                    <label
                      key={value}
                      className="flex items-center gap-3 rounded-2xl border border-border p-4 text-sm font-semibold cursor-pointer has-checked:border-accent has-checked:bg-accent-soft"
                    >
                      <input
                        type="radio"
                        name="delivery"
                        value={value}
                        required
                        className="accent-accent"
                        checked={deliveryMethod === value}
                        onChange={() => setMethod(value)}
                      />
                      {value === 'vendor_pickup'
                        ? 'Vendor Collects from Worker'
                        : 'Worker Delivers to Vendor'}
                    </label>
                  )
                )}
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold">
                  Collection or delivery instructions (optional)
                </span>
                <Textarea
                  maxLength={400}
                  value={deliveryNotes}
                  onChange={(e) => setDelivery(e.target.value)}
                  placeholder="Describe the general area and timing for handover."
                />
              </label>
              <CardDescription>
                These instructions are public. Agree on exact addresses and
                contact details privately after assignment.
              </CardDescription>
            </fieldset>

            <Button type="submit" variant="accent" disabled={busy}>
              <Plus className="h-4 w-4" />
              {busy ? 'Please wait…' : 'Publish Opportunity'}
            </Button>
          </fieldset>
          {published && (
            <p role="status" className="mt-4 text-sm font-semibold text-accent">
              {published} published successfully.
            </p>
          )}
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

                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    <span className="capitalize">{opp.skill_required}</span> ·{' '}
                    {oppApps.length}{' '}
                    {oppApps.length === 1 ? 'applicant' : 'applicants'}
                  </p>
                  <OpportunityTerms
                    opportunity={opp}
                    preview={mode === 'local-preview'}
                  />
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
                              Stated availability: {app.worker?.daily_minutes ?? 30}{' '}
                              min/day
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            {app.status === 'applied' &&
                              opp.status === 'open' && (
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

                            {app.status === 'submitted' && app.submission_image_url && app.submission_notes?.trim() && (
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
                        <details className="rounded-lg border border-[#e7e2ee] bg-white p-3 text-sm">
                          <summary className="cursor-pointer py-2 font-semibold text-[#5433b9]">Review Worker profile</summary>
                          <div className="mt-2 grid gap-2 text-[#453f50] sm:grid-cols-2">
                            <p><strong>Name</strong><br />{app.worker?.name || 'Worker'}</p>
                            <p><strong>{mode === 'supabase-live' ? 'Approved craft skills' : 'Demo craft skills'}</strong><br />{app.worker?.skills?.length ? app.worker.skills.join(', ') : 'None yet'}</p>
                            <p><strong>Craft interests · self-reported</strong><br />{app.worker?.craft_interests?.length ? app.worker.craft_interests.join(', ') : app.worker?.skill_goal || 'Not provided'}</p>
                            <p><strong>Availability · self-reported</strong><br />{app.worker?.daily_minutes ?? 30} min/day</p>
                            <p><strong>Experience · self-reported</strong><br />{app.worker?.experienced ? 'Prior experience reported' : 'No prior experience reported'}</p>
                            <p><strong>Completed assignments with you</strong><br />{applications.filter(previous => previous.worker_id === app.worker_id && previous.status === 'paid' && myOpportunities.some(item => item.id === previous.opportunity_id)).length}</p>
                          </div>
                          <p className="mt-3 text-xs text-[#625b6e]">{mode === 'supabase-live' ? 'Approved craft skills require administrator review.' : 'This profile uses preview data.'} Private schedules, contact details, and private learning photographs are not shown.</p>
                        </details>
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
