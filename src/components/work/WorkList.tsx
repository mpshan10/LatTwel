'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Users, ArrowLeftRight } from 'lucide-react'
import { WorkSubmission } from './WorkSubmission'
import { OpportunityTerms } from './OpportunityTerms'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useHer } from '@/lib/data/her-store'
import { formatMmk, formatDate } from '@/lib/utils'
import type { Application, Opportunity } from '@/types/domain'

type RecordWithOpportunity = Application & { opportunity: Opportunity }
const decision = (a: Application) =>
  a.status === 'applied'
    ? 'Pending'
    : a.status === 'not_selected'
      ? 'Rejected'
      : 'Accepted'
const stage = (a: Application) =>
  a.status === 'paid'
    ? 'Completed'
    : a.status === 'submitted'
      ? 'Submitted'
      : 'In Progress'

export function WorkList({
  view,
}: {
  view: 'applicants' | 'vendor' | 'worker'
}) {
  const {
    currentUser,
    opportunities,
    applications,
    loading,
    mode,
    busy,
    assignApplication,
    rejectApplication,
    approveApplicationPayout,
  } = useHer()
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')
  const [opportunity, setOpportunity] = useState('')
  const [message, setMessage] = useState('')
  const hiring = view === 'applicants'
  const worker = view === 'worker'
  const Icon = hiring ? Users : ArrowLeftRight
  if (loading) return <p role="status">Loading records…</p>
  if (currentUser?.role !== (worker ? 'worker' : 'vendor'))
    return (
      <Card>
        <CardTitle>
          Switch to the {worker ? 'Worker' : 'Vendor'} role to view this page.
        </CardTitle>
      </Card>
    )
  const owned = opportunities.filter((o) => o.vendor_id === currentUser.id)
  const records = applications
    .filter(
      (a): a is RecordWithOpportunity =>
        !!a.opportunity &&
        (worker
          ? a.worker_id === currentUser.id
          : a.opportunity.vendor_id === currentUser.id) &&
        (hiring || decision(a) === 'Accepted')
    )
    .sort(
      (a, b) =>
        Date.parse(hiring ? b.created_at : b.updated_at) -
        Date.parse(hiring ? a.created_at : a.updated_at)
    )
  const count = (label: string) =>
    records.filter((a) => (hiring ? decision(a) : stage(a)) === label).length
  const paid = records.reduce(
    (total, a) =>
      total + (a.status === 'paid' ? a.opportunity.pay_amount_mmk : 0),
    0
  )
  const summary = hiring
    ? [
        ['Total applicants', records.length],
        ['Pending', count('Pending')],
        ['Accepted', count('Accepted')],
        ['Rejected', count('Rejected')],
      ]
    : [
        [worker ? 'Active Work' : 'Assigned Work', count('In Progress')],
        [worker ? 'Submitted Work' : 'Awaiting Review', count('Submitted')],
        ['Completed Work', count('Completed')],
        [worker ? 'Total Earnings' : 'Total Paid', formatMmk(paid)],
      ]
  const filters = hiring
    ? ['All', 'Pending', 'Accepted', 'Rejected']
    : ['All', 'Pending', 'In Progress', 'Submitted', 'Completed', 'Paid']
  const visible = records.filter((a) => {
    const label = hiring ? decision(a) : stage(a)
    const matches =
      filter === 'All' ||
      filter === label ||
      (!hiring &&
        ((filter === 'Pending' && a.status !== 'paid') ||
          (filter === 'Paid' && a.status === 'paid')))
    const names = [
      a.opportunity.title,
      worker ? a.opportunity.vendor_name : a.worker?.name,
    ]
    return (
      matches &&
      (!opportunity || a.opportunity_id === opportunity) &&
      names.join(' ').toLowerCase().includes(search.trim().toLowerCase())
    )
  })
  async function act(
    a: RecordWithOpportunity,
    action: 'accept' | 'reject' | 'pay'
  ) {
    const name = a.worker?.name || 'this worker'
    const title = a.opportunity.title
    const prompt =
      action === 'accept'
        ? `Assign “${title}” to ${name}? All other pending applicants will be marked not selected.`
        : action === 'reject'
          ? `Reject ${name} for “${title}”? This application will be closed.`
          : `Approve “${title}” and record ${formatMmk(a.opportunity.pay_amount_mmk)} as paid to ${name}? No money will be transferred.`
    if (!window.confirm(prompt)) return
    setMessage('')
    const run =
      action === 'accept'
        ? assignApplication
        : action === 'reject'
          ? rejectApplication
          : approveApplicationPayout
    if (await run(a.id))
      setMessage(
        action === 'accept'
          ? 'Worker assigned. View the work in Transactions.'
          : action === 'reject'
            ? 'Application rejected.'
            : 'Work approved and payment recorded.'
      )
  }
  return (
    <div className="space-y-10 animate-fade-up">
      <div className="space-y-2">
        <Badge>
          <Icon className="h-3.5 w-3.5" />
          {worker ? 'Worker' : 'Vendor'}
        </Badge>
        <h1 className="text-3xl md:text-5xl font-black tracking-tight text-[#141218]">
          {hiring ? 'Applicants' : 'Transactions'}
        </h1>
        <p className="text-sm md:text-base text-[#625b6e]">
          {hiring
            ? 'Review applications and connect with Work-Ready workers.'
            : worker
              ? 'Follow your assigned work, submissions, and payment history.'
              : 'Track assigned work, review submissions, and manage payment records.'}
        </p>
      </div>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {summary.map(([label, value]) => (
            <Card key={label} className="p-5 md:p-5">
              <CardDescription>{label}</CardDescription>
              <div className="mt-1 text-xl font-black tracking-tight break-words">
                {value}
              </div>
            </Card>
          ))}
        </div>
        {!hiring && (
          <CardDescription>
            Pending work includes work in progress and submissions awaiting
            review. Approval records completed work as paid.
          </CardDescription>
        )}
        {mode === 'local-preview' && (
          <Badge variant="neutral">Local Preview · Sample records</Badge>
        )}
      </div>
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            type="search"
            aria-label="Search records"
            placeholder={
              worker
                ? 'Search vendor or opportunity'
                : 'Search applicant or opportunity'
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            aria-label="Opportunity"
            className="min-w-0 rounded-2xl border border-border bg-white px-4 py-3 text-sm focus:ring-2 focus:ring-accent"
            value={opportunity}
            onChange={(e) => setOpportunity(e.target.value)}
          >
            <option value="">All opportunities</option>
            {(worker ? records.map((a) => a.opportunity) : owned).map((o) => (
              <option key={o.id} value={o.id}>
                {o.title}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          {filters.map((f) => (
            <Button
              size="sm"
              key={f}
              aria-pressed={filter === f}
              variant={filter === f ? 'accent' : 'outline'}
              onClick={() => setFilter(f)}
            >
              {f}
            </Button>
          ))}
        </div>
        {message && (
          <p role="status" className="text-sm font-semibold text-accent">
            {message}
          </p>
        )}
        {!visible.length && (
          <Card>
            <CardTitle>
              {records.length
                ? 'No matching records'
                : hiring
                  ? 'No applications yet'
                  : 'No assigned work yet'}
            </CardTitle>
            <CardDescription>
              {records.length
                ? 'Try another filter or search.'
                : hiring
                  ? 'Applications for your opportunities will appear here.'
                  : 'Accepted applications will appear here.'}
            </CardDescription>
          </Card>
        )}
        {visible.map((a) => {
          const o = a.opportunity
          const photo = hiring
            ? a.worker?.practice_sample_url
            : a.submission_image_url
          const review = !worker && !hiring && a.status === 'submitted'
          return (
            <Card key={a.id} className="space-y-5 [overflow-wrap:anywhere]">
              <div className="flex flex-wrap justify-between items-start gap-3">
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-2">
                    {hiring && a.worker?.name && (
                      <span
                        aria-hidden="true"
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-bold text-accent"
                      >
                        {a.worker.name
                          .trim()
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((part) => part[0])
                          .join('')
                          .toUpperCase()}
                      </span>
                    )}
                    {hiring ? a.worker?.name || 'Worker' : o.title}
                  </CardTitle>
                  <CardDescription>
                    {hiring
                      ? o.title
                      : worker
                        ? o.vendor_name
                        : a.worker?.name || 'Worker'}
                  </CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  {hiring && a.worker?.is_work_ready && (
                    <Badge variant="success">Work-Ready</Badge>
                  )}
                  <Badge
                    variant={
                      a.status === 'paid'
                        ? 'success'
                        : a.status === 'not_selected'
                          ? 'neutral'
                          : 'default'
                    }
                  >
                    {hiring ? decision(a) : stage(a)}
                  </Badge>
                  {!hiring && (
                    <Badge
                      variant={a.status === 'paid' ? 'success' : 'warning'}
                    >
                      {a.status === 'paid' ? 'Paid' : 'Payment pending'}
                    </Badge>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
                <span className="capitalize">{o.skill_required}</span>
                {hiring ? (
                  <>
                    {a.worker && <span>{a.worker.daily_minutes} min/day</span>}
                    <span>Applied {formatDate(a.created_at)}</span>
                  </>
                ) : (
                  <>
                    <span>{o.quantity} pieces</span>
                    <span>Due {formatDate(o.deadline_date)}</span>
                    <strong className="text-foreground">
                      {formatMmk(o.pay_amount_mmk)}
                    </strong>
                  </>
                )}
              </div>
              <details className="rounded-2xl bg-muted p-4 text-sm">
                <summary className="cursor-pointer font-semibold text-accent">
                  {review ? 'Review Submission' : 'View Details'}
                </summary>
                <div className="mt-4 space-y-3">
                  {!worker && (a.worker?.bio || a.worker?.previewBio) && (
                    <p>{a.worker.bio || a.worker.previewBio}</p>
                  )}
                  {!hiring && !worker && a.worker && (
                    <p>
                      {a.worker.name} · {a.worker.daily_minutes} min/day ·{' '}
                      {a.worker.skills.join(', ')}
                    </p>
                  )}
                  <p>{o.description}</p>
                  <OpportunityTerms
                    opportunity={o}
                    preview={mode === 'local-preview'}
                  />
                  {hiring ? (
                    <>
                      <p>
                        Skills · {a.worker?.skills.join(', ') || 'None listed'}
                      </p>
                      <p>
                        {o.quantity} pieces · {formatMmk(o.pay_amount_mmk)} ·
                        Due {formatDate(o.deadline_date)}
                      </p>
                    </>
                  ) : (
                    <p>Updated {formatDate(a.updated_at)}</p>
                  )}
                  {hiring && photo && (
                    <figure>
                      <figcaption className="mb-2 font-semibold">
                        Practice Sample
                      </figcaption>
                      <img
                        className="max-h-96 rounded-2xl object-contain"
                        src={photo}
                        alt="Applicant practice sample"
                      />
                    </figure>
                  )}
                  {!hiring && (
                    <WorkSubmission
                      app={a}
                      busy={busy}
                      approve={review ? () => act(a, 'pay') : undefined}
                    />
                  )}
                </div>
              </details>
              {hiring && a.status === 'applied' && o.status === 'open' && (
                <div className="flex flex-wrap gap-3">
                  <Button
                    disabled={busy}
                    variant="accent"
                    onClick={() => act(a, 'accept')}
                  >
                    Accept Applicant
                  </Button>
                  <Button
                    disabled={busy}
                    variant="outline"
                    onClick={() => act(a, 'reject')}
                  >
                    Reject Applicant
                  </Button>
                </div>
              )}
              {worker && a.status === 'assigned' && (
                <Link
                  href="/assignments"
                  className="inline-block text-sm font-semibold text-accent hover:underline"
                >
                  Submit in My Work →
                </Link>
              )}
            </Card>
          )
        })}
      </div>
    </div>
  )
}
